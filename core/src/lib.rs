//! EMBER DESKTOP's engine. No user interface in here: everything can be tested by itself.
pub mod activity; pub mod audio; pub mod db; pub mod device; pub mod dfu; pub mod engine; pub mod files; pub mod firmware; pub mod free; pub mod inbox;
pub mod index; pub mod library; pub mod link; pub mod listen; pub mod lists; pub mod log; pub mod music; pub mod names; pub mod profiles; pub mod queue; pub mod settings; pub mod sync; pub mod update;
pub type Res<T> = Result<T, String>;
/// Turns an error into a sentence the owner can act on, and keeps the technical part.
pub trait Say<T> { fn say(self, what: &str) -> Res<T>; }
impl<T, E: std::fmt::Display> Say<T> for Result<T, E> { fn say(self, what: &str) -> Res<T> { self.map_err(|e| format!("{what} ({e})")) } }
