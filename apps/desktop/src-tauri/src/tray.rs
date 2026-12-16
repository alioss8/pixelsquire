// Sistem tepsisi menüsü. Rust'ın yapamayacağı işler "tray" olayıyla ön yüze iletilir.
use std::sync::atomic::{AtomicBool, Ordering};

use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, State, Wry};

pub struct AuthItem(MenuItem<Wry>);

// Menü yazısı ve olay kimliği oturuma göre değişir
#[tauri::command]
pub fn set_auth_menu(item: State<'_, AuthItem>, logged_in: bool) {
    let _ = item.0.set_text(if logged_in { "Çıkış yap" } else { "Giriş yap" });
    LOGGED_IN.store(logged_in, Ordering::Relaxed);
}

static LOGGED_IN: AtomicBool = AtomicBool::new(false);

use crate::overlay;

pub fn build(app: &AppHandle) -> tauri::Result<()> {
    let toggle = MenuItem::with_id(app, "toggle", "Göster / Gizle", true, None::<&str>)?;
    // Ses durumu ön yüzde saklanıyor; menü sadece "değiştir" der
    let sound = MenuItem::with_id(app, "sound", "Sesi aç / kapat", true, None::<&str>)?;
    let auth = MenuItem::with_id(app, "auth", "Giriş yap", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Çıkış", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&toggle, &auth, &sound, &quit])?;

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("PixelSquire")
        .menu(&menu)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "toggle" => overlay::toggle_user_hidden(app),
            "quit" => app.exit(0),
            "auth" => {
                let action = if LOGGED_IN.load(Ordering::Relaxed) { "logout" } else { "login" };
                let _ = app.emit("tray", action);
            }
            other => {
                let _ = app.emit("tray", other);
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    app.manage(AuthItem(auth));
    Ok(())
}
