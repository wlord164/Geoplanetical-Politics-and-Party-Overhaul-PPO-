# GeoMods compatibility

Wlord maintains PPO and its launcher. OmagaGod maintains [GeoMods](https://steamcommunity.com/sharedfiles/filedetails/?id=3842291085). GeoMods now targets Geoplanetical 1.3.1. This PPO release supports standalone play only. Combined play remains disabled because GeoCore and GeoCommand overlap PPO changes in the simulation. Wlord addresses PPO conflicts only. There is no estimated date for combined support.

## Existing campaigns

- Before updating, back up the full Geoplanetical profile, including the local saves and autosaves in `ppo-geomods`. Steam Cloud does not hold these combined slots.
- Keep the game version, PPO launcher and matching Workshop files that created the campaign. Use **Campaigns** to identify its setup. The launcher retains the 20 previous reader IDs and blocks switching to an unsupported combination.
- Standalone PPO uses the standard save folder. Never move or rename a combined save into that folder. The launcher neither converts combined saves nor reinstalls GeoMods.
- If you used a separate GeoMods installer, restore its changes with the original installer. In Steam Launch Options, remove only a GeoMods auto-install command if one is present. Keep unrelated options and backups.
- A Steam refresh can leave a detached PPO renderer. The launcher archives recognized versions alongside the previous game originals. If a file is unknown, preserve it and investigate before installing.

## Packaging

Use launcher/reader-catalog.cjs to generate geo.gz from the previous reader IDs and media inventory. The release contains no GeoMods composition recipes. The media inventory allows recovery from an interrupted prior installation. The historical compatibility tools are for earlier releases only.
