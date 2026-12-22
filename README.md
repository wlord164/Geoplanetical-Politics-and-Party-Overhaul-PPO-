# Politics and Party Overhaul (PPO)

PPO expands party politics, elections, uprisings and historical conflicts in Geoplanetical.

**PPO 1.2.9.1** runs on Windows x64 with Geoplanetical **1.2.9**. The supported Steam Windows files come from build 27575319, depot 940231, manifest 2280322723786490696. Allow 5 GB free on the Steam library drive.

[Download PPO.exe](https://github.com/wlord164/Geoplanetical-Politics-and-Party-Overhaul-PPO-/releases/latest/download/PPO.exe) · [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=3838163891)

## Install or update

1. Close Geoplanetical and let Steam finish updating. Back up your campaign and use **Save As** in a fresh slot the first time you play.
2. Save **PPO.exe** in a writable folder outside Steam. Open it and confirm the game path. Use **Choose folder** if needed.
3. Choose **Install** or **Update**, including after a previous CMD installation. Then choose **Play**. Steam can also launch the installed game.

The launcher includes the patch. No ZIP extraction, Node.js or script approval is required for core PPO. It checks GitHub for releases. **Get update** saves a verified, numbered launcher beside the original. Open the new version and apply the update. Keep the old one for recovery. Offline, the embedded release still works with its matching game files.

Workshop subscribers can copy **PPO.exe** from the Steam library under `steamapps/workshop/content/940230/3838163891/` and follow the same steps. Subscription retains the optional flag and does not run or install PPO. Never run setup inside the Workshop folder.

## What’s new

- Core PPO now reads political, economic, law, movement, province and war information through the game’s API where it provides the required data. Custom party commands, simulation rules and in-game screens still require PPO’s compatible game files.
- The optional World Politics page now tracks additional movement, civil war and war participant events. Existing users can update it through **Options** and review the new version in **Manage Mods**.
- This release includes the My Party interface and law display fixes, party AI improvements and the modern opening register.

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
