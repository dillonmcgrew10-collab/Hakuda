# EMBER DESKTOP

The Windows companion of EMBER, a music player firmware for the iPod nano (3rd generation).

- Installs EMBER, checks every file, and can go back a version
- Keeps a music library, converts songs to MP3, edits names and covers
- Copies music to the iPod, and confirms it in EMBER's own song list
- Finds new EMBER versions in Downloads by itself
- Music inbox, and free music from the Internet Archive
- Updates itself, with signed updates only

**State: early.** It runs on a real Windows PC, and passes its tests with a simulated iPod. Copying to a real one has not been confirmed yet, so there is no download here so far.

| | |
|---|---|
| Using, building | [EMBER_DESKTOP_README](docs/EMBER_DESKTOP_README.md) |
| How it is built up | [EMBER_DESKTOP_ARCHITECTURE](docs/EMBER_DESKTOP_ARCHITECTURE.md) |
| Which iPods | [EMBER_DESKTOP_DEVICE_SUPPORT](docs/EMBER_DESKTOP_DEVICE_SUPPORT.md) |
| State and tests | [EMBER_DESKTOP_PROGRESS](docs/EMBER_DESKTOP_PROGRESS.md) |

Built with Tauri, React and Rust. Some tests need the parts listed in [resources](src-tauri/resources/README.md).

## Licence
GNU General Public License, version 2 or later: [COPYING](COPYING). Typefaces: SIL Open Font License. iPod is a trademark of Apple Inc. EMBER is not made, supported or approved by Apple.
