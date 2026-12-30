use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Instant;

use axum::body::Bytes;
use axum::extract::State;
use axum::http::{header, HeaderMap, HeaderValue, Method, StatusCode, Uri};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::Router;
use serde_json::{json, Map, Value};
use tokio::net::TcpListener;
use tokio::sync::oneshot;
use tokio::task::JoinHandle;
use tower_http::cors::{Any, CorsLayer};

use super::query::apply_query;
use super::store::{
    env_map, find_resource_mut, foreign_key_name, next_record_id, path_segments, record_id,
    resolved_segments, substitute_vars, EndpointRule, MockProject, MockRecord, MockResource,
};
use super::{new_id, MockHub, MockLogEntry};

pub struct ServerHandle {
    pub port: u16,
    pub host: String,
    shutdown: Option<oneshot::Sender<()>>,
    join: Option<JoinHandle<()>>,
}

impl ServerHandle {
    pub async fn stop(mut self) {
        if let Some(tx) = self.shutdown.take() {
            let _ = tx.send(());
        }
        if let Some(join) = self.join.take() {
            let _ = join.await;
        }
    }
}

#[derive(Clone)]
struct AppState {
    hub: Arc<MockHub>,
    project_id: String,
}

pub async fn bind_and_serve(
    hub: Arc<MockHub>,
    project_id: String,
    host: String,
    port: u16,
) -> Result<ServerHandle, String> {
    let bind_host = if host.trim().is_empty() {
        "0.0.0.0".to_string()
    } else {
        host.trim().to_string()
    };
    let lookup_host = if bind_host == "localhost" {
        "127.0.0.1"
    } else {
        bind_host.as_str()
    };
    let addr = resolve_addr(lookup_host, port).await?;
    let listener = match TcpListener::bind(addr).await {
        Ok(listener) => listener,
        Err(err) if err.kind() == std::io::ErrorKind::AddrInUse => {
            return Err(format!("Port {port} is already in use."));
        }
        Err(err) => return Err(err.to_string()),
    };
    let bound = listener.local_addr().map_err(|err| err.to_string())?;
    let app = router(AppState {
        hub,
        project_id,
    });
    let (tx, rx) = oneshot::channel::<()>();
    let join = tokio::spawn(async move {
        let _ = axum::serve(listener, app)
            .with_graceful_shutdown(async {
                let _ = rx.await;
            })
            .await;
    });
    Ok(ServerHandle {
        port: bound.port(),
        host: bind_host,
        shutdown: Some(tx),
        join: Some(join),
    })
}

async fn resolve_addr(host: &str, port: u16) -> Result<SocketAddr, String> {
    let mut addrs = tokio::net::lookup_host((host, port))
        .await
        .map_err(|err| format!("Could not bind {host}: {err}"))?;
    addrs
        .next()
        .ok_or_else(|| format!("Could not resolve bind host {host}"))
}

fn router(state: AppState) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any)
        .expose_headers([header::HeaderName::from_static("x-total-count")]);
    Router::new()
        .route("/__foxman/health", get(health))
        .fallback(dispatch)
        .layer(cors)
        .with_state(state)
}

async fn health() -> impl IntoResponse {
    json_response(
        StatusCode::OK,
        json!({ "ok": true, "name": "foxman" }),
        None,
    )
}

async fn dispatch(
    State(state): State<AppState>,
    method: Method,
    uri: Uri,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let started = Instant::now();
    let path = uri.path().to_string();
    let query = parse_query(uri.query().unwrap_or(""));
    let request_body = String::from_utf8_lossy(&body).into_owned();

    let response = match handle_request(&state, &method, &path, &query, &headers, &body).await {
        Ok(response) => response,
        Err(response) => response,
    };

    let status = response.status().as_u16();
    let duration_ms = started.elapsed().as_millis() as u64;
    state
        .hub
        .push_log(MockLogEntry {
            id: new_id(),
            at: chrono::Utc::now().timestamp_millis(),
            project_id: state.project_id.clone(),
            method: method.as_str().to_string(),
            path: path.clone(),
            status,
            duration_ms,
            request_body: truncate_body(&request_body),
            response_body: String::new(),
        })
        .await;

    response
}

