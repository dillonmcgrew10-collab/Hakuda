# EMBER DESKTOP: architecture

Tauri 2, React and TypeScript for the window, Rust for everything that touches files or hardware, SQLite for the catalogue. Tauri was chosen over Electron because the hardware work is in Rust anyway and the program stays small.

## Parts
```
core/                engine, no window. Everything here can be tested by itself
  profiles/*.json    what is known about each iPod
  src/device/        finding iPods: windows.rs, sim.rs, and mod.rs that interprets
  src/profiles.rs    supported, experimental, unsupported, unknown
  src/firmware.rs    packages, checks, install, go back
  src/dfu.rs         boot loader, through mks5lboot.exe
  src/index.rs       reads EMBER's own song list, ember.idx
  src/files.rs       copying with read-back
  src/audio.rs       FFmpeg, tags, covers
  src/library.rs     the collection
  src/music.rs       playlists, loved songs, history, the last queue
  src/lists.rs       playlists on the iPod, both ways
  src/listen.rs      measures a song: tempo, energy, bass. Sumi's notes
  src/queue.rs       Music Studio's worker
  src/link.rs        links
  src/inbox.rs       the watched folder
  src/free.rs        free music from the Internet Archive
  src/sync.rs        library to iPod
  src/update.rs      looks for, downloads and starts updates
  src/names.rs       file names; split_name follows EMBER's library.c
  src/engine.rs      ties it together, watches for iPods
signing/             the signed release list, and the tool EMBER RELEASE
src-tauri/           the window's commands, and resources/
src/                 the interface. ui.tsx and style.css are the design system
  live/              movement and Sumi: see EMBER_DESKTOP_VISUAL_OVERHAUL
  music/             player and playlists: see EMBER_MUSIC_EXPERIENCE_REPORT
```
The interface calls commands and gets a value or a plain sentence back. Events go the other way: `devices`, `queue`, `library`, `progress`, `notice`.

## Finding the iPod
- Windows' SetupAPI lists USB devices of Apple (05AC). For each disk, its parents are followed to the USB device, which ties a drive letter to an iPod. A drive with a folder called `iPod_Control` is **not** enough.
- The USB ID gives the model, the capacity gives the support level.
- Right before every action the iPod is looked up again.
- Battery, hardware revision and firmware of the boot chip are not reported over USB. The app says so.

## Firmware
- `rockbox.ipod` starts with a checksum (sum of all bytes plus the model number) and a model code. For the nano 3G: 117 and `nn3g`. Both must match the profile, and the SHA-256 must match the package list.
- Install: back up to the PC, leave a mark, keep the old version as `ember-previous.ipod`, copy decoders, copy EMBER, read everything back, remove the mark. The same steps as the `.bat` installer, with more checks.
- Every file is written under a temporary name and renamed after it was read back.
- "Started on this iPod" comes from what EMBER writes when it connects: `ember-report.txt` from 4.5, `ember-speed.txt` before. After an install the old file is set aside as `ember-report-before.txt`, so it cannot vouch for the new version.
- The boot loader images are those of the iPod-Boot-Kit, checked by SHA-256. "Sent" is never shown as "installed".

## New versions of EMBER
Nothing in the app depends on a version number.

| The app relies on | So a new EMBER must keep |
|---|---|
| `rockbox.ipod` with `codecs/` beside it, anywhere in the zip | That, and a file name that starts with `EMBER` |
| Header with `nn3g` and 117 | The same, as long as it is for the nano 3G |
| The text `Version 4.6  for  %s` in the firmware | The version line on the About screen |
| `SHA256SUMS.txt`, when there is one | Correct checksums. `release.py` writes them |
| `version:` and `battery:` lines in `ember-report.txt` | These two. Other lines may be added |
| `ember.idx`, format 4 | **If the format changes, `core/src/index.rs` has to follow.** Until then the app says it cannot read the list. Copying still works |

The boot loader files are not taken from new packages. The app only sends the proven ones, by checksum.

