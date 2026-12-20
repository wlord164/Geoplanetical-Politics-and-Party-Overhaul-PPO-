"use strict";

// Founding delegates are a temporary slate. No members, activists or polling
// support are created by allocating their votes.
function gpmFoundingSlate(draft, preset) {
  if (draft.ballotColor != null && !/^#[0-9a-f]{6}$/i.test(draft.ballotColor)) throw Error("Invalid ballot color");
  const weights = draft.foundingDelegates;
  if (weights == null) return null;
  const group = preset?.congressDoctrine;
  const allowed = new Set([group?.platform, ...(group?.wings || [])]);
  if (!group || preset.foundingChoice === false || typeof weights !== "object" || Array.isArray(weights)) {
    throw Error("Select a platform before allocating delegates.");
  }
  const rows = Object.entries(weights);
  if (!rows.every(([id, count]) => allowed.has(id) && Number.isInteger(count) && count >= 0 && count <= 100) ||
      rows.reduce((sum, [, count]) => sum + count, 0) !== 100) throw Error("Allocate exactly 100 founding delegates.");
  return Object.fromEntries(rows.filter(([, count]) => count));
}

function gpmFoundingPanel(form) {
  const section = document.createElement("section");
  section.innerHTML = '<details><summary>Ballot and founding delegates</summary><label><input type="checkbox" name="chooseColor"> Choose ballot color</label> <input type="color" name="ballotColor" aria-label="Ballot color" value="#4575ae"><div data-slate></div></details><small data-preview aria-live="polite"></small>';
  form.querySelector('[role="alert"]').before(section);
  const inputs = form.elements;
  const slate = section.querySelector("[data-slate]");
  const preview = section.querySelector("[data-preview]");
  let platform;
  function read() {
    const draft = {};
    if (inputs.chooseColor.checked) draft.ballotColor = inputs.ballotColor.value;
    if (slate.querySelector("input:checked")) {
      draft.foundingDelegates = Object.fromEntries([...slate.querySelectorAll("[data-current]")]
        .map(el => [el.dataset.current, el.valueAsNumber]));
      gpmFoundingSlate(draft, gpmSlates[platform]);
    }
    return draft;
  }
  function update() {
    if (platform !== inputs.platform.value) {
      platform = inputs.platform.value;
      slate.replaceChildren();
      const group = gpmSlates[platform]?.congressDoctrine;
      if (group) {
        const toggle = document.createElement("input");
        toggle.type = "checkbox";
        const label = document.createElement("label");
        label.append(toggle, " Set the first 100 delegates for 90 days");
        slate.append(label);
        const list = document.createElement("div");
        list.hidden = true;
        for (const id of new Set([group.platform, ...group.wings])) {
          const row = document.createElement("label");
          const field = document.createElement("input");
          field.type = "number";
          field.min = 0;
          field.max = 100;
          field.disabled = true;
          field.value = id === group.platform ? 100 : 0;
          field.dataset.current = id;
          row.append(gpmSlateLabels[id], " ", field);
          list.append(row);
        }
        toggle.oninput = () => {
          list.hidden = !toggle.checked;
          for (const field of list.querySelectorAll("input")) field.disabled = !toggle.checked;
        };
        slate.append(list);
      } else slate.textContent = "Custom ideology uses the ordinary Congress allocation.";
    }
    inputs.ballotColor.disabled = !inputs.chooseColor.checked;
    const tag = inputs.partyTag.value.trim() || "Automatic tag";
    try {
      const draft = read();
      const delegates = draft.foundingDelegates ? Object.entries(draft.foundingDelegates)
        .map(([id,count]) => gpmSlateLabels[id] + " " + count).join(", ") : "Standard Congress allocation";
      preview.textContent = [tag, draft.ballotColor || "Automatic color", delegates].join(" · ");
    } catch (error) { preview.textContent = error.message; }
  }
  form.addEventListener("input", update);
  form.addEventListener("change", update);
  update();
  return read;
}

function patchFounding(source, replace, renderer) {
  if (renderer) {
    const slates = Object.fromEntries(Object.entries(require("./party-ideology-presets.cjs"))
      .filter(([,p]) => p.foundingChoice !== false).map(([id,p]) => [id,{congressDoctrine:p.congressDoctrine}]));
    const labels = Object.fromEntries(Object.entries(require("./party-congress-doctrines.cjs").doctrines)
      .map(([id,d]) => [id,d.label]));
    const marker = "function setupIdeology(form) {";
    source = replace(source,marker,["const gpmSlates = "+JSON.stringify(slates)+", gpmSlateLabels = "+JSON.stringify(labels)+";",
      gpmFoundingSlate, gpmFoundingPanel, marker].join("\n"));
    const read = "const readIdeology = create ? setupIdeology(form) : null;";
    source = replace(source,read,read+"\n  const readFounding = create ? gpmFoundingPanel(form) : null;");
    return replace(source,"ideologyPreset: form.elements.platform?.value,", "...readFounding?.(), ideologyPreset: form.elements.platform?.value,");
  }
  const marker = "function createStartingParty(sim, draft) {";
  source = replace(source,marker,gpmFoundingSlate+"\n"+marker);
  const check = "const presetMatches = preset &&";
  source = replace(source,check,"const slate = gpmFoundingSlate(draft,preset);\n  "+check);
  const saved = "if (preset) gpmRecordPartyIdentity(party, draft.ideologyPreset);";
  source = replace(source,saved,saved+
    "\n  if (draft.ballotColor) party.color = draft.ballotColor.toLowerCase();"+
    "\n  if (slate) party.gpmFoundingSlate = { weights:slate, untilDay:sim.day+90 };");
  const start = "const platformId = identity.congressDoctrine?.platform ?? identity.currentCompatibility?.platform;";
  return replace(source,start,start+`
  const slate = party.gpmFoundingSlate;
  if (slate && sim.day < slate.untilDay && !Object.keys(party.gpmCongressCurrents?.affiliations || {}).length) {
    const rows = Object.entries(slate.weights || {});
    const compatible = new Set(gpmCongressCurrentDoctrines(identity).map(d => d.id));
    if (rows.every(([id,w])=>compatible.has(id) && Number.isInteger(w) && w>0) && rows.reduce((n,[,w])=>n+w,0)===100) {
      return rows.map(([doctrineId,weight])=>({origin:"platform",doctrineId,weight,ideology:gpmCongressDoctrine(doctrineId).axes}));
    }
  }`);
}
module.exports = { patchFounding, gpmFoundingSlate };