fn truncate_body(body: &str) -> String {
    const MAX: usize = 4_096;
    if body.len() <= MAX {
        body.to_string()
    } else {
        format!("{}…", &body[..MAX])
    }
}

async fn handle_request(
    state: &AppState,
    method: &Method,
    path: &str,
    query: &[(String, String)],
    headers: &HeaderMap,
    body: &Bytes,
) -> Result<Response, Response> {
    if method == Method::OPTIONS {
        return Ok(StatusCode::NO_CONTENT.into_response());
    }

    let segments = path_segments(path);
    if segments.is_empty() {
        return Err(not_found());
    }

    let hub = &state.hub;
    let store = hub.store.write().await;
    let project_index = store
        .projects
        .iter()
        .position(|project| project.id == state.project_id)
        .ok_or_else(not_found)?;

    let resolved = resolve_route(&store.projects[project_index], &segments).ok_or_else(not_found)?;
    let project = &store.projects[project_index];
    let resource = project
        .resources
        .iter()
        .find(|item| item.id == resolved.resource_id)
        .ok_or_else(not_found)?;

    let (_rule_name, rule) = endpoint_for(method, resolved.record_id.is_some(), &resource.endpoints);
    if !rule.enabled {
        return Err(json_response(
            StatusCode::NOT_FOUND,
            json!({ "error": "Endpoint disabled" }),
            None,
        ));
    }
    let delay_ms = rule.delay_ms;
    let custom_status = if rule.status == 0 { 200 } else { rule.status };
    let template = substitute_vars(&rule.template, &env_map(project));
    let resource_path = resource.path.clone();
    let resource_id = resource.id.clone();
    drop(store);

    if delay_ms > 0 {
        tokio::time::sleep(std::time::Duration::from_millis(delay_ms)).await;
    }

    let mut store = hub.store.write().await;
    let project_index = store
        .projects
        .iter()
        .position(|project| project.id == state.project_id)
        .ok_or_else(not_found)?;
    let project = &store.projects[project_index];
    let resource = project
        .resources
        .iter()
        .find(|item| item.id == resource_id)
        .ok_or_else(not_found)?;

    let needs_json = matches!(*method, Method::POST | Method::PUT | Method::PATCH);
    if needs_json && !is_json_content_type(headers) {
        return Err(json_response(
            StatusCode::UNSUPPORTED_MEDIA_TYPE,
            json!({ "error": "Content-Type must be application/json" }),
            None,
        ));
    }

    let parsed_body = if needs_json {
        Some(parse_json_object(body)?)
    } else {
        None
    };

    let (status, payload, total, mutated) = match (method.as_str(), resolved.record_id.as_deref()) {
        ("GET", None) => {
            let records = scoped_records(project, resource, resolved.parent_fk.as_ref());
            let result = apply_query(&records, query);
            (
                custom_status,
                Value::Array(
                    result
                        .records
                        .into_iter()
                        .map(Value::Object)
                        .collect(),
                ),
                Some(result.total),
                false,
            )
        }
        ("GET", Some(id)) => {
            let record = lookup_record(project, resource, id, resolved.parent_fk.as_ref())
                .ok_or_else(not_found)?;
            (custom_status, Value::Object(record), None, false)
        }
        ("POST", None) => {
            let mut record = parsed_body.unwrap_or_default();
            if let Some((fk, parent_id)) = &resolved.parent_fk {
                record.insert(fk.clone(), json!(parent_id));
            }
            let project = &mut store.projects[project_index];
            let resource = find_resource_mut(project, &resource_path).ok_or_else(not_found)?;
            let created = create_record(resource, record);
            (
                if custom_status == 200 { 201 } else { custom_status },
                Value::Object(created),
                None,
                true,
            )
        }
        ("PUT", Some(id)) | ("PATCH", Some(id)) => {
            let patch = method == Method::PATCH;
            let body = parsed_body.unwrap_or_default();
            let project = &mut store.projects[project_index];
            let parent_fk = resolved.parent_fk.clone();
            let updated = update_record(project, &resource_id, id, body, patch, parent_fk.as_ref())
                .ok_or_else(not_found)?;
            (custom_status, Value::Object(updated), None, true)
        }
        ("DELETE", Some(id)) => {
            let project = &mut store.projects[project_index];
            let parent_fk = resolved.parent_fk.clone();
            let removed = delete_record(project, &resource_id, id, parent_fk.as_ref())
                .ok_or_else(not_found)?;
            (custom_status, Value::Object(removed), None, true)
        }
        _ => return Err(not_found()),
    };

    drop(store);
    if mutated {
        let _ = hub.persist().await;
    }

    let payload = apply_template(&template, payload, total);
    let header_total = total;
    Ok(json_response(
        StatusCode::from_u16(status).unwrap_or(StatusCode::OK),
        payload,
        header_total,
    ))
}

