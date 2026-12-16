// Çılgın mod: görünür üst düzey pencereler, z-sırasıyla (en üstteki ilk). Windows dışında boş liste.
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

const POLL: Duration = Duration::from_millis(200);

#[derive(Default)]
pub struct Chaos(AtomicBool);

#[tauri::command]
pub fn set_chaos(chaos: State<'_, Chaos>, enabled: bool) {
    chaos.0.store(enabled, Ordering::Relaxed);
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct WinRect {
    pub id: String,
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
    pub active: bool,
}

// Fiziksel ekran koordinatını katman penceresinin mantıksal koordinatına çevir
fn to_local(mut r: WinRect, origin: (f64, f64), scale: f64) -> WinRect {
    r.x = (r.x - origin.0) / scale;
    r.y = (r.y - origin.1) / scale;
    r.w /= scale;
    r.h /= scale;
    r
}

pub fn spawn_watcher(app: AppHandle) {
    thread::spawn(move || {
        let mut last: Vec<WinRect> = Vec::new();
        loop {
            thread::sleep(POLL);
            let Some(win) = app.get_webview_window("main") else {
                continue;
            };
            let enabled = app.state::<Chaos>().0.load(Ordering::Relaxed);
            let list = if enabled && win.is_visible().unwrap_or(false) {
                let (Ok(origin), Ok(scale)) = (win.inner_position(), win.scale_factor()) else {
                    continue;
                };
                let origin = (origin.x as f64, origin.y as f64);
                platform::list().into_iter().map(|r| to_local(r, origin, scale)).collect()
            } else {
                Vec::new()
            };
            // Sadece değişince gönder
            if list != last {
                let _ = win.emit("windows", &list);
                last = list;
            }
        }
    });
}

#[cfg(windows)]
mod platform {
    use super::WinRect;
    use std::ffi::c_void;
    use windows::core::BOOL;
    use windows::Win32::Foundation::{HWND, LPARAM, RECT};
    use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS};
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetClassNameW, GetForegroundWindow, GetWindowLongW, GetWindowTextLengthW,
        GetWindowThreadProcessId, IsIconic, IsWindowVisible, GWL_EXSTYLE, WS_EX_TOOLWINDOW, WS_EX_TRANSPARENT,
    };

    const SHELL_CLASSES: [&str; 4] = ["Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd"];

    unsafe extern "system" fn collect(hwnd: HWND, out: LPARAM) -> BOOL {
        let list = &mut *(out.0 as *mut Vec<WinRect>);
        if let Some(rect) = describe(hwnd) {
            list.push(rect);
        }
        true.into()
    }

    // Platform sayılacak pencere mi? Gizli, küçültülmüş, araç, tıklanamaz, kabuk ve kendi pencerelerimiz hariç.
    unsafe fn describe(hwnd: HWND) -> Option<WinRect> {
        if !IsWindowVisible(hwnd).as_bool() || IsIconic(hwnd).as_bool() || GetWindowTextLengthW(hwnd) == 0 {
            return None;
        }
        let mut pid = 0u32;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        if pid == std::process::id() {
            return None;
        }
        let ex = GetWindowLongW(hwnd, GWL_EXSTYLE) as u32;
        if ex & (WS_EX_TOOLWINDOW.0 | WS_EX_TRANSPARENT.0) != 0 {
            return None;
        }
        let mut class = [0u16; 64];
        let len = GetClassNameW(hwnd, &mut class).max(0) as usize;
        if SHELL_CLASSES.contains(&String::from_utf16_lossy(&class[..len]).as_str()) {
            return None;
        }
        // "Cloaked": başka sanal masaüstündeki ya da askıdaki UWP pencereleri
        let mut cloaked = 0u32;
        let _ = DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, &mut cloaked as *mut _ as *mut c_void, 4);
        if cloaked != 0 {
            return None;
        }
        let mut r = RECT::default();
        DwmGetWindowAttribute(
            hwnd,
            DWMWA_EXTENDED_FRAME_BOUNDS,
            &mut r as *mut _ as *mut c_void,
            std::mem::size_of::<RECT>() as u32,
        )
        .ok()?;
        if r.right <= r.left || r.bottom <= r.top {
            return None;
        }
        Some(WinRect {
            id: format!("{:x}", hwnd.0 as usize),
            x: r.left as f64,
            y: r.top as f64,
            w: (r.right - r.left) as f64,
            h: (r.bottom - r.top) as f64,
            active: hwnd == GetForegroundWindow(),
        })
    }

    // EnumWindows z-sırasıyla (üstten alta) gezer
    pub fn list() -> Vec<WinRect> {
        let mut out: Vec<WinRect> = Vec::new();
        let _ = unsafe { EnumWindows(Some(collect), LPARAM(&mut out as *mut _ as isize)) };
        out
    }
}

#[cfg(not(windows))]
mod platform {
    pub fn list() -> Vec<super::WinRect> {
        Vec::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn converts_to_logical_window_coordinates() {
        let r = WinRect { id: "a".into(), x: 300.0, y: 150.0, w: 600.0, h: 300.0, active: true };
        let local = to_local(r, (0.0, 0.0), 1.5);
        assert_eq!((local.x, local.y, local.w, local.h), (200.0, 100.0, 400.0, 200.0));
    }

    #[test]
    fn listing_real_windows_yields_sane_rects() {
        assert!(platform::list().iter().all(|r| r.w > 0.0 && r.h > 0.0));
    }
}
