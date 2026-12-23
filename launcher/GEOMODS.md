# GeoMods compatibility for PPO 1.3.0.2

[Installation, Workshop items and save rules](../README.md#play-with-all-14)

## How the launcher applies a selection

PPO defaults to standalone mode. You can select any supported setup directly on a clean install. The Windows launcher supports 20 verified combinations, including All 14. It assembles the chosen game files from verified originals, PPO changes and the player's own Workshop files. Running a separate GeoMods installer on top can leave an unrecognized mix of files.

The launcher checks the active selection, original files, backups and media when installing, repairing or switching. If an update stops partway through, reopen the same launcher and use recovery before switching. Keep the pending journal and backups intact. Missing files can be repaired when the remaining files identify one supported selection. Changed media blocks automatic replacement.

Standalone and combined profiles allow 60 seconds after page load for a first frame under heavy load. The launcher integration reveals the loaded game menu if Electron misses its ready signal. It retains the game's monitor and fullscreen settings, five-minute menu deadline and single safe-mode retry.

## Campaign changes

- Party outreach now processes existing networks before starting a new membership drive. Older saves with a valid pending daily update complete it on load.
- GeoLeaders strength changes survive later personnel calculations and reloads. Matching older Counterinsurgency effects are recovered from the skill record.
- GeoUnrest checks parent links and direct war participation before creating a breakaway. After crackdowns and separation, strength and presence follow surviving personnel and equipment.
- GeoEconomy avoids a redundant port network rebuild. Investment installments now update company and headquarters-country capital together. The last funded payment includes any rounding remainder within the available balance and original budget.
- Retiring factions clear empty gold allocations only when no budget, assets, credit or debt remain. If a dissolved faction has only dated receipts from completed sales, PPO clears its empty bank and cryptocurrency records on save and reload. Outstanding claims stay with the game's settlement system.


## Development inputs

Start from a verified disposable PPO install matching launcher/release.json with all originals intact. Put legitimate, unmodified local Workshop contents into the sibling workshop/content/940230/<item ID> directories under the same temporary library. Only current JSON specifications and media in geo-inputs.json are consumed. Keep the game closed. In a new disposable output folder, run these commands from the repository root in PowerShell 7 with Node 24. Set the three variables to those isolated paths first.

```powershell
node launcher/pack.cjs $game "$out/changes.gz"
node --max-old-space-size=6000 launcher/geo-pack.cjs $game $workshop $out
& ./launcher/compile.ps1 -Changes "$out/changes.gz" -OutputFile "$out/PPO.exe"
```

The supported Workshop files predate the 1.3.0 game update. The launcher uses geo-bindings-130.json to adjust game references in the verified local inputs as it builds each profile. Keep the original Workshop files unchanged. geo-1292.json identifies existing profiles after Steam replaces the game files.

The generator verifies baseline digests, inputs, replacement multiplicities and syntax. It derives two PPO deltas, coordinates into local Workshop strings, header metadata and exact per-profile targets. Test the compiler output against the pinned hashes before enabling anything. Refuse missing inputs or changed versions. Do not repin a changed module without reviewing overlaps and rerunning the affected controls.

## Setup and recovery

The launcher reads GeoMods_backup/state.json as data. It maps recognized module sets to one of the 20 supported profiles. Unknown sets, mixed files, active launch overrides and unverified originals require player action. An uninstalled record alone does not block a clean game. A recognized external setup requires an explicit switch in the launcher. The command line cannot grant migration consent.

For an active external installation the launcher reconstructs the archive, executable and worker in staging from fixed paths. All three must match the supported originals. If Steam has already replaced the game, its verified files take precedence. The transaction retains the earlier state and matching media alongside a backup of campaign and settings files. Recovery reverses pending moves. Keep this launcher for recovery.

The last selection is only a hint. Installed hashes determine the active setup. Patch specifications are cached by hash under resources/.ppo-verified on the player's computer. A cache hit requires the local Workshop file to exist and the saved bytes to match the supported release. Media must still match. Never ship this directory.

## QA operations

Use Windows PowerShell to run launcher/setup.test.ps1 against the portable executable for launch-option detection and profile mapping.

On a disposable clean installation, use --geo-list, then --geo=geointerface for a pilot or --geo=geomods-complete+geomusic+geosaga+geoera for all 14. Use --status, --repair, --geo=off and --restore with the same explicit game path. Only switch when the game has exited. A pending journal must recover first. Keep the journal intact on any error. Verify the active and original hashes and all media after transitions. No separate patch executables.

GeoCommand selections omit PPO Frontline bindings and reject saved PPO orders. The worker checks executive authority, masks orders outside office and suspends automation. GeoUnrest checks for an active uprising or direct historical-war participation before opening a parallel breakaway. Run `node --test launcher/geo-rules.test.cjs` for focused regression checks.

## Campaign boundaries

Each selection has a reader ID derived from the original compatible reader version, reader depot and selected inputs. The 1.3.0 port preserves all 20 reader identities. The save service uses a separate local folder under `ppo-geomods/<reader>/` for manual and automatic saves and a distinct file signature. The worker checks the full ID in the campaign. Bump the reader schema in geo-pack.cjs if a future change needs an incompatible reader. Retain every version needed for existing campaigns. Never edit the signature or import unmarked campaigns, including Lab 6. Standalone PPO and stock keep their original slots. No conversion or Steam Cloud sync is offered for combined slots.

Use a new 2026 campaign for modern play with GeoSaga. Starting in 1950 turns off the story and keeps modern political data. PPO reconciles empty country records and obsolete membership data at setup. Support-only participants stay eligible. Treat 1950 as an alternate start with modern political data. Country Creator actions can permanently disable achievements. Native code modules continue to require individual player consent.
