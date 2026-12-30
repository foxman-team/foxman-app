use std::collections::HashMap;
use std::sync::Arc;

use futures_util::{SinkExt, StreamExt};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};
use tokio::sync::{mpsc, Mutex};
use tokio_tungstenite::tungstenite::client::IntoClientRequest;
use tokio_tungstenite::tungstenite::http::{HeaderName, HeaderValue};
use tokio_tungstenite::tungstenite::Message;
use url::Url;

use crate::http::HeaderPair;

const EVENT_NAME: &str = "foxman-ws";

#[derive(Default)]
pub struct WsHub {
    sessions: Mutex<HashMap<String, mpsc::UnboundedSender<WsCommand>>>,
}

enum WsCommand {
    Send(String),
    Ping,
    Close,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WsConnectPayload {
    pub id: String,
    pub url: String,
    pub headers: Vec<HeaderPair>,
    pub subprotocols: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WsSendPayload {
    pub id: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WsEventPayload {
    pub id: String,
    pub kind: String,
    pub data: String,
}

pub fn validate_ws_url(raw: &str) -> Result<Url, String> {
    let parsed = Url::parse(raw.trim()).map_err(|_| "Enter a valid WebSocket URL.".to_string())?;
    match parsed.scheme() {
        "ws" | "wss" => Ok(parsed),
        _ => Err("URL must start with ws:// or wss://.".into()),
    }
}

pub fn normalize_subprotocols(values: &[String]) -> Result<Vec<String>, String> {
    let mut protocols = Vec::new();
    for value in values {
        let trimmed = value.trim();
        if trimmed.is_empty() {
            continue;
        }
        if trimmed.contains(',') || trimmed.chars().any(|ch| ch.is_control()) {
            return Err("Enter valid WebSocket subprotocols.".into());
        }
        protocols.push(trimmed.to_string());
    }
    Ok(protocols)
}

fn emit(app: &AppHandle, id: &str, kind: &str, data: impl Into<String>) {
    let _ = app.emit(
        EVENT_NAME,
        WsEventPayload {
            id: id.to_string(),
            kind: kind.to_string(),
            data: data.into(),
        },
    );
}

#[tauri::command]
pub async fn ws_connect(
    app: AppHandle,
    hub: tauri::State<'_, Arc<WsHub>>,
    payload: WsConnectPayload,
) -> Result<(), String> {
    let url = validate_ws_url(&payload.url)?;
    let mut request = url
        .as_str()
        .into_client_request()
        .map_err(|err| err.to_string())?;

    for pair in &payload.headers {
        let name = pair.name.trim();
        if name.is_empty() {
            continue;
        }
        let header_name = HeaderName::from_bytes(name.as_bytes())
            .map_err(|_| format!("Invalid header name: {name}"))?;
        let header_value = HeaderValue::from_str(pair.value.trim())
            .map_err(|_| format!("Invalid header value for {name}"))?;
        request.headers_mut().append(header_name, header_value);
    }

    let protocols = normalize_subprotocols(payload.subprotocols.as_deref().unwrap_or(&[]))?;
    if !protocols.is_empty() {
        let joined = protocols.join(", ");
        let header_value = HeaderValue::from_str(&joined)
            .map_err(|_| "Enter valid WebSocket subprotocols.".to_string())?;
        request
            .headers_mut()
            .insert("Sec-WebSocket-Protocol", header_value);
    }

    let (stream, response) = tokio_tungstenite::connect_async(request)
        .await
        .map_err(|err| err.to_string())?;
    let accepted = response
        .headers()
        .get("Sec-WebSocket-Protocol")
        .and_then(|value| value.to_str().ok())
        .unwrap_or("")
        .to_string();
    let (mut writer, mut reader) = stream.split();
    let (tx, mut rx) = mpsc::unbounded_channel::<WsCommand>();

    {
        let mut sessions = hub.sessions.lock().await;
        if let Some(existing) = sessions.remove(&payload.id) {
            let _ = existing.send(WsCommand::Close);
        }
        sessions.insert(payload.id.clone(), tx);
    }

    emit(&app, &payload.id, "open", accepted);

    let app_reader = app.clone();
    let hub_reader = Arc::clone(&hub);
    let id_reader = payload.id.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::select! {
                incoming = reader.next() => {
                    match incoming {
                        Some(Ok(Message::Text(text))) => {
                            emit(&app_reader, &id_reader, "message", text.to_string());
                        }
                        Some(Ok(Message::Binary(bytes))) => {
                            emit(
                                &app_reader,
                                &id_reader,
                                "message",
                                format!("[{} binary bytes]", bytes.len()),
                            );
                        }
                        Some(Ok(Message::Ping(payload))) => {
                            emit(
                                &app_reader,
                                &id_reader,
                                "ping",
                                format!("{} bytes", payload.len()),
                            );
                        }
                        Some(Ok(Message::Pong(payload))) => {
                            emit(
                                &app_reader,
                                &id_reader,
                                "pong",
                                format!("{} bytes", payload.len()),
                            );
                        }
                        Some(Ok(Message::Frame(_))) => {}
                        Some(Ok(Message::Close(frame))) => {
                            let reason = frame
                                .map(|item| item.reason.to_string())
                                .unwrap_or_default();
                            emit(&app_reader, &id_reader, "close", reason);
                            break;
                        }
                        Some(Err(err)) => {
                            emit(&app_reader, &id_reader, "error", err.to_string());
                            break;
                        }
                        None => {
                            emit(&app_reader, &id_reader, "close", "");
                            break;
                        }
                    }
                }
                command = rx.recv() => {
                    match command {
                        Some(WsCommand::Send(message)) => {
                            if let Err(err) = writer.send(Message::Text(message.into())).await {
                                emit(&app_reader, &id_reader, "error", err.to_string());
                                break;
                            }
                        }
                        Some(WsCommand::Ping) => {
                            if let Err(err) = writer.send(Message::Ping(Vec::new().into())).await {
                                emit(&app_reader, &id_reader, "error", err.to_string());
                                break;
                            }
                            emit(&app_reader, &id_reader, "ping", "sent");
                        }
                        Some(WsCommand::Close) | None => {
                            let _ = writer.close().await;
                            emit(&app_reader, &id_reader, "close", "");
                            break;
                        }
                    }
                }
            }
        }

        hub_reader.sessions.lock().await.remove(&id_reader);
    });

