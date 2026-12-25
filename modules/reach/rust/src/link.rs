//! What the connection to a server's door is made with.

use std::fmt;
use std::time::Duration;

use iroh::endpoint::{Builder, RecvStream, SendStream, presets};
use iroh::{Endpoint, RelayConfig, RelayMode, RelayUrl};
use percent_encoding::percent_decode_str;
use tokio::io::AsyncWriteExt;
use tokio::net::TcpStream;
use tokio::runtime::Runtime;

/// The name of what is spoken over a connection, which the server's door must give too.
pub(crate) const PROTOCOL: &[u8] = b"pandemonium/phones/1";

/// How long letting go of an endpoint may take before it is cut off.
const PARTING: Duration = Duration::from_secs(1);

/// Why a server could not be reached from another network.
#[derive(Debug)]
pub struct Error(String);

impl Error {
    /// The error saying `reason`.
    pub(crate) fn new(reason: impl fmt::Display) -> Self {
        Self(reason.to_string())
    }
}

impl fmt::Display for Error {
    /// Writes the reason.
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(&self.0)
    }
}

impl std::error::Error for Error {}

/// Reads the address of a relay, as the server writes it, into where the relay is and the password it asks for.
///
/// # Errors
///
/// Fails when `relay` is no address.
fn read_relay(relay: &str) -> Result<RelayConfig, Error> {
    let relay: RelayUrl = relay.parse().map_err(Error::new)?;
    let mut url = (*relay).clone();
    let password = url.password().map(|password| {
        percent_decode_str(password)
            .decode_utf8_lossy()
            .into_owned()
    });
    let _ = url.set_password(None);
    let config = RelayConfig::from(RelayUrl::from(url));
    Ok(match password {
        Some(password) => config.with_auth_token(password),
        None => config,
    })
}

/// Settings for an endpoint that uses `relay`, the address of a relay with its password, and no other service, so that nothing about it is published; and where the relay is.
///
/// # Errors
///
/// Fails when `relay` is no address.
pub(crate) fn endpoint(relay: &str) -> Result<(Builder, RelayUrl), Error> {
    let relay = read_relay(relay)?;
    let url = relay.url.clone();
    let builder = Endpoint::builder(presets::Minimal).relay_mode(RelayMode::Custom(relay.into()));
    Ok((builder, url))
}

/// The threads an endpoint runs on.
///
/// # Errors
///
/// Fails when they cannot be started.
pub(crate) fn runtime() -> Result<Runtime, Error> {
    tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .thread_name("reach")
        .enable_all()
        .build()
        .map_err(Error::new)
}

/// Closes `endpoint`, telling those connected to it, and ends the threads of `runtime`, without waiting for either.
pub(crate) fn part(runtime: Runtime, endpoint: Endpoint) {
    std::thread::spawn(move || {
        runtime.block_on(async {
            let _ = tokio::time::timeout(PARTING, endpoint.close()).await;
        });
        runtime.shutdown_background();
    });
}

/// Copies between `near` and the stream made of `send` and `receive` until either direction ends, which ends both.
pub(crate) async fn join(near: TcpStream, mut send: SendStream, mut receive: RecvStream) {
    let _ = near.set_nodelay(true);
    let (mut read, mut write) = near.into_split();
    tokio::select! {
        _ = tokio::io::copy(&mut read, &mut send) => {}
        _ = tokio::io::copy(&mut receive, &mut write) => {}
    }
    let _ = send.finish();
    let _ = write.shutdown().await;
}
