# Pandemonium for phones

A small client of [Pandemonium](https://github.com/JoakimCarlsson/pandemonium)
for when you are away from the desktop.
It lists the sessions with those waiting for you first, shows a conversation as
it is written, answers questions and permission requests, sends prompts, stops a
turn and shows what an agent changed.
Hold a session in the list to mark it as unread, archive it or delete it. The
unread marks are kept on the phone and are not shared with the desktop.

**New workspace** adds a folder of the computer, or clones a repository first,
from the GitHub account and organizations `gh` is signed in to there or from any
Git address.

A workspace that holds several repositories, or a repository with submodules,
lists each of them with its sessions. Press one to start a session in it.

The **⋯** beside a workspace removes it from the list, here and on the desktop.
Its files and sessions stay on the computer, and show again when it is added
again.

The **+** under a prompt adds photos and screenshots, from the camera or from
those on the phone. On Android, pictures can also be shared with Pandemonium
from any other app, and go into the prompt you pick. They are sent as JPEG, at
most 2000 pixels on the longest side.

**History** lists every session the computer keeps, archived ones included, and
searches their titles and conversations. A prompt opens an archived session
again. One whose worktree was removed when it was archived can only be read.

It is an [Expo](https://docs.expo.dev) app in TypeScript, for Android and iOS.
It speaks
[Pandemonium's server protocol](https://github.com/JoakimCarlsson/pandemonium/blob/main/docs/protocol.md)
and runs no agent itself.

## Installing

Each [release](https://github.com/JoakimCarlsson/pandemonium-mobile/releases)
has the Android app as an APK. To be offered new ones on the phone, add
`https://github.com/JoakimCarlsson/pandemonium-mobile` to
[Obtainium](https://github.com/ImranR98/Obtainium).

An app built on your own machine or by a pull request is signed with another
key. Uninstall it before installing a release, and pair the phone again.

The app and Pandemonium have versions of their own and need not be updated
together. When the computer's Pandemonium is too old for something, the app says
so.

## Connecting

On the computer, open Pandemonium's Settings, then Phones, and press **Pair a
Phone**. In the app, press **Scan code**. Each phone gets a token of its own,
kept in its keychain, and is removed from the same page.

Pairing opens a port for phones on the computer, 6868 unless that is taken, on
every network it is on. On the same Wi-Fi, or over Tailscale when both machines
are on it, the phone connects straight to that port. A firewall on the computer
must let the port through. This connection is not encrypted by itself, so use it
only on a network you trust. A paired phone can run commands on the computer
through its agents.

The app shows the workspaces, chats and sessions of the Pandemonium whose code was
scanned. Installs beside each other, such as a preview, keep their own.

**Type an address instead** connects to a server started by hand with
`pandemonium-server --listen ADDRESS --token TOKEN`, or to one behind an
`https://` address.

### From another network

Away from home, such as on mobile data, the Android app connects over the
internet, encrypted between the phone and the computer and with no port to
forward. A relay helps the two find each other. They then connect straight to
each other when their networks allow it, and through the relay, which cannot
read what it carries, when they do not. Press the computer's name in the app to
see which it is. The computer has to be on, with its server running.

This takes a relay of your own, since none is built in:
[packaging/relay](https://github.com/JoakimCarlsson/pandemonium/blob/main/packaging/relay/README.md)
is one, ready to start on a small server. Set it on the computer under Settings,
Phones, **From other networks**. Paired phones learn of it when they next connect
at home, so they are not paired again. Tailscale works without a relay.
[The protocol](https://github.com/JoakimCarlsson/pandemonium/blob/main/docs/protocol.md#phones-on-other-networks)
says how it works.

## Building

You need Node 22.18 or newer, and the Android SDK or Xcode. The app has native
code of its own, so it runs as a development build and not in Expo Go.

The Android build also compiles the Rust crate in `modules/reach/rust`, which
takes Rust, the NDK and the targets of the phones it is for:

```sh
rustup target add aarch64-linux-android   # x86_64-linux-android for an emulator
```

```sh
npm ci
npm run android   # build, install and start the app; `npm run ios` on a Mac
npm start         # only the bundler, for a build installed before
make fmt
make lint         # formatting, eslint, types and clippy
npm test
```

`android/` and `ios/` are generated from `app.json` and `app.config.ts`, which
takes the version from `package.json`. They are not kept in git. After changing
the version or either file, run `npx expo prebuild` again.

An Android emulator reaches a server on the machine it runs on at
`10.0.2.2:6868`.

### Against a real server

Two checks run the app's own code against Pandemonium. CI runs the first against
the newest released server, and both against the server on `main`:

```sh
PANDEMONIUM_SERVER=/path/to/pandemonium-server npm run test:server
cd modules/reach/check && cargo test --target-dir ../../../build
```

The first starts the server in a folder of its own, connects, asks what the app
asks, and pairs. The second sends bytes through a relay to the door of the
server, and needs the `pandemonium` repository checked out beside this one.

## Releasing

Set the version with `npm version --no-git-tag-version 0.2.0`, commit it, then
push a tag of the same name, such as `0.2.0`. The release workflow builds the
APK, gives it the workflow's run number as its version code, so that each build
is newer than the last, signs it with the key in the repository's secrets, and
publishes it. A tag with a `-` in it is published as a pre-release.

- `ANDROID_KEYSTORE`: the PKCS #12 keystore, in base64.
- `ANDROID_KEYSTORE_PASSWORD`: its password.

Keep a copy of both outside GitHub, which does not give secrets back. Phones
refuse an update signed with any other key.

CI builds the app too, and keeps the APK with the run, signed with the public
debug key.

## Layout

- `src/wire`: the protocol's types, reading an address, and the connection,
  which is dialled again when it drops. Nothing here knows of React.
- `src/session`: the sessions and conversations made from the server's events.
  `conversation.ts` takes in events, `workbench.ts` holds a server's sessions
  and asks for missed events after a reconnect, and `agents.ts` reads what an
  agent can be set to and the accounts it runs as.
- `src/components` and `src/app`: what is drawn, and the screens by their route.
  From 680 points across, as on an unfolded phone, the sessions stand beside the
  conversation (`src/layout.ts`).
- `modules/reach` and `src/reach.ts`: the way to a computer on another network,
  and word of the phone changing networks. `rust` connects, over iroh, and is
  called from Kotlin on Android. The computer's end is `crates/pm-reach` in the
  `pandemonium` repository.

`src/wire/types.ts` is written by hand and holds only what the app uses.

### Older servers

The server says which revision of the protocol it is at, and one that predates
the number is at 0. When the app starts to use a request that came with a later
revision, add it to `SINCE` in `src/wire/types.ts` and raise `REVISION`. The app
then refuses the request on an older server at once and asks for Pandemonium to
be updated.

## Not built yet

Notifications while the app is closed, connecting from another network and
sharing pictures with the app on iOS, adding an account, attaching files other
than pictures, and merging.
