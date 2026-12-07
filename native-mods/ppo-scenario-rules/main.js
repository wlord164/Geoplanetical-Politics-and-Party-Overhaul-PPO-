/* global geo */
"use strict";

if (geo.api?.level >= 2) {
  const barriers = Array.isArray(geo.data.rules?.organizationBarriers) ? geo.data.rules.organizationBarriers : [];
  const deny = new Set(barriers.filter(rule => typeof rule?.countryKey === "string" && typeof rule?.organizationId === "string")
    .map(rule => rule.countryKey + "|" + rule.organizationId));
  if (deny.size) geo.actions.gate("ppo_accession", (country, action) => {
    if (action.verb === "organization.apply" && deny.has(country.key + "|" + action.params.organizationId)) {
      return { reason: "PPO scenario rules bar this country from applying to this organization." };
    }
    return null;
  });

  function activeCountry(key) {
    const candidate = geo.country(String(key ?? ""));
    return candidate?.exists ? candidate : null;
  }

  function submit(type, description, request) {
    if (geo.state.pending) return "Wait for the previous request's receipt.";
    const response = request();
    if (!response.queued) return { status: "refused", reason: response.reason || "unknown" };
    geo.state.pending = { type, description, countryKey: geo.player, submitted: geo.day };
    return { status: "queued", description };
  }

  for (const [signal, type] of [["mod.action", "action"], ["mod.sanction", "sanction"], ["mod.territory", "territory"]]) {
    geo.on("fact", signal, fact => {
      const pending = geo.state.pending;
      if (pending?.type !== type) return;
      const payload = fact.payload;
      geo.state.receipt = { description: pending.description, passed: payload.ok, reason: payload.reason || "" };
      geo.state.pending = null;
    });
  }

  geo.command("invite", { rules: true }, ([organizationId, invitee]) => {
    const player = activeCountry(geo.player);
    const target = activeCountry(invitee);
    if (!player || !target || target.key === player.key || !geo.organization(String(organizationId))) {
      return "Use invite ORGANIZATION_ID INVITEE_COUNTRY_KEY.";
    }
    const params = { organizationId: String(organizationId), inviteeKey: target.key };
    const check = geo.canAct(player.key, "organization.invite", params);
    if (!check.ok) return { status: "refused", reason: check.reason };
    return submit("action", "Organization invitation to " + target.name,
      () => geo.act(player.key, "organization.invite", params));
  });

  geo.command("trade", { rules: true }, ([partnerKey]) => {
    const player = activeCountry(geo.player);
    const partner = activeCountry(partnerKey);
    if (!player || !partner || partner.key === player.key) return "Use trade PARTNER_COUNTRY_KEY.";
    const params = { partnerKey: partner.key };
    const check = geo.canAct(player.key, "trade.open", params);
    if (!check.ok) return { status: "refused", reason: check.reason };
    return submit("action", "Trade negotiations with " + partner.name,
      () => geo.act(player.key, "trade.open", params));
  });

  geo.command("sanction", { rules: true }, ([countryKey, instrument]) => {
    const target = activeCountry(countryKey);
    const sender = activeCountry(geo.player);
    if (!sender || !target || target.key === sender.key || !geo.sanctions.instruments().includes(instrument)) {
      return "Use sanction TARGET_COUNTRY_KEY INSTRUMENT_ID.";
    }
    return submit("sanction", "Sanctions on " + target.name,
      () => geo.sanctions.impose(sender.key, target.key, [instrument]));
  });

  geo.command("transfer", { rules: true }, ([provinceId, toKey]) => {
    const target = activeCountry(toKey);
    const id = Number(provinceId);
    if (!target || !Number.isSafeInteger(id) || !geo.player || target.key === geo.player ||
        !geo.provinces(geo.player).some(province => province.id === id)) {
      return "Use transfer OWN_PROVINCE_ID RECIPIENT_COUNTRY_KEY.";
    }
    return submit("territory", "Province " + id + " to " + target.name,
      () => geo.territory.transfer([id], target.key, { claims: "consented" }));
  });

  geo.command("secede", { rules: true }, ([provinceId, newKey, ...nameParts]) => {
    const id = Number(provinceId);
    if (!Number.isSafeInteger(id) || !geo.player || !/^[a-z0-9_-]{2,32}$/.test(String(newKey ?? "")) ||
        !geo.provinces(geo.player).some(province => province.id === id)) {
      return "Use secede OWN_PROVINCE_ID NEW_COUNTRY_KEY [COUNTRY_NAME].";
    }
    const name = nameParts.join(" ").trim();
    const spec = { key: String(newKey), parentKey: geo.player, provinces: [id], ...(name ? { name } : {}) };
    return submit("territory", "Form " + (name || newKey), () => geo.territory.create(spec));
  });

  geo.page(() => {
    const pending = geo.state.pending;
    const receipt = geo.state.receipt;
    return { title: "PPO Scenario Rules", blocks: [
      { type: "text", title: "Scenario commands", text: "This module acts as the government of the country you play and disables Steam achievements for the campaign. Open the game console and enter a command below." },
      { type: "rows", rows: [
        { label: "Invite", value: "ppo-scenario-rules.invite ORGANIZATION_ID COUNTRY_KEY" },
        { label: "Open trade negotiations", value: "ppo-scenario-rules.trade PARTNER_COUNTRY_KEY" },
        { label: "Sanction", value: "ppo-scenario-rules.sanction COUNTRY_KEY INSTRUMENT_ID" },
        { label: "Transfer", value: "ppo-scenario-rules.transfer OWN_PROVINCE_ID COUNTRY_KEY" },
        { label: "Secede", value: "ppo-scenario-rules.secede OWN_PROVINCE_ID NEW_COUNTRY_KEY NAME" },
      ] },
      { type: "text", title: "Request status", text: pending ? "Pending: " + pending.description :
        receipt ? receipt.description + (receipt.passed ? " completed." : " refused: " + receipt.reason) : "No requests yet." },
    ] };
  });
}
