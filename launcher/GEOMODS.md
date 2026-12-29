# Optional GeoMods setups

Wlord maintains PPO and the launcher and fixes PPO-side conflicts. OmagaGod maintains [GeoMods](https://steamcommunity.com/sharedfiles/filedetails/?id=3842291085). Standalone PPO remains available independently. Use single-player. Online play is unverified.

1. Close the game and back up the whole profile and original launcher. Restore any separate GeoMods installation using its original installer. Remove only its auto-install command from Steam Launch Options.
2. Open **GeoMods · Check compatibility** in the refreshed 1.3.2.1 launcher. Choose a setup and use the Workshop buttons for required items. Keep Steam running and allow 11 GB free.
3. **Awaiting GeoMods update** means that at least one installed patch targets another game build. Wait for OmagaGod to publish support and Steam to finish downloading. The open setup checks again when files change. You can also choose **Check again**. Missing Steam records or altered files require a fresh Steam download. Unsupported formats or conflicting edits can still require a fix.
4. When the checks pass, review the third-party code warning before applying. PPO checks the installed item IDs, local Steam file hashes, declared game build and patch locations on both the base game and PPO. This does not certify gameplay or code safety. PPO never runs the Workshop installer. No new PPO release is needed when the official update passes these checks. Steam downloads alone never switch an active setup.
5. Start a new campaign. GeoCommand replaces Frontline. Cheats, Politics and Country Creator disable achievements. Select **Standalone PPO** to switch back.

## Protect your campaigns

Keep the original game, PPO.exe, Workshop files, resources/.ppo-profiles and the entire ppo-geomods profile folder. Combined saves and autosaves are local, outside Steam Cloud. A different release or selection can require a different save folder. Open **Campaigns** to identify the setup. Never move a combined save into the standard save folder. Older combined saves still need their original versions. The launcher cannot convert them.

For an interrupted setup, reopen the same launcher and choose **Recover**. Preserve any unfamiliar media. Do not stack separate installers.

## Building the launcher

Generate geo.gz with `node launcher/reader-catalog.cjs OUTPUT_PATH STANDALONE_GAME_FOLDER` using a verified copy of standalone PPO with original backups. The catalog contains Workshop identifiers, legacy recovery metadata and PPO's own modification data. It distributes no GeoMods code or media. Historical binding tools do not apply to this launcher.
