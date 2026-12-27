"use strict";

// The public declaration and the party's platform are independent. Preserve
// the evidence Congress used before the player edited the public label.
function declarePartyIdeology(sim, country, input) {
  const control = Io(sim);
  const id = input?.ideologyId;
  if (typeof id !== "string" || !Object.hasOwn(gpmPresets, id)) return { ok: false, reason: "ideology" };
  if (!country || country !== sim.player || !control?.partyId ||
      country.key !== input.countryKey || control.countryKey !== country.key ||
      control.partyId !== input.expectedPartyId || input.targetPartyId !== control.partyId ||
      control.campaignId !== input.expectedCampaignId || control.controlRevision !== input.expectedControlRevision) {
    return { ok: false, reason: "party" };
  }
  const party = fI(country, control.partyId);
  if (!party || gpmOpeningNonparty(party)) return { ok: false, reason: "party" };
  const identity = gpmPartyIdentity(party);
  if (identity.declared?.id === id && identity.declared.source === "player" && party.nameDesc?.gpmDeclaredIdeology === id) {
    return { ok: true, changed: false };
  }
  const preset = gpmPresets[id];
  const declared = { id, label: preset.label, ideologyLabel: preset.ideologyLabel || preset.label, source: "player" };
  party.gpmIdeologyIdentity = { ...identity, declared };
  party.nameDesc = { ...party.nameDesc, gpmDeclaredIdeology: id, gpmPlayerDeclaration: true };
  return { ok: true, changed: true };
}

function partyDeclarationDialog({ parties, selectedPartyId, submit }) {
  const party = parties.find(entry => entry.id === selectedPartyId);
  const dialog = document.createElement("dialog");
  dialog.className = "gpm-party-dialog";
  dialog.setAttribute("aria-labelledby", "gpm-declaration-title");
  dialog.innerHTML = `<form>
    <h2 id="gpm-declaration-title">Change Ideology</h2>
    <label>Declared ideology<select name="ideologyId" required aria-describedby="gpm-declaration-help"></select></label>
    <small data-declaration-program></small>
    <small id="gpm-declaration-help">This changes your party’s public label. Policy scores, founding history and Congress membership stay the same.</small>
    <p role="alert" hidden></p>
    <div><button type="button" class="k" data-cancel>Cancel</button>
    <button type="submit" class="k primary">Save</button></div>
  </form>`;
  const form = dialog.querySelector("form");
  const choice = form.elements.ideologyId;
  const detail = form.querySelector("[data-declaration-program]");
  const error = form.querySelector('[role="alert"]');
  const cancel = form.querySelector("[data-cancel]");
  const save = form.querySelector('[type="submit"]');
  const desc = party.nameDesc;
  const current = desc?.gpmDeclaredIdeology || desc?.gpmIdeologyPreset || desc?.gpmOpeningIdeology;
  if (!Object.hasOwn(gpmPresets, current)) choice.add(new Option("Choose an ideology", ""));
  for (const [id, preset] of Object.entries(gpmPresets).sort((a, b) => a[1].label.localeCompare(b[1].label, "en"))) {
    choice.add(new Option(preset.label, id));
  }
  choice.value = Object.hasOwn(gpmPresets, current) ? current : "";
  const refresh = () => {
    detail.textContent = gpmPresets[choice.value]?.program || "";
    error.hidden = true;
    save.disabled = !choice.value || (desc?.gpmPlayerDeclaration && choice.value === current);
  };
  choice.onchange = refresh;
  refresh();
  cancel.onclick = () => dialog.close();
  dialog.addEventListener("cancel", event => { if (choice.disabled) event.preventDefault(); });
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled || !choice.value) return;
    choice.disabled = save.disabled = cancel.disabled = true;
    try {
      await submit({ ideologyId: choice.value, targetPartyId: selectedPartyId });
      dialog.close();
    } catch (failure) {
      error.textContent = failure.message || "The declaration could not be saved.";
      error.hidden = false;
      choice.disabled = save.disabled = cancel.disabled = false;
    }
  };
  document.body.append(dialog);
  dialog.showModal();
  choice.focus();
}

module.exports = { declarePartyIdeology, partyDeclarationDialog };
