# Politics and Party Overhaul (PPO)

PPO expands party politics, elections, uprisings and historical conflicts in Geoplanetical.

**PPO 1.3.0.1** runs on Windows x64 with Geoplanetical **1.3.0**. Update to Steam build 27629646, Windows depot 940231, manifest 1527616888553207334. The launcher verifies the game files before installing. Allow 5 GB free for standalone PPO or 6 GB for compatibility mode, plus space for Workshop items, on the Steam library drive.

[Download PPO.exe](https://github.com/wlord164/Geoplanetical-Politics-and-Party-Overhaul-PPO-/releases/latest/download/PPO.exe) · [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3838163891)

## Install or update

1. Close Geoplanetical and let Steam finish updating. Back up your campaign and use **Save As** in a fresh slot the first time you play.
2. Save **PPO.exe** in a writable folder outside Steam. Open it and confirm the game path. Use **Choose folder** if needed.
3. Choose **Install** or **Update**, including after a previous CMD installation. Then choose **Play**. Steam can also launch the installed game.

When you first load an older campaign, 1.3.0 can update anti-air equipment prices, rebuild base siege status from territory and add historical event records. Keep the original save and use the same PPO configuration that created it.

The launcher includes the patch. No ZIP extraction, Node.js or script approval is required for core PPO. It checks GitHub for releases. **Get update** saves a verified, numbered launcher beside the original. Open the new version and apply the update. Keep the old one for recovery. Offline, the embedded release still works with its matching game files.

If you use Steam Workshop, copy PPO.exe to a writable folder outside Workshop before opening it. Check the version in the launcher. The GitHub link above always points to the latest release.

## What’s new in 1.3.0.1

- Continue playing PPO with Geoplanetical 1.3.0. Party politics, historical conflicts, control borders and army orders use the updated game systems.
- Steam may replace the game files and leave an older PPO installation behind. If the launcher recognizes your previous GeoMods selection, **Update** reapplies it using your matching local Workshop files.
- Standalone PPO now gives the game more time to draw the menu on slower starts. If the game is still loading, let it finish before trying again.
- Standalone PPO remains the default. Optional compatibility covers 14 individual modules and six combinations. Your existing PPO-managed selections keep their own save folders.

### Play with All 14

1. Close the game and turn off any separate GeoMods auto-installer. If you previously installed GeoMods directly, back up its campaigns and use its own restore option. Then install or update PPO.
2. Let Steam download these four Workshop items into the same Steam library as Geoplanetical. The launcher reads them locally. Keep the matching versions available.

| Workshop item | Required version |
|---|---|
| [GeoMods Complete](https://steamcommunity.com/sharedfiles/filedetails/?id=3842291085) | 2.7.0 |
| [GeoMusic](https://steamcommunity.com/sharedfiles/filedetails/?id=3837059306) | 3.1.3 |
| [GeoSaga](https://steamcommunity.com/sharedfiles/filedetails/?id=3845452168) | 1.1.3 |
| [GeoEra](https://steamcommunity.com/sharedfiles/filedetails/?id=3855765829) | 2.3.1 |

3. Open **Options → GeoMods Compatibility**, enable it, select **All 14** and apply. The launcher checks the files before changing the game. If Steam supplies different files, use another verified selection or continue with standalone PPO.
4. Start a new campaign. Choose **Play 2026** for GeoSaga. A 1950 start disables the modern story and retains modern political data.

**Save compatibility** — Each selection has its own local saves and autosaves outside Steam Cloud. Back up the `ppo-geomods` folder in your Geoplanetical profile. Keep the matching launcher and Workshop files. GeoMods code and media come from your own local items. PPO adapts these pinned versions to the Windows hotfix. Reapply the same selection to resume a campaign. Disable compatibility to return to standalone saves. Existing saves stay in place.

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
