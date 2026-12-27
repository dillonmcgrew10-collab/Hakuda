# EMBER DESKTOP

The desktop companion of EMBER: installs the firmware, keeps your music, copies it to the iPod and checks that it arrived. For Windows 10 and 11, 64-bit.

## Install
1. Run `EMBER-DESKTOP-Setup.exe`. No administrator rights are needed.
2. Windows may say it does not know the publisher, because the installer is not signed. Choose *More info*, then *Run anyway*.
3. It needs the Microsoft Edge WebView2 Runtime. Windows 11 has it, and so does an up-to-date Windows 10. The installer tells you if it is missing.

FFmpeg, EMBER 4.5 and 4.3.2, and the boot loader tools are included.

## Use
| To do this | Go to |
|---|---|
| Make the iPod show up | On the iPod: Settings, USB cable, *Copy music* (EMBER 4.3 or later), or disk mode |
| Install or update EMBER | Firmware Installer |
| Go back one version | Firmware Installer, *Go back* |
| Add songs | Put them in the music inbox, or drop files on the window, or use Music Studio |
| Find free music | Music Studio, *Free music* |
| Fix names and covers | Music Library, *Edit*. Tick several songs to change them together |
| Copy songs to the iPod | Synchronization |
| See if EMBER knows the songs | Eject, let EMBER read them, connect again, then Device Manager |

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

## Where things are
| What | Where |
|---|---|
| Music library | `Music\EMBER\Artist\Album\Song.mp3` |
| Music inbox | `Music\EMBER Inbox` |
| Settings, catalogue, logs, backups | `%LOCALAPPDATA%\com.ember.desktop` |
| On the iPod | `Music\Artist\Album`, and `.rockbox` for EMBER |

Uninstalling leaves your music, settings and backups.

## If something goes wrong
| What happens | What to do |
|---|---|
| "No iPod" | *Only charge* is on, or it is not in disk mode. Press *Look again* |
| "A program is still using the iPod" | Close File Explorer windows that show it, then eject again |
| Songs say *Not read yet* | Eject the iPod so that EMBER reads them, then connect again |
| "An install was cut off" | Install EMBER again **before** restarting the iPod |
| Nothing opens | Install the WebView2 Runtime from Microsoft |
| Anything else | Settings, *Open logs* |

## Build
On Linux (this is how 1.0.0 was made): Rust with its library source, `mingw-w64`, `nsis`, Node 22.
```sh
npm install
./build-windows.sh     # out/EMBER-DESKTOP-Setup.exe
```
FFmpeg is not in the source zip, because it is large. Put `ffmpeg.exe` 7.1 in `src-tauri/resources/ffmpeg/` first.

On Windows: Rust, the Visual Studio C++ build tools, Node and NSIS. `npm install`, then `npx tauri build --no-bundle`. Copy the exe and `src-tauri\resources` as `build-windows.sh` does, then run `makensis installer.nsi`. This way has not been tried yet.

## Test
```sh
cargo test -p ember-core --features sim
```
See [EMBER_DESKTOP_PROGRESS](EMBER_DESKTOP_PROGRESS.md) for the other two test runs. The feature `sim` makes a folder play the part of an iPod. It is never in a release.

Licences: `src-tauri/resources/licenses`. EMBER DESKTOP is GPL, like EMBER.
