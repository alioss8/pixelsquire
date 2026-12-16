// Şeffaf katman penceresi: çalışma alanını kaplar, imleç tıklanabilir bir bölgede değilken
// tıklamaları arkadaki pencereye geçirir.
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewWindow};

const POLL: Duration = Duration::from_millis(30);

#[derive(Debug, Clone, Copy, Deserialize)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

#[derive(Clone, Serialize)]
struct Cursor {
    x: f64,
    y: f64,
}

#[derive(Default)]
pub struct Overlay {
    rects: Mutex<Vec<Rect>>,
    drag_lock: AtomicBool,
    user_hidden: AtomicBool,
    fullscreen: AtomicBool,
}

pub fn hit(rects: &[Rect], x: f64, y: f64) -> bool {
    rects
        .iter()
        .any(|r| x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)
}

#[tauri::command]
pub fn set_hit_rects(overlay: State<'_, Overlay>, rects: Vec<Rect>) {
    *overlay.rects.lock().unwrap() = rects;
}

#[tauri::command]
pub fn set_drag_lock(overlay: State<'_, Overlay>, locked: bool) {
    overlay.drag_lock.store(locked, Ordering::Relaxed);
}

// Birincil ekranın çalışma alanını (görev çubuğu hariç) kapla
pub fn fit_to_work_area(win: &WebviewWindow) -> tauri::Result<()> {
    let Some(monitor) = win.primary_monitor()? else {
        return Ok(());
    };
    let area = monitor.work_area();
    let mut height = area.size.height;
    // Görev çubuğu otomatik gizleniyorsa alan tüm ekrandır; 1 px kısa tutuyoruz ki
    // Windows bizi "tam ekran uygulama" saymasın.
    if area.size == *monitor.size() {
        height = height.saturating_sub(1);
    }
    win.set_position(PhysicalPosition::new(area.position.x, area.position.y))?;
    win.set_size(PhysicalSize::new(area.size.width, height))?;
    Ok(())
}

pub fn toggle_user_hidden(app: &AppHandle) {
    let overlay = app.state::<Overlay>();
    let hidden = !overlay.user_hidden.load(Ordering::Relaxed);
    overlay.user_hidden.store(hidden, Ordering::Relaxed);
    apply_visibility(app);
}

pub fn apply_visibility(app: &AppHandle) {
    let Some(win) = app.get_webview_window("main") else {
        return;
    };
    let overlay = app.state::<Overlay>();
    let hidden = overlay.user_hidden.load(Ordering::Relaxed) || overlay.fullscreen.load(Ordering::Relaxed);
    let _ = if hidden {
        win.hide()
    } else {
        win.show()
    };
}

// İmleç konumunu yoklayan iş parçacığı: tıklama geçirgenliğini açıp kapatır, konumu ön yüze bildirir.
pub fn spawn_cursor_watcher(app: AppHandle) {
    thread::spawn(move || {
        let mut ignoring: Option<bool> = None;
        let mut last = (f64::MIN, f64::MIN);
        loop {
            thread::sleep(POLL);
            let Some(win) = app.get_webview_window("main") else {
                continue;
            };
            let (Ok(cursor), Ok(origin), Ok(scale)) =
                (app.cursor_position(), win.inner_position(), win.scale_factor())
            else {
                continue;
            };
            let x = (cursor.x - origin.x as f64) / scale;
            let y = (cursor.y - origin.y as f64) / scale;

            let overlay = app.state::<Overlay>();
            let inside = overlay.drag_lock.load(Ordering::Relaxed) || hit(&overlay.rects.lock().unwrap(), x, y);
            if ignoring != Some(!inside) && win.set_ignore_cursor_events(!inside).is_ok() {
                ignoring = Some(!inside);
            }
            if (x - last.0).abs() >= 1.0 || (y - last.1).abs() >= 1.0 {
                last = (x, y);
                let _ = win.emit("cursor", Cursor { x, y });
            }
        }
    });
}

// Tam ekran uygulama / oyun / sunum varsa saklan (5 sn'de bir bakılır)
pub fn spawn_fullscreen_watcher(app: AppHandle) {
    thread::spawn(move || loop {
        thread::sleep(Duration::from_secs(5));
        let busy = crate::fullscreen::is_busy();
        if app.state::<Overlay>().fullscreen.swap(busy, Ordering::Relaxed) != busy {
            apply_visibility(&app);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hit_only_inside_rects() {
        let rects = [Rect { x: 10.0, y: 10.0, w: 20.0, h: 20.0 }];
        assert!(hit(&rects, 15.0, 15.0));
        assert!(!hit(&rects, 40.0, 15.0));
        assert!(!hit(&[], 0.0, 0.0));
    }
}
