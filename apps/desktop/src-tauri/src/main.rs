// Windows release derlemesinde konsol penceresi açılmasın
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    pixelsquire_desktop_lib::run()
}