## Updating itself
- `EMBER-DESKTOP.update`, attached to the newest release on GitHub: one line with an Ed25519 signature, then JSON with version, news, size and SHA-256 of each file. The public keys are in `core/update.pub`, one per line; a second key can be added there before the first is given up.
- The signature is checked before anything in the list is read. An older list never replaces a newer one. A version that is not higher is no offer.
- The download gets its name only after size and SHA-256 matched, and is checked once more right before it is started.
- The installer is started with `/S /UPDATE /D=folder`. It waits up to a minute for the program to close, unpacks beside the old version, swaps, and puts the old one back if anything fails. Then it starts the program.
- "Installed" is only said by the new version, at its first start.
- `build-windows.sh` refuses to build without a key.

## Music
| Kind | Where | Rule |
|---|---|---|
| Your original | Wherever it was | Only read, never changed |
| Library file | `Music\EMBER` | MP3 with ID3v2.3 tags and a plain JPEG cover |
| Copy on the iPod | `Music\...` | Noted per iPod in the table `copies` |

- MP3s are kept as they are; only their tags are written anew. Everything else becomes MP3, 256 kbps unless set otherwise.
- The fingerprint of the sound without tags finds doubles.
- Rockbox decodes JPEG covers, and plain ones more cheaply than progressive ones.

### Inbox
Looked at every three seconds. A file is taken when size and date are the same twice in a row, so nothing half-copied is read. What was finished, also if it failed, is noted in the table `inbox`.

### Free music
- `advancedsearch.php` finds releases in the collection *netlabels*, which is music throughout. The form of the question was tried on the real archive; one with nested brackets was refused, so keep it plain.
- `metadata/<id>` lists the files of a release. Both are public and need no key.
- Only licences at `creativecommons.org` that the app knows. Anything else, and anything the archive marks as private, restricted or for listening only, is not shown.
- Of several files of one song the MP3 is taken. The archive's own waveform pictures are not covers.
- The window sends only the id of a song it was shown. The engine makes the address, stays on `archive.org`, and compares the SHA-1.
- The licence goes into the table `tracks` and into the song (WCOP).
- Another source, such as Jamendo, would be a second file like `free.rs` that fills the same `Song`.

## Synchronizing
EMBER has no database to write to. It walks the folders itself and keeps the result in `.rockbox/ember.idx` (format 4: header, 36 bytes per song, a pool of texts, CRC-32).

1. Songs are copied, flushed, and read back from the storage itself.
2. EMBER reads the storage again when its free space moved by more than 256 KB. After a smaller change the app deletes `ember.idx`, which EMBER then builds again. It holds nothing else.
3. After the eject, EMBER writes its list. At the next connection the app reads that list. Only songs found **there** are shown as recognised.

Apple's own music database is not touched. iPods without EMBER cannot be synchronized.

### Playlists
EMBER keeps each playlist as `/Playlists/<name>.m3u8`, one path to a line, and changes these files itself. `lists.rs` follows its rules (`resolve`, `em_pl_*` in `player.c`): names of at most 46 bytes, 64 files, 2,000 songs.

1. The table `on_ipod` holds what each file said when both sides last met, one line per song: its path and its number in the library.
2. What differs from that on the iPod was done there. It is done to the playlist here, in one step with the note that it was, so that a pulled cable cannot do it twice.
3. The file is then written from the playlist here, only with songs that are on the iPod by now. Songs that only the iPod has keep their place in the file.
4. A file is written under another name, read back, and only then renamed.

A missing file means deleted on the iPod, a missing folder means an iPod set up anew. The first deletes nothing here, the second writes everything again. A file changed by somebody is copied to the backups before it is replaced or removed. `sync::plan` shows all this and changes nothing; `sync::run` copies songs first and playlists last.

**If EMBER ever changes the folder, the ending or the limits, `lists.rs` has to follow.**

## Adding an iPod model
1. Add a file in `core/profiles/` with USB IDs, model code and number, format, sizes with their support level, and limits.
2. Load it in `profiles.rs`.
3. If it installs the same way, that is all. Otherwise add a procedure and name it in `install`.
4. Never mark it *supported* before EMBER has run on that model.

## Design
From the approved look in Design and EMBER_DESIGN_SYSTEM. Letters, symbols and the eye are exported from EMBER's source by `assets-src/*.py`. Sleeves are drawn by the same steps as `cover.c`, so a song has the same sleeve on both, up to EMBER 4.5. EMBER 4.6 draws new ones.

## macOS and Linux
The window and the music parts run on Linux today. Finding and ejecting iPods needs a new file beside `windows.rs`.
