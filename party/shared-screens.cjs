"use strict";

const fs = require("node:fs");
const path = require("node:path");

// Keep the game's vote summary as accessible text. Only draw a threshold
// when the same calculation supplied both the numerator and denominator.
function gpmVoteMeter(node, vote) {
  node.querySelector(".gpm-vote-meter")?.remove();
  if (!vote?.ok || !(vote.total > 0) || !Number.isFinite(vote.yes)) return;
  const needed = vote.needed ?? vote.requiredVotes ?? Math.floor(vote.total / 2) + 1;
  const percent = n => Math.min(100, Math.max(0, n * 100 / vote.total)) + "%";
  const bar = document.createElement("span");
  bar.className = "gpm-vote-meter";
  bar.setAttribute("aria-hidden", "true");
  bar.style.setProperty("--yes", percent(vote.yes));
  bar.style.setProperty("--needed", percent(needed));
  node.append(bar);
}

function gpmMountBlocButtons() {
  const war = document.getElementById("mil-toggle");
  if (!war || document.getElementById("gpm-bloc-map")) return;
  const add = (id, label, action) => {
    const control = document.createElement("button");
    control.type = "button";
    control.id = id;
    control.className = "hud-tray-btn gpm-bloc-hud";
    control.title = label;
    control.setAttribute("aria-label", label);
    control.onclick = () => {
      if (Ze && Me?.activeBody === "earth" && !ME() && !BJ() && !Se.leFilActive) action();
    };
    return control;
  };
  const directory = add("gpm-bloc-directory", "Bloc organizations", () => {
    gpmCloseBlocs(Me);
    Se.openModule("diplomacy", "organizations");
  });
  directory.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 14 3v4q0 5-6 8Q2 12 2 7V3Z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
  const map = add("gpm-bloc-map", "Bloc map (J)", () => {
    if (Me._gpmBlocs) gpmCloseBlocs(Me);
    else void gpmShowBlocs(Me, Ze);
  });
  map.textContent = "Blocs";
  map.setAttribute("aria-pressed", "false");
  war.after(directory, map);
}

function patchSharedScreens(source, replace) {
  const change = (from, to) => { source = replace(source, from, to); };
  const css = fs.readFileSync(path.join(__dirname, "shared-screens.css"), "utf8").replaceAll("\r\n", "\n");
  const entry = "function gpmExpectedActor(countryKey, partyId, control = null) {";
  change(entry, ["{",
    'const sheet = document.createElement("style");',
    'sheet.id = "gpm-shared-screens";',
    'sheet.textContent = ' + JSON.stringify(css) + ';',
    'document.head.append(sheet);',
  ].join("\n") + "\n}\n" + entry);

  // Place Congress first, as in TRC. Separate reading nodes let the native
  // refresh replace support and organizing independently without losing tabs.
  const identity = '<div class="wide mp-reading" data-mp-reading="identity">${this._mpVerdictHtml(t,m,E,g)}</div>';
  const profile = '${renderPartyProfile(t,E,this)}';
  const organizing = '<div class="wide mp-reading" data-mp-reading="gpm-organizing">${renderPartyOrganizing(t,this)}</div>';
  change([identity, profile, organizing].join("\n      "),
    [profile, identity, '${E && t.party?.congress ? "" : `' + organizing + '`}'].join("\n      "));
  change('return `<div class="gpm-party-profile">', 'return `<div class="wide gpm-party-profile">');
  change('["support", "Support Base", renderPartySupportBase(view, ui)]',
    '["support", "Support Base", `<div class="mp-reading" data-mp-reading="gpm-support">${renderPartySupportBase(view, ui)}</div>' +
    '<div class="mp-reading" data-mp-reading="gpm-organizing">${renderPartyOrganizing(view, ui)}</div>`]');
  change('data-mp-reading="gpm-${id}" ${id === "support" ? \'tabindex="0"\' : ""}',
    '${id === "support" ? \'tabindex="0"\' : `data-mp-reading="gpm-${id}"`}');
  change('if (!panel || !action) return;\n  if (action.input && ui._gpmIssueCampaignUi)',
    'if (!panel || !action) return;\n  panel.closest(".gpm-party-profile")?.querySelector("#gpm-tab-support")?.click();\n  if (action.input && ui._gpmIssueCampaignUi)');
  change('if (view.party.campaignPlan) tabs.unshift(["plan", "Campaign Plan", gpmRenderCampaignPlan()]);\n  ' +
    'if (view.party.regionalCampaign) tabs.push(["regional", "Regional Campaigning", gpmRenderRegionalOverview()]);',
    'if (view.party.regionalCampaign || view.party.campaignPlan) tabs.push(["regional", "Regional Campaigning",\n' +
    '    (view.party.regionalCampaign ? gpmRenderRegionalOverview() : "") + (view.party.campaignPlan ? gpmRenderCampaignPlan() : "")]);');
  change('if (tab.id === "gpm-tab-plan") gpmBindCampaignPlan(profile, view, ui);',
    'if (tab.id === "gpm-tab-regional" && view.party.campaignPlan) {\n' +
    '      const requested = ui._gpmDomesticOpen?.session === ui.sim;\n' +
    '      gpmBindCampaignPlan(profile, view, ui);\n' +
    '      if (requested) profile.querySelector(".gpm-domestic")?.scrollIntoView({block:"nearest"});\n    }');
  change('ui._gpmPartyProfileTab = `gpm-tab-${tab}`;',
    'ui._gpmPartyProfileTab = tab === "plan" ? "gpm-tab-regional" : `gpm-tab-${tab}`;');
  change('class="hc-leg-item" tabindex="0" data-pty="${id}" data-gpm-congress-chart-ideology',
    'class="hc-leg-item" style="--gpm-school-tone:${color}" tabindex="0" data-pty="${id}" data-gpm-congress-chart-ideology');
  change('<i style="${swatch}"></i>${h(label)} <b>${seats}</b>', '<i style="${swatch}"></i><span>${h(label)}</span><b>${seats}</b>');
  const summary = "function partyCongressVoteSummary(vote, ui, forecast = false, labels) {";
  change(summary, gpmVoteMeter + "\n" + summary);
  for (const [field, vote, prefix] of [
    ["forecast", "sizeVote", 'pending ? "" : '],
    ["priority-forecast", "priorityVote", ""],
    ["programme-forecast", "programmeVote", ""],
  ]) {
    const line = 'setText(get("' + field + '"), ' + prefix + 'partyCongressVoteSummary(' + vote + ', ui, true));';
    change(line, line + '\n    gpmVoteMeter(get("' + field + '"), ' + (prefix ? "pending ? null : " : "") + vote + ');');
  }
  const anchor = 'wt("view-toggle")?.after(state.controls);';
  change(anchor, anchor + "\n  gpmMountBlocButtons();");
  const close = "function gpmCloseBlocs(globe) {";
  change(close, gpmMountBlocButtons + "\n" + close);
  return source;
}
module.exports = { patchSharedScreens };
