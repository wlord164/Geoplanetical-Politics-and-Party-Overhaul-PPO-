# Politics and Party Overhaul (PPO)

Lead a party, build a coalition, organize an uprising or command armies in historical conflicts.

**PPO 1.3.2.2** targets Geoplanetical **1.3.2** on Windows x64, Steam build **27758665** (Windows depot 940231, manifest 6557064205938147011). Use the current public Steam branch and allow 5 GB free on the library drive.

[Download PPO.exe](https://github.com/wlord164/Geoplanetical-Politics-and-Party-Overhaul-PPO-/releases/latest/download/PPO.exe) · [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3838163891) · [Release archive](https://github.com/wlord164/Geoplanetical-Politics-and-Party-Overhaul-PPO-/releases)

## December 31 cumulative update

**Wars and uprisings**
- Declaring an uprising now starts the civil war and lets you keep playing as the breakaway.
- New countries start with a clean uprising history. Their parties get a share of funds, activists and members based on population.
- Frontline keeps the line after an advance so the next order can start if your troops can reach it.
- After white peace, the same rival governments can fight again and reunify the country through a decisive victory.

**Politics and maps**
- Open a party profile from its card or by clicking its seats in the assembly.
- Press **J** to see active blocs and search by name or member. Historical Conflicts search works again.
- Party forecasts now account for changing voter contacts and economic growth.

**Also included**
- Updated political borders, laws and surrender rules for 1.3.2. Company credit follows deposits when currencies change.
- **GeoMods** checks optional setups automatically. Keep older combined saves with their original versions.

Use standalone PPO for single-player. Online multiplayer is unverified. Open **GeoMods** to check an optional selection. Compatible official updates can pass automatically without a new PPO release. Mismatched builds, incomplete downloads or conflicting edits block that selection. You must approve the code before applying it. Wlord maintains PPO and its launcher and fixes PPO-side conflicts. OmagaGod maintains [GeoMods](https://steamcommunity.com/sharedfiles/filedetails/?id=3842291085).

## Install or update

1. Close the game. Back up your Geoplanetical profile, saves and previous launcher. Let Steam finish updating the game.
2. Download **PPO.exe** to a writable folder outside Steam or choose **Check for updates → Get update** in your existing launcher. Workshop subscribers should copy the refreshed PPO.exe from steamapps/workshop/content/940230/3838163891 to a writable folder outside Steam. Subscription alone does not apply the overhaul.
3. Open the **1.3.2.2** launcher outside Steam. Confirm the game folder. Choose **Install** or **Update**, then **Play**. If you already see **Play**, the installed files match. Use a new save slot. If a previous version damaged party balances or interrupted an uprising, use a save from before the split. Start a new campaign for corrected opening balances.

The portable launcher includes the patch. Standalone play needs no extraction, Node.js or optional code approval. For older builds keep the matching previous release. Never mix builds.

## Existing GeoMods campaigns

Open **Campaigns** to identify the setup. Keep the original game, launcher, Workshop files and the entire ppo-geomods folder. Combined saves and autosaves are local, outside Steam Cloud. Older combined saves require their original versions. PPO never converts them. New combinations use a separate folder per verified setup. [Compatibility and recovery details](launcher/GEOMODS.md)

If you ran a separate GeoMods installer, restore its changes with the original installer first. Only remove a GeoMods auto-install command from Steam Launch Options if present. Keep other options and backups intact.

## Where to start

- **New Game → Create Party** to choose an ideology and start your own party.
- **Politics → Legislative agenda** for the seat chart. Hover over a seat for the party name or select it to open the party’s leaders and ideology.
- **My Party** for Congress, campaigns, staff plans, foreign funding, and uprisings.
- **Defense → Historical Conflicts** to browse wars, check who controls territory, and review peace options.
- **Defense → Frontline** or **At War** to organize armies and issue orders on the war map.

Use a compatible standalone campaign. Start a new game to load the January 1, 2026 opening register. PPO includes its opening names and portrait assets. The two Workshop party identity mods can be disabled.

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

### Frontline orders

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
