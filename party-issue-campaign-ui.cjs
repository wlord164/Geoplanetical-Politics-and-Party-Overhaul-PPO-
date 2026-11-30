"use strict";

const { issues, methods } = require("./party-issue-campaign.cjs");

function gpmIssueCampaignTarget(scope, targetId, regions) {
  if (scope === "bloc") return Pr(targetId);
  const region = regions.find(item => item.key === targetId);
  return region ? gpmRegionalRegionName(region) : targetId;
}

function gpmIssueCampaignReason(result, ui) {
  if (!result || result.ok) return "";
  if (result.reason === "cooldown" && Number.isFinite(result.availableDay)) {
    return "Another issue campaign can start on " + ui.gameDate(result.availableDay) + ".";
  }
  return {
    party: "Only an eligible legal party can run an issue campaign.",
    bloc: "This voter bloc is no longer available.",
    region: "This region is no longer eligible.",
    active: "Your party already has an issue campaign underway.",
    overlap: "Another project is already working with this target.",
    capacity: Number.isInteger(result.capacity) ? `Assign between 40 and ${result.capacity} activists.` : "Choose an activist assignment.",
    budget: "The party treasury cannot cover this drive.",
    resources: "Fewer activists are available than the number assigned.",
    influence: "This drive requires 2 available influence.",
    saturated: "The party has already reached the organizing limit for this target.",
    stale: "The quote changed. Review a fresh quote before confirming.",
    stale_actor: "Player control changed. Open the party view again.",
    cancelled: "Cancelled by the player.",
  }[result.reason] || "The issue campaign is unavailable.";
}

function gpmIssueCampaignDescription(item, regions) {
  return [gpmIssueUiIssues[item.issue], gpmIssueUiMethods[item.method], gpmIssueCampaignTarget(item.scope, item.targetId, regions)]
    .filter(Boolean).join(" · ");
}

function gpmIssueCampaignMarkup(view, ui) {
  const data = view.party.organizing;
  const info = data.issueCampaign;
  if (!info) return "";
  const count = value => Math.round(value).toLocaleString(pl());
  const regions = view.party.regionalCampaign?.regions || [];
  const active = data.projects.find(project => project.kind === "issue-campaign");
  const recent = data.recent.find(project => project.kind === "issue-campaign");
  const options = entries => Object.entries(entries).map(([id, name]) => `<option value="${y(id)}">${y(name)}</option>`).join("");
  const issue = active ? `<div class="gpm-organizing-action">
    <strong>${y(gpmIssueCampaignDescription(active, regions))}</strong>
    <progress value="${active.workedThrough - active.startDay}" max="${active.endDay - active.startDay}" aria-label="Issue Campaign progress"></progress>
    <small>${y(`${count(active.activistsK * 1000)} activists assigned through ${ui.gameDate(active.endDay)} · ${count(info.contacts)} residents contacted`)}</small>
    <button class="k" type="button" data-gpm-issue-cancel>End drive</button>
  </div>` : info.eligible ? `
    <form class="gpm-domestic-fields" data-gpm-issue-form>
      <div class="gpm-domestic-grid">
        <label>Issue <select class="k" name="issue">${options(gpmIssueUiIssues)}</select></label>
        <label>Drive <select class="k" name="method">${options(gpmIssueUiMethods)}</select></label>
        <label>Target type <select class="k" name="scope">
          <option value="bloc">Voter bloc</option><option value="region" ${regions.length ? "" : "disabled"}>Region</option>
        </select></label>
        <label>Target <select class="k" name="targetId"></select></label>
        <label>Activists to assign <input class="k" name="activists" type="number" min="40" max="360" step="1" required></label>
      </div>
      ${info.nextDay > view.day ? `<small>Available again ${y(ui.gameDate(info.nextDay))}.</small>` : ""}
      <div class="gpm-organizing-action" data-gpm-issue-quote></div>
      <div class="gpm-domestic-actions">
        <button class="k" type="submit" data-gpm-issue-preview>Review quote</button>
        <button class="k" type="button" data-gpm-issue-confirm disabled>Start drive</button>
      </div>
    </form>` : "<small>Issue Campaigns are available to eligible legal parties.</small>";
  const result = recent ? `<div class="gpm-organizing-action"><strong>${y(gpmIssueCampaignDescription(recent, regions))}</strong>
    <small>${y([recent.reason ? "Drive ended" : "Drive completed", ui.gameDate(recent.finishedDay),
      `${count(recent.activistsK * 1000)} activists returned`, `${count(recent.contacts)} residents contacted`,
      `${count(recent.members)} new members`,
      recent.regionalGain > 0 ? `+${(recent.regionalGain * 100).toFixed(1)} local presence points` : "",
      recent.reason ? gpmIssueCampaignReason(recent, ui) : ""].filter(Boolean).join(" · "))}</small></div>` : "";
  return `<details data-gpm-issue-campaign><summary>Issue Campaign</summary>
    ${result}${issue}<small data-gpm-issue-status role="status"></small>
  </details>`;
}

