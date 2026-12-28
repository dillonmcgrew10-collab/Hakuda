# Sumi, the companion

From EMBER DESKTOP 1.8.0, 28 December 2026. Part of EMBER DESKTOP. From two written briefs by the owner: a living music companion, and **"every dialogue line Sumi speaks MUST contain at least one cat-related pun"**. How she was drawn: [EMBER_DESKTOP_VISUAL_OVERHAUL](EMBER_DESKTOP_VISUAL_OVERHAUL.md).

## The rule
**No line without a cat pun.** All lines are in `src/live/lines.ts`, sorted by situation. `npm run sumi` checks every one of them, and the build stops if one has none. Should a line still slip through, she adds one before she speaks. `{title}`, `{artist}` and so on do not count as her pun.

**Add a line:** write it into its group in `lines.ts`, run `npm run sumi`. `at: 1` to `3` keeps a line for people she knows better.

## What she does
| | |
|---|---|
| Rates songs, 1 to 10 | A title, a reaction, something she likes, mostly something she does not. The same song keeps its rating. After many more plays she may change her mind, and says so |
| Suggests | One song from the library that goes with what plays, with the reason. *Play it*, *Play it next*, *Another*. Three for a playlist, with *Add them* |
| Has opinions | About the artist, and about your taste |
| Notices | A new artist, skipping, repeating, a heart, a pause, the end of the queue, a playlist several days running, long silence |
| Gets to know you | From being around, not from tasks. New greetings and lines, no levels and no numbers on the screen |

Ask her by clicking her, or right click any song: *What does Sumi think?*

## How she judges
She **really listens**: the app decodes the song once and measures loudness, range, bass, brightness, how busy it is, and the tempo (`core/src/listen.rs`). About one second for a song of four minutes. When there is no clear beat she names no tempo. If she cannot hear a song, she goes by its name and genre and says so.

On top of that comes her taste (`critic.ts`): points for clear beats, bass, dynamics, night songs and cats in the title, points off for long intros, songs over seven minutes, dogs and water. The rest is a whim that stays the same for each song. Over 20,000 made-up songs the middle was 6.2, 17 % were below 4.8 and 1.5 % above 9.3.

**She does not know lyrics**, does not know what a song means, and does not look anything up online.

## Where she is
She looks at the page and finds an edge with free room above it: a playlist, a panel, the small player. In the large player she floats beside the cover, on the water. She never stands on a button, a text or a picture, and leaves when something comes to where she is or when the page is scrolled. If there is no room, she is at home above the strip of the iPod (`perch.ts`).

## When she speaks
| Setting *How much she says* | Least time between two remarks by herself |
|---|---|
| Hardly anything | 15 minutes, and rarely |
| Now and then, the standard | about 2 minutes, and most events pass without a word |
| A lot | 40 seconds |

Greetings, the iPod and failures are always said. What she says by herself can be clicked through. She makes a sound only when touched, never while music plays.

## What she remembers
Ratings, what you skip, which artists she has met, playlists by day, and how familiar she is. It is in `library.db` on this computer and never leaves it. Settings, Sumi: *She remembers* switches it off, *Make her forget* wipes it. Neither touches music, playlists or loved songs.

## Files
| File | What |
|---|---|
| `src/live/lines.ts` | Everything she can say |
| `src/live/puns.ts`, `tools/check-sumi.mjs` | The rule, and its check |
| `src/live/critic.ts` | Her taste. Change the numbers there to change what she likes |
| `src/live/mind.ts` | Memory, suggestions, opinions |
| `src/live/perch.ts` | Where she can stand |
| `src/live/Companion.tsx` | Moving, noticing, talking |
| `src/live/sumi.ts` | Drawing. A new mood is one line in `MOODS` |
| `core/src/listen.rs` | Her ears |

## Tested
On Linux: 58 engine checks, among them seven tempos from 72 to 174, all found; 138 in the real window; in Chromium every page in three window sizes, where she covered no control; 76 lines really spoken, each with a pun; two minutes of skipping, one remark.

**Not tested:** Windows, and her ratings of real music. Only test tones and made-up songs were at hand.

## Not in it
- **Whole-body poses**: sitting with legs, dancing on her feet. She is drawn from the waist up. New drawings need the owner's choice first.
- **Lyrics**, and **songs from outside the library**: both would need an online service.
- **Phones**: EMBER DESKTOP is a program for Windows.
