// Sistem tepsisi menüsü. Rust'ın yapamayacağı işler "tray" olayıyla ön yüze iletilir.
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter};

use crate::overlay;

pub fn build(app: &AppHandle) -> tauri::Result<()> {
    let toggle = MenuItem::with_id(app, "toggle", "Göster / Gizle", true, None::<&str>)?;
    // Ses durumu ön yüzde saklanıyor; menü sadece "değiştir" der
    let sound = MenuItem::with_id(app, "sound", "Sesi aç / kapat", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Çıkış", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&toggle, &sound, &quit])?;

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("PixelSquire")
        .menu(&menu)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "toggle" => overlay::toggle_user_hidden(app),
            "quit" => app.exit(0),
            other => {
                let _ = app.emit("tray", other);
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}
