"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { version, patchRenderer, patchWorker, sha256 } = require("./patch.cjs");
const startup = require("./installer/startup.cjs");
const { withInstallerTransaction } = require("./installer/transaction.cjs");
// Windows Steam depot 940231, manifest 6557064205938147011.
const currentStock = {
  version,
  build: 27758665,
  archive: "ff34e7cc014abefb4809b452e334909f21b6a793fae95b44ff214aa4cb9a3ad1",
  payload: "e2099babe66c1766f418aa162b4cdeff8f910569edb04e0795bb9a7f3337b3ab",
  executable: "25bac23b26e65f9529d60a11105fc73f2034f7a78bc05add172c7f4a69618642",
  renderer: "52a54690e25b09e8768858b2a09990b31f1ccc24d918932fd024c82f1179a151",
  worker: "e4f42e24e6cff1e1987a892fa2174323758cd412d931b583102ea037e44b1027",
};

const stockDataHashes = {
  "app.asar.unpacked/renderer/runtime-data/mod-api.json": "c4628bc66b1feee49f87bf91ba8b03f4ea1255d4433da6e226d01e0594dbd737",
  "app.asar.unpacked/renderer/economic-t0-checkpoint.json.gz": "2d8b1cfe6240da8952446f89d0f7eb8c713537e2e37372c4e04974a474e4b1cf",
  "app.asar.unpacked/renderer/economic-t0-checkpoint.meta.json": "a3e87def1b76bfad36cbc90e86ea7ac1e2f5ad17e120e52663200ef5e1a95118",
  "app.asar.unpacked/renderer/runtime-data/law-defaults.json.gz": "c674bc8d2224ac23026dae0495f56f32a28d5c91a1dbc9f463a80df437551963",
  "app.asar.unpacked/renderer/runtime-data/transport-calibration.json.gz": "15084a54ac69ea317f8f174afd2f9bf1a3c1e5f696ca7df3b1adeb1ef0b09a1d"
};

