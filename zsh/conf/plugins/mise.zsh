export PATH="$HOME/.local/share/mise/shims:$PATH"

() {
  local rust="${MISE_DATA_DIR:-$HOME/.local/share/mise}/installs/rust/latest"
  [[ -d $rust ]] || return
  export RUSTUP_HOME="$rust" CARGO_HOME="$rust"
}
