# AGENTS.md

- The app is a client of `pandemonium-server`, which lives in the
  [pandemonium](https://github.com/JoakimCarlsson/pandemonium) repository. Its
  `docs/protocol.md` is the contract. Change the server first when the app needs
  something new from it.
- The app must work with servers older and newer than itself. Read
  [Older servers](README.md#older-servers) before using a new request, and treat
  a field an older server leaves out as optional in `src/wire/types.ts`.
- Document every function, type and constant with TSDoc, `///` or KDoc. Put
  explanations in names and documentation; keep function bodies code only.
- Put build output in the git-ignored `build/` directory.
- Run `make fmt`, `make lint` and `npm test` after a change, and
  `npm run test:server` after one in `src/wire`. Look at a changed screen on an
  emulator or a phone.
- Use [README.md](README.md) for building, releasing and the layout.