const previousStock = [{
  version: "1.3.1",
  build: 27688700,
  archive: "3305dcecffb52ec8f0fed8692cccc1658bb38cb543e5df066fce94d0b1e03fd5",
  payload: "01ff3783e9d90a656c03c685a074be6a2357e13c982313d9663f362408bd840f",
  executable: "ebe97573aa0c71981c2982e74ae121a44ad1623d5cdc13ab01bf327c50d3417c",
  renderer: "d9d65e11887b91b8d8cb9c7c19828e22f1fbf869d6cf3f811eb1230c2313bb45",
  worker: "c02924b02abea2398bd1e3d0012212fe4773572e188d567682bce04d28530aa8",
}, {
  version: "1.3.0",
  build: 27653674,
  archive: "18195e03a35e77b234ec67a91acac37582b4eab0132b6800c4b194f7535358d1",
  payload: "cbffb3ec69727f783c471363690d37d8326a6a17743397bd0ea60b6ee0b9c255",
  executable: "6c80f3c8a6fec61bf03a5fd6f22b1d7e30f9dd655ca2c624fff4c2783fd1585f",
  renderer: "632da21f812ed164b7fb77b0e0635e477aac2e8531e6ba439c8e5c49181bbaff",
  worker: "8ab7eea92d15c854f980ddfa11f1cb13cfa31bfc804c9f4393cf35d6348481af",
}, {
  version: "1.3.0",
  build: 27629646,
  archive: "5b597df6b90e383503995d1ace9df08749f221e3cf4002c69b993daf9d7d30c8",
  payload: "bbc8d2c1ad82cccb1717cebdb06bbca19ea852fe657667b68a63a55c34ea7032",
  executable: "92d84ca45a7850c5f28473270cb527f0d9a1e51377a0fd8747d53e07c32772b1",
  renderer: "5a2cbbed4cfabb51d99cc1f3ccad946f2f4a7da3d354108dd959d1871d376d8f",
  worker: "aff9b1c1399accc5d69e3d9eacbc6cbbc4290469de52f6f82a0c987b3e48d22a",
}, {
  version: "1.2.9",
  build: 27575319,
  archive: "6f47498a3052451f2e53b44932fcd0d7c619ea18bd47b1be839dde8037e00429",
  payload: "86d687aabb18785373b548b781c4e4e8a5f64311cf318296cf5d83844f5ce962",
  executable: "b134c040234f2d498966937972f2e4323c8f79f9acecd3cf32bf5675def648e7",
  renderer: "3b2189d4f80f758b2ac80f910e81df7765c806798c7f5903044f3b00b1d194f7",
  worker: "0b0a8fb54fefd5e93ad741b1053d277c4a50c639af363ba196e9a5c8c252d1b5",
}, {
  version: "1.2.8",
  build: 27532959,
  archive: "963ffbb2f07ae8860bd0f10c53576026cceb72acde049c7d711a10899c53e48f",
  payload: "11c4692dbb455a4d3b03b7288341c607af070cc64645b7454456e0a80fd907e6",
  executable: "cbac8f3172032e91c22e5e40dfc69349b8b74d7cb100029b00b555055407c82c",
  renderer: "c8cf5ea6fa994b37b9739659ba797f26e93f0ecf1381035ca685172dd89eb91e",
  worker: "8bf0e7fa365029b6397afc550296779d87eda99a2faa3f3292f31daf06419951",
}, {
  version: "1.2.3",
  build: 27215608,
  archive: "20d244d7e5e49c9cb4f0e28ee1dc58548e69ad56aaea21d78fe3672b3b6e847f",
  payload: "208917f733273db7a7270d9bd58cafb6bae85395d188cfbb438b5122c9f32268",
  executable: "6b53cdab1a97317d00fd02b5c7fe6471f1b44c86929ac379b1029f2392d36048",
  worker: "6b6bd75d1b54ce280fa7ce6395c2c38d5ba53f2a4931d1b2dacfd841273385d9",
  renderer: "e42fd0c369fa562d180a601d3a4963f4447d726ec190b3c8d4a231a079aaab21",
}, {
  version: "1.2.3",
  build: 27214255,
  archive: "c9f31c4c347608933b591c2e8e03c0388d85deb4667fe799942e7ab80d1156ed",
  payload: "56c4ae2df2bc58324cc9a3726e0f1c04986aafbc159c03b815661f99ce77cbb1",
  executable: "53c08353e16054387a12c273438f0ee711d0716ed185d09a3ff1f60866fd7410",
  renderer: "d48f1b77668fdaa01b594fff1fe5e67dabb2819ded9eb492cf33d0a80cfe0a94",
  worker: "6b6bd75d1b54ce280fa7ce6395c2c38d5ba53f2a4931d1b2dacfd841273385d9",
}, {
  version: "1.2.2",
  build: 27160664,
  archive: "aed271a2cf3c1cd585aa9fc597c8e7f1dc721a46feb0b17825ad59742fd74fb4",
  payload: "1dc25034dfc2604c4c9ab9d66e3aed37a43d8d8b04448e0eae129003395bd4b5",
  executable: "d4e469d7760a67d567ddcd44871ada8c16bac317ccce0ed8807089a12ef47b0d",
  worker: "d9025bbe8d48a6600d1fd2c1bcb6e90f6e2fdf9055282cb46d947089d49391da",
  renderer: "46b8908613ff8befa40e7c76a35196ce8b2769df92f2cfbee40b557d3518252a",
}, {
  version: "1.2.1",
  archive: "ea08383c585f646b0416edfce7738b06ba4ae060a33a82a7415d79ba582935cd",
  payload: "a557a10ed99139cfc035b67397ba4cf6fa6be417d3fcf856c32662c9aa6f6e66",
  executable: "26903bd6b3ba427bfb674bd0f2ece748017bbec699e7398487c355d212994c61",
  worker: "f9fbcf5adfa76e939b804ab9c42073e8d6f19d5fa8c2cb17facc201ebc289990",
}, {
  version: "1.2.0",
  archive: "644f6ca44abe78d63118b46b8b6f265eaf62346d5145e4997858ebfcf6334839",
  payload: "bb2c7666c6f6fc5c219e43fab55edc7697f66f2f831109f77b96034371d09b0a",
  executable: "59af7f9739346b7d7caedb071647ece45e730173e04577204f8b84fdb9fd7773",
  worker: "b2461e8b3dfcf97eabfb327f28cbdfd339cf4fde094ba4bf5171f9ea02ff8a0c",
}, {
  version: "1.1.9",
  archive: "4283d3d64e21aa2a8a09042039b96d3f5be2e8712a358cc6ec1e8920f858df7b",
  payload: "1ac65b3ab0e4ccf98c9ab6ff2c10acc98cac68c269f441c901e84e5617d2bfe3",
  executable: "03508c6f6ad804033bb15f7644c46e0dbb224554f29d72a9cba9fcc803e996ef",
  worker: "346cb7a4d21cc9d9c963c8340a621acbb85e67e80400788a206d090ae74d8bc5",
}, {
  version: "1.1.6",
  archive: "37f3278a01385a9269669e30b05a848792791f1aaff4c61212db4974efe6e70e",
  payload: "2bb7f22a54945e789c24dcf66370b7831f7c736ea7d1675c7c33f7b05c442652",
  executable: "f1aaa8e2872b4a91ec2c6ed5f3dd86ae3181d71bd2a40b5c26a909c33a832fd7",
  worker: "88e16be58ec635a78681a3c94fcd50606426e36d030edbee36e66805eee65fa5",
}, {
  version: "1.1.5",
  archive: "fe485532947956a4e5ffc19a49725b04658c9343c5fc5439573eac1f4b7558ef",
  payload: "b1b2d2e8157c4ed8d894cde85e655e65be383daecee484e86666d7907f8a6d0e",
  executable: "8aceeeaa664cecf7d6d845994dd1db20fd20a9c22a41bb65e2eb037642ce4b13",
  worker: "de9c2d4ecfd8d214bbef2a14d1fc1f92e80d7e0b001b8a61a9d3c5e726c94534",
}, {
  version: "1.1.4",
  archive: "3546fb0a84f279a4dfdb0dac55bedb53849a2e88073887e8a121e4c6ce6ad2bd",
  payload: "1350bfc579b9578e92591deffe774654c83c237ebc211bd05a37aec8bd779138",
  executable: "44ffa2b19e8eb63ca64aa09dd7a1cdd766194ba20faa8444a99ad2b7f5462134",
  worker: "b6c6f5385c43515d9c10dfd920f98ba76da45fdba83575ab3d62c064e41a21f0",
}, {
  version: "1.1.3",
  archive: "be810dd717afc249fc1b46ec349440d4732f4ce2aa3b58f77d3fcfd6972efd48",
  payload: "fdeda8a30d6d51fa831e4ba07f52ace98575631be1d00e4d78a23581d6d3015b",
  executable: "6c0f558ebc1674d309480e5f268280583424a920f8556a756e01c3136c41b675",
  worker: "c38f7da0de30b5df6818e6884ff1b2763154351016b10163b3369533564a6fda",
}, {
  version: "1.1.2",
  archive: "519dda4117db8ef49eb77a66ed2a9ee9c5a53225fa91847868654f586109e34a",
  payload: "e45165ccaea35062b9697aff48f9c67258dc53002708d75dad7d2ccff1fee05c",
  executable: "a53d56e974d6a8b8a3669fdf3de5a4278b250a51fbd43a1561f2ac1cb269daf6",
  worker: "20a49734f11daa32d905dc9e07c7704d9d0aa73ab8dcc0902f6e81ce7e1be0bd",
}];

