use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};

pub const DEFAULT_PORT: u16 = 4545;
pub const DEFAULT_HOST: &str = "0.0.0.0";
pub const STORE_FILE: &str = "mock-store.json";
pub const PREFS_FILE: &str = "server-prefs.json";
pub const RESERVED_SLUG: &str = "__foxman";

pub type MockRecord = Map<String, Value>;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ServerPrefsFile {
    #[serde(default = "default_host")]
    pub host: String,
}

fn default_host() -> String {
    DEFAULT_HOST.into()
}

impl Default for ServerPrefsFile {
    fn default() -> Self {
        Self {
            host: DEFAULT_HOST.into(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MockEnvVar {
    pub id: String,
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default)]
    pub key: String,
    #[serde(default)]
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MockField {
    pub id: String,
    pub name: String,
    #[serde(default = "default_field_type")]
    pub field_type: String,
    #[serde(default)]
    pub generator: String,
}

fn default_field_type() -> String {
    "string".into()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct EndpointRule {
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default = "default_status")]
    pub status: u16,
    #[serde(default)]
    pub delay_ms: u64,
    #[serde(default)]
    pub template: String,
}

fn default_true() -> bool {
    true
}

fn default_status() -> u16 {
    200
}

impl Default for EndpointRule {
    fn default() -> Self {
        Self {
            enabled: true,
            status: 200,
            delay_ms: 0,
            template: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct EndpointRules {
    #[serde(default)]
    pub list: EndpointRule,
    #[serde(default)]
    pub get: EndpointRule,
    #[serde(default)]
    pub create: EndpointRule,
    #[serde(default)]
    pub put: EndpointRule,
    #[serde(default)]
    pub patch: EndpointRule,
    #[serde(default)]
    pub delete: EndpointRule,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MockFolder {
    pub id: String,
    pub parent_id: Option<String>,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MockResource {
    pub id: String,
    pub folder_id: Option<String>,
    pub parent_id: Option<String>,
    pub name: String,
    pub path: String,
    #[serde(default)]
    pub fields: Vec<MockField>,
    #[serde(default)]
    pub records: Vec<MockRecord>,
    #[serde(default = "default_next_id")]
    pub next_id: u64,
    #[serde(default)]
    pub endpoints: EndpointRules,
}

fn default_next_id() -> u64 {
    1
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MockProject {
    pub id: String,
    pub name: String,
    pub slug: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub created_at: i64,
    #[serde(default = "default_port")]
    pub port: u16,
    #[serde(default)]
    pub env: Vec<MockEnvVar>,
    #[serde(default)]
    pub folders: Vec<MockFolder>,
    #[serde(default)]
    pub resources: Vec<MockResource>,
}

fn default_port() -> u16 {
    DEFAULT_PORT
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct MockStore {
    #[serde(default)]
    pub projects: Vec<MockProject>,
}

pub fn empty_store() -> MockStore {
    MockStore {
        projects: Vec::new(),
    }
}

pub fn normalize_store(store: MockStore) -> MockStore {
    let mut projects = Vec::new();
    let mut used_slugs = Vec::new();
    for mut project in store.projects {
        if project.id.trim().is_empty() || project.name.trim().is_empty() {
            continue;
        }
        project.slug = unique_slug(&project.slug, &project.name, &used_slugs);
        used_slugs.push(project.slug.clone());
        if project.port < 1024 {
            project.port = DEFAULT_PORT;
        }
        let folder_ids: Vec<String> = project.folders.iter().map(|f| f.id.clone()).collect();
        for resource in &mut project.resources {
            if let Some(folder_id) = &resource.folder_id {
                if !folder_ids.iter().any(|id| id == folder_id) {
                    resource.folder_id = None;
                }
            }
            if resource.path.trim().is_empty() {
                resource.path = crate::mock::slugify(&resource.name);
            } else if !resource.path.contains("{{") {
                resource.path = crate::mock::slugify(&resource.path);
            } else {
                resource.path = resource.path.trim().trim_matches('/').to_string();
            }
            if resource.next_id == 0 {
                resource.next_id = next_record_id(&resource.records);
            }
            ensure_id_field(resource);
            for record in &mut resource.records {
                if record
                    .get("id")
                    .and_then(Value::as_str)
                    .unwrap_or("")
                    .is_empty()
                {
                    record.insert("id".into(), json!(resource.next_id.to_string()));
                    resource.next_id += 1;
                }
            }
        }
        projects.push(project);
    }
    MockStore { projects }
}

fn unique_slug(raw: &str, name: &str, used: &[String]) -> String {
    let base = {
        let slug = crate::mock::slugify(if raw.trim().is_empty() { name } else { raw });
        if slug == RESERVED_SLUG {
            "project".into()
        } else {
            slug
        }
    };
    if !used.iter().any(|item| item == &base) {
        return base;
    }
    let mut n = 2;
    loop {
        let candidate = format!("{base}-{n}");
        if !used.iter().any(|item| item == &candidate) {
            return candidate;
        }
        n += 1;
    }
}

fn ensure_id_field(resource: &mut MockResource) {
    if resource.fields.iter().any(|field| field.name == "id") {
        return;
    }
    resource.fields.insert(
        0,
        MockField {
            id: crate::mock::new_id(),
            name: "id".into(),
            field_type: "string".into(),
            generator: String::new(),
        },
    );
}

pub fn next_record_id(records: &[MockRecord]) -> u64 {
    records
        .iter()
        .filter_map(|record| record.get("id").and_then(Value::as_str))
        .filter_map(|id| id.parse::<u64>().ok())
        .max()
        .unwrap_or(0)
        + 1
}

pub fn store_path(dir: &Path) -> PathBuf {
    dir.join(STORE_FILE)
}

pub fn prefs_path(dir: &Path) -> PathBuf {
    dir.join(PREFS_FILE)
}

pub fn load_store(dir: &Path) -> Result<MockStore, String> {
    let path = store_path(dir);
    if !path.exists() {
        return Ok(empty_store());
    }
    let raw = fs::read_to_string(&path).map_err(|err| err.to_string())?;
    let parsed: MockStore = serde_json::from_str(&raw).unwrap_or_else(|_| empty_store());
    Ok(normalize_store(parsed))
}

pub fn persist_store(dir: &Path, store: &MockStore) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|err| err.to_string())?;
    let path = store_path(dir);
    let json = serde_json::to_string_pretty(store).map_err(|err| err.to_string())?;
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, json).map_err(|err| err.to_string())?;
    fs::rename(&tmp, &path).map_err(|err| err.to_string())?;
    Ok(())
}

pub fn load_prefs(dir: &Path) -> ServerPrefsFile {
    let path = prefs_path(dir);
    let Ok(raw) = fs::read_to_string(path) else {
        return ServerPrefsFile::default();
    };
    match serde_json::from_str::<serde_json::Value>(&raw) {
        Ok(value) => {
            let host = value
                .get("host")
                .and_then(|item| item.as_str())
                .map(normalize_host)
                .filter(|item| !item.is_empty())
                .unwrap_or_else(|| DEFAULT_HOST.into());
            ServerPrefsFile { host }
        }
        Err(_) => ServerPrefsFile::default(),
    }
}

pub fn normalize_host(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let without_scheme = if let Some(rest) = trimmed.split("://").nth(1) {
        rest.split('/').next().unwrap_or(rest)
    } else {
        trimmed
    };
    let host = without_scheme.trim();
    if host.starts_with('[') {
        if let Some(end) = host.find(']') {
            return host[1..end].to_string();
        }
    }
    if host == "::" || host.parse::<std::net::Ipv6Addr>().is_ok() {
        return host.to_string();
    }
    host.split(':').next().unwrap_or(host).to_string()
}

pub fn persist_prefs(dir: &Path, prefs: &ServerPrefsFile) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|err| err.to_string())?;
    let json = serde_json::to_string_pretty(prefs).map_err(|err| err.to_string())?;
    fs::write(prefs_path(dir), json).map_err(|err| err.to_string())
}

pub fn env_map(project: &MockProject) -> Vec<(String, String)> {
    project
        .env
        .iter()
        .filter(|item| item.enabled && !item.key.trim().is_empty())
        .map(|item| (item.key.trim().to_string(), item.value.clone()))
        .collect()
}

pub fn substitute_vars(input: &str, env: &[(String, String)]) -> String {
    if !input.contains("{{") {
        return input.to_string();
    }
    let mut out = String::new();
    let mut rest = input;
    while let Some(start) = rest.find("{{") {
        out.push_str(&rest[..start]);
        let after = &rest[start + 2..];
        if let Some(end) = after.find("}}") {
            let name = after[..end].trim();
            if let Some((_, value)) = env.iter().find(|(key, _)| key == name) {
                out.push_str(value);
            } else {
                out.push_str(&rest[start..start + 2 + end + 2]);
            }
            rest = &after[end + 2..];
        } else {
            out.push_str(&rest[start..]);
            return out;
        }
    }
    out.push_str(rest);
    out
}

pub fn path_segments(path: &str) -> Vec<String> {
    path.split('/')
        .filter(|part| !part.is_empty())
        .map(|part| part.to_string())
        .collect()
}

pub fn resolved_segments(project: &MockProject, resource: &MockResource) -> Vec<String> {
    path_segments(&resolved_path(project, resource))
}

pub fn resolved_path(project: &MockProject, resource: &MockResource) -> String {
    substitute_vars(&resource.path, &env_map(project))
}

#[allow(dead_code)]
pub fn find_resource<'a>(project: &'a MockProject, path: &str) -> Option<&'a MockResource> {
    project
        .resources
        .iter()
        .find(|resource| resolved_path(project, resource) == path || resource.path == path)
}

pub fn find_resource_mut<'a>(
    project: &'a mut MockProject,
    path: &str,
) -> Option<&'a mut MockResource> {
    let resolved: Vec<(String, String)> = env_map(project);
    project.resources.iter_mut().find(|resource| {
        substitute_vars(&resource.path, &resolved) == path || resource.path == path
    })
}

pub fn foreign_key_name(parent: &MockResource) -> String {
    let stem = parent
        .path
        .strip_suffix('s')
        .filter(|value| !value.is_empty())
        .unwrap_or(parent.path.as_str());
    format!("{stem}Id")
}

pub fn record_id(record: &MockRecord) -> String {
    match record.get("id") {
        Some(Value::String(id)) => id.clone(),
        Some(Value::Number(id)) => id.to_string(),
        _ => String::new(),
    }
}
