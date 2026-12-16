import { supabase } from "./supabase-client.js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[char]));
const normalize = value => String(value || "").trim().toUpperCase().replace(/\s+/g, "");
const prefixOf = value => normalize(value).match(/^[A-Z]+/)?.[0] || "";
const operatorAliases = {
  AT:["auckland transport"], AM:["auckland transport"],
  HE:["howick","eastern"], GB:["go bus","kinetic"], NB:["nz bus","kinetic"],
  RT:["ritchies"], TR:["tranzurban"], UZ:["uzabus"],
  BA:["bayes"], CW:["coachways"], WB:["waiheke"]
};
const colours = {AT:"at",AM:"am",HE:"he",GB:"gb",NB:"nb",RT:"rt",TR:"tr",UZ:"uz",BA:"ba",CW:"cw",WB:"wb"};
const classify = row => {
  const prefix = prefixOf(row.fleet_number);
  if (operatorAliases[prefix]) return prefix;
  const operator = String(row.operator || "").toLowerCase();
  return Object.keys(operatorAliases).find(key => operatorAliases[key].some(alias => operator.includes(alias))) || "";
};
const makeDetailUrl = row => {
  const params = new URLSearchParams({
    fleet: row.fleet_number,
    category: row.category || "Record not categorised",
    operator: classify(row),
    source: "find"
  });
  if (row.id) params.set("record", row.id);
  const rootPrefix = /\/(AT|HE|GB|NB|RT|TR|UZ|BA|CW|WB)\/?$/i.test(location.pathname) ? "../" : "./";
  return rootPrefix + "vehicle.html?" + params.toString();
};
const makeTypes = category => {
  if (/engine/i.test(category)) return "ENGINE";
  if (/(problem|fault|defect|broken|non.?functional|glitch)/i.test(category)) return "FAULT";
  if (/Hanover|Mobitec/i.test(category)) return "DISPLAY";
  if (/Audio/i.test(category)) return "AUDIO";
  if (/Refurbished/i.test(category)) return "REFURBISHMENT";
  if (/Loan/i.test(category)) return "ON LOAN";
  if (/Demonstrator/i.test(category)) return "DEMONSTRATOR";
  if (/Livery/i.test(category)) return "LIVERY";
  return "RECORD";
};
async function loadPublicRecentChanges() {
  const result = await supabase.from("fleet_public_change_events").select("fleet_number,vehicle_type,event_type,details,created_at").order("created_at",{ascending:false}).limit(100);
  if (result.error) throw result.error;
  const cutoff = new Date(); cutoff.setHours(0,0,0,0); cutoff.setDate(cutoff.getDate()-6);
  const targets = {added:{bus:"recentBusAdditionsBody",train:"recentTrainAdditionsBody"},updated:{bus:"recentBusUpdatesBody",train:"recentTrainUpdatesBody"},removed:{bus:"recentBusRemovalsBody",train:"recentTrainRemovalsBody"}};
  for (const event of result.data || []) {
    const date = new Date(event.created_at);
    if (!Number.isFinite(date.getTime()) || date < cutoff || date > new Date()) continue;
    const type = event.vehicle_type === "train" ? "train" : "bus";
    const body = document.getElementById(targets[event.event_type]?.[type] || "");
    if (!body) continue;
    const key = [event.event_type,type,event.fleet_number,event.created_at].join("|");
    if ([...body.querySelectorAll("tr[data-live-change]")].some(row => row.dataset.liveChange === key)) continue;
    const tr = document.createElement("tr"); tr.dataset.liveChange = key;
    const fleet = document.createElement("td"); fleet.textContent = event.fleet_number;
    const details = document.createElement("td"); details.textContent = event.details || (event.event_type === "added" ? "Fleet record added" : event.event_type === "removed" ? "Fleet record removed" : "Fleet record updated");
    const when = document.createElement("td"); when.textContent = date.toLocaleDateString("en-NZ");
    tr.append(fleet,details,when);
    const firstStaticRow=[...body.children].find(row=>!row.dataset.liveChange);
    body.insertBefore(tr,firstStaticRow||null);
  }
}