const media = require("./installer/media.cjs");
const previousPpo = [
  // Released PPO 1.3.2.1 on Steam build 27758665. The installer checks the
  // ASAR header here and verifies the packed payload independently.
  {
    archive: "edc53ea17df96c0381abedc4d81f60fcd9f9105a2a09dd1a3e0b1cbc3ec0a12f",
    worker: "e14d0fb00877a47e09bf8816c4bce5696539a1d789e1c70eebea8391b6ac9e1a",
    executable: "72c8ef85f652eb96115527593c70823402078f22638e7d344bfb24fe16584784",
    renderer: "93f1d67bf8d47c615db504eff6d6701ab0a860cd7aa0c51a7a84e500b4dc04bb",
  },
  ...require("./launcher/release.json").legacyRenderers.map(renderer => ({ renderer, archive: "detached" })),
  // Detached renderers after Steam replaces the 1.2.9 depot.
  ...[
  "004d71d27613317c6803fa841375fe5ceb212dca4a872d96a9b267849cce3001",
  "b6e4a6cccf941432d16fb1efeec9101734b619181ad213f4325bb2629a6134c9",
  "29460f6a6a3e3ea1190902706b10cf76a27f1d2efbd60b62707cd2a21f859441",
  "58b05a6b2eca2eeab752419aa24988d5f0d143cd8aa6291caa0b77de8c4075de",
  "32d26b3b937f64e4ba2bd2045446e0dae0052e9036e8c3549dc3465ddea7612a",
  "5ba6a65da5e6bd6892b64a7fed65ccaad8d515656d15042396ff073c7fa28da8",
  "89744bc6563faffd00e3e16fed8e2976e3276cec680384297215132de130f5ad",
  "4d4e2e695675706a644c71957f03b5e56ca7d6bc18ff6e96da6dfd831731c2f8",
  "fdf4093abfabc1a05024276f03972f7a62f26271e828036e0a2da3cdc8701e66",
  "0b7c30120a1333d165968989e3c8eaf76de982155ae62d4b7bddcf8dacd64568",
  "964d949f20c6f0292aa675f0fb32d102083850a721d3955ebe18e3b0388ad9e2",
  "1672f8bb9c692e543fcfdb9384fda199d29001e72da4157f7cb8074fbeafb1f2",
  "55c975c87abbf33cfd7e4e313b43deceb64b8b228a71dc00ede33473808f9441",
  "368957cfb030c0cddda31e925c5716128d208c490ff8835d7f32e1ed0104b621",
  "137c6e017f367bdc58551e509913fae8b50193c455f1546adb6ea320f3f51f23",
  "7ebc78c7281e9491cc2f6dcd226c7a7db1d27da670c7696ba75d0e5bfe28ba19",
  "46f69dfe971b7056ce96dd966a746a51127437a7b94a44102db1d4460a8f924c",
  "edfe9a15da93581088ff757db9702b856d39dfffc7ff6989fc1e7f09ba2e45e2",
  "a1332b20579e9ed2b885acc67d9ca4801e379b1f604a8ed2324bd35f4f2de041",
  "8b8b6c616173298a1367bb978615e227a39277c9fbf3aa26c5064ff8cc09f087",
  "a8f6f6e64661e640b8042282a4efaf53af9282fa6ce0337bd840bf771a65974b"
] .map(renderer => ({ renderer, archive: "legacy-1.2.9" })), {
  // PPO 8235862, same Steam depot. Archive identity is the ASAR header digest.
  archive: "468ba06e4ba8ec0668392a854ce75c70451244513878b5aff8d4aa2e2b846e92",
  executable: "f7fde9d897d67d76f1632a17b5f6c6bba98c0dfa6d759a7cd1284b418cfe25cc",
  renderer: "418c035fb9e871a015bcc07e5efb60d33c0dbce0c1dfad8bf6ab1fc3bfae7516",
  worker: "1eb68ed2bc412a46dffad9ccdb585591a0adf70add2c1fc60fe6b3167bf855d8",
}, {
  // PPO 12e42b5, same Steam depot. Archive identity is the ASAR header digest.
  archive: "f031cfb978092f2697b6834bee3acd5a84d593edeab1e88a74add754707ffac2",
  renderer: "418c035fb9e871a015bcc07e5efb60d33c0dbce0c1dfad8bf6ab1fc3bfae7516",
  worker: "494c532c3b330488b10346111afb3fb39cd352fa7c897e373604cbe55213d467",
  executable: "d6584f1394bd7d2098437bf8aa37eb22ae8882123c0a8ef78956f1173dfa87f3",
}, {
  // PPO d6da539, same Steam depot. Archive identity is the ASAR header digest.
  archive: "b06780f50e6d3a4e16b9ca82d464b2bc6fa81ec057230b64804e5a46249ddeed",
  renderer: "e0aba4b01b8d244d6a64770b178a1f06b07f976151fa902342f58372153f36c6",
  worker: "ee55c1a438a1f27a4d18698e067ae768dc7501fd2bdaefb0593b14f1447a1968",
  executable: "97bed30e28e778dc8134cc815a9709ed85dd883140381c61481eeaa89fb6ecf6",
}];
const backups = { archive: "backupArchive", worker: "backupWorker", executable: "backupExecutable" };

