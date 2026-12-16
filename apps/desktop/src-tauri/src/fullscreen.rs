// Tam ekran / D3D oyun / sunum modu algılama. Windows dışında no-op.
#[cfg(windows)]
pub fn is_busy() -> bool {
    use windows::Win32::UI::Shell::{
        SHQueryUserNotificationState, QUNS_BUSY, QUNS_PRESENTATION_MODE, QUNS_RUNNING_D3D_FULL_SCREEN,
    };
    matches!(
        unsafe { SHQueryUserNotificationState() },
        Ok(state) if state == QUNS_BUSY || state == QUNS_RUNNING_D3D_FULL_SCREEN || state == QUNS_PRESENTATION_MODE
    )
}

#[cfg(not(windows))]
pub fn is_busy() -> bool {
    false
}
