# Politics and Party Overhaul (PPO)

A Geoplanetical mod that expands party politics, elections, uprisings, and historical conflicts.

## Install or update

Requires **Geoplanetical 1.2.8 on Windows Steam (build 27532959, depot manifest 6489347635860448868)**, [Node.js LTS](https://nodejs.org/en/download), and about 4 GB free on the Steam library drive.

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

### Optimization update

- Existing PPO 1.2.8 installations can update directly from the previous release. Keep the entire extracted folder together. The installer packs portraits and flags into the game archive for offline use.
- The political map prepares visible labels first. Searching for a bloc reuses its labels while the selected bloc and map remain unchanged.
- Frontline reuses army and formation lookups within each view. Orders, campaign rules and the save format are unchanged.

### What changed

- Found a party with a quick preset or choose how its members divide among currents. The opening seat and support previews show limits. Check the actual result after founding.
- Register a branch under My Party, meet residents and invite contacts to join. Review your staff assignments and law forecasts before committing resources.
- In a minority government, review the signatories and bill deadline under Support Agreement. Filing the agreed bill fulfills the promise even if the vote fails. Older agreements keep their original terms.
- A foreign grant is a one-time choice by default. A continuing arrangement allows up to three grants in two years. Each payment needs a new decision. Withdrawing ends future requests and leaves accepted grants in place.
- Eligible uprising donors may offer equipment from spare stocks. Leave seven days for delivery and keep a qualifying headquarters, or return the shipment. At declaration, choose the founding charter or review individual bills after victory.
- In Buildings, apply one program while keeping other edits open. Research lists can be filtered by era. Press **J** on the globe to see active blocs. Search by group or member, then select a bloc to see its labels across connected territory. Press **J** again or Escape to close.

### Recovery

Keep a copy of your campaign before upgrading and use Save As for the first updated save. If Steam has refreshed the game, close it and run the new installer again. If installation is interrupted, leave the backups in place and rerun the installer. If PPO reports an unknown build or changed files, stop and preserve those files. Restore the matching originals or verify the game through Steam before installing a compatible PPO version. Steam verification can replace other game-file changes. Keep your separate mod backups.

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
