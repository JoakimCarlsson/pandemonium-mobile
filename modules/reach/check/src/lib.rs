//! Checks that the phone's way still leads to the door of the `pandemonium` checkout beside this repository.

#[cfg(test)]
/// The check.
mod tests {
    use std::io::{Read, Write};
    use std::net::{Ipv4Addr, TcpListener, TcpStream};
    use std::time::Duration;

    use iroh_relay::server::{RelayConfig, Server, ServerConfig};
    use pm_reach::Door;
    use reach::Way;

    /// What the phone sends comes out at the port the door leads to, and the answer comes back, when the two know of each other through a relay only.
    #[test]
    fn a_way_leads_to_the_door() {
        let runtime = tokio::runtime::Runtime::new().unwrap();
        let mut config = ServerConfig::default();
        config.relay = Some(RelayConfig::new((Ipv4Addr::LOCALHOST, 0)));
        let relay = runtime.block_on(Server::spawn(config)).unwrap();
        let relay = format!("http://{}/", relay.http_addr().unwrap());

        let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap();
        let port = listener.local_addr().unwrap().port();
        std::thread::spawn(move || {
            let (mut phone, _) = listener.accept().unwrap();
            let mut asked = [0; 4];
            phone.read_exact(&mut asked).unwrap();
            assert_eq!(&asked, b"ping");
            phone.write_all(b"pong").unwrap();
            let _ = phone.read(&mut asked);
        });

        let door = Door::open(&pm_reach::new_secret(), &relay, port, || {}).unwrap();
        let way = Way::open(door.key(), &relay).unwrap();
        let mut stream = TcpStream::connect((Ipv4Addr::LOCALHOST, way.port())).unwrap();
        stream
            .set_read_timeout(Some(Duration::from_secs(20)))
            .unwrap();
        stream.write_all(b"ping").unwrap();
        let mut answer = [0; 4];
        stream.read_exact(&mut answer).unwrap();
        assert_eq!(&answer, b"pong");
        assert!(way.route().is_some());
    }
}
