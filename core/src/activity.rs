use rusqlite::{params, Connection}; use serde::Serialize;
#[derive(Serialize)] pub struct Activity { id: i64, at: i64, kind: String, text: String, ok: bool }
pub fn add(c: &Connection, kind: &str, text: &str, ok: bool) { crate::info!("{kind}: {text}"); let _ = c.execute("INSERT INTO activity(at,kind,text,ok) VALUES(?,?,?,?)", params![crate::log::now(), kind, text, ok]); let _ = c.execute("DELETE FROM activity WHERE id <= (SELECT MAX(id) FROM activity) - 500", []); }
pub fn list(c: &Connection) -> Vec<Activity> { c.prepare("SELECT id,at,kind,text,ok FROM activity ORDER BY id DESC LIMIT 50").and_then(|mut s| s.query_map([], |r| Ok(Activity { id: r.get(0)?, at: r.get(1)?, kind: r.get(2)?, text: r.get(3)?, ok: r.get(4)? }))?.collect()).unwrap_or_default() }
