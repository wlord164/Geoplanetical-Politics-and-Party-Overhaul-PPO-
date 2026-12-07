"use strict";

const fs = require("node:fs");
const path = require("node:path");

const moduleIds = {
  world: "ppo-world-politics",
  rules: "ppo-scenario-rules",
};

function installNative(profile, mode) {
  if (!Object.hasOwn(moduleIds, mode)) throw new Error("Choose world or rules.");
  const id = moduleIds[mode];
  const mods = path.join(path.resolve(profile), "mods");
  const source = path.join(__dirname, "native-mods", id);
  const files = mode === "world" ? ["mod.json", "main.js"] : ["mod.json", "main.js", "rules.json"];
  fs.mkdirSync(mods, { recursive: true });
  const target = path.join(mods, id);
  for (const entry of fs.readdirSync(mods, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === id) continue;
    const manifest = path.join(mods, entry.name, "mod.json");
    if (!fs.existsSync(manifest)) continue;
    try {
      if (JSON.parse(fs.readFileSync(manifest, "utf8").replace(/^\uFEFF/, "")).id !== id) continue;
    } catch (error) {
      if (error instanceof SyntaxError) continue;
      throw error;
    }
    throw new Error("Another local folder already provides " + id + ": " + entry.name);
  }
  if (fs.existsSync(target)) {
    if (!fs.lstatSync(target).isDirectory() || !files.every(file => {
      const installed = path.join(target, file);
      return fs.existsSync(installed) && fs.lstatSync(installed).isFile() &&
        (file === "rules.json" || fs.readFileSync(installed).equals(fs.readFileSync(path.join(source, file))));
    })) throw new Error("The existing module differs. Move its folder aside before installing this version.");
    return target;
  }
  const staged = fs.mkdtempSync(path.join(path.dirname(mods), ".ppo-native-"));
  try {
    for (const file of files) fs.copyFileSync(path.join(source, file), path.join(staged, file), fs.constants.COPYFILE_EXCL);
    fs.renameSync(staged, target);
  } finally {
    if (fs.existsSync(staged)) {
      for (const file of fs.readdirSync(staged)) fs.unlinkSync(path.join(staged, file));
      fs.rmdirSync(staged);
    }
  }
  return target;
}

if (require.main === module) {
  try {
    const [mode = "world", customProfile] = process.argv.slice(2);
    if (!customProfile && !process.env.APPDATA) throw new Error("Pass the Geoplanetical profile folder.");
    const destination = installNative(customProfile || path.join(process.env.APPDATA, "Geoplanetical"), mode);
    console.log("Installed " + destination + ". Authorize the code in Manage Mods and restart the game.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { installNative };