function steamGamePath() {
  const output = execFileSync("reg.exe", ["query", "HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam", "/v", "InstallPath"], { encoding: "utf8" });
  const steam = output.match(/InstallPath\s+REG_\w+\s+(.+)/i)?.[1].trim();
  if (!steam) throw new Error("Steam installation not found. Pass the Geoplanetical folder as an argument.");
  const steamApps = path.join(steam, "steamapps");
  const libraryConfig = path.join(steamApps, "libraryfolders.vdf");
  const config = fs.existsSync(libraryConfig) ? fs.readFileSync(libraryConfig, "utf8") : "";
  const libraries = [steam, ...Array.from(config.matchAll(/"path"\s+"([^"\r\n]+)"/g), match => match[1].replaceAll("\\\\", "\\"))];
  const games = new Map();
  for (const library of libraries) {
    const apps = path.join(library, "steamapps");
    const manifest = path.join(apps, "appmanifest_940230.acf");
    if (!fs.existsSync(manifest)) continue;
    const folder = fs.readFileSync(manifest, "utf8").match(/"installdir"\s+"([^"\r\n]+)"/)?.[1];
    if (!folder || folder === "." || folder === ".." || path.basename(folder) !== folder) continue;
    const game = path.join(apps, "common", folder);
    if (fs.existsSync(path.join(game, "Geoplanetical.exe")) ||
        fs.existsSync(path.join(game, "resources", ".party-mod-transaction", "moves.json"))) {
      games.set(game.toLowerCase(), game);
    }
  }
  if (games.size === 1) return games.values().next().value;
  throw new Error(games.size ? "More than one Steam installation was found. Pass the Geoplanetical folder as an argument."
    : "Geoplanetical was not found in a Steam library. Pass the Geoplanetical folder as an argument.");
}

