# Not in this repository

The installer also contains the parts below. They are left out of the source because they are finished programs.

| Folder | What goes in it | From |
|---|---|---|
| `firmware/` | EMBER packages and `packages.json` | `python3 tools/add-ember.py EMBER-<version>.zip` |
| `dfu/` | `mks5lboot.exe`, `check.dfu`, `boot.dfu`, `install.dfu`, `remove.dfu` | The folder `tools` in an EMBER package. Their checksums are in `core/src/dfu.rs` |
| `ffmpeg/` | `ffmpeg.exe` 7.1 | https://www.gyan.dev/ffmpeg/builds/ |

EMBER itself has a source package of its own, which belongs next to every EMBER package.
