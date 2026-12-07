# Politics and Party Overhaul (PPO)

A Geoplanetical mod that expands party politics, elections, uprisings, and historical conflicts.

## Install or update

Requires **Geoplanetical 1.2.3 on Windows Steam (depot manifest 4704045698912176226)**, [Node.js LTS](https://nodejs.org/en/download), and about 4 GB free on the Steam library drive.

1. Close Geoplanetical and extract the PPO ZIP into a new folder.
2. Run `Install Party Mod.cmd` from the newly extracted folder, even if PPO is already installed.
3. Launch Geoplanetical through Steam.

To remove PPO, close the game and run `Restore Original Game.cmd` from that folder. Keep PPO campaign saves for use with a compatible PPO installation.

## Where to start

- **New Game → Create Party** to choose an ideology and start your own party.
- **Politics → Legislative agenda** for the seat chart. Hover over a seat for the party name or select it to open the party’s leaders and ideology.
- **My Party** for Congress, campaigns, staff plans, foreign funding, and uprisings.
- **Defense → Historical Conflicts** to browse wars, check who controls territory, and review peace options.
- **Defense → Frontline** or **At War** to organize armies and issue orders on the war map.

You can continue an existing campaign. Start a new game to load the January 1, 2026 opening register. PPO includes its opening names and portrait assets. The two Workshop party identity mods can be disabled.

### Frontline orders

Select an army above the command console or press **+** to group divisions from the map or roster. Click the highlighted contact line to assign the whole front, or drag along it to assign a sector.

Choose **Save & Hold** to defend the assigned line. To attack, select **Set objective**, pick a province, review the arrow, and choose **Save & Advance**. For an army already at the front, **Hold** stops its push while it continues defending. **Advance** resumes its saved objective when the route is valid. The army's order shows its activity and any reason it is waiting.

The center of the dashed objective line follows the far edge of the target province. Its ends can extend into neighboring provinces to make the line easier to see at wide zoom. A small dot sits halfway between the arrowhead and the border.

Armies can run orders in parallel. Queue a follow-on order to start after the current objective is secured. When an advance finishes, its arrow disappears and the army takes up the connected front nearest the objective. A queued order starts from that front. Saved campaigns retain the armies, colors, postures, and queued orders.

[Detailed gameplay guide, sources, and credits](docs/gameplay-reference.txt)

## Native modding modules

The ZIP includes two Geoplanetical code mods. With the game closed, run
`node install-native.cjs world` from the extracted PPO folder. Launch the game, authorize
**PPO World Politics** in **Manage Mods**, and restart. Its Mods page lists relations,
organizations, current wars, sanctions, territory, and recent world events.
The module follows the game's own code approval and keeps the campaign eligible for
Steam achievements.

For a separate sandbox campaign, run `node install-native.cjs rules` to add
**PPO Scenario Rules** and authorize it the same way. This module acts as your
country's government, queues organization invitations and trade negotiations,
imposes sanctions, and supports province transfers and single-province secession.
Its Mods page lists commands and receipts. A queued request normally returns a
receipt on the next game day. Enabling this module disables Steam achievements
for the campaign. To set an optional restriction on applications to a particular
organization, configure `organizationBarriers` in the installed `rules.json` as an
array of objects containing `countryKey` and `organizationId`, then restart.

Both install commands accept an optional second argument for a custom profile
folder. Disable or remove each module through Manage Mods independently.
