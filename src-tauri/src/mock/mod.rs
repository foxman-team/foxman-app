mod query;
mod server;
mod store;

pub use server::{bind_and_serve, ServerHandle};
pub use store::{
    empty_store, load_prefs, load_store, persist_prefs, persist_store, MockStore, ServerPrefsFile,
    DEFAULT_HOST,
};

use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;
use std::sync::Arc;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::sync::{Mutex, RwLock};

const LOG_CAP: usize = 200;
const LOG_EVENT: &str = "foxman-mock-log";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MockLogEntry {
    pub id: String,
    pub at: i64,
    pub project_id: String,
    pub method: String,
    pub path: String,
    pub status: u16,
    pub duration_ms: u64,
    pub request_body: String,
    pub response_body: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRunStatus {
    pub id: String,
    pub running: bool,
    pub port: Option<u16>,
    pub host: Option<String>,
    pub base_url: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerStatus {
    pub running: bool,
    pub projects: Vec<ProjectRunStatus>,
}

#[derive(Clone)]
pub struct MockHub {
    pub data_dir: Arc<RwLock<Option<PathBuf>>>,
    pub store: Arc<RwLock<MockStore>>,
    pub servers: Arc<Mutex<HashMap<String, ServerHandle>>>,
    pub logs: Arc<Mutex<VecDeque<MockLogEntry>>>,
    pub app: Arc<RwLock<Option<AppHandle>>>,
}

impl MockHub {
    pub fn new() -> Self {
        Self {
            data_dir: Arc::new(RwLock::new(None)),
            store: Arc::new(RwLock::new(empty_store())),
            servers: Arc::new(Mutex::new(HashMap::new())),
            logs: Arc::new(Mutex::new(VecDeque::new())),
            app: Arc::new(RwLock::new(None)),
        }
    }

    pub async fn init_from_app(&self, app: &AppHandle) -> Result<(), String> {
        let dir = app.path().app_data_dir().map_err(|err| err.to_string())?;
        tokio::fs::create_dir_all(&dir)
            .await
            .map_err(|err| err.to_string())?;
        *self.data_dir.write().await = Some(dir.clone());
        *self.app.write().await = Some(app.clone());
        let store = load_store(&dir).unwrap_or_else(|_| empty_store());
        *self.store.write().await = store;
        Ok(())
    }

    pub async fn persist(&self) -> Result<(), String> {
        let dir = self
            .data_dir
            .read()
            .await
            .clone()
            .ok_or_else(|| "Mock store is not ready.".to_string())?;
        let snapshot = self.store.read().await.clone();
        persist_store(&dir, &snapshot)
    }

    pub async fn bind_host(&self) -> String {
        match self.data_dir.read().await.clone() {
            Some(dir) => load_prefs(&dir).host,
            None => DEFAULT_HOST.into(),
        }
    }

    pub async fn push_log(&self, entry: MockLogEntry) {
        {
            let mut logs = self.logs.lock().await;
            logs.push_front(entry.clone());
            while logs.len() > LOG_CAP {
                logs.pop_back();
            }
        }
        if let Some(app) = self.app.read().await.clone() {
            let _ = app.emit(LOG_EVENT, entry);
        }
    }

    pub async fn status(&self) -> ServerStatus {
        let servers = self.servers.lock().await;
        let store = self.store.read().await;
        let host = self.bind_host().await;
        let projects = store
            .projects
            .iter()
            .map(|project| match servers.get(&project.id) {
                Some(handle) => ProjectRunStatus {
                    id: project.id.clone(),
                    running: true,
                    port: Some(handle.port),
                    host: Some(handle.host.clone()),
                    base_url: Some(display_base_url(&handle.host, handle.port)),
                },
                None => ProjectRunStatus {
                    id: project.id.clone(),
                    running: false,
                    port: Some(project.port),
                    host: Some(host.clone()),
                    base_url: Some(display_base_url(&host, project.port)),
                },
            })
            .collect::<Vec<_>>();
        ServerStatus {
            running: projects.iter().any(|item| item.running),
            projects,
        }
    }
}

impl Default for MockHub {
    fn default() -> Self {
        Self::new()
    }
}

pub fn display_base_url(host: &str, port: u16) -> String {
    let shown = if host == "0.0.0.0" || host == "::" {
        "localhost"
    } else {
        host
    };
    format!("http://{shown}:{port}")
}

#[tauri::command]
pub async fn server_start(
    hub: State<'_, Arc<MockHub>>,
    project_id: String,
) -> Result<ServerStatus, String> {
    let hub = hub.inner().clone();
    let (port, name) = {
        let store = hub.store.read().await;
        let project = store
            .projects
            .iter()
            .find(|item| item.id == project_id)
            .ok_or_else(|| "Mock project not found.".to_string())?;
        (project.port, project.name.clone())
    };
    if port < 1024 {
        return Err("Pick a port between 1024 and 65535.".into());
    }

    {
        let servers = hub.servers.lock().await;
        if let Some(handle) = servers.get(&project_id) {
            if handle.port == port {
                drop(servers);
                return Ok(hub.status().await);
            }
        }
        if let Some((other_id, _)) = servers
            .iter()
            .find(|(id, handle)| *id != &project_id && handle.port == port)
        {
            let other_name = hub
                .store
                .read()
                .await
                .projects
                .iter()
                .find(|item| item.id == *other_id)
                .map(|item| item.name.clone())
                .unwrap_or_else(|| "another mock project".into());
            return Err(format!(
                "Port {port} is already used by mock project “{other_name}”."
            ));
        }
    }

    stop_project(&hub, &project_id).await?;
    let host = hub.bind_host().await;
    match bind_and_serve(hub.clone(), project_id.clone(), host, port).await {
        Ok(handle) => {
            hub.servers.lock().await.insert(project_id, handle);
            Ok(hub.status().await)
        }
        Err(err) => {
            if err.contains("already in use") {
                Err(format!(
                    "Port {port} is already in use. Stop the other listener or pick a different port for “{name}”."
                ))
            } else {
                Err(err)
            }
        }
    }
}

#[tauri::command]
pub async fn server_stop(
    hub: State<'_, Arc<MockHub>>,
    project_id: String,
) -> Result<ServerStatus, String> {
    let hub = hub.inner().clone();
    stop_project(&hub, &project_id).await?;
    Ok(hub.status().await)
}

async fn stop_project(hub: &MockHub, project_id: &str) -> Result<(), String> {
    let handle = hub.servers.lock().await.remove(project_id);
    if let Some(handle) = handle {
        handle.stop().await;
    }
    Ok(())
}

#[tauri::command]
pub async fn server_status(hub: State<'_, Arc<MockHub>>) -> Result<ServerStatus, String> {
    Ok(hub.status().await)
}

#[tauri::command]
pub async fn server_prefs_load(hub: State<'_, Arc<MockHub>>) -> Result<ServerPrefsFile, String> {
    let dir = hub
        .data_dir
        .read()
        .await
        .clone()
        .ok_or_else(|| "Mock store is not ready.".to_string())?;
    Ok(load_prefs(&dir))
}

#[tauri::command]
pub async fn server_prefs_save(
    hub: State<'_, Arc<MockHub>>,
    prefs: ServerPrefsFile,
) -> Result<ServerPrefsFile, String> {
    let host = store::normalize_host(&prefs.host);
    if host.is_empty() {
        return Err("Enter a bind host such as 0.0.0.0.".into());
    }
    let saved = ServerPrefsFile { host };
    let dir = hub
        .data_dir
        .read()
        .await
        .clone()
        .ok_or_else(|| "Mock store is not ready.".to_string())?;
    persist_prefs(&dir, &saved)?;
    Ok(saved)
}

#[tauri::command]
pub async fn mock_get_store(hub: State<'_, Arc<MockHub>>) -> Result<MockStore, String> {
    Ok(hub.store.read().await.clone())
}

#[tauri::command]
pub async fn mock_replace_store(
    hub: State<'_, Arc<MockHub>>,
    store: MockStore,
) -> Result<MockStore, String> {
    let normalized = store::normalize_store(store);
    let keep: std::collections::HashSet<String> = normalized
        .projects
        .iter()
        .map(|project| project.id.clone())
        .collect();
    let stale: Vec<String> = hub
        .servers
        .lock()
        .await
        .keys()
        .filter(|id| !keep.contains(*id))
        .cloned()
        .collect();
    for id in stale {
        stop_project(&hub, &id).await?;
    }
    *hub.store.write().await = normalized.clone();
    hub.persist().await?;
    Ok(normalized)
}

#[tauri::command]
pub async fn mock_logs(
    hub: State<'_, Arc<MockHub>>,
    project_id: Option<String>,
) -> Result<Vec<MockLogEntry>, String> {
    let logs = hub.logs.lock().await;
    Ok(logs
        .iter()
        .filter(|entry| {
            project_id
                .as_ref()
                .map(|id| entry.project_id == *id)
                .unwrap_or(true)
        })
        .cloned()
        .collect())
}

#[tauri::command]
pub async fn mock_clear_logs(
    hub: State<'_, Arc<MockHub>>,
    project_id: Option<String>,
) -> Result<(), String> {
    let mut logs = hub.logs.lock().await;
    if let Some(id) = project_id {
        logs.retain(|entry| entry.project_id != id);
    } else {
        logs.clear();
    }
    Ok(())
}

pub fn new_id() -> String {
    uuid::Uuid::new_v4().to_string()
}

pub fn slugify(name: &str) -> String {
    let mut slug = String::new();
    let mut dash = false;
    for ch in name.trim().chars() {
        if ch.is_ascii_alphanumeric() {
            slug.push(ch.to_ascii_lowercase());
            dash = false;
        } else if !slug.is_empty() && !dash {
            slug.push('-');
            dash = true;
        }
    }
    while slug.ends_with('-') {
        slug.pop();
    }
    if slug.is_empty() {
        "project".into()
    } else {
        slug
    }
}

#[cfg(test)]
mod tests;