struct ResolvedRoute {
    resource_id: String,
    record_id: Option<String>,
    parent_fk: Option<(String, String)>,
}

fn resource_by_segments<'a>(
    project: &'a MockProject,
    segments: &[String],
) -> Option<&'a MockResource> {
    project.resources.iter().find(|resource| {
        let resolved = resolved_segments(project, resource);
        resolved == segments
    })
}

fn resolve_route(project: &MockProject, segments: &[String]) -> Option<ResolvedRoute> {
    if let Some(route) = nested_match(project, segments) {
        return Some(route);
    }
    if let Some(resource) = resource_by_segments(project, segments) {
        return Some(ResolvedRoute {
            resource_id: resource.id.clone(),
            record_id: None,
            parent_fk: None,
        });
    }
    if segments.len() >= 2 {
        let path = &segments[..segments.len() - 1];
        if let Some(resource) = resource_by_segments(project, path) {
            return Some(ResolvedRoute {
                resource_id: resource.id.clone(),
                record_id: Some(segments[segments.len() - 1].clone()),
                parent_fk: None,
            });
        }
    }
    None
}

fn nested_match(project: &MockProject, segments: &[String]) -> Option<ResolvedRoute> {
    if segments.len() < 3 {
        return None;
    }
    for parent_len in 1..segments.len() - 1 {
        let parent_path = &segments[..parent_len];
        let Some(parent) = resource_by_segments(project, parent_path) else {
            continue;
        };
        let parent_id = &segments[parent_len];
        if !parent
            .records
            .iter()
            .any(|record| record_id(record) == *parent_id)
        {
            continue;
        }
        let rest = &segments[parent_len + 1..];
        if rest.is_empty() {
            continue;
        }
        if let Some(child) = resource_by_segments(project, rest) {
            if child.parent_id.as_deref() == Some(parent.id.as_str()) {
                return Some(ResolvedRoute {
                    resource_id: child.id.clone(),
                    record_id: None,
                    parent_fk: Some((foreign_key_name(parent), parent_id.clone())),
                });
            }
        }
        if rest.len() >= 2 {
            let child_path = &rest[..rest.len() - 1];
            if let Some(child) = resource_by_segments(project, child_path) {
                if child.parent_id.as_deref() == Some(parent.id.as_str()) {
                    return Some(ResolvedRoute {
                        resource_id: child.id.clone(),
                        record_id: Some(rest[rest.len() - 1].clone()),
                        parent_fk: Some((foreign_key_name(parent), parent_id.clone())),
                    });
                }
            }
        }
    }
    None
}

