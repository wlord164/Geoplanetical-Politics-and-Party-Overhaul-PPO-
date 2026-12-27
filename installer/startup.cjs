"use strict";
// Build both modes from the same launch policy. Leave the safe-mode retry,
// graphics checks and five-minute menu timeout to the game.
const names = ["startup-guard.js"];

function launchService(name, source) {
  function change(anchor, text) {
    const index = source.indexOf(anchor);
    if (index < 0 || index !== source.lastIndexOf(anchor)) throw Error("Unexpected startup code in " + name);
    source = source.slice(0, index) + text + source.slice(index + anchor.length);
  }
  if (name === "startup-guard.js") {
    change("const FIRST_FRAME_DEADLINE_MS = 10000;", "const FIRST_FRAME_DEADLINE_MS = 60000;");
    return source;
  }
  // Geoplanetical 1.3.1 handles both menu and first-frame reveal natively.
  throw Error("Unknown launch service");
}
module.exports = { names, launchService };