async function loadRecords() {
  const { data, error } = await supabase.from("fleet_records")
    .select("id,fleet_number,vehicle_type,operator,category,vehicle_detail,chassis,registration,livery,notes,created_at,updated_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}
function operatorPage(records) {
  const segment = location.pathname.split("/").filter(Boolean).slice(-1)[0]?.toUpperCase();
  if (!["AT","HE","GB","NB","RT","TR","UZ","BA","CW","WB"].includes(segment)) return;
  const prefixSet = segment === "AT" ? ["AM","AT"] : [segment];
  const matching = records.filter(row => {
    const prefix = classify(row);
    const typeOk = segment === "AT" ? row.vehicle_type === "train" : row.vehicle_type === "bus";
    return typeOk && prefixSet.includes(prefix);
  }).sort((a,b) => {
    const na = Number((String(a.fleet_number).match(/\d+/) || ["0"])[0]);
    const nb = Number((String(b.fleet_number).match(/\d+/) || ["0"])[0]);
    if (na !== nb) return na - nb;
    const order = String(a.fleet_number).localeCompare(String(b.fleet_number), "en", {numeric:true,sensitivity:"base"});
    return order || String(a.category).localeCompare(String(b.category), "en", {sensitivity:"base"});
  });
  const results = document.getElementById("operatorResults");
  const search = document.getElementById("operatorSearch");
  const count = document.getElementById("operatorCount");
  const noResults = document.getElementById("operatorNoResults");
  if (!results || !search || !count) return;
  const existing = new Set([...results.querySelectorAll(".record")].map(card => {
    const fleet = normalize(card.querySelector(".fleet-link")?.textContent.replace(/^🎄\s*/, ""));
    const category = normalize(card.querySelector(".record-main h3")?.textContent);
    const detail = normalize(card.querySelector(".record-main p")?.textContent);
    return [fleet,category,detail].join("|");
  }));
  const dynamic = [];
  for (const row of matching) {
    const fleet = normalize(row.fleet_number);
    if (!fleet) continue;
    const category = row.category || "Record not categorised";
    const detail = row.vehicle_detail || row.chassis || "";
    const identity = [fleet,normalize(category),normalize(detail)].join("|");
    if (existing.has(identity)) continue;
    existing.add(identity);
    const card = document.createElement("article");
    card.className = "record operator-result--" + (colours[segment] || segment.toLowerCase());
    card.dataset.dynamicFleet = "true";
    card.dataset.searchText = [row.fleet_number,category,detail,row.operator,row.registration,row.livery,row.chassis,row.notes].join(" ").toLowerCase();
    card.innerHTML = `
      <a class="fleet fleet-link" href="${escapeHtml(makeDetailUrl(row))}">${escapeHtml(row.fleet_number)}</a>
      <div class="record-main"><h3>${escapeHtml(category)}</h3>${detail ? `<p>${escapeHtml(detail)}</p>` : ""}</div>
      <div class="record-actions"><span class="tag">${makeTypes(category)}</span><span class="operator-live-status is-offline">Added online</span></div>`;
    results.appendChild(card);
    dynamic.push(card);
  }
  // Combine all categories for the same fleet number into one operator-page card.
  const combinedCards = new Map();
  for (const card of [...results.querySelectorAll(".record")]) {
    const fleetLabel = card.querySelector(".fleet-link")?.textContent.replace(/^🎄\s*/, "") || "";
    const fleetKey = normalize(fleetLabel);
    if (!fleetKey) continue;
    const heading = card.querySelector(".record-main h3");
    const categoryLabel = heading?.textContent.trim() || "Record not categorised";
    const existingCard = combinedCards.get(fleetKey);
    if (!existingCard) {
      card.dataset.combinedCategories = categoryLabel;
      combinedCards.set(fleetKey, card);
      continue;
    }
    const categories = (existingCard.dataset.combinedCategories || "").split(" · ").filter(Boolean);
    if (!categories.includes(categoryLabel)) categories.push(categoryLabel);
    existingCard.dataset.combinedCategories = categories.join(" · ");
    const existingHeading = existingCard.querySelector(".record-main h3");
    if (existingHeading) existingHeading.textContent = categories.join(" · ");
    existingCard.dataset.searchText = [existingCard.dataset.searchText || "", card.dataset.searchText || "", categoryLabel].join(" ").toLowerCase();
    card.remove();
  }
  for (let i = dynamic.length - 1; i >= 0; i--) {
    if (!dynamic[i].isConnected) dynamic.splice(i, 1);
  }
  // Keep static and database-backed operator records in one numeric fleet order.
  [...results.querySelectorAll(".record")].sort((a,b) => {
    const fleetA = a.querySelector(".fleet-link")?.textContent.replace(/^🎄\s*/, "") || "";
    const fleetB = b.querySelector(".fleet-link")?.textContent.replace(/^🎄\s*/, "") || "";
    const numberA = Number((fleetA.match(/\d+/) || ["0"])[0]);
    const numberB = Number((fleetB.match(/\d+/) || ["0"])[0]);
    if (numberA !== numberB) return numberA - numberB;
    const fleetOrder = fleetA.localeCompare(fleetB, "en", {numeric:true,sensitivity:"base"});
    if (fleetOrder) return fleetOrder;
    const categoryA = a.querySelector(".record-main h3")?.textContent || "";
    const categoryB = b.querySelector(".record-main h3")?.textContent || "";
    return categoryA.localeCompare(categoryB, "en", {sensitivity:"base"});
  }).forEach(card => results.appendChild(card));
  const baseCount = Math.max(0, Number.parseInt(count.textContent, 10) || 0);
  const update = () => {
    const q = search.value.trim().toLowerCase();
    let visible = 0;
    for (const card of dynamic) {
      if (!card.isConnected) results.appendChild(card);
      const show = !q || card.dataset.searchText.includes(q);
      card.hidden = !show;
      if (show) visible++;
    }
    count.textContent = (baseCount + visible) + " Records";
    if (noResults) noResults.hidden = baseCount + visible !== 0;
  };
  search.addEventListener("input", update);
  update();
}
function homepage(records) {
  if (typeof window.NZBTFDAddOnlineFleetRecords === "function") {
    window.NZBTFDAddOnlineFleetRecords(records);
  }
}
function vehicleDetail(records) {
  const params = new URLSearchParams(location.search);
  const fleet = normalize(params.get("fleet"));
  const recordId = params.get("record");
  const requestedCategory = params.get("category") || "";
  if (!fleet) return;
  const matchingRows = records.filter(item => normalize(item.fleet_number) === fleet);
  const row = (recordId ? records.find(item => item.id === recordId) : null) ||
    matchingRows.find(item => !requestedCategory || item.category === requestedCategory) ||
    matchingRows[0];
  if (!row) return;
  const categoryValue = document.getElementById("categoryValue");
  const existingFleet = normalize(document.getElementById("fleetValue")?.textContent);
  const existingCategories = existingFleet === fleet
    ? (categoryValue?.textContent || "").split(" • ").map(value => value.trim()).filter(Boolean)
    : [];
  const categories = [...existingCategories];
  for (const item of matchingRows) {
    const name = item.category || "Record not categorised";
    if (!categories.includes(name)) categories.push(name);
  }
  const category = categories.join(" • ") || row.category || "Record not categorised";
  const detail = row.vehicle_detail || row.chassis || "";
  const prefix = classify(row);
  const names = {AT:"Auckland Transport",AM:"Auckland Transport",HE:"Howick & Eastern",GB:"Kinetic (Go Bus)",NB:"Kinetic (NZ Bus)",RT:"Ritchies Transport",TR:"Tranzurban",UZ:"Uzabus",BA:"Bayes Coachlines",CW:"Coachways",WB:"Waiheke Bus Company"};
  const palette = {AT:["#00A6A6","#007F83"],AM:["#00A6A6","#007F83"],HE:["#c2410c","#9a3412"],GB:["#15803d","#166534"],NB:["#0f766e","#115e59"],RT:["#b91c1c","#991b1b"],TR:["#6d28d9","#5b21b6"],UZ:["#be185d","#9d174d"],BA:["#a16207","#854d0e"],CW:["#475569","#334155"],WB:["#0369a1","#075985"]};
  const fleetValue = document.getElementById("fleetValue");
  const wasStaticRecord = existingFleet === fleet;
  document.getElementById("vehicleFleet").textContent = row.fleet_number;
  if (!wasStaticRecord || !document.getElementById("vehicleSummary").textContent.trim()) {
    document.getElementById("vehicleSummary").textContent = detail || "No additional vehicle details have been provided for this record.";
  }
  fleetValue.textContent = row.fleet_number;
  categoryValue.textContent = category;
  if (!wasStaticRecord || document.getElementById("liveryValue").textContent === "Not recorded") {
    document.getElementById("liveryValue").textContent = row.livery || "Not recorded";
  }
  if (!wasStaticRecord || document.getElementById("regoValue").textContent === "Not recorded") {
    document.getElementById("regoValue").textContent = row.registration || "Not recorded";
  }
  document.getElementById("vehicleMessage").textContent = "This vehicle record includes published fleet information and online updates.";
  document.getElementById("vehicleActions").hidden = false;
  document.getElementById("changeLink").href = "./request.html?fleet=" + encodeURIComponent(row.fleet_number) + "&category=" + encodeURIComponent(category);
  document.title = row.fleet_number + " | NZ Bus & Train Fleet Database";
  if (palette[prefix]) {
    document.documentElement.style.setProperty("--vehicle-operator-colour",palette[prefix][0]);
    document.documentElement.style.setProperty("--vehicle-operator-colour-dark",palette[prefix][1]);
    document.getElementById("vehicleOperatorBadge").textContent = names[prefix];
    document.getElementById("vehicleOperatorBadge").hidden = false;
  }
}
try {
  const rows = await loadRecords();
  operatorPage(rows);
  homepage(rows);
  vehicleDetail(rows);
  await loadPublicRecentChanges();
} catch (error) {
  console.error("Could not load online fleet records:", error);
}
