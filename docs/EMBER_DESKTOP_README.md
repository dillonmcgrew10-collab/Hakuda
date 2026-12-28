# EMBER DESKTOP

The desktop companion of EMBER: installs the firmware, keeps your music, copies it to the iPod and checks that it arrived. For Windows 10 and 11, 64-bit.

## Install
1. Run `EMBER-DESKTOP-Setup.exe`. No administrator rights are needed.
2. Windows may say it does not know the publisher, because the installer is not signed. Choose *More info*, then *Run anyway*.
3. It needs the Microsoft Edge WebView2 Runtime. Windows 11 has it, and so does an up-to-date Windows 10. The installer tells you if it is missing.

FFmpeg, EMBER 4.9 and 4.5, and the boot loader tools are included.

## The first install
*Install EMBER* leads through five steps and keeps the place when it is closed. Nothing is copied before the chip was checked, and nothing is written for good before EMBER ran once.

## Use
| To do this | Go to |
|---|---|
| Make the iPod show up | On the iPod: Settings, USB cable, *Copy music* (EMBER 4.3 or later), or disk mode |
| Install or update EMBER | Install EMBER |
| Go back one version | Install EMBER, *Go back* |
| Add songs | Put them in the music inbox, or drop files on the window, or use Add music |
| Find free music | Add music, *Free music* |
| Fix names and covers | Music, *Manage*, *Edit*. Tick several songs to change them together |
| Bring songs and playlists in step | *Sync iPod*, or the same button on the dashboard, which starts at once if the iPod was synced before |
| Put only some music on it | Sync iPod: *Only playlists*, or tick songs one by one |
| Get a song that only the iPod has | Sync iPod, *Bring songs here*, for songs in its playlists |
| Listen | Music. Press the picture of a song. The strip below stays in every section; press it for the large player |
| Make a playlist | Music, Playlists, *New playlist*, or Ctrl N |
| See if EMBER knows the songs | Eject, let EMBER read them, connect again, then My iPod |

**Music.** Home, songs, albums, artists, playlists, loved and recent, with one search for all of them. A playlist has a name, a colour, a picture (five drawn ones or your own) and its own water. Songs can be dragged into another order. A deleted playlist can be brought back from the message that appears, until EMBER DESKTOP is closed. Playlists only name songs, the songs stay where they are. Keys: Space, Left and Right, M, Ctrl F, Ctrl N; the list is in Help. *Player* in Settings: how much the water moves with the music, and fading one song into the next. More: [EMBER_MUSIC_EXPERIENCE_REPORT](EMBER_MUSIC_EXPERIENCE_REPORT.md).

**Playlists on the iPod.** *Sync* keeps them the same on both sides.

| You do this | Then after *Sync* |
|---|---|
| Make, change, rename or delete a playlist here | The same on the iPod |
| Make a playlist on the iPod, add a song to one or take one out | The same here |
| Change it on both sides | Both changes count. The order is the one from here; songs added on the iPod come last |
| Delete a playlist on the iPod | It stays here and is unticked. Tick it to put it back |
| Untick a playlist | It leaves the iPod. It stays here, and its songs stay on the iPod |

*Loved songs* can go over as a playlist too; tick them. Songs are never removed by any of this. A changed playlist file that is taken off the iPod is kept in the backups, folder `Playlists`. *Sync by itself* in Settings does it whenever the iPod is plugged in. EMBER shows 64 playlists and plays the first 2,000 songs of each.

**Music inbox.** The folder `Music\EMBER Inbox`. Songs in it are converted and added within about ten seconds, also from folders inside it. Your files stay there and are not changed. A song you remove from the library does not come back, unless the file changes. The folder can be changed or switched off in Settings.

**Free music.** Songs from the Internet Archive that carry a Creative Commons licence or are in the public domain. Most chart music is not there.

| Label | Means |
|---|---|
| Public domain | You may do anything with it |
| Free to share | Keep, play and pass it on, and name the maker |
| Free for yourself | The same, but not to earn money with |

Press the picture or the name for the exact terms. The licence is what the person who put it on the archive stated. From long releases five songs are shown; *Add all* takes the whole release.

**Links.** For YouTube, the name, channel and picture are read. YouTube does not allow programs to take the sound, so you choose your own file for the song. Direct links to sound files are downloaded after you confirm that you may.

## A new version of EMBER
EMBER DESKTOP does not have to be changed for it.

1. Put the package, for example `EMBER-4.6.zip`, in Downloads. Do not unpack it. Dropping it on the window works too.
2. Within about ten seconds the app says it was found. The dashboard shows *Update to 4.6* when the iPod is connected.
3. Press *Update*. The version it replaces is kept on the iPod, and *Go back* swaps them.

