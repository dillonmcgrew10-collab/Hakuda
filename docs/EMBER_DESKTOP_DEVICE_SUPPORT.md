# EMBER DESKTOP: devices

| Device | Level | Why |
|---|---|---|
| iPod nano 3rd generation, 4 GB | **Fully supported** | EMBER 4.3.2 and 4.5 run on it, confirmed by the owner on 27 December 2026 |
| iPod nano 3rd generation, 8 GB | **Experimental** | Same family. Nobody has tried EMBER on one, and its storage chip may not be readable |
| iPod 3G, 4G, photo, mini, video, classic, nano 1G, 2G, 4G to 7G, shuffle | **Unsupported** | Recognised by USB ID only. EMBER has no version for them. Nothing is written to them |
| Anything else from Apple | **Unknown** | Left alone |

"Fully supported" is about EMBER on that model. **EMBER DESKTOP itself has not been used with a real iPod yet.** See below.

## Needed for an install
- USB ID 05AC:1262, seen as a drive
- FAT32, at least 12 MB free
- Once per iPod: EMBER's boot loader

## Known limits of the nano 3G
- The hardware revision is not reported over USB. The battery level comes from EMBER 4.5 or later.
- In DFU mode it has the same ID as an iPod classic (05AC:1223). The owner has to confirm the model.
- The boot chip cannot be backed up from Windows yet.
- *Copy music* and coming back after an eject, both new in EMBER 4.3, were never confirmed on the iPod.

## What was tested, and how
| | Simulated | Real iPod |
|---|---|---|
| Finding, telling models apart | Yes, with a folder as iPod | **No** |
| Windows' device search | Runs without an iPod in Wine | **No** |
| Install, go back, cut-off install, full, unplugged | Yes, with a folder as iPod | **No** |
| Songs in EMBER's own list, playing, with cover | Yes, with EMBER 4.5's code in the Rockbox simulator | **No** |
| Eject | No | **No** |
| Boot loader tools | Refusals only. Nothing was ever sent | **No** (the same files worked from the boot kit) |

## First test on the real iPod
In this order. Tick what works.
- [ ] Device Manager finds the iPod, with the right size and the version that Settings, About shows on the iPod
- [ ] *Check files* in Firmware Installer says all 45 files match
- [ ] That version is marked *Has run on your iPod*. If it is newer than 4.5, its zip has to be in Downloads first, and the battery level looks right
- [ ] Copy **one** song, eject, wait for EMBER, connect again: *In the list*
- [ ] The song plays, with its cover
- [ ] *Install again* with the same version. It changes nothing, but tries every step
- [ ] Only then: a newer version

The boot loader tools are not needed on this iPod. Leave them alone.
