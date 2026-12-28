# How this 1.2.1 came about

The source of 1.2.1 was lost on 27 December 2026. This was put together again the same day from the complete source of 1.2.0 (with its history), the finished 1.2.1 installer, and the notes in the owner's vault.

| Part | Where from | Sure? |
|---|---|---|
| All program code and screens | Source of 1.2.0 | The screens are the same files (same fingerprints in both programs) and there is no new text in the program but the version. The compiled code is 416 bytes longer, which was not explained: a small change in the Rust code cannot be ruled out |
| Version numbers | Set to 1.2.1 | Yes |
| Licence note, `LGPL-2.1.txt` | Taken out of the installer | Yes, the original files |
| `ffmpeg.exe` | Taken out of the installer | Yes, the original file. Not in git, because it is large |
| Firmware, boot files, fonts, other licences | Source of 1.2.0 | Yes, compared byte for byte with the installer |
| Installer script | Source of 1.2.0 | Its texts are the same in both installers |
| `tools/ffmpeg/build-ffmpeg.sh` | Written again, with the options stored in `ffmpeg.exe` | Tried on Linux for Linux: builds, and converts songs. The Windows build was not tried |
| `docs` | The vault | Newer than the lost ones |

**Still lost:** any test that was new in 1.2.1, the comparison of the two converters with 22 files, and the exact text of the first `build-ffmpeg.sh`.

**Not done:** 1.2.1 was not built again from this source. Do that before publishing, and run the tests.
