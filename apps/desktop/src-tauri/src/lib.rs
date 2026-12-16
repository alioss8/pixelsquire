mod auth;
mod fullscreen;
mod overlay;
mod tray;

use tauri::Manager;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_http::init())
        .manage(overlay::Overlay::default())
        .manage(auth::Loopback::default())
        .invoke_handler(tauri::generate_handler![
            overlay::set_hit_rects,
            overlay::set_drag_lock,
            tray::set_auth_menu,
            auth::oauth_listen,
            auth::oauth_wait,
            auth::token_load,
            auth::token_save,
            auth::token_clear
        ])
        .setup(|app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);

            if let Some(win) = app.get_webview_window("main") {
                overlay::fit_to_work_area(&win)?;
                win.set_ignore_cursor_events(true)?;
                win.show()?;
            }
            tray::build(app.handle())?;
            overlay::spawn_cursor_watcher(app.handle().clone());
            overlay::spawn_fullscreen_watcher(app.handle().clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("PixelSquire başlatılamadı");
}
