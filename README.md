# EMBER DESKTOP

The Windows companion of EMBER, a music player firmware for the iPod nano (3rd generation).

- Leads through the first install of EMBER in five steps, checks every file, and can go back a version
- Keeps a music library, converts songs to MP3, edits names and covers
- Plays your music: playlists, queue, loved songs, equalizer, a large player
- Copies music and playlists to the iPod, and takes over playlists changed on the iPod
- Sumi, a cat-eared companion who listens along, rates songs and suggests some. She can be sent away
- Finds new EMBER versions in Downloads by itself
- Music inbox, and free music from the Internet Archive
- Updates itself, with signed updates only

**Download:** `EMBER-DESKTOP-Setup.exe` on the [releases page](https://github.com/dillonmcgrew10-collab/Hakuda/releases/latest). Windows 10 or 11, 64-bit. Windows warns about an unknown publisher, because the installer is not signed with a paid certificate.

**State: early.** Version 1.7.1 runs on a real Windows PC. An earlier version installed EMBER on a real iPod and copied songs to it. Version 1.8.1 was tested on Linux with a simulated iPod. Not confirmed on a real iPod yet: playlists, the last steps of the first install, and the program that sends the chip check, which is built anew. Copy your music to the computer first, and do not use it on an iPod you cannot afford to lose.

| | |
|---|---|
| Using, building | [EMBER_DESKTOP_README](docs/EMBER_DESKTOP_README.md) |
| How it is built up | [EMBER_DESKTOP_ARCHITECTURE](docs/EMBER_DESKTOP_ARCHITECTURE.md) |
| Which iPods | [EMBER_DESKTOP_DEVICE_SUPPORT](docs/EMBER_DESKTOP_DEVICE_SUPPORT.md) |
| Sumi, the companion | [EMBER_SUMI](docs/EMBER_SUMI.md) |
| Movement, and how Sumi is drawn | [EMBER_DESKTOP_VISUAL_OVERHAUL](docs/EMBER_DESKTOP_VISUAL_OVERHAUL.md) |
| The music player | [EMBER_MUSIC_EXPERIENCE_REPORT](docs/EMBER_MUSIC_EXPERIENCE_REPORT.md) |
| State and tests | [EMBER_DESKTOP_PROGRESS](docs/EMBER_DESKTOP_PROGRESS.md) |

Built with Tauri, React and Rust. Some tests need the parts listed in [resources](src-tauri/resources/README.md).

## Licence
GNU General Public License, version 2 or later: [COPYING](COPYING). Typefaces: SIL Open Font License. iPod is a trademark of Apple Inc. EMBER is not made, supported or approved by Apple.
