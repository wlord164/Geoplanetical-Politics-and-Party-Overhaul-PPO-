"use strict";
// Preserve reader identities and media checks for recovery of existing installations.
// No composition recipes or third-party code are included in this release.
const fs = require("node:fs");
const zlib = require("node:zlib");
const { packages, media } = require("./geo-inputs.json");
const profiles = require("./geo-1302.json").map(({ names, reader }) => ({ names, reader }));
const modules = Object.fromEntries(packages.map(({ module, id, title, version }) =>
  [module, { id, title, version, media: media[module] || {} }]));
fs.writeFileSync(process.argv[2], zlib.gzipSync(JSON.stringify({ profiles, modules })), { flag: "wx" });