function openArchive(file) {
  const fd = fs.openSync(file, "r");
  try {
    const prefix = Buffer.alloc(16);
    if (fs.readSync(fd, prefix, 0, prefix.length, 0) !== prefix.length || prefix.readUInt32LE(0) !== 4) throw new Error("Invalid game archive");
    const length = prefix.readUInt32LE(12);
    const offset = 8 + prefix.readUInt32LE(4);
    if (length > 32 * 1024 * 1024 || offset < 16 + length) throw new Error("Invalid game archive header");
    const json = Buffer.alloc(length);
    if (fs.readSync(fd, json, 0, json.length, 16) !== json.length) throw new Error("Truncated game archive header");
    return { json: JSON.parse(json), length, offset, hash: sha256(json) };
  } finally { fs.closeSync(fd); }
}

function readEntry(file, archive, entry) {
  if (!entry || entry.unpacked || !/^\d+$/.test(entry.offset) || entry.size > 32 * 1024 * 1024) throw new Error("Unsupported game archive entry");
  const fd = fs.openSync(file, "r");
  try {
    const bytes = Buffer.alloc(entry.size);
    if (fs.readSync(fd, bytes, 0, bytes.length, archive.offset + Number(entry.offset)) !== bytes.length) throw new Error("Truncated game archive entry");
    return bytes;
  } finally { fs.closeSync(fd); }
}

function updateEntry(entry, bytes) {
  const blockSize = entry.integrity.blockSize;
  const blocks = [];
  for (let offset = 0; offset < bytes.length; offset += blockSize) blocks.push(sha256(bytes.subarray(offset, offset + blockSize)));
  delete entry.offset;
  entry.size = bytes.length;
  entry.unpacked = true;
  entry.integrity = { algorithm: "SHA256", hash: sha256(bytes), blockSize, blocks };
}

function updateArchiveDigest(bytes, originalHash, newHash) {
  if (sha256(bytes) !== currentStock.executable) throw new Error(`Unsupported Geoplanetical executable. This mod targets ${version}.`);
  const resource = JSON.stringify([{ file: "resources\\app.asar", alg: "SHA256", value: originalHash }]);
  const index = bytes.indexOf(resource);
  if (index < 0 || bytes.indexOf(resource, index + resource.length) >= 0) throw new Error("The expected Electron archive integrity resource was not found");
  bytes.write(newHash, index + resource.indexOf(originalHash), "ascii");
  return bytes;
}

function patchedArchiveHeader(header, renderer, worker) {
  const entries = header.json.files.renderer.files;
  updateEntry(entries["app.bundle.js"], renderer);
  updateEntry(entries["simulation-worker.bundle.js"], worker);
  const json = Buffer.from(JSON.stringify(header.json));
  const bytes = Buffer.alloc(Math.max(header.length, json.length), 0x20);
  json.copy(bytes);
  return bytes;
}

function writePatchedArchive(original, target, headerBytes, images) {
  const header = openArchive(original);
  const aligned = Math.ceil(headerBytes.length / 4) * 4;
  const prefix = Buffer.alloc(16);
  prefix.writeUInt32LE(4, 0);
  prefix.writeUInt32LE(aligned + 8, 4);
  prefix.writeUInt32LE(aligned + 4, 8);
  prefix.writeUInt32LE(headerBytes.length, 12);
  const input = fs.openSync(original, "r");
  try {
    const output = fs.openSync(target, "wx");
    try {
      fs.writeFileSync(output, prefix);
      fs.writeFileSync(output, headerBytes);
      fs.writeFileSync(output, Buffer.alloc(aligned - headerBytes.length));
      const chunk = Buffer.allocUnsafe(16 * 1024 * 1024);
      const size = fs.fstatSync(input).size;
      for (let offset = header.offset; offset < size;) {
        const count = fs.readSync(input, chunk, 0, Math.min(size - offset, chunk.length), offset);
        if (!count) throw new Error("The original game archive was truncated while copying");
        fs.writeFileSync(output, chunk.subarray(0, count));
        offset += count;
      }
      fs.writeFileSync(output, images);
      fs.fsyncSync(output);
    } finally { fs.closeSync(output); }
  } finally { fs.closeSync(input); }
}