    Ok(())
}

#[tauri::command]
pub async fn ws_send(
    hub: tauri::State<'_, Arc<WsHub>>,
    payload: WsSendPayload,
) -> Result<(), String> {
    let sessions = hub.sessions.lock().await;
    let sender = sessions
        .get(&payload.id)
        .ok_or_else(|| "Not connected.".to_string())?;
    sender
        .send(WsCommand::Send(payload.message))
        .map_err(|_| "Not connected.".to_string())
}

#[tauri::command]
pub async fn ws_ping(
    hub: tauri::State<'_, Arc<WsHub>>,
    id: String,
) -> Result<(), String> {
    let sessions = hub.sessions.lock().await;
    let sender = sessions
        .get(&id)
        .ok_or_else(|| "Not connected.".to_string())?;
    sender
        .send(WsCommand::Ping)
        .map_err(|_| "Not connected.".to_string())
}

#[tauri::command]
pub async fn ws_disconnect(
    hub: tauri::State<'_, Arc<WsHub>>,
    id: String,
) -> Result<(), String> {
    let mut sessions = hub.sessions.lock().await;
    if let Some(sender) = sessions.remove(&id) {
        let _ = sender.send(WsCommand::Close);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{normalize_subprotocols, validate_ws_url};

    #[test]
    fn accepts_ws_urls() {
        assert!(validate_ws_url("wss://echo.example/socket").is_ok());
        assert!(validate_ws_url("ws://localhost:4545/ws").is_ok());
    }

    #[test]
    fn rejects_http_urls() {
        assert!(validate_ws_url("https://example.com").is_err());
    }

    #[test]
    fn accepts_subprotocols() {
        let protocols = normalize_subprotocols(&["chat".into(), " json ".into()]).unwrap();
        assert_eq!(protocols, vec!["chat".to_string(), "json".to_string()]);
    }

    #[test]
    fn rejects_invalid_subprotocols() {
        assert!(normalize_subprotocols(&["bad,proto".into()]).is_err());
    }
}
