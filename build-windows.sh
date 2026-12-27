#!/bin/sh
# Builds the Windows version on Linux. Needs: rust with its library source, mingw-w64, nsis, node.
# On Windows itself use: npm install && npx tauri build --no-bundle, then makensis installer.nsi
set -e
cd "$(dirname "$0")"
grep -qE "^[0-9a-f]{64}" core/update.pub || [ -n "$TRIAL" ] || { echo "core/update.pub has no key: the app could never be updated. Set TRIAL=1 for a build nobody gets."; exit 1; }
npm run build
T=x86_64-pc-windows-gnu
export RUSTC_BOOTSTRAP=1 CARGO_TARGET_DIR=target-win
cargo build --release -Zbuild-std=std,panic_unwind,panic_abort --target $T -p ember-desktop --features custom-protocol
cargo build --release -Zbuild-std=std,panic_unwind,panic_abort --target $T -p ember-signing
mkdir -p out/app
cp target-win/$T/release/ember-release.exe "out/EMBER RELEASE.exe"
cp target-win/$T/release/ember-desktop.exe "out/app/EMBER DESKTOP.exe"
find target-win/$T/release -name WebView2Loader.dll -path '*x64*' | head -1 | xargs -I{} cp {} out/app/
rm -rf out/app/resources && cp -r src-tauri/resources out/app/resources

V=$(sed -n 's/^version = "\(.*\)"/\1/p' src-tauri/Cargo.toml | head -1)
makensis -V2 -DV=$V installer.nsi
