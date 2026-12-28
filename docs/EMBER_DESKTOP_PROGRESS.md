# EMBER DESKTOP: progress

## Where it stands (27 December 2026)
**Version 1.8.1 is the one made for the releases page.** It is 1.8.0 with one other part: `mks5lboot.exe`, the program that sends the check and the boot loader to the iPod, is built again from source, because the exact source of the first one was never published. In Wine it gives the same answers and makes the same files as the first one. **It has not sent anything to a real iPod yet.** *Check the chip* tries it and writes nothing. The licence page names the right source packages again.

**Version 1.8.0 is built, with a Windows installer.** Sumi became a companion of her own: she walks around, listens, rates songs, suggests, remembers, and never says a line without a cat pun. From two written briefs by the owner: [EMBER_SUMI](EMBER_SUMI.md).

**Version 1.7.1 runs on the owner's PC:** "the newest ver works amazing", 27 December. Whether that included playlists on the real iPod was not said. It is 1.7.0 with one repair: what Sumi says is no longer covered by the large player. In 1.7.0 playlists go to the iPod and back, *Copy to iPod* is now *Sync iPod*, EMBER 4.9 is inside, and the four bugs found in 1.6.0 are repaired. The owner's wish: "this app should be the main control hub of EMBER".

**Version 1.6.0 runs on the owner's PC.** Ten songs copied with it are in EMBER's own list on the real iPod: EMBER_DESKTOP_1.6.0_TEST_REPORT. It added a music player with playlists, a large player on moving water, and a quieter Sumi. The owner asked for it with a written brief; what was built and tested is in [EMBER_MUSIC_EXPERIENCE_REPORT](EMBER_MUSIC_EXPERIENCE_REPORT.md).

**Version 1.5.0** is 1.4.0, unchanged, with a new Sumi: a cat-eared girl in pen and ink who talks and meows. The owner chose her drawing himself, over many rounds of pictures: [EMBER_DESKTOP_VISUAL_OVERHAUL](EMBER_DESKTOP_VISUAL_OVERHAUL.md).

**Version 1.4.0** is 1.3.0 with a guided first install, a Help page and plain names for the sections.

**Version 1.3.0** brought the liquid movement and the first Sumi. It contains 1.2.1, merged from the recovered source, with the small FFmpeg out of the 1.2.1 installer.

**Version 1.2.1 is built, as the first version meant to arrive through the *Update* button of 1.2.0.** It is published once it is on the releases page of the project. It includes EMBER 4.5 and finds later versions by itself. That was tried with the real `EMBER-4.6.zip`, `4.6.1` and `4.6.2` out of the owner's Downloads: found, installed on the simulated iPod, all 45 files checked, and back again, without changing the app. **1.1.0 runs on the owner's Windows PC and adds songs**, 27 December: "it works it adds songs". **The app also installed EMBER 4.7 on the real iPod** the same day. Whether songs were copied to it was not said. Do the rest of the first test in [EMBER_DESKTOP_DEVICE_SUPPORT](EMBER_DESKTOP_DEVICE_SUPPORT.md) before trusting that part.