fn scoped_records(
    project: &MockProject,
    resource: &MockResource,
    parent_fk: Option<&(String, String)>,
) -> Vec<MockRecord> {
    let _ = project;
    match parent_fk {
        Some((fk, parent_id)) => resource
            .records
            .iter()
            .filter(|record| match record.get(fk) {
                Some(Value::String(value)) => value == parent_id,
                Some(Value::Number(value)) => value.to_string() == *parent_id,
                _ => false,
            })
            .cloned()
            .collect(),
        None => resource.records.clone(),
    }
}

fn lookup_record(
    project: &MockProject,
    resource: &MockResource,
    id: &str,
    parent_fk: Option<&(String, String)>,
) -> Option<MockRecord> {
    scoped_records(project, resource, parent_fk)
        .into_iter()
        .find(|record| record_id(record) == id)
}

fn create_record(resource: &mut MockResource, mut body: MockRecord) -> MockRecord {
    let id = match body.get("id") {
        Some(Value::String(value)) if !value.is_empty() => value.clone(),
        Some(Value::Number(value)) => value.to_string(),
        _ => {
            if resource.next_id == 0 {
                resource.next_id = next_record_id(&resource.records);
            }
            let id = resource.next_id.to_string();
            resource.next_id += 1;
            id
        }
    };
    if let Ok(parsed) = id.parse::<u64>() {
        if parsed >= resource.next_id {
            resource.next_id = parsed + 1;
        }
    }
    body.insert("id".into(), json!(id));
    resource.records.push(body.clone());
    body
}

fn update_record(
    project: &mut MockProject,
    resource_id: &str,
    id: &str,
    body: MockRecord,
    patch: bool,
    parent_fk: Option<&(String, String)>,
) -> Option<MockRecord> {
    let resource = project
        .resources
        .iter_mut()
        .find(|item| item.id == resource_id)?;
    let index = resource.records.iter().position(|record| {
        record_id(record) == id
            && parent_fk
                .map(|(fk, parent_id)| match record.get(fk) {
                    Some(Value::String(value)) => value == parent_id,
                    Some(Value::Number(value)) => value.to_string() == *parent_id,
                    _ => false,
                })
                .unwrap_or(true)
    })?;
    let current = resource.records[index].clone();
    let mut next = if patch {
        let mut merged = current;
        for (key, value) in body {
            if key != "id" {
                merged.insert(key, value);
            }
        }
        merged
    } else {
        let mut replaced = body;
        replaced.insert("id".into(), json!(id));
        replaced
    };
    if let Some((fk, parent_id)) = parent_fk {
        next.insert(fk.clone(), json!(parent_id));
    }
    resource.records[index] = next.clone();
    Some(next)
}

fn delete_record(
    project: &mut MockProject,
    resource_id: &str,
    id: &str,
    parent_fk: Option<&(String, String)>,
) -> Option<MockRecord> {
    let resource_index = project
        .resources
        .iter()
        .position(|item| item.id == resource_id)?;
    let record_index = project.resources[resource_index]
        .records
        .iter()
        .position(|record| {
            record_id(record) == id
                && parent_fk
                    .map(|(fk, parent_id)| match record.get(fk) {
                        Some(Value::String(value)) => value == parent_id,
                        Some(Value::Number(value)) => value.to_string() == *parent_id,
                        _ => false,
                    })
                    .unwrap_or(true)
        })?;
    let removed = project.resources[resource_index].records.remove(record_index);
    cascade_delete(project, resource_id, id);
    Some(removed)
}

