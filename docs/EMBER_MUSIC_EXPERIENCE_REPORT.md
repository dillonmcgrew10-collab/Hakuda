# EMBER DESKTOP: the music experience

Version 1.6.0, 27 December 2026, with changes of 1.7.0. A music player with playlists inside EMBER DESKTOP, from the owner's written brief. Picture: `EMBER/pictures/EMBER-DESKTOP-1.6-Music.png` in the owner's notes.

**In one line:** black sky, white sea. The cover of the song floats on the water, and the water moves with the music.

**From 1.7.0 playlists also go to the iPod and back:** [EMBER_DESKTOP_README](EMBER_DESKTOP_README.md), *Playlists on the iPod*. 1.6.0 was run on the owner's PC and plays there: EMBER_DESKTOP_1.6.0_TEST_REPORT.

Everything below was tested on Linux: in the real window, and in Chromium, the kind of browser engine Windows uses inside the app.

## Features
| Asked for | State |
|---|---|
| Play, pause, next, previous, seek, volume, mute, shuffle, repeat song, repeat all, times | Done |
| Goes on while you move between sections; never two songs at once | Done. The one exception is fading, if you switch it on |
| Import | Was there: drop files, *Add music*, the inbox. MP3, WAV, FLAC, OGG, AAC, Opus, WMA, AIFF all become MP3, so every song plays |
| Home, songs, albums, artists, playlists, loved, recent; pictures or list; sorting and filtering | Done |
| Playlists | Done, see below |
| Large player, small player in every section, full window, queue | Done |
| Search with suggestions and earlier searches | Done. Only your own music; it does not pretend to search online |
| Water and slime | Done, see below |
| Moves with the music, adjustable | Done: full, calm, off |
| Fading between songs | Done, 0 to 12 seconds. Off at first |
| Keys | Space, Left, Right, Ctrl Left, Ctrl Right, M, Ctrl F, Ctrl N, Esc |
| Media keys, Windows' own player box | Built with the browser's Media Session. **Not tried on Windows** |

**Left out on purpose:** playback speed (little use for music); online catalogues (none is connected); keys of your own choice.

## Playback
- **Two decks.** `player.ts` holds two audio elements. While one plays, the next song is made ready in the other 25 seconds before the end, so the change is quick. Fading uses the same two. It is not gapless to the sample.
- **Whole songs.** The engine hands over the file in one piece, and it is played from memory. Seeking is instant, nothing depends on streaming, and a file that disappears during a song does not interrupt it.
- **What goes wrong is named and skipped.** "Slate: The file of this song is missing." If nothing in the queue can be played, it stops instead of running in circles.
- **Remembered:** queue, place in the song, volume, shuffle, repeat. After a start the last song is there, paused. Nothing plays by itself.
- **Queue:** play next, add, drag into another order, take out, clear. A change counts at once, also for the song already made ready.

## Playlists
Make, rename, describe, copy, delete, reorder (mouse or keyboard), search inside, play, shuffle; length and number of songs. Each has a colour, a picture and its own water: normal, calm or wild.

- They are stored in the app's database, `library.db`, and hold only the numbers of the songs, never sound. An update of the app does not touch them. A database from before 1.6 is extended when it is opened; this is tested.
- **Deleting can be undone** with *Bring it back* in the message, and is only final at the next start.
- From 1.7.0 *Sync iPod* keeps them the same here and there.

## Pictures
- Five drawn ones: tide, drops, dots, rings, and the first letter dripping. They are drawn from the number of the playlist and its colour, so no two look alike and nothing has to be stored.
- Your own: any picture, made to 640 px at most and kept as a small JPEG, so the original may be moved or deleted.
- The brief also mentions gradients. The dots do that job, as comic dots rather than smooth colour, because the owner dislikes the smooth look.
- **The only colour in the app comes from covers and playlists.** Everything else stays black and white.

## Water and slime
| Part | What it does |
|---|---|
| Large player | A row of springs is the surface. The cover rides on it, tilts with it and has a reflection. On a change of song the old cover sinks and the new one comes up |
| Buttons | 22 springs in a ring: lean to the cursor, give where they are pressed, ring out |
| Progress | A stream with a drop at its head. It swells when you come near, and the drop is the handle |
| Volume | A jar. The level is the volume; it sloshes when you drag it |
| Playlists | A new one swells up out of a drop, a deleted one melts |
| Sumi | Nods to the beat and sings a note |