## Versions
- **1.8.1 (28 December 2026).** `mks5lboot.exe` built from published source, also inside the EMBER packages that come with the installer (`tools/own-tool.py`). Licence page corrected. For everybody.
- **1.8.0 (28 December 2026).** Sumi: she finds free places on every page, headphones, seven new moods, dancing to the real tempo, ratings from 1 to 10, suggestions from the library, a memory that can be switched off and wiped, 371 lines with a cat pun in each.
- **1.7.1 (27 December 2026).** The large player lay on top of Sumi's speech bubble. The owner found it in 1.6.0.
- **1.7.0 (27 December 2026).** Playlists are kept the same here and on the iPod, whichever side changes them. One button for songs and playlists. Songs in playlists that only the iPod has can be brought over. EMBER 4.9 in place of 4.7. Repaired: buttons cut off in narrow windows, a lost song that could not be added again, *My iPod* reading for ever, a second name when only capitals change.
- **1.6.0 (27 December 2026).** Music: player, playlists, queue, loved songs, search. The old page *Music library* is now *Manage* inside Music. Sumi's sounds are much quieter, and off while music plays.
- **1.5.0 (27 December 2026).** Sumi is drawn anew, in pen and ink with cat ears and a tail, as the owner chose. She talks, answers, meows and purrs, and reacts to where she is clicked. *Sumi's voice* in Settings.
- **1.4.0 (27 December 2026).** For people who have never seen it, after a walk through as a new user. First install in five steps that keeps its place: the right iPod, check the chip, copy, try it once, install for good. Before, EMBER was copied without a word about the check. Sections are now called My iPod, Install EMBER, Add music, Music library, Copy to iPod; *About* is in Help. A press on its picture plays a song of the library. EMBER 4.7 and 4.5 inside, 4.3.2 taken out. Tests: 42 core, 89 in the real window on Linux with a folder as iPod. Playing was tried in Chromium only.
- **1.3.0 (27 December 2026).** The cut-paper look moves like liquid, and Sumi, who can be sent away. Two repairs for small windows. The owner asked for it with a written brief: [EMBER_DESKTOP_VISUAL_OVERHAUL](EMBER_DESKTOP_VISUAL_OVERHAUL.md).
- **1.2.1 (27 December 2026).** A small FFmpeg built from source takes the place of the ready-made one: 8 MB instead of 88, and only what is needed. 22 kinds of files, damaged ones included, gave the same result with both. The licence texts name the source of every part.
- **1.2.0 (27 December 2026).** Updates itself from the project's page on GitHub, and offers new EMBER versions from there too. Only what is signed with the owner's key is used. The installer keeps the old version until the new one is in place. The owner approved the example pictures.
- **1.1.0 (27 December 2026).** Music inbox: songs in a folder are added by themselves. Free music: search and download from the Internet Archive, with the rights of every song in plain words. The licence is written into the song. The owner approved the example pictures.
- **1.0.1 (27 December 2026).** EMBER 4.5 included, 4.4 taken out. New versions are found in Downloads or dropped on the window. A version counts as proven when the iPod reports that it ran. Battery level from EMBER's report. Warns before installing something older. *Check files* no longer calls the decoders damaged after going back.
- **1.0.0 (27 December 2026).** First version. Only knew EMBER 4.3.2 and 4.4. Do not use its Install button.

## Done
| Part | State |
|---|---|
| All eight sections, in the approved look | Done. The owner approved the example pictures |
| Finding iPods, support levels, eject | Done. Found the real iPod; eject not confirmed |
| Install, check files, go back, cut-off installs | Done. Installing worked on the real iPod; the rest is not tried there |
| Boot loader tools | Done with the boot kit's own files. Never sent anything yet |
| Import, MP3 conversion, tags, covers, queue | Done |
| Music inbox | Done |
| Free music from the Internet Archive | Done. The search question and the form of the answers were checked against the real archive; downloading was tried with a stand-in only |
| Library, search, doubles, missing details, damaged files | Done |
| Player, queue, playlists | Done. Plays on the owner's PC |
| Playlists to the iPod and back | Done, tested with EMBER 4.9's own code in the simulator. Not tried on the real iPod |
| Synchronizing, and proof from EMBER's own list | Done, tested with EMBER's code in the simulator |
| Automatic synchronizing | Done. Only adds |
| New EMBER versions without a new EMBER DESKTOP | Done: [EMBER_DESKTOP_README](EMBER_DESKTOP_README.md), *A new version of EMBER* |
| Updating itself | Done, tested with a stand-in for GitHub. No real update has been published yet |
| Settings, logs, activity | Done |
| Installer and uninstaller | Done, not signed |

