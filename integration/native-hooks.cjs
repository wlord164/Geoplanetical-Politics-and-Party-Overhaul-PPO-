"use strict";

const { createHash } = require("node:crypto");
const targets = require("./native-hooks-130.json");

const normalize = text => text.replaceAll("\r\n", "\n");
const hash = text => createHash("sha256").update(text).digest("hex");

// The source modules retain the authored PPO edits. This table retargets their
// anchor strings and embedded engine bindings to the pinned 1.3.0 build 27653674 bundles.
function createNativePatcher(kind, replaceUnique, geoCommand = false) {
  const hooks = targets[kind];
  let index = 0;
  function apply(source, anchor, replacement, label) {
    // Consume the same verified positions, omitting the entire Frontline group.
    if (geoCommand && replace.frontline) return source;
    try { return replaceUnique(source, anchor, replacement); }
    catch (error) { throw new Error("PPO " + kind + " " + label + " failed: " + error.message, { cause: error }); }
  }

  function replace(source, before, after) {
    const hook = hooks[index++];
    if (!hook || hash(normalize(before)) !== hook[0]) {
      throw new Error("Unexpected PPO " + kind + " hook at " + index);
    }
    const anchor = hook[1] ?? normalize(before);
    const authored = normalize(after);
    if (!hook[2]) return apply(source, anchor, authored, index);
    if (hash(authored) !== hook[2]) {
      throw new Error("Unexpected PPO " + kind + " replacement at " + index);
    }

    let replacement = "";
    let offset = 0;
    for (const [start, end, text] of hook[3]) {
      replacement += authored.slice(offset, start) + text;
      offset = end;
    }
    return apply(source, anchor, replacement + authored.slice(offset), index);
  }

  replace.finish = source => {
    if (index !== hooks.length) {
      throw new Error("Incomplete PPO " + kind + " patch");
    }
    return Buffer.from(kind === "worker" ? require("./public-reads.cjs").bindPublicReads(source, geoCommand) : source);
  };
  return replace;
}

module.exports = { createNativePatcher };
