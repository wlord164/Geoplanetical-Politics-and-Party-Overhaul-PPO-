/* global geo */
"use strict";

const eventLabels = {
  "world.war_started": "War started",
  "world.war_ended": "War ended",
  "world.sanction_changed": "Sanctions changed",
  "world.country_created": "Country formed",
  "world.country_dissolved": "Country dissolved",
  "world.provinces_transferred": "Territory transferred",
};

function countryName(key) {
  return (key && geo.country(key)?.name) || key || "Unknown";
}

function partiesIn(payload) {
  return [...(payload.sideA || []), ...(payload.sideB || [])].map(countryName).join(", ");
}

function eventDetails(type, payload) {
  if (type === "world.civil_war") return countryName(payload.countryKey) + " → " + countryName(payload.newCountryKey);
  if (type === "world.war_participant") {
    return countryName(payload.countryKey) + " · " + (payload.toRole || "left") + " · " + payload.conflictId;
  }
  if (type === "world.movement") return countryName(payload.countryKey) + " · " +
    String(payload.demandId || payload.movementId).replaceAll("_", " ") + " · " + payload.kind;
  if (type.startsWith("world.war_")) return partiesIn(payload);
  if (type === "world.sanction_changed") return countryName(payload.senderKey) + " → " + countryName(payload.targetKey);
  if (type === "world.provinces_transferred") {
    return countryName(payload.fromKey) + " → " + countryName(payload.toKey) + " (" + payload.provinceCount + ")";
  }
  return payload.name || countryName(payload.countryKey);
}

function remember(label, value) {
  const records = geo.state.events || [];
  const last = records.at(-1);
  if (last?.day === geo.day && last.label === label && last.value === value) return;
  records.push({ day: geo.day, date: geo.date, label, value });
  geo.state.events = records.slice(-18);
}

function section(title, rows, empty) {
  return rows.length ? { type: "rows", title, rows } : { type: "text", title, text: empty };
}

if (geo.api?.level >= 2) {
  geo.on("start", () => { geo.state.events = []; });
  geo.on("load", () => { geo.state.events ||= []; });
  // The 1.2.9 additions use the same API level as 1.2.8. Bind exact signals.
  for (const [type, label] of [["world.civil_war", "Civil war"], ["world.war_participant", "War participation"],
    ["world.movement", "Domestic movement"]]) {
    if (geo.api.signals?.includes(type)) geo.on("fact", type, fact => {
      if (type !== "world.movement" || fact.payload.countryKey === geo.player) {
        remember(label, eventDetails(type, fact.payload));
      }
    });
  }
  for (const [type, label] of Object.entries(eventLabels)) {
    geo.on("fact", type, fact => remember(label, eventDetails(type, fact.payload)));
  }
  geo.on("fact", "world.action", fact => {
    const { countryKey, verb } = fact.payload;
    if (countryKey === geo.player && /^(?:organization\.|trade\.|diplomaticSummit)/.test(verb)) {
      remember("Government action", verb);
    }
  });
  geo.command("relation", ([target]) => {
    const country = geo.country(String(target ?? ""));
    if (!geo.player || !country?.exists) return "Enter a valid country key.";
    return { country: country.name, relation: geo.relation(geo.player, country.key) };
  });
  geo.page(() => {
    const player = geo.country(geo.player);
    if (!player?.exists) return { blocks: [{ type: "text", text: "Load or start a campaign." }] };
    const organizations = geo.organizations();
    const memberships = player.organizations().flatMap(({ id, state }) => {
      const organization = organizations.find(entry => entry.id === id);
      return [{ label: organization?.name || id, value: state }];
    });
    const wars = geo.wars().filter(war => [...war.sideA, ...war.sideB].includes(player.key));
    const sanctions = geo.sanctions.list().filter(regime =>
      regime.targetKey === player.key || regime.participants.some(sender => sender.countryKey === player.key));
    const relations = geo.countries().filter(country => country.key !== player.key && country.exists)
      .map(country => ({ label: country.name, value: geo.relation(player.key, country.key) }))
      .filter(row => Number.isFinite(row.value)).sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
    const highlightedRelations = relations.slice(0, 3).concat(relations.slice(Math.max(3, relations.length - 3)).reverse());
    return { title: "PPO World Politics", blocks: [
      section(player.name, [
        { label: "Provinces held", value: geo.provinces(player.key).length },
        { label: "Government actions available to mods", value: geo.actions.list().length },
      ]),
      section("Bilateral relations", highlightedRelations, "No bilateral relation data."),
      section("Organizations", memberships.slice(0, 20), "No memberships or candidacies."),
      section("Wars", wars.slice(0, 10).map(war => ({ label: partiesIn(war), value: war.phase })), "No current wars."),
      section("Sanctions", sanctions.slice(0, 10).map(regime => ({
        label: countryName(regime.targetKey),
        value: regime.participants.map(sender => countryName(sender.countryKey) + " (" + sender.instrumentIds.join(", ") + ")").join(", "),
      })), "No current sanctions involving this country."),
      section("Recent world events", (geo.state.events || []).slice().reverse().map(event => ({
        label: (event.date || "Day " + event.day) + " · " + event.label, value: event.value,
      })), "Events will appear here as the campaign advances."),
    ] };
  });
} else {
  geo.page(() => ({ blocks: [{ type: "text", text: "PPO World Politics requires Geoplanetical 1.2.3 or later." }] }));
}
