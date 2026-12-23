"use strict";
// Build both modes from the same launch policy. Leave the safe-mode retry,
// graphics checks and five-minute menu timeout to the game.
const names = ["startup-guard.js", "main.js"];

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
  if (name !== "main.js") throw Error("Unknown launch service");
  // The renderer can reach the menu without ready-to-show. Consume either
  // signal once. Keep the guarded IPC and native monitor/fullscreen logic.
  const ready="win.once('ready-to-show', () => {\n    startupGuard.markFirstFrame();\n    showAtLaunch();\n  });";
  const done="() => startupGuard.markBootDone()";
  change(ready, [
     "const launchWindow=win;",
     "  const revealOnFrame=()=>{",
     "    if(win!==launchWindow||win.isDestroyed())return;",
     "    startupGuard.markFirstFrame();",
     "    showAtLaunch();",
     "  };",
     "  win.once('ready-to-show',revealOnFrame);",
     "  win.ppoMenuReady=()=>{",
     "    delete launchWindow.ppoMenuReady;",
     "    launchWindow.removeListener('ready-to-show',revealOnFrame);",
     "    if(win!==launchWindow||win.isDestroyed()||win.isVisible()||win.isMinimized())return;",
     "    diagnostics.write('info','ppo.menu-reveal','Showing the loaded menu');",
     "    revealOnFrame();",
     "  };"].join('\n'));
  change(done, "()=>{startupGuard.markBootDone();win?.ppoMenuReady?.()}");
  return source;
}
module.exports = { names, launchService };
