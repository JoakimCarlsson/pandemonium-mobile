//! Reaches a server from another network: a [`Way`] from the phone to the server's door, encrypted between the two, straight when their networks allow it and through a relay when they do not.
//!
//! What travels is the plain TCP stream of the server's port for phones, so the same protocol is spoken over it as on the local network. The server's end is `pm-reach` in the `pandemonium` repository.

mod link;
#[cfg(target_os = "android")]
mod native;
mod way;

pub use link::Error;
pub use way::{Route, Way};