fn cascade_delete(project: &mut MockProject, parent_resource_id: &str, parent_record_id: &str) {
    let parent = match project
        .resources
        .iter()
        .find(|item| item.id == parent_resource_id)
    {
        Some(parent) => parent.clone(),
        None => return,
    };
    let fk = foreign_key_name(&parent);
    let child_ids: Vec<String> = project
        .resources
        .iter()
        .filter(|item| item.parent_id.as_deref() == Some(parent_resource_id))
        .map(|item| item.id.clone())
        .collect();
    for child_id in child_ids {
        let doomed: Vec<String> = project
            .resources
            .iter()
            .find(|item| item.id == child_id)
            .map(|child| {
                child
                    .records
                    .iter()
                    .filter(|record| match record.get(&fk) {
                        Some(Value::String(value)) => value == parent_record_id,
                        Some(Value::Number(value)) => value.to_string() == parent_record_id,
                        _ => false,
                    })
                    .map(record_id)
                    .collect()
            })
            .unwrap_or_default();
        if let Some(child) = project.resources.iter_mut().find(|item| item.id == child_id) {
            child.records.retain(|record| {
                !doomed.iter().any(|id| id == &record_id(record))
            });
        }
        for child_record_id in doomed {
            cascade_delete(project, &child_id, &child_record_id);
        }
    }
}

fn endpoint_for<'a>(
    method: &Method,
    has_id: bool,
    rules: &'a super::store::EndpointRules,
) -> (&'static str, &'a EndpointRule) {
    match (method.as_str(), has_id) {
        ("GET", false) => ("list", &rules.list),
        ("GET", true) => ("get", &rules.get),
        ("POST", _) => ("create", &rules.create),
        ("PUT", _) => ("put", &rules.put),
        ("PATCH", _) => ("patch", &rules.patch),
        ("DELETE", _) => ("delete", &rules.delete),
        _ => ("list", &rules.list),
    }
}

