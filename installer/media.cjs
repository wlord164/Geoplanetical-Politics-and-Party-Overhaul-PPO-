"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");

const size = 29132231;
const digest = "a376fba4d25b94c415e038a2a77ea77c9789d200bcf0b6827231c51a4029d49d";

// Append packed files after the unmodified stock payload. Relative renderer
// URLs work offline and the existing archive transaction owns every image.
function collectMedia(entries, offset) {
  if (entries["ppo-media"]) throw Error("Unexpected PPO media directory");
  const files = Object.create(null);
  entries["ppo-media"] = { files };
  const parts = [];
  for (const folder of ["historical-identity-assets", "opening-register-portraits"]) {
    const dir = path.join(__dirname, "..", folder);
    const group = Object.create(null);
    files[folder] = { files: group };
    for (const name of fs.readdirSync(dir).sort()) {
      if (!/^[a-z0-9][a-z0-9.-]*\.(jpg|jpeg|webp|png)$/.test(name)) throw Error("Unexpected media file " + name);
      const bytes = fs.readFileSync(path.join(dir, name));
      const hash = createHash("sha256").update(bytes).digest("hex");
      group[name] = { size: bytes.length, offset: String(offset),
        integrity: { algorithm: "SHA256", hash, blockSize: 4194304, blocks: [hash] } };
      offset += bytes.length;
      parts.push(bytes);
    }
  }
  const data = Buffer.concat(parts);
  if (data.length !== size || createHash("sha256").update(data).digest("hex") !== digest)
    throw Error("PPO media is incomplete or changed. Extract a fresh copy of the ZIP.");
  return data;
}
module.exports = { collectMedia, size, digest };