| Label | Means |
|---|---|
| Has run on your iPod | The iPod itself reported it, at the first connection after the restart |
| Confirmed on the iPod | The maker of EMBER said so |
| Not tried yet | Undamaged and made for this iPod, but nobody has reported that it runs |

A version built again under the same number takes the old one's place and has to prove itself again. *Take out* removes a version from the list for good. Looking in Downloads can be switched off in Settings.

## Updates of EMBER DESKTOP
From 1.2 on the app updates itself. Once a day it reads a small list from the project's page on GitHub and shows a strip on the dashboard when something newer is out. *Look now* in Settings does the same at once. Nothing is downloaded or installed before you say so, and the daily look can be switched off. GitHub sees your internet address when the app looks, as with any page you open. Nothing else is sent.

- *Update* downloads the new version, checks it, closes the app and opens the new one. Your music, settings and iPod stay as they are.
- New versions of EMBER in the list are downloaded to Install EMBER. The iPod is not changed until you install them there.
- If an update cannot replace the program, the old version is put back and the app says so.

## Publishing a new version
For the maker only.

1. Raise the version in `core`, `signing`, `src-tauri` (Cargo.toml and tauri.conf.json) and `package.json`, then run `./build-windows.sh`. After adding an EMBER, run `tools/own-tool.py` before it.
2. Put `EMBER-DESKTOP-Setup.exe` and a `release.json` (version, date, short, news, file, and `ember` for new firmware) into a folder `Release` beside `EMBER RELEASE.exe`.
3. Start `EMBER RELEASE.exe`, read what it shows, type YES. It writes `EMBER-DESKTOP.update`.
4. Make a release on GitHub and attach the installer, `EMBER-DESKTOP.update`, any EMBER zip, **and the source of each**, because of the GPL: EMBER DESKTOP, every EMBER inside, FFmpeg and mks5lboot. The licence page in the installer names them.

The first start of `EMBER RELEASE.exe` makes the key. The secret half stays in `EMBER-KEY` in your user folder. Keep a copy on a USB stick: without it nobody can update the app any more, and whoever has it can send updates to everyone.

## Where things are
| What | Where |
|---|---|
| Music library | `Music\EMBER\Artist\Album\Song.mp3` |
| Music inbox | `Music\EMBER Inbox` |
| Settings, catalogue, logs, backups | `%LOCALAPPDATA%\com.ember.desktop` |
| On the iPod | `Music\Artist\Album`, and `.rockbox` for EMBER |

Uninstalling leaves your music, settings and backups.

## Movement and Sumi
From 1.3 on. Sumi sits above the strip that shows the iPod, and from 1.8 on also on your playlists, beside the cover in the large player and wherever else a page has room. She rates songs, suggests some, and remembers what you like: [EMBER_SUMI](EMBER_SUMI.md). Click her and she answers, differently on her head, ears, nose, paws and tail. Stroke her head and she purrs. She only makes a sound when you touch her; It is quiet from 1.6 on, and she keeps still while music plays. *Sumi's voice* in Settings switches it off. The small button beside her sends her to rest, and the drop that stays brings her back. *Simple mode* in Settings switches off all movement and Sumi. If Windows is set to show no animations, EMBER DESKTOP follows that by itself.

## If something goes wrong
| What happens | What to do |
|---|---|
| "No iPod" | *Only charge* is on, or it is not in disk mode. Press *Look again* |
| "A program is still using the iPod" | Close File Explorer windows that show it, then eject again |
| Songs say *Shows after eject* | Eject the iPod so that EMBER reads them, then connect again |
| "An install was cut off" | Install EMBER again **before** restarting the iPod |
| Nothing opens | Install the WebView2 Runtime from Microsoft |
| Anything else | Settings, *Open logs* |

## Build
On Linux (this is how the releases are made): Rust with its library source, `mingw-w64`, `nsis`, Node 22.
```sh
npm install
./build-windows.sh     # out/EMBER-DESKTOP-Setup.exe
```
`ffmpeg.exe` is not in the source zip. `tools/ffmpeg/build-ffmpeg.sh` makes it; put it in `src-tauri/resources/ffmpeg/` first.

On Windows: Rust, the Visual Studio C++ build tools, Node and NSIS. `npm install`, then `npx tauri build --no-bundle`. Copy the exe and `src-tauri\resources` as `build-windows.sh` does, then run `makensis -DV=1.3.0 installer.nsi`. This way has not been tried yet.

## Test
```sh
cargo test -p ember-core --features sim
```
See [EMBER_DESKTOP_PROGRESS](EMBER_DESKTOP_PROGRESS.md) for the other test runs. The feature `sim` makes a folder play the part of an iPod. It is never in a release.

Licences: `src-tauri/resources/licenses`. EMBER DESKTOP is GPL, like EMBER.
