mod http;
mod mock;
mod ws;

use std::sync::Arc;

use http::HttpHub;
use mock::MockHub;
use tauri::Manager;
use ws::WsHub;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(Arc::new(HttpHub::default()))
        .manage(Arc::new(WsHub::default()))
        .manage(Arc::new(MockHub::new()))
        .setup(|app| {
            let hub = app.state::<Arc<MockHub>>().inner().clone();
            let handle = app.handle().clone();
            tauri::async_runtime::block_on(async move { hub.init_from_app(&handle).await })
                .map_err(|err| -> Box<dyn std::error::Error> { err.into() })?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            http::http_request,
            http::http_cancel,
            ws::ws_connect,
            ws::ws_send,
            ws::ws_ping,
            ws::ws_disconnect,
            mock::server_start,
            mock::server_stop,
            mock::server_status,
            mock::server_prefs_load,
            mock::server_prefs_save,
            mock::mock_get_store,
            mock::mock_replace_store,
            mock::mock_logs,
            mock::mock_clear_logs
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