function gpmPaintIssueCampaign(state, ui) {
  const body = state.body;
  if (!body?.isConnected) return;
  const form = body.querySelector("[data-gpm-issue-form]");
  const quote = state.quote;
  if (form) {
    const count = value => Math.round(value).toLocaleString(pl());
    const gain = quote?.scope === "region" ? `About +${(quote.regionalGain * 100).toFixed(1)} local presence points at completion`
      : quote?.effects?.[0] ? `Up to +${(quote.effects[0].increase * 100).toFixed(1)} points of bloc voting weight and +${(quote.effects[0].contacts * 100).toFixed(1)} Outreach points` : "";
    form.querySelector("[data-gpm-issue-quote]").innerHTML = quote?.durationDays ? `
      <small>${y(`${gpmDomesticMoney(quote.cash)} · ${quote.influence} influence · ${count(quote.activistsK * 1000)} of ${count(quote.capacity)} activist capacity`)}</small>
      <small>${y(`${quote.durationDays} days · activists return when the drive ends · about ${count(quote.expectedContacts)} contacts and ${count(quote.expectedMembers)} new members on completion`)}</small>
      ${gain ? `<small>${y(gain)}</small>` : ""}` : "";
    form.querySelector("[data-gpm-issue-confirm]").disabled = state.busy || !quote?.ok;
    form.querySelector("[data-gpm-issue-preview]").disabled = state.busy || !state.draft.targetId;
    for (const field of form.querySelectorAll("select, input")) field.disabled = state.busy;
  }
  const cancel = body.querySelector("[data-gpm-issue-cancel]");
  if (cancel) cancel.disabled = Boolean(state.busy || state.ended);
  body.querySelector("[data-gpm-issue-status]").textContent = state.status;
}

async function gpmIssueCampaignRequest(state, ui, action = null) {
  if (state.busy) return;
  const current = () => state === ui._gpmIssueCampaignUi && state.session === ui._mpSession &&
    state.controlRevision === state.session?.playerControl?.controlRevision;
  const active = state.active;
  const expected = state.quote?.token;
  if (!current() || action === "start" && !expected || action === "cancel" && (!active || state.ended)) return;
  const actor = gpmExpectedActor(state.countryKey, state.partyId, state.session.playerControl);
  state.busy = true;
  state.status = action ? "Updating campaign…" : "Checking cost and capacity…";
  if (action) state.quote = null;
  gpmPaintIssueCampaign(state, ui);
  try {
    const response = action ? await Ee(state.session, "applyPlayerAction", [{
      ...actor, verb: "gpm.party.issueCampaign." + action, partyId: state.partyId, ...state.draft, expected, startDay: active?.startDay,
    }]) : await Ye(state.session, "gpm.issueCampaignQuote", { ...actor, ...state.draft });
    if (!current()) return;
    if (action) {
      if (response?.ok) {
        state.ended = action === "cancel";
        state.status = action === "start" ? `Drive scheduled through ${ui.gameDate(response.endDay)}.` : "Drive ended. Assigned activists returned.";
        await Ye(state.session, G.POLITICS);
      } else state.status = gpmIssueCampaignReason(response || {}, ui);
    } else {
      state.quote = response;
      state.status = gpmIssueCampaignReason(response || {}, ui);
    }
  } catch {
    if (current()) state.status = action ? "Could not update the drive. Check its status and try again." : "Could not review the quote. Try again.";
  } finally {
    state.busy = false;
    if (current()) gpmPaintIssueCampaign(state, ui);
  }
}