## Not in it, and why
| What | Why, and what it needs |
|---|---|
| Sound from YouTube links | YouTube's terms do not allow it. Name, channel and picture are read, and you choose your own file. The length is not in the public information either |
| Hardware revision | The iPod does not report it over USB |
| Backup of the boot chip | wInd3x failed on Windows. See *Ideas and plans* |
| Sources of the EMBER versions inside | They have to be online next to the installer (GPL). Packages for 4.5 and 4.3.2 are made, and both build the shipped files again byte for byte. The steps are in [EMBER_DESKTOP_README](EMBER_DESKTOP_README.md), *Publishing a new version* |
| Settings per iPod | Not built. The settings hold for all iPods |
| Free music from Jamendo | Needs an ID from Jamendo's developer site, which the owner has to ask for. Free for programs that are not commercial |
| macOS and Linux | Finding iPods is only written for Windows |

## Tests, all passing
| Run | Checks | What |
|---|---|---|
| `cargo test -p ember-core --features sim` | 58 | Parts, and whole workflows with a folder as iPod |
| `cargo test -p ember-signing` | 5 | The signed release list. Changing any single byte is noticed |
| The same, built for Windows, in Wine | 42 | Two more for Windows' own parts |
| `recognised`, see the top of `core/tests/recognised.rs` | 2 | EMBER 4.9's own code: six songs synchronized, listed and played; and playlists opened, played, changed with the wheel and brought back |
| `core/tests/e2e.py` | 138 | The real window, clicked through on Linux, with real MP3s playing. From 1.3.0 it makes its own pretend iPod and songs |
| Updating in Wine | 1 | The real 1.2.1 installer over 1.2.0 while the program is open: waits, replaces, starts it again. With a file locked: the old version is put back |
| Installer in Wine | by hand | Installs, same files, uninstalls. The window cannot open there, WebView2 is missing |

Not tested: an update on a real PC or from the real GitHub, anything on a real iPod except finding it and installing, eject, notifications, choosing files with the Windows dialog, the YouTube lookup and an Internet Archive download from inside the app, more than a few songs at once.

## Known issues
- Sleeves of songs without a cover look like those of EMBER 4.4 and 4.5. EMBER 4.6 draws new ones, with its own icon system; the app does not have that yet.
- Windows warns about an unknown publisher. Signing needs a certificate that costs money.
- Wide lists show at most 500 songs at once in Synchronization. All chosen songs are copied.
- In the source of 1.2.0, `package.json` still says 1.1.0. The program itself shows the right number, which comes from `Cargo.toml`. Right again from 1.3.0.
- The first start may take a few seconds, because both firmware packages are checked.

## Next
1. The rest of the first test on the real iPod, above all copying a song.
2. 1.5.0 on the owner's PC: does it move smoothly, does her voice sound right, and what does it cost at rest?
3. Fix what they show.
4. The first published release, and the update from 1.2.0 to it on the owner's PC.
5. The sleeves and icons of EMBER 4.6, once the owner has seen them on the iPod. Example pictures first.
6. Jamendo, if the owner wants it.
7. Playlists.

## Good to know when going on
- Read [EMBER_DESKTOP_ARCHITECTURE](EMBER_DESKTOP_ARCHITECTURE.md) first.
- Simulator on Linux: `tools/build.sh sim` in EMBER's source, from 4.5.
- Wine needs `LANG=C.UTF-8`, or it cannot make folders with Cyrillic names.
- Windows tests in Wine, if they fail for no clear reason: start Wine with an empty environment (`env -i` with only PATH, HOME, LANG and WINEPREFIX), add `wine32:i386` because the installer is a 32-bit program, and put a full `ffmpeg.exe` into Wine's `windows` folder. The tests make their songs with it; the small one in the app cannot. The Python package `imageio-ffmpeg` for `win_amd64` contains one.
- If `rustup` cannot fetch `rust-src`: take the folder `library` of github.com/rust-lang/rust at the tag of the installed version, with its submodule `library/backtrace`, and put it into `lib/rustlib/src/rust` of the toolchain.
- To put a newer EMBER into the installer: `tools/add-ember.py EMBER-4.6.zip confirmed`. Say *confirmed* only after it ran on an iPod. Users do not need this: the app finds the zip.