function getFiles(game) {
  game = path.resolve(game);
  const resources = path.join(game, "resources");
  const renderer = path.join(resources, "app.asar.unpacked", "renderer");
  const archive = path.join(resources, "app.asar");
  const worker = path.join(renderer, "simulation-worker.bundle.js");
  const executable = path.join(game, "Geoplanetical.exe");
  return { archive, worker, executable, renderer: path.join(renderer, "app.bundle.js"),
    backupArchive: archive + ".party-mod-original", backupWorker: worker + ".party-mod-original",
    backupExecutable: executable + ".party-mod-original" };
}

function verifyArchivePayload(file, { offset, json }, expected = currentStock.payload) {
  const hash = createHash("sha256");
  const chunk = Buffer.allocUnsafe(16 * 1024 * 1024);
  const fd = fs.openSync(file, "r");
  try {
    let position = offset;
    const packed = json.files.renderer.files["ppo-media"];
    const end = fs.fstatSync(fd).size;
    const services = packed ? startup.names.map(name => json.files.electron.files[name]) : [];
    const stockEnd = end - services.reduce((size, entry) => size + entry.size, packed ? media.size : 0);
    function consume(limit, target) {
      while (position < limit) {
        const count = fs.readSync(fd, chunk, 0, Math.min(chunk.length, limit - position), position);
        if (!count) throw Error("Truncated archive");
        target.update(chunk.subarray(0, count));
        position += count;
      }
    }
    consume(stockEnd, hash);
    if (packed) {
      const images = createHash("sha256");
      consume(stockEnd + media.size, images);
      if (images.digest("hex") !== media.digest) throw Error("PPO media verification failed");
      for (const entry of services) {
        if (position !== offset + Number(entry.offset)) throw Error("Unexpected startup service offset");
        const service = createHash("sha256");
        consume(position + entry.size, service);
        if (service.digest("hex") !== entry.integrity.hash) throw Error("Startup service verification failed");
      }
    }
  } finally {
    fs.closeSync(fd);
  }
  if (hash.digest("hex") !== expected) {
    throw new Error(`Archive data failed integrity verification: ${path.basename(file)}. Use Steam Verify Integrity before retrying.`);
  }
}

function buildRenderer(archive, header) {
  const entry = header.json.files.renderer.files["app.bundle.js"];
  const original = readEntry(archive, header, entry);
  if (sha256(original) !== currentStock.renderer) throw new Error(`Unsupported Geoplanetical renderer. This mod targets ${version}.`);
  return patchRenderer(original);
}

function buildPatch(archive, worker, executable) {
  const header = openArchive(archive);
  if (header.hash !== currentStock.archive) {
    throw new Error(`The original game archive must be from Geoplanetical ${version}, Steam build ${currentStock.build}.`);
  }
  verifyArchivePayload(archive, header);
  const rendererBytes = buildRenderer(archive, header);
  const workerBytes = patchWorker(fs.readFileSync(worker));
  let offset = fs.statSync(archive).size - header.offset;
  const assets = media.collectMedia(header.json.files.renderer.files, offset);
  offset += assets.length;
  const services = startup.names.map(name => {
    const entry = header.json.files.electron.files[name];
    const source = readEntry(archive, header, entry);
    if (sha256(source) !== entry.integrity.hash) throw Error("Unexpected " + name);
    const bytes = Buffer.from(startup.launchService(name, source.toString("utf8")));
    new (require("node:vm").Script)(require("node:module").wrap(bytes.toString("utf8")));
    entry.offset = String(offset);
    entry.size = bytes.length;
    entry.integrity.hash = sha256(bytes);
    entry.integrity.blocks = [entry.integrity.hash];
    offset += entry.size;
    return bytes;
  });
  const images = Buffer.concat([assets, ...services]);
  const headerBytes = patchedArchiveHeader(header, rendererBytes, workerBytes);
  const executableBytes = updateArchiveDigest(fs.readFileSync(executable), header.hash, sha256(headerBytes));
  return { files: { archive: headerBytes, worker: workerBytes, renderer: rendererBytes, executable: executableBytes }, images };
}