function gpmBindIssueCampaign(panel, view, ui) {
  const body = panel.querySelector("[data-gpm-issue-campaign]");
  const session = ui._mpSession;
  const countryKey = view.player?.key;
  const partyId = view.party.campaignPlan?.partyId;
  const controlRevision = session?.playerControl?.controlRevision;
  if (!body || !session || !partyId) return;
  let state = ui._gpmIssueCampaignUi;
  if (state?.session !== session || state.countryKey !== countryKey || state.partyId !== partyId ||
    state.controlRevision !== controlRevision) {
    state = ui._gpmIssueCampaignUi = { session, countryKey, partyId, controlRevision,
      draft: { issue: "public_services", method: "petition", scope: "bloc", targetId: "", activists: 100 },
      open: false, busy: false, status: "", quote: null };
  }
  const active = view.party.organizing.projects.find(project => project.kind === "issue-campaign");
  if (active?.startDay !== state.active?.startDay) {
    state.quote = null;
    state.ended = false;
  }
  state.active = active;
  if (state.body !== body) {
    state.body = body;
    body.open = state.open;
    body.ontoggle = () => { if (body.isConnected) state.open = body.open; };
  }
  const form = body.querySelector("[data-gpm-issue-form]");
  if (form && state.form !== form) {
    state.form = form;
    const { elements } = form;
    const regions = view.party.regionalCampaign?.regions || [];
    const groups = view.party.organizing.meetings;
    if (!regions.length && state.draft.scope === "region") state.draft.scope = "bloc";
    const fillTargets = () => {
      const targets = elements.scope.value === "region" ? regions.map(region => region.key) : groups.map(item => item.id);
      elements.targetId.innerHTML = targets.map(id =>
        `<option value="${y(id)}">${y(gpmIssueCampaignTarget(elements.scope.value, id, regions))}</option>`).join("");
      elements.targetId.value = targets.includes(state.draft.targetId) ? state.draft.targetId : targets[0] || "";
      if (state.draft.targetId !== elements.targetId.value) state.quote = null;
      state.draft.targetId = elements.targetId.value;
    };
    elements.issue.value = state.draft.issue;
    elements.method.value = state.draft.method;
    elements.scope.value = state.draft.scope;
    elements.activists.value = state.draft.activists;
    fillTargets();
    form.oninput = event => {
      const name = event.target.name;
      if (!name) return;
      state.draft[name] = name === "activists" ? Number(elements.activists.value) : event.target.value;
      if (name === "scope") fillTargets();
      state.quote = null;
      state.status = "";
      gpmPaintIssueCampaign(state, ui);
    };
    form.onsubmit = event => {
      event.preventDefault();
      void gpmIssueCampaignRequest(state, ui);
    };
    form.querySelector("[data-gpm-issue-confirm]").onclick = () => void gpmIssueCampaignRequest(state, ui, "start");
  }
  const cancel = body.querySelector("[data-gpm-issue-cancel]");
  if (cancel) cancel.onclick = () => void gpmIssueCampaignRequest(state, ui, "cancel");
  gpmPaintIssueCampaign(state, ui);
}

module.exports = {
  rendererFunctions: [
    `const gpmIssueUiIssues = ${JSON.stringify(issues)};`,
    `const gpmIssueUiMethods = ${JSON.stringify(Object.fromEntries(Object.entries(methods).map(([id, method]) => [id, method.label])))};`,
    gpmIssueCampaignTarget, gpmIssueCampaignReason, gpmIssueCampaignDescription, gpmIssueCampaignMarkup, gpmPaintIssueCampaign,
    gpmIssueCampaignRequest, gpmBindIssueCampaign,
  ],
};