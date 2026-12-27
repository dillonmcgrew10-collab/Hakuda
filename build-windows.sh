#!/bin/sh
# Builds the Windows version on Linux. Needs: rust with its library source, mingw-w64, nsis, node.
# On Windows itself use: npm install && npx tauri build --no-bundle, then makensis installer.nsi
set -e
cd "$(dirname "$0")"
npm run build
T=x86_64-pc-windows-gnu
export RUSTC_BOOTSTRAP=1 CARGO_TARGET_DIR=target-win
cargo build --release -Zbuild-std=std,panic_unwind,panic_abort --target $T -p ember-desktop --features custom-protocol
mkdir -p out/app
cp target-win/$T/release/ember-desktop.exe "out/app/EMBER DESKTOP.exe"
find target-win/$T/release -name WebView2Loader.dll -path '*x64*' | head -1 | xargs -I{} cp {} out/app/
rm -rf out/app/resources && cp -r src-tauri/resources out/app/resources

makensis -V2 installer.nsi
