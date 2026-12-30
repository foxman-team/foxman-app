use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, Instant};

use reqwest::header::{HeaderMap, HeaderName, HeaderValue};
use reqwest::multipart::{Form, Part};
use reqwest::{Client, Method, Url};
use serde::{Deserialize, Serialize};
use tokio::sync::{watch, Mutex};

const MAX_BODY_BYTES: usize = 2 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS: u64 = 30_000;
const MAX_TIMEOUT_MS: u64 = 300_000;

#[derive(Default)]
pub struct HttpHub {
    inflight: Mutex<HashMap<String, watch::Sender<bool>>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpRequestPayload {
    pub id: Option<String>,
    pub method: String,
    pub url: String,
    pub headers: Vec<HeaderPair>,
    pub body: Option<String>,
    pub body_mode: Option<String>,
    pub multipart: Option<Vec<HeaderPair>>,
    pub timeout_ms: Option<u64>,
    pub follow_redirects: Option<bool>,
    pub validate_ssl: Option<bool>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct HeaderPair {
    pub name: String,
    pub value: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HttpResponsePayload {
    pub status: u16,
    pub status_text: String,
    pub headers: Vec<HeaderPair>,
    pub body: String,
    pub duration_ms: u64,
    pub size_bytes: usize,
    pub truncated: bool,
}

pub fn validate_http_url(raw: &str) -> Result<Url, String> {
    let parsed = Url::parse(raw.trim()).map_err(|_| "Enter a valid URL.".to_string())?;
    match parsed.scheme() {
        "http" | "https" => Ok(parsed),
        _ => Err("URL must start with http:// or https://.".into()),
    }
}

pub fn validate_timeout_ms(timeout_ms: Option<u64>) -> Result<u64, String> {
    let value = timeout_ms.unwrap_or(DEFAULT_TIMEOUT_MS);
    if value == 0 || value > MAX_TIMEOUT_MS {
        return Err("Timeout must be between 1 and 300000 ms.".into());
    }
    Ok(value)
}

fn parse_method(raw: &str) -> Result<Method, String> {
    Method::from_bytes(raw.trim().to_uppercase().as_bytes())
        .map_err(|_| format!("Unsupported method: {raw}"))
}

fn build_headers(pairs: &[HeaderPair]) -> Result<HeaderMap, String> {
    let mut headers = HeaderMap::new();
    for pair in pairs {
        let name = pair.name.trim();
        if name.is_empty() {
            continue;
        }
        let header_name = HeaderName::from_bytes(name.as_bytes())
            .map_err(|_| format!("Invalid header name: {name}"))?;
        let header_value = HeaderValue::from_str(pair.value.trim())
            .map_err(|_| format!("Invalid header value for {name}"))?;
        headers.append(header_name, header_value);
    }
    Ok(headers)
}

fn build_multipart(parts: &[HeaderPair]) -> Result<Form, String> {
    let mut form = Form::new();
    for part in parts {
        let name = part.name.trim();
        if name.is_empty() {
            continue;
        }
        form = form.part(name.to_string(), Part::text(part.value.clone()));
    }
    Ok(form)
}

#[tauri::command]
pub async fn http_cancel(
    hub: tauri::State<'_, Arc<HttpHub>>,
    id: String,
) -> Result<(), String> {
    let mut inflight = hub.inflight.lock().await;
    if let Some(sender) = inflight.remove(&id) {
        let _ = sender.send(true);
    }
    Ok(())
}

#[tauri::command]
pub async fn http_request(
    hub: tauri::State<'_, Arc<HttpHub>>,
    payload: HttpRequestPayload,
) -> Result<HttpResponsePayload, String> {
    let url = validate_http_url(&payload.url)?;
    let method = parse_method(&payload.method)?;
    let mut headers = build_headers(&payload.headers)?;
    let timeout = Duration::from_millis(validate_timeout_ms(payload.timeout_ms)?);
    let follow_redirects = payload.follow_redirects.unwrap_or(true);
    let validate_ssl = payload.validate_ssl.unwrap_or(true);
    let body_mode = payload
        .body_mode
        .clone()
        .unwrap_or_else(|| "text".to_string());

    if body_mode == "multipart" || body_mode == "form" {
        headers.remove(reqwest::header::CONTENT_TYPE);
    }

    let client = Client::builder()
        .timeout(timeout)
        .redirect(if follow_redirects {
            reqwest::redirect::Policy::limited(10)
        } else {
            reqwest::redirect::Policy::none()
        })
        .danger_accept_invalid_certs(!validate_ssl)
        .build()
        .map_err(|err| err.to_string())?;

    let mut request = client.request(method.clone(), url).headers(headers);
    if body_mode == "form" || body_mode == "multipart" {
        if let Some(parts) = payload.multipart.as_ref() {
            request = request.multipart(build_multipart(parts)?);
        }
    } else if let Some(body) = payload.body.filter(|value| !value.is_empty()) {
        request = request.body(body);
    }

    let request_id = payload.id.clone().filter(|value| !value.is_empty());
    let mut cancel_rx = if let Some(id) = request_id.as_ref() {
        let (tx, rx) = watch::channel(false);
        hub.inflight.lock().await.insert(id.clone(), tx);
        Some(rx)
    } else {
        None
    };

    let started = Instant::now();
    let send = request.send();
    let response = if let Some(rx) = cancel_rx.as_mut() {
        tokio::select! {
            result = send => result.map_err(|err| err.to_string())?,
            _ = rx.changed() => {
                if let Some(id) = request_id.as_ref() {
                    hub.inflight.lock().await.remove(id);
                }
                return Err("Request cancelled.".into());
            }
        }
    } else {
        send.await.map_err(|err| err.to_string())?
    };

    let status = response.status();
    let status_text = status
        .canonical_reason()
        .unwrap_or("")
        .to_string();
    let response_headers = response
        .headers()
        .iter()
        .map(|(name, value)| HeaderPair {
            name: name.to_string(),
            value: value.to_str().unwrap_or("").to_string(),
        })
        .collect::<Vec<_>>();

    let bytes = response.bytes().await.map_err(|err| err.to_string())?;
    if let Some(id) = request_id.as_ref() {
        hub.inflight.lock().await.remove(id);
    }
    let size_bytes = bytes.len();
    let truncated = size_bytes > MAX_BODY_BYTES;
    let slice = if truncated {
        &bytes[..MAX_BODY_BYTES]
    } else {
        &bytes
    };
    let body = String::from_utf8_lossy(slice).into_owned();

    Ok(HttpResponsePayload {
        status: status.as_u16(),
        status_text,
        headers: response_headers,
        body,
        duration_ms: started.elapsed().as_millis() as u64,
        size_bytes,
        truncated,
    })
}

#[cfg(test)]
mod tests {
    use super::{validate_http_url, validate_timeout_ms};

    #[test]
    fn accepts_http_urls() {
        assert!(validate_http_url("https://example.com/path").is_ok());
        assert!(validate_http_url("http://localhost:4545/health").is_ok());
    }

    #[test]
    fn rejects_non_http_urls() {
        assert!(validate_http_url("ftp://example.com").is_err());
        assert!(validate_http_url("not a url").is_err());
    }

    #[test]
    fn accepts_timeout_range() {
        assert_eq!(validate_timeout_ms(None).unwrap(), 30_000);
        assert_eq!(validate_timeout_ms(Some(1500)).unwrap(), 1500);
    }

    #[test]
    fn rejects_invalid_timeout() {
        assert!(validate_timeout_ms(Some(0)).is_err());
        assert!(validate_timeout_ms(Some(300_001)).is_err());
    }
}
