// Giriş için iki ince iş: tek kullanımlık loopback dinleyicisi (RFC 8252) ve token saklama (anahtar zinciri).
use std::io::{ErrorKind, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use tauri::State;

const WAIT: Duration = Duration::from_secs(5 * 60);
const SERVICE: &str = "com.pixelsquire.desktop";
const ACCOUNT: &str = "oauth";

#[derive(Default)]
pub struct Loopback(Mutex<Option<TcpListener>>);

#[tauri::command]
pub fn oauth_listen(loopback: State<'_, Loopback>) -> Result<u16, String> {
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    *loopback.0.lock().unwrap() = Some(listener);
    Ok(port)
}

// "GET /callback?code=..&state=.. HTTP/1.1" → "code=..&state=.."
fn callback_query(request_line: &str) -> Option<&str> {
    let mut parts = request_line.split_whitespace();
    if parts.next()? != "GET" {
        return None;
    }
    let (path, query) = parts.next()?.split_once('?')?;
    (path == "/callback").then_some(query)
}

fn respond(stream: &mut TcpStream, status: &str, body: &str) {
    let _ = write!(
        stream,
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
}

fn read_request_line(stream: &mut TcpStream) -> Option<String> {
    stream.set_nonblocking(false).ok()?;
    stream.set_read_timeout(Some(Duration::from_secs(2))).ok()?;
    let mut buf = Vec::new();
    let mut chunk = [0u8; 1024];
    while !buf.windows(2).any(|w| w == b"\r\n") && buf.len() < 16 * 1024 {
        let n = stream.read(&mut chunk).ok()?;
        if n == 0 {
            break;
        }
        buf.extend_from_slice(&chunk[..n]);
    }
    String::from_utf8_lossy(&buf).lines().next().map(str::to_owned)
}

fn wait_for_callback(listener: TcpListener) -> Result<String, String> {
    let deadline = Instant::now() + WAIT;
    while Instant::now() < deadline {
        match listener.accept() {
            Ok((mut stream, _)) => {
                let Some(line) = read_request_line(&mut stream) else {
                    continue;
                };
                if let Some(query) = callback_query(&line) {
                    respond(&mut stream, "200 OK", "<!doctype html><meta charset=utf-8><title>PixelSquire</title><p style=\"font-family:sans-serif\">Giriş tamam, bu sekmeyi kapatabilirsin.</p>");
                    return Ok(query.to_owned());
                }
                respond(&mut stream, "404 Not Found", "");
            }
            Err(e) if e.kind() == ErrorKind::WouldBlock => thread::sleep(Duration::from_millis(100)),
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("giriş zaman aşımına uğradı".into())
}

#[tauri::command]
pub async fn oauth_wait(loopback: State<'_, Loopback>) -> Result<String, String> {
    let listener = loopback.0.lock().unwrap().take().ok_or("dinleyici yok")?;
    tauri::async_runtime::spawn_blocking(move || wait_for_callback(listener))
        .await
        .map_err(|e| e.to_string())?
}

fn entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new(SERVICE, ACCOUNT).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn token_load() -> Result<Option<String>, String> {
    match entry()?.get_password() {
        Ok(v) => Ok(Some(v)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn token_save(value: String) -> Result<(), String> {
    entry()?.set_password(&value).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn token_clear() -> Result<(), String> {
    match entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::TcpStream;

    #[test]
    fn parses_only_callback_get() {
        assert_eq!(callback_query("GET /callback?code=a&state=b HTTP/1.1"), Some("code=a&state=b"));
        assert_eq!(callback_query("GET /favicon.ico HTTP/1.1"), None);
        assert_eq!(callback_query("POST /callback?code=a HTTP/1.1"), None);
        assert_eq!(callback_query("GET /callbackx?code=a HTTP/1.1"), None);
    }

    #[test]
    fn loopback_returns_query_and_thanks_the_browser() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        listener.set_nonblocking(true).unwrap();
        let addr = listener.local_addr().unwrap();
        let client = thread::spawn(move || {
            let mut s = TcpStream::connect(addr).unwrap();
            write!(s, "GET /callback?code=xyz&state=1 HTTP/1.1\r\nHost: x\r\n\r\n").unwrap();
            let mut body = String::new();
            s.read_to_string(&mut body).unwrap();
            body
        });
        assert_eq!(wait_for_callback(listener).unwrap(), "code=xyz&state=1");
        assert!(client.join().unwrap().contains("bu sekmeyi kapatabilirsin"));
    }
}
