# EMBER DESKTOP: visual overhaul

Version 1.3.0, 27 December 2026. Part of EMBER DESKTOP.

## The idea
**Cut paper that remembers being liquid.** At rest every shape is EMBER's old cut-paper shape, to the pixel. Touched, its corners melt, it gives way, and it sets sharp again. So the look stays EMBER's, and the liquid is in the movement.

**Sumi** is the only thing with colour. *Sumi* is the Japanese word for ink, and for charcoal.

Picture: `EMBER/pictures/EMBER-DESKTOP-Sumi.png` in the owner's notes.

## What was improved
| Where | Before | Now |
|---|---|---|
| Buttons | Colour flipped at once, moved 2 px on a press | White runs in from where the cursor enters. Words turn over exactly where it has reached them. The edge leans to the cursor, dents under a press and rings out after it |
| Menu | The strip jumped | One piece of gel stretches from entry to entry; the others slide to their new places |
| Changing section | A quick tear | The page is poured in from the entry you pressed. Panel frames wobble as the wave hits them; their text stands still |
| Dialogs | Appeared | Grow out of the place you pressed, and shrink to a drop |
| Notices | Slid in | Gather from a drop in the corner, and go the same way |
| Background | Still dots | The surface of water: slow waves, rings where you click, and it flows from one layout to the other |
| Progress bars | Blocks switched on | Each block squashes into place. A wave runs through them when the length is unknown |
| End of the opening | Cut away | The black sheet runs off the window in heavy drips |
| Covers, switches, ticks | None, or plain | They squash when pressed |

The opening itself is untouched: a drop falls, splashes, becomes the eye, and the eye blinks. It used to be cut a quarter of a second short, which is repaired.

## What is new
- **Sumi**, below.
- **EMBER's eye blinks** in the corner of the window and on the dashboard.
- **Drops that find each other and become the eye**, while something is read or searched for.
- **Small drops** fly off when a main button is pressed.

## Sumi
**Look.** Long hair that runs from plum to pink like ink in water, large plum and rose eyes with the ring of EMBER's eye in them, a pin in the shape of that eye, headphones, an open white cardigan over a black shirt with comic dots, and one strand that ends in a drop. A white rim, as if cut from paper. An original character: Yuri and Sakura were a starting point for mood and colour, and nothing of their faces, hair styles or clothes was used.

**Character.** Curious, helpful, a little playful. She looks up from her work when you come near.

**Where.** Behind the strip that shows the iPod, in the corner that was empty. Her size follows the space, and she covers no control. What she says lies over the page for a few seconds and lets clicks through.

| When | She |
|---|---|
| The app opens | Rises out of the strip with a splash, and waves |
| Nothing happens | Breathes, blinks, sometimes twice, glances about, hums, smiles, winks. Now and then the drop in her hair lets one go |
| The cursor moves | Follows it with eyes and head |
| You point at her, or stroke her head | Smiles; closes her eyes and shows a heart |
| You click her | One of four reactions, and a hint that fits what is going on |
| An iPod is connected or goes | Excited, waves; curious |
| Songs are converted, copied, installed | Thinks, and looks up now and then |
| It is finished, or something failed | Happy; confused |
| Nobody is there for two minutes | Gets sleepy, then falls asleep. Wakes when the cursor moves |

**Sending her away.** The small button beside her, or Settings, Appearance. A drop stays on the strip; press it and she comes back. The app remembers.

## How it works
No new libraries. All of it is in `src/live`, about 630 lines.

| File | Does |
|---|---|
| `motion.ts` | One clock for everything. It stops when nothing moves |
| `gel.ts` | The material: an outline of small masses, each tied to its place and to its neighbours |
| `touch.ts` | Buttons. An outline is added when touched and taken away at rest |
| `flow.ts` | Pages, panels, dialogs, notices, the end of the opening |
| `nav.tsx` | The strip in the menu |
| `water.ts` | The background, one small WebGL shader |
| `spray.ts` | Flying drops |
| `sumi.ts` | Drawing her, from paths. No pictures. Hair is 13 chains that hang from the head and swing |
| `Companion.tsx` | Her behaviour, and her place in the window |

Her pose is 22 numbers: how far the eyes are open, where they look, the mouth, the brows and so on. A mood is a set of targets, and springs carry the face there, so moods flow into each other. New moods go into `MOODS` in `sumi.ts`. `tools/look` shows them all while `npm run dev` runs.

## Less motion
| Setting | Effect |
|---|---|
| Simple mode | As before: no liquid, no Sumi |
| Windows, "Animation effects" off | No movement at all. Sumi stays as a still picture and changes her face at once |

## Speed
- Nothing runs while the window is hidden. Without the focus, everything slows down.
- The background is drawn 24 times a second. **It times itself: if a picture takes more than 6 ms, it switches itself off** and the old still background stays.
- Sumi is drawn 24 times a second at rest, 60 when something happens, 12 asleep. One drawing: about 0.35 ms.
- **1.2.0 used nothing when idle; this version uses a little, always.** Measured only on a computer without a graphics card, the worst case: about a third of one processor core at rest, mostly for putting the picture together. A graphics card does that part, so a normal PC should need far less. **Not measured there yet.**

## Tested
| Test | Result |
|---|---|
| Engine | 41 and 5 checks, passed |
| The real window on Linux, clicked through | 73 checks, passed; 4 are new |
| 40 quick section changes with a wandering cursor | Nothing left behind |
| Keyboard, Simple mode, less motion, smallest window | Work |
| Windows installer | Builds. **Not run on Windows** |

Repaired on the way, both older than this version: in a small window menu entries were white on white, and the right half of Settings was cut off.

## Not done
- Seen on a real Windows PC, or with a real iPod.
- Sound for the drops, and a voice. Not asked for, and easily annoying.
- Sumi in EMBER on the iPod itself.
- Mixing the liquid into long lists. Scrolling stays plain, so that it stays fast.

## For later
1. Measure on the owner's PC: Task Manager, with the window open and untouched.
2. A larger Sumi in *About EMBER*, with her moods to try.
3. Seasonal details, such as a scarf in winter.
4. Sumi holding the cover of the song that was just added.
5. More hints, drawn from questions people really ask.

## Inspiration
Principles only; no artwork or code was copied. Most were read in part.

| Source | What it gave |
|---|---|
| [The Gooey Effect](https://css-tricks.com/gooey-effect/), [Creative Gooey Effects](https://tympanus.net/codrops/2015/03/10/creative-gooey-effects/) | Blur and contrast make shapes merge: used for the loading drops only, because it is costly |
| [Instant game feel: springs explained](https://gamedeveloper.com/game-platforms/instant-game-feel---springs-explained) | A spring can be nudged at any moment without a jump |
| [Disney's principles in interfaces](https://ixdf.org/literature/article/ui-animation-how-to-apply-disney-s-12-principles-of-animation-to-ui-design) | What is squashed has to get wider |
| [Squash and stretch](https://joshwcomeau.com/animation/squash-and-stretch) | The same, for small symbols |
| [Live2D: physics](https://docs.live2d.com/en/cubism-editor-manual/physics-operation/) | Hair as chains of pendulums that follow the head |
| [Secondary motion in 2D animation, Willett and others](https://gfx.cs.princeton.edu/pubs/Willett_2017_SMF/paper.pdf) | Small late movements of hair and cloth make a figure live |
