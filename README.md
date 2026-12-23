# Politics and Party Overhaul (PPO)

PPO expands party politics, elections, uprisings and historical conflicts in Geoplanetical.

PPO and launcher by **Wlord**. Optional [GeoMods](https://steamcommunity.com/sharedfiles/filedetails/?id=3842291085) by **OmagaGod**.

**PPO 1.3.0.3 Hotfix** runs on Windows x64 with Geoplanetical **1.3.0**. Update to Steam build 27629646, Windows depot 940231, manifest 1527616888553207334. The launcher verifies the game files before installing. Allow 5 GB free for standalone PPO or 6 GB for compatibility mode, plus space for Workshop items, on the Steam library drive.

[Download PPO.exe](https://github.com/wlord164/Geoplanetical-Politics-and-Party-Overhaul-PPO-/releases/latest/download/PPO.exe) · [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3838163891)

## 1.3.0.3 Hotfix

This fixes the Parliament seat chart and a load error caused by repeated housing deposit references after territory transfers. Affected campaigns can be opened with the same GeoMods selection. Keep the original save and use a new slot.

Close the game and back up your saves. Open PPO.exe, choose **Check for updates** if needed, then **Get update**. Open the new launcher marked **1.3.0.3 Hotfix**. Choose **Update** if offered. If you see **Play**, the fixes are already installed.

## Install or update

1. Close Geoplanetical and let Steam finish updating. Back up your campaign and use **Save As** in a fresh slot the first time you play.
2. Save **PPO.exe** in a writable folder outside Steam. Open it and confirm the game path. Use **Choose folder** if needed.
3. Choose **Install** for standalone PPO, **All 14 GeoMods** or **Custom GeoMods**. You can choose a setup before installing. For an existing setup, choose **Update** if offered. Then choose **Play**. Steam can also launch the installed game.

When you first load an older campaign, 1.3.0 can update anti-air equipment prices, rebuild base siege status from territory and add historical event records. Keep the original save and use the same PPO configuration that created it.

The launcher includes the patch. No ZIP extraction, Node.js or script approval is required for core PPO. It checks GitHub for releases. **Get update** saves a verified, numbered launcher beside the original. Open the new version and apply the update. Keep the old one for recovery. Offline, the embedded release still works with its matching game files.

If you use Steam Workshop, copy PPO.exe to a writable folder outside Workshop before opening it. Check the version in the launcher. The GitHub link above always points to the latest release.

## Included from 1.3.0.2

The updated launcher uses the amber PPO Workshop cover for its icon and a black interface with a check mark beside the active setup.

- Pick standalone PPO, All 14 or another supported combination on the main screen. Open missing Workshop items from the checklist and confirm subscriptions in Steam. Keep the checklist open while Steam downloads them.
- Already using the previous PPO release on the same build? Open the new launcher. If you see **Play**, your game files are already current.
- **Campaigns** lists local saves and autosaves. Choose a compatible slot and **Switch and play**, then use **Load Game**. PPO checks the combined folder and file signature. Standard saves can belong to other mods. Keep them with their original setup.
- **Copy diagnostic report** copies the launcher version, target game build, setup status and package checks. Review and share it if you want support. It omits folder paths, account names and save names.

### Switching from a separate GeoMods installation

Close the game and keep your backups. Only change Steam Launch Options if GeoMods is set to reinstall itself when the game starts. In Steam, open Geoplanetical → Properties → General → Launch Options. Remove only the GeoMods auto-install command. If there is no such command, leave the box alone.

Choose **Review switch** if offered. Check the proposed selection, confirm the backup and choose **Switch to PPO**. Allow 11 GB plus the size of your saves and settings. PPO stores the backup under a folder beginning with `.ppo-migration-` inside the game's resources folder. Existing external campaigns stay in place. Start a new PPO campaign. The switch does not convert saves or run external installers.

If PPO shows **Recovery steps**, keep the original backups. Restore using the GeoMods installer that applied the changes, then reopen PPO. Do not delete the backup folder or stack two installers.

### If one project updates first

Keep the supported Workshop items installed. PPO checks the actual local files. A different version number on the game's page alone does not decide compatibility. When applying a selection, PPO keeps small verified patch files locally. **Verified copy** means PPO can use those files while the matching Workshop items and required media remain available. It never installs an unverified replacement. If a package says **Changed**, keep your current setup and check for a PPO update. If the game itself has changed, use a launcher that supports that build.

## Changes carried over from 1.3.0.1

- Continue playing PPO with Geoplanetical 1.3.0. Party politics, historical conflicts, control borders and army orders use the updated game systems.
- Steam may replace the game files and leave an older PPO installation behind. If the launcher recognizes your previous GeoMods selection, **Update** reapplies it using your matching local Workshop files.
- Standalone PPO now gives the game more time to draw the menu on slower starts. If the game is still loading, let it finish before trying again.
- Standalone PPO remains the default. Optional compatibility covers 14 individual modules and six combinations. Your existing PPO-managed selections keep their own save folders.

### Play with All 14

1. Close the game and turn off any separate GeoMods auto-installer. If you already installed GeoMods directly, follow the switching instructions above.
2. Let Steam download these four Workshop items into the same Steam library as Geoplanetical. The launcher reads them locally. Keep the matching versions available.

| Workshop item | Required version |
|---|---|
| [GeoMods Complete](https://steamcommunity.com/sharedfiles/filedetails/?id=3842291085) | 2.7.0 |
| [GeoMusic](https://steamcommunity.com/sharedfiles/filedetails/?id=3837059306) | 3.1.3 |
| [GeoSaga](https://steamcommunity.com/sharedfiles/filedetails/?id=3845452168) | 1.1.3 |
| [GeoEra](https://steamcommunity.com/sharedfiles/filedetails/?id=3855765829) | 2.3.1 |

3. Choose **All 14 GeoMods** on the main screen and apply the selection. The launcher checks the files before changing the game. If Steam supplies different files, use another verified selection or continue with standalone PPO.
4. Start a new campaign. Choose **Play 2026** for GeoSaga. A 1950 start disables the modern story and retains modern political data.

**Save compatibility** — Each selection has its own local saves and autosaves outside Steam Cloud. Back up the `ppo-geomods` folder in your Geoplanetical profile. Keep the matching launcher and Workshop files. GeoMods code and media come from your own local items. PPO adapts these pinned versions to the Windows hotfix. Reapply the same selection to resume a campaign. Choose **Standalone PPO** to return to standard saves. Existing saves stay in place.

**Command and achievements** — GeoCommand takes over from PPO Frontline in All 14. Orders and automation require executive control. Wait for deployed units before drawing orders. Selections without GeoCommand keep PPO Frontline. The GeoMods Cheats, Politics and Country Creator features disable achievements. Review native module permissions separately.

See the [compatibility guide](launcher/GEOMODS.md) for more details.

Fixed migration totals after territory changes so rounding no longer triggers a correction on reload.

## Where to start

- **New Game → Create Party** to choose an ideology and start your own party.
- **Politics → Legislative agenda** for the seat chart. Hover over a seat for the party name or select it to open the party’s leaders and ideology.
- **My Party** for Congress, campaigns, staff plans, foreign funding, and uprisings.
- **Defense → Historical Conflicts** to browse wars, check who controls territory, and review peace options.
- **Defense → Frontline** or **At War** to organize armies and issue orders on the war map.

You can continue an existing campaign. Start a new game to load the January 1, 2026 opening register. PPO includes its opening names and portrait assets. The two Workshop party identity mods can be disabled.

### Campaign features

- Found a party with a quick preset or choose how its members divide among currents. The opening seat and support previews show limits. Check the actual result after founding.
- Register a branch under My Party, meet residents and invite contacts to join. Review your staff assignments and law forecasts before committing resources.
- In a minority government, review the signatories and bill deadline under Support Agreement. Filing the agreed bill fulfills the promise even if the vote fails. Older agreements keep their original terms.
- A foreign grant is a one-time choice by default. A continuing arrangement allows up to three grants in two years. Each payment needs a new decision. Withdrawing ends future requests and leaves accepted grants in place.
- Eligible uprising donors may offer equipment from spare stocks. Leave seven days for delivery and keep a qualifying headquarters, or return the shipment. At declaration, choose the founding charter or review individual bills after victory.
- In Buildings, apply one program while keeping other edits open. Research lists can be filtered by era. Press **J** on the globe to see active blocs. Search by group or member, then select a bloc to see its labels across connected territory. Press **J** again or Escape to close.

### Recovery

Use **Options → Repair PPO** to rebuild known files, or **Options → Restore original game** to return to Steam files. If interrupted, reopen the same launcher and choose **Recover**. Saves, settings and optional modules stay in place. Disable optional modules separately in **Manage Mods**. Keep PPO campaigns for a compatible PPO version.

If Steam refreshes the game, run the current launcher again. For an unknown build or a mixed installation, keep all original backups and other mods. Check for a compatible PPO release. Steam’s **Verify integrity** can replace other changes. Older backup files can remain in a separate folder under the game’s resources directory. Do not mix different versions of those files.

### Frontline orders in selections without GeoCommand

Select an army above the command console or press **+** to group divisions from the map or roster. Click the highlighted contact line to assign the whole front, or drag along it to assign a sector.

Choose **Save & Hold** to defend the assigned line. To attack, select **Set objective**, pick a province, review the arrow, and choose **Save & Advance**. For an army already at the front, **Hold** stops its push while it continues defending. **Advance** resumes its saved objective when the route is valid. The army's order shows its activity and any reason it is waiting.

The center of the dashed objective line follows the far edge of the target province. Its ends can extend into neighboring provinces to make the line easier to see at wide zoom. A small dot sits halfway between the arrowhead and the border.

Armies can run orders in parallel. Queue a follow-on order to start after the current objective is secured. When an advance finishes, its arrow disappears and the army takes up the connected front nearest the objective. A queued order starts from that front. Saved campaigns retain the armies, colors, postures, and queued orders.

[Detailed gameplay guide, sources, and credits](docs/gameplay-reference.txt)

## Native modding modules

Both modules are optional. Close the game and choose **Options → World Politics**. In **Manage Mods**, review the code permission, enable **PPO World Politics** if you want it, and restart. Its Mods page lists relations,
organizations, current wars, sanctions, territory, and recent world events.
The module follows the game's own code approval and keeps the campaign eligible for
Steam achievements.

For a separate sandbox campaign, choose **Options → Scenario Rules** to add
**PPO Scenario Rules** and authorize it the same way. This module acts as your
country's government, queues organization invitations and trade negotiations,
imposes sanctions, and supports province transfers and single-province secession.
Its Mods page lists commands and receipts. A queued request normally returns a
receipt on the next game day. Enabling this module disables Steam achievements
for the campaign. To set an optional restriction on applications to a particular
organization, configure `organizationBarriers` in the installed `rules.json` as an
array of objects containing `countryKey` and `organizationId`, then restart.

The launcher never grants code permissions or changes your mod order. Review each module independently. You can disable it in Manage Mods. Keep your custom rules file before moving or removing a module.
