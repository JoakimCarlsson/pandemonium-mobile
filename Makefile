.PHONY: fmt lint

CARGO := CARGO_TARGET_DIR=$(CURDIR)/build cargo
CRATE := --manifest-path modules/reach/rust/Cargo.toml

fmt:
	npm run fmt
	$(CARGO) fmt $(CRATE)

lint:
	npm run lint
	$(CARGO) fmt $(CRATE) --check
	$(CARGO) clippy $(CRATE) --locked --all-targets -- -D warnings
