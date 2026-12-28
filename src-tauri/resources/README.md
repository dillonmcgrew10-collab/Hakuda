# Not in this repository

The installer also contains the parts below. They are left out of the source because they are finished programs.

| Folder | What goes in it | From |
|---|---|---|
| `firmware/` | EMBER packages and `packages.json` | `python3 tools/add-ember.py EMBER-<version>.zip`, then `python3 tools/own-tool.py` |
| `dfu/` | `mks5lboot.exe`, `check.dfu`, `boot.dfu`, `install.dfu`, `remove.dfu` | `mks5lboot.exe` from `mks5lboot-Source.zip` on the releases page, the rest from the folder `tools` in an EMBER package. Their checksums are in `core/src/dfu.rs` |
| `ffmpeg/` | `ffmpeg.exe` 7.1.1, small | `tools/ffmpeg/build-ffmpeg.sh`, with `FFmpeg-Source.zip` from the releases page |

EMBER itself has a source package of its own, which belongs next to every EMBER package. The releases page has the source of every EMBER version inside the installer. `EMBER-DESKTOP-1.8.1-Source.zip` there holds this source with `firmware/` and `dfu/` filled.

The tests also need `ember-4.3.2.zip` and `ember-4.5.zip` in `core/tests/resources/firmware/`. EMBER 4.3.2 is not published.
