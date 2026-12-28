# EMBER DESKTOP: devices

| Device | Level | Why |
|---|---|---|
| iPod nano 3rd generation, 4 GB | **Fully supported** | EMBER runs on it, up to 4.9, confirmed by the owner on 27 December 2026 |
| iPod nano 3rd generation, 8 GB | **Experimental** | Same family. Nobody has tried EMBER on one, and its storage chip may not be readable |
| iPod 3G, 4G, photo, mini, video, classic, nano 1G, 2G, 4G to 7G, shuffle | **Unsupported** | Recognised by USB ID only. EMBER has no version for them. Nothing is written to them |
| Anything else from Apple | **Unknown** | Left alone |

"Fully supported" is about EMBER on that model. EMBER DESKTOP itself has found the owner's iPod and installed EMBER 4.7 on it (27 December 2026). **Copying songs works on it too:** ten songs copied with 1.6.0 are in EMBER's own list. **Playlists (from 1.7.0) are not tried on the real iPod yet.** See below.

## Needed for an install
- USB ID 05AC:1262, seen as a drive
- FAT32, at least 12 MB free
- Once per iPod: EMBER's boot loader

## Known limits of the nano 3G
- The hardware revision is not reported over USB. The battery level comes from EMBER 4.5 or later.
- In DFU mode it has the same ID as an iPod classic (05AC:1223). The owner has to confirm the model.
- The boot chip cannot be backed up from Windows yet.
- *Copy music* works on the iPod. Coming back by itself after an eject is not confirmed.

## What was tested, and how
| | Simulated | Real iPod |
|---|---|---|
| Finding the iPod | Yes, with a folder as iPod | Yes, 27 December |
| Telling models apart | Yes, with a folder as iPod | **No**, only one iPod is there |
| Windows' device search | Runs without an iPod in Wine | Yes, it found the iPod |
| Install | Yes, with a folder as iPod | Yes, EMBER 4.7 |
| Go back, cut-off install, full, unplugged | Yes, with a folder as iPod | **No** |
| Songs in EMBER's own list, playing, with cover | Yes, with EMBER 4.5's code in the Rockbox simulator | **No** |
| Eject | No | **No** |
| Boot loader tools | Refusals only. Nothing was ever sent | **No** (the same files worked from the boot kit) |

## First test on the real iPod
In this order. Tick what works.
- [ ] Device Manager finds the iPod, with the right size and the version that Settings, About shows on the iPod
- [ ] *Check files* in Firmware Installer says all 45 files match
- [ ] That version is marked *Has run on your iPod*. If it is newer than 4.5, its zip has to be in Downloads first, and the battery level looks right
- [x] Copy **one** song, eject, wait for EMBER, connect again: *In the list*. Ten songs, 27 December
- [ ] The song plays, with its cover
- [ ] Playlists: make one here, *Sync*, eject, play it on the iPod. Add a song to it there, connect, *Sync*: is the song here too?
- [ ] *Install again* with the same version. It changes nothing, but tries every step
- [x] Only then: a newer version. Done with 4.7 on 27 December; the steps above were not reported one by one

The boot loader tools are not needed on this iPod. Leave them alone.
