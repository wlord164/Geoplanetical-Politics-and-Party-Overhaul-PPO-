"use strict";

const { createHash } = require("node:crypto");
const targets = require("./native-hooks-128.json");

const normalize = text => text.replaceAll("\r\n", "\n");
const hash = text => createHash("sha256").update(text).digest("hex");

// The source modules retain the authored PPO edits. This table retargets their
// anchor strings and embedded engine bindings to the pinned 1.2.8 bundles.
function createNativePatcher(kind, replaceUnique) {
  const hooks = targets[kind];
  let index = 0;

  function replace(source, before, after) {
    const hook = hooks[index++];
    if (!hook || hash(normalize(before)) !== hook[0]) {
      throw new Error("Unexpected PPO " + kind + " hook at " + index);
    }
    const anchor = hook[1] ?? normalize(before);
    const authored = normalize(after);
    if (!hook[2]) return replaceUnique(source, anchor, authored);
    if (hash(authored) !== hook[2]) {
      throw new Error("Unexpected PPO " + kind + " replacement at " + index);
    }

    let replacement = "";
    let offset = 0;
    for (const [start, end, text] of hook[3]) {
      replacement += authored.slice(offset, start) + text;
      offset = end;
    }
    return replaceUnique(source, anchor, replacement + authored.slice(offset));
  }

  replace.native = (source, before, after) => replaceUnique(source, normalize(before), normalize(after));
  replace.finish = source => {
    if (index !== hooks.length) {
      throw new Error("Incomplete PPO " + kind + " patch");
    }
    return Buffer.from(source);
  };
  return replace;
}

module.exports = { createNativePatcher };