function fileIdentity(file) {
  const stat = fs.lstatSync(file, { bigint: true, throwIfNoEntry: false });
  if (!stat) return null;
  if (!stat.isFile()) throw new Error(`Expected an ordinary game file at ${file}`);
  return [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(":");
}

function readState(files) {
  const identities = Object.fromEntries(Object.entries(files).map(([key, file]) => [key, fileIdentity(file)]));
  const headers = Object.fromEntries(["archive", "backupArchive"].map(key => [key,
    identities[key] === null ? null : openArchive(files[key]),
  ]));
  const hashes = Object.fromEntries(Object.entries(files).map(([key, file]) => [key, identities[key] === null ? null
    : headers[key]?.hash ?? sha256(fs.readFileSync(file))
  ]));
  return { identities, headers, hashes };
}

function stockRuntime(hashes) {
  return Object.keys(backups).every(key => hashes[key] === currentStock[key]);
}

function verifyBackups(files, state) {
  // A Steam refresh can leave PPO's old unpacked renderer behind.
  if (state.hashes.renderer !== null &&
      !previousPpo.some(prior => prior.renderer === state.hashes.renderer) &&
      state.hashes.renderer !== "49781f95a0e722371eedee1621fe59fa1f4acd051371fbbf56cd0408443afa38" &&
      state.hashes.renderer !== "154e00727e63fb8d938ccdaf2e83539d5ef29993e01f6f1dfba70e7e23229ba5" &&
      state.hashes.renderer !== sha256(buildRenderer(files.archive, state.headers.archive))) {
    throw new Error("Unknown detached renderer. Preserve it and resolve the conflict before installing PPO.");
  }
  const existing = Object.entries(backups).filter(([, key]) => state.hashes[key] !== null);
  if (!existing.length) return { existing, stock: null };
  const stock = [currentStock, ...previousStock].find(profile =>
    existing.every(([key, backupKey]) => state.hashes[backupKey] === profile[key]));
  if (!stock) throw new Error("PPO original backups contain unknown files or files from different Steam builds.");
  if (state.headers.backupArchive) verifyArchivePayload(files.backupArchive, state.headers.backupArchive, stock.payload);
  return { existing, stock };
}

function verifyPatchedRuntime(files, state) {
  if (!state.headers.backupArchive || state.headers.backupArchive.hash !== currentStock.archive ||
      state.hashes.backupWorker !== currentStock.worker || state.hashes.backupExecutable !== currentStock.executable) {
    throw new Error(`The active files are not verified Geoplanetical ${version}, Steam build ${currentStock.build}. Run Steam Verify Integrity before retrying.`);
  }
  const { files: patch, images } = buildPatch(files.backupArchive, files.backupWorker, files.backupExecutable);
  const current = Object.entries(patch).every(([key, bytes]) => state.hashes[key] === sha256(bytes));
  const missingRenderer = state.hashes.renderer === null &&
    ["archive", "executable", "worker"].every(key => state.hashes[key] === sha256(patch[key]));
  if (!current && !missingRenderer && !previousPpo.some(profile => Object.entries(profile).every(([key, hash]) => state.hashes[key] === hash))) {
    throw new Error("The active game files are mixed or differ from this PPO build. Run Steam Verify Integrity before retrying.");
  }
  verifyArchivePayload(files.archive, state.headers.archive);
  return current ? null : missingRenderer ? { renderer: patch.renderer } : { ...patch, images };
}

function preserveStockLeftovers(files, staged, backupState, detachedRenderer) {
  const names = backupState.existing.map(([, backupKey]) => files[backupKey]);
  // Verified stock ASAR loads its packed renderer. Preserve any loose file left by an earlier install.
  if (detachedRenderer) names.push(files.renderer);
  if (!names.length) return { moves: [], legacy: null };
  const previous = backupState.stock?.version ?? "renderer";
  const legacy = `.party-mod-previous-${previous}-${Date.now()}-${process.pid}`;
  const shelf = path.join(staged, "previous-originals");
  fs.mkdirSync(shelf);
  return { moves: names.map(file => [file, path.join(shelf, path.basename(file))]), legacy };
}

function verifyStockData(files) {
  const resources = path.dirname(files.archive);
  return Object.entries(stockDataHashes).map(([relativePath, expected]) => {
    const file = path.join(resources, relativePath);
    const identity = fileIdentity(file);
    if (!identity || sha256(fs.readFileSync(file)) !== expected) {
      throw new Error("Unsupported game data: " + relativePath + ". Run Steam Verify Integrity before retrying.");
    }
    return [file, identity];
  });
}

function runTransaction(files, action, checkRunning) {
  return withInstallerTransaction(files, (staged, commit) => {
    const data = verifyStockData(files);
    const state = readState(files);
    return action(files, state, staged, (moves, legacy) => {
      checkRunning?.();
      const runtime = Object.entries(files).map(([key, file]) => [file, state.identities[key]]);
      for (const [file, identity] of [...runtime, ...data]) {
        if (fileIdentity(file) !== identity) {
          throw new Error(`A game file changed during preparation: ${path.basename(file)}. Retry after the Steam update finishes.`);
        }
      }
      commit(moves, legacy);
    });
  });
}

function install(files, checkRunning) {
  return runTransaction(files, installPatch, checkRunning);
}

function stagePatch(files, originalArchive, staged, patch) {
  const replacements = {
    renderer: path.join(staged, "app.bundle.js"),
    worker: path.join(staged, "simulation-worker.bundle.js"),
    archive: path.join(staged, "app.asar"),
    executable: path.join(staged, "Geoplanetical.exe"),
  };
  writePatchedArchive(originalArchive, replacements.archive, patch.archive, patch.images);
  const header = openArchive(replacements.archive);
  if (header.hash !== sha256(patch.archive)) throw new Error("The staged archive failed verification");
  verifyArchivePayload(replacements.archive, header);
  for (const key of ["renderer", "worker", "executable"]) {
    fs.writeFileSync(replacements[key], patch[key], { flag: "wx", flush: true });
  }
  return Object.entries(replacements).map(([key, stagedFile]) => [stagedFile, files[key]]);
}

function holdPatchedRuntime(files, staged, state) {
  return ["renderer", "worker", "archive", "executable"].filter(key => state.hashes[key] !== null).map(key =>
    [files[key], path.join(staged, "previous-" + path.basename(files[key]))]);
}

function installPatch(files, state, staged, commit) {
  if (!stockRuntime(state.hashes)) {
    const update = verifyPatchedRuntime(files, state);
    if (update) {
      fs.mkdirSync(staged);
      if (!update.archive) {
        const renderer = path.join(staged, "app.bundle.js");
        fs.writeFileSync(renderer, update.renderer, { flag: "wx", flush: true });
        if (sha256(fs.readFileSync(renderer)) !== sha256(update.renderer)) throw new Error("Renderer verification failed");
        commit([[renderer, files.renderer]]);
        return;
      }
      commit([...holdPatchedRuntime(files, staged, state), ...stagePatch(files, files.backupArchive, staged, update)]);
    }
    return;
  }

  const prior = verifyBackups(files, state);
  const { files: payload, images } = buildPatch(files.archive, files.worker, files.executable);

  fs.mkdirSync(staged);
  const patch = { ...payload, images };
  const { moves, legacy } = preserveStockLeftovers(files, staged, prior, state.hashes.renderer !== null);
  for (const [key, backupKey] of Object.entries(backups)) moves.push([files[key], files[backupKey]]);
  commit([...moves, ...stagePatch(files, files.archive, staged, patch)], legacy);
}

function restore(files, checkRunning) {
  return runTransaction(files, restorePatch, checkRunning);
}

function restorePatch(files, state, staged, commit) {
  if (stockRuntime(state.hashes)) {
    const prior = verifyBackups(files, state);
    verifyArchivePayload(files.archive, state.headers.archive);
    const detachedRenderer = state.hashes.renderer !== null;
    if (!prior.existing.length && !detachedRenderer) return;
    fs.mkdirSync(staged);
    const { moves, legacy } = preserveStockLeftovers(files, staged, prior, detachedRenderer);
    commit(moves, legacy);
    return;
  }

  verifyPatchedRuntime(files, state);
  fs.mkdirSync(staged);
  const moves = holdPatchedRuntime(files, staged, state);
  for (const [key, backupKey] of Object.entries(backups)) moves.push([files[backupKey], files[key]]);
  commit(moves);
}

function assertGameClosed() {
  const tasks = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    "[bool](Get-Process -Name Geoplanetical -ErrorAction SilentlyContinue)"], { encoding: "utf8" }).trim();
  if (tasks === "True") throw new Error("Close Geoplanetical before continuing.");
  if (tasks !== "False") throw new Error("Unable to verify that Geoplanetical is closed.");
}

if (require.main === module) try {
  const action = process.argv[2];
  if (!["install", "restore"].includes(action)) throw new Error("Use install or restore, followed optionally by the Geoplanetical folder.");
  assertGameClosed();
  const game = path.resolve(process.argv[3] || steamGamePath());
  const files = getFiles(game);
  if (!fs.existsSync(files.executable) && !fs.existsSync(path.join(path.dirname(files.archive), ".party-mod-transaction", "moves.json"))) {
    throw new Error("Geoplanetical.exe was not found in the selected folder.");
  }
  if (action === "install") {
    install(files, assertGameClosed);
    console.log(`Politics and Party Overhaul (PPO) installed for Geoplanetical ${version}. Launch Geoplanetical from Steam.`);
  } else {
    restore(files, assertGameClosed);
    console.log("Original Geoplanetical files restored.");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

module.exports = { getFiles, install, restore };