Nothing has to finish before the next click counts. *Simple mode* and Windows' "Animation effects: off" stop all of it; the player keeps working.

## Listening to the music
Web Audio reads 28 bands of the spectrum. Bass throws up drops, the bands lift the surface. With *off* the analyser is not connected at all. If the sound system refuses it, the music plays without it.

## Speed
| Measured | Result |
|---|---|
| Library of 20,000 songs | Songs open in 0.7 s, albums 0.5 s, artists 0.15 s; search 0.1 s |
| Rows that exist at once in a list of 20,000 | About 26; covers load only when they are seen |
| Scrolling through it | 17 to 19 ms a picture, at worst about 45 |
| Processor, window open, silent | 15 to 18 % of one core |
| Small player, playing | About 70 % |
| Large player, playing | About 96 % |
| Large player, paused | 19 %. It was 46 % until the resting water was allowed to stop |
| Memory | 600 to 650 MB for the whole program |

Processor and memory were measured without a graphics card, the worst case: the processor also does all the drawing there. **A normal PC should need far less; this is not measured.** If it is too much: *Settings, Player*, calm or off. The large player also slows itself down when drawing takes too long.

## Tests
| Run | Result |
|---|---|
| Engine | 44 and 5 checks passed, two of them new: playlists and player, and opening an older database |
| The real window on Linux, real MP3s through a pretend sound card | 118 checks passed, 25 of them new for music |
| Player in Chromium | 37 checks passed |
| Mono, stereo and five sample rates mixed, in Chromium | 40 changes of song, all clean |
| Windows | Runs on the owner's PC: music plays, the next song starts by itself, the water moves with it |

| Hard case | What happens |
|---|---|
| Missing song | Named, skipped |
| Damaged song in the library | Named, skipped |
| Not really a sound file (text or empty, called .mp3) | Refused at import, with the reason |
| Broken or missing details, very long title, `<b>` in the name | Imported, shown as plain text, plays |
| No cover | A drawn one |
| Empty playlist | Says so, and offers *Add songs* |
| Queue of 20,000 | Works |
| Program killed in the middle of a song | Queue, playlists and place are still there |
| Restart | The same |

**Found by testing and repaired:** pausing during a fade left the second song running silently; the paused water never came to rest; Space also pressed the button clicked last; and on Linux a stereo song after a mono one crashed the window. That last one is a fault in Linux' WebKit. The Linux build therefore plays without listening in. Windows has another engine, where the same test is clean.

## Known issues
- Restarting the PC and updating from 1.5.0 were not tried as such; closing, killing and opening an older database were.
- *Recently played* counts from 1.6 on.
- The Linux build does not move with the music, see above.

## Remaining work, and ideas
1. Measure on the owner's PC: Task Manager, with the large player open.
2. Equal loudness for all songs.
3. A small window of its own that stays on top.
4. Playlists that fill themselves, such as "loved and not heard for a month".

## Where it is
| File | What |
|---|---|
| `core/src/music.rs` | Playlists, loved songs, history, the last queue, own pictures |
| `src/music/player.ts` | The player: decks, queue, shuffle, repeat, fading, listening in, media keys |
| `src/music/liquid.tsx` | Water surface, slime buttons, progress stream, volume jar |
| `src/music/Now.tsx` | Large player, sea, queue |
| `src/music/Music.tsx` | All pages of the section, and search |
| `src/music/Frame.tsx` | Small player, playlist dialog, keys |
| `src/music/covers.tsx` | Drawn pictures, colours |
| `src/music/parts.tsx` | Long lists, dragging, menus |
| `src/music/data.tsx` | Playlists and loved songs for the window |
| `core/tests/flows.rs`, `core/tests/e2e.py` | Tests |

No library was added.

## What was read, and what it gave
Principles only; no artwork or code was copied. Some were read in part.

| Source | Used for |
|---|---|
| [MDN, Web Audio best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices) | Sound only starts after a click |
| [MDN, createMediaElementSource](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/createMediaElementSource) | Listening in without a second playback |
| [web.dev, Media Session](https://web.dev/articles/media-session) | Media keys, title and cover for Windows |
| Tuts+, *Make a Splash With Dynamic 2D Water Effects* | The surface as a row of springs |
| Matthias Müller, notes on height-field water | How waves run and calm down |
| blakecrosley.com on Apple Music | The cover in the middle, its colour around it: here the sea takes the playlist's colour |
| Canonical, *Music app: focus on the content* | Home shows covers, not controls |
| Contra, a case study of a small player | The small player opens into the large one |