fn is_json_content_type(headers: &HeaderMap) -> bool {
    headers
        .get(header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .map(|value| value.to_ascii_lowercase().contains("application/json"))
        .unwrap_or(false)
}

fn parse_json_object(body: &Bytes) -> Result<MockRecord, Response> {
    if body.is_empty() {
        return Ok(Map::new());
    }
    match serde_json::from_slice::<Value>(body) {
        Ok(Value::Object(map)) => Ok(map),
        Ok(_) => Err(json_response(
            StatusCode::BAD_REQUEST,
            json!({ "error": "JSON body must be an object" }),
            None,
        )),
        Err(_) => Err(json_response(
            StatusCode::BAD_REQUEST,
            json!({ "error": "Invalid JSON body" }),
            None,
        )),
    }
}

fn parse_query(raw: &str) -> Vec<(String, String)> {
    if raw.is_empty() {
        return Vec::new();
    }
    raw.split('&')
        .filter_map(|pair| {
            if pair.is_empty() {
                return None;
            }
            let mut parts = pair.splitn(2, '=');
            let key = percent_decode(parts.next().unwrap_or(""));
            let value = percent_decode(parts.next().unwrap_or(""));
            Some((key, value))
        })
        .collect()
}

fn percent_decode(value: &str) -> String {
    let replaced = value.replace('+', " ");
    let bytes = replaced.as_bytes();
    let mut out = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex) = u8::from_str_radix(
                std::str::from_utf8(&bytes[i + 1..i + 3]).unwrap_or(""),
                16,
            ) {
                out.push(hex);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn apply_template(template: &str, payload: Value, total: Option<usize>) -> Value {
    let trimmed = template.trim();
    if trimmed.is_empty() {
        return payload;
    }
    let count = total.unwrap_or_else(|| match &payload {
        Value::Array(items) => items.len(),
        _ => 1,
    });
    let mock_json = serde_json::to_string(&payload).unwrap_or_else(|_| "null".into());
    let replaced = trimmed
        .replace("\"$mockData\"", &mock_json)
        .replace("$mockData", &mock_json)
        .replace("\"$count\"", &count.to_string())
        .replace("$count", &count.to_string());
    serde_json::from_str(&replaced).unwrap_or(payload)
}

fn not_found() -> Response {
    json_response(
        StatusCode::NOT_FOUND,
        json!({ "error": "Not found" }),
        None,
    )
}

fn json_response(status: StatusCode, payload: Value, total: Option<usize>) -> Response {
    let mut response = (status, axum::Json(payload)).into_response();
    response.headers_mut().insert(
        header::CONTENT_TYPE,
        HeaderValue::from_static("application/json"),
    );
    if let Some(total) = total {
        if let Ok(value) = HeaderValue::from_str(&total.to_string()) {
            response
                .headers_mut()
                .insert("x-total-count", value);
        }
    }
    response
}

#[cfg(test)]
mod bind_tests {
    use super::*;
    use crate::mock::store::{
        empty_store, EndpointRules, MockEnvVar, MockField, MockProject, MockResource,
    };
    use crate::mock::MockHub;

    fn sample_project(id: &str, name: &str, slug: &str, path: &str, port: u16) -> MockProject {
        MockProject {
            id: id.into(),
            name: name.into(),
            slug: slug.into(),
            description: String::new(),
            created_at: 1,
            port,
            env: vec![],
            folders: vec![],
            resources: vec![MockResource {
                id: format!("{id}-r1"),
                folder_id: None,
                parent_id: None,
                name: "Tasks".into(),
                path: path.into(),
                fields: vec![MockField {
                    id: "f1".into(),
                    name: "id".into(),
                    field_type: "string".into(),
                    generator: String::new(),
                }],
                records: vec![],
                next_id: 1,
                endpoints: EndpointRules::default(),
            }],
        }
    }

    fn sample_hub() -> Arc<MockHub> {
        let hub = MockHub::new();
        *hub.store.try_write().unwrap() = crate::mock::store::MockStore {
            projects: vec![sample_project("p1", "Billing", "billing", "tasks", 4545)],
        };
        Arc::new(hub)
    }

    async fn serve(hub: Arc<MockHub>, project_id: &str) -> ServerHandle {
        bind_and_serve(hub, project_id.into(), "127.0.0.1".into(), 0)
            .await
            .expect("bind")
    }

    #[tokio::test]
    async fn health_and_crud_cycle() {
        let hub = sample_hub();
        let handle = serve(hub.clone(), "p1").await;
        let base = format!("http://127.0.0.1:{}", handle.port);
        let client = reqwest::Client::new();

        let health = client
            .get(format!("{base}/__foxman/health"))
            .send()
            .await
            .unwrap();
        assert_eq!(health.status(), 200);
        let body: serde_json::Value = health.json().await.unwrap();
        assert_eq!(body["ok"], true);

        let created = client
            .post(format!("{base}/tasks"))
            .header("content-type", "application/json")
            .body(r#"{"title":"Ship mock"}"#)
            .send()
            .await
            .unwrap();
        assert_eq!(created.status(), 201);
        let created_body: serde_json::Value = created.json().await.unwrap();
        assert_eq!(created_body["id"], "1");
        assert_eq!(created_body["title"], "Ship mock");

        let listed = client
            .get(format!("{base}/tasks?page=1&limit=10"))
            .send()
            .await
            .unwrap();
        assert_eq!(listed.status(), 200);
        assert_eq!(
            listed.headers().get("x-total-count").unwrap(),
            "1"
        );
        let list_body: serde_json::Value = listed.json().await.unwrap();
        assert_eq!(list_body.as_array().unwrap().len(), 1);

        let fetched = client
            .get(format!("{base}/tasks/1"))
            .send()
            .await
            .unwrap();
        assert_eq!(fetched.status(), 200);

        let patched = client
            .patch(format!("{base}/tasks/1"))
            .header("content-type", "application/json")
            .body(r#"{"title":"Shipped"}"#)
            .send()
            .await
            .unwrap();
        assert_eq!(patched.status(), 200);
        let patched_body: serde_json::Value = patched.json().await.unwrap();
        assert_eq!(patched_body["title"], "Shipped");

        let put = client
            .put(format!("{base}/tasks/1"))
            .header("content-type", "application/json")
            .body(r#"{"title":"Done"}"#)
            .send()
            .await
            .unwrap();
        assert_eq!(put.status(), 200);

        let missing = client
            .get(format!("{base}/tasks/999"))
            .send()
            .await
            .unwrap();
        assert_eq!(missing.status(), 404);
        let missing_body: serde_json::Value = missing.json().await.unwrap();
        assert_eq!(missing_body["error"], "Not found");

        let deleted = client
            .delete(format!("{base}/tasks/1"))
            .send()
            .await
            .unwrap();
        assert_eq!(deleted.status(), 200);

        let empty = client
            .get(format!("{base}/tasks"))
            .send()
            .await
            .unwrap();
        let empty_body: serde_json::Value = empty.json().await.unwrap();
        assert_eq!(empty_body.as_array().unwrap().len(), 0);

        handle.stop().await;
        let _ = empty_store();
    }

    #[tokio::test]
    async fn port_in_use_is_reported() {
        let hub = sample_hub();
        let first = serve(hub.clone(), "p1").await;
        let err = match bind_and_serve(hub, "p1".into(), "127.0.0.1".into(), first.port).await {
            Ok(handle) => {
                handle.stop().await;
                panic!("expected port in use");
            }
            Err(err) => err,
        };
        assert!(err.contains("already in use"));
        first.stop().await;
    }

    #[tokio::test]
    async fn two_projects_bind_independent_ports() {
        let hub = MockHub::new();
        *hub.store.try_write().unwrap() = crate::mock::store::MockStore {
            projects: vec![
                sample_project("p1", "Billing", "billing", "tasks", 0),
                sample_project("p2", "Catalog", "catalog", "items", 0),
            ],
        };
        let hub = Arc::new(hub);
        let first = serve(hub.clone(), "p1").await;
        let second = serve(hub.clone(), "p2").await;
        assert_ne!(first.port, second.port);

        let client = reqwest::Client::new();
        let tasks = client
            .get(format!("http://127.0.0.1:{}/tasks", first.port))
            .send()
            .await
            .unwrap();
        assert_eq!(tasks.status(), 200);
        let items = client
            .get(format!("http://127.0.0.1:{}/items", second.port))
            .send()
            .await
            .unwrap();
        assert_eq!(items.status(), 200);
        let cross = client
            .get(format!("http://127.0.0.1:{}/items", first.port))
            .send()
            .await
            .unwrap();
        assert_eq!(cross.status(), 404);

        first.stop().await;
        second.stop().await;
    }

    #[tokio::test]
    async fn env_vars_resolve_in_paths_and_templates() {
        let mut project = sample_project("p1", "Billing", "billing", "{{version}}/tasks", 4545);
        project.env = vec![MockEnvVar {
            id: "e1".into(),
            enabled: true,
            key: "version".into(),
            value: "v1".into(),
        }];
        project.resources[0].endpoints.list.template =
            r#"{"version":"{{version}}","data":$mockData,"total":$count}"#.into();
        let hub = MockHub::new();
        *hub.store.try_write().unwrap() = crate::mock::store::MockStore {
            projects: vec![project],
        };
        let hub = Arc::new(hub);
        let handle = serve(hub, "p1").await;
        let client = reqwest::Client::new();
        let listed = client
            .get(format!("http://127.0.0.1:{}/v1/tasks", handle.port))
            .send()
            .await
            .unwrap();
        assert_eq!(listed.status(), 200);
        let body: serde_json::Value = listed.json().await.unwrap();
        assert_eq!(body["version"], "v1");
        assert_eq!(body["total"], 0);
        handle.stop().await;
    }

    #[tokio::test]
    async fn bind_all_interfaces() {
        let hub = sample_hub();
        let handle = bind_and_serve(hub, "p1".into(), "0.0.0.0".into(), 0)
            .await
            .expect("bind");
        let client = reqwest::Client::new();
        let health = client
            .get(format!("http://127.0.0.1:{}/__foxman/health", handle.port))
            .send()
            .await
            .unwrap();
        assert_eq!(health.status(), 200);
        handle.stop().await;
    }
}
