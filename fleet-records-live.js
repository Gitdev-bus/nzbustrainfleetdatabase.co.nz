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
  const rootPrefix = /\/(AT|HE|GB|NB|RT|TR|UZ|BA|CW|WB)\/?$/i.test(location.pathname) ? "../" : "./";
  return rootPrefix + "vehicle.html?" + params.toString();
};
const makeTypes = category => {
  if (/Hanover|Mobitec/i.test(category)) return "DISPLAY";
  if (/Audio/i.test(category)) return "AUDIO";
  if (/Refurbished/i.test(category)) return "REFURBISHMENT";
  if (/Loan/i.test(category)) return "ON LOAN";
  if (/Demonstrator/i.test(category)) return "DEMONSTRATOR";
  if (/Livery/i.test(category)) return "LIVERY";
  return "RECORD";
};
async function loadRecords() {
  const { data, error } = await supabase.from("fleet_records")
    .select("fleet_number,vehicle_type,operator,category,vehicle_detail,chassis,registration,livery,notes,created_at")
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
  });
  const results = document.getElementById("operatorResults");
  const search = document.getElementById("operatorSearch");
  const count = document.getElementById("operatorCount");
  const noResults = document.getElementById("operatorNoResults");
  if (!results || !search || !count) return;
  const existing = new Set([...results.querySelectorAll(".fleet-link")].map(a => normalize(a.textContent.replace(/^🎄\s*/, ""))));
  const dynamic = [];
  for (const row of matching) {
    const fleet = normalize(row.fleet_number);
    if (!fleet || existing.has(fleet)) continue;
    existing.add(fleet);
    const category = row.category || "Record not categorised";
    const detail = row.vehicle_detail || row.chassis || "";
    const card = document.createElement("article");
    card.className = "record operator-result--" + (colours[segment] || segment.toLowerCase());
    card.dataset.dynamicFleet = "true";
    card.dataset.searchText = [row.fleet_number,category,detail,row.operator,row.registration,row.livery].join(" ").toLowerCase();
    card.innerHTML = `
      <a class="fleet fleet-link" href="${escapeHtml(makeDetailUrl(row))}">${escapeHtml(row.fleet_number)}</a>
      <div class="record-main"><h3>${escapeHtml(category)}</h3>${detail ? `<p>${escapeHtml(detail)}</p>` : ""}</div>
      <div class="record-actions"><span class="tag">${makeTypes(category)}</span><span class="operator-live-status is-offline">Added online</span></div>`;
    results.appendChild(card);
    dynamic.push(card);
  }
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
  const search = document.getElementById("search");
  const category = document.getElementById("category");
  const results = document.getElementById("results");
  const count = document.getElementById("resultCount");
  const noResults = document.getElementById("noResults");
  if (!search || !category || !results || !count) return;
  const update = () => {
    const q = search.value.trim().toLowerCase();
    const cat = category.value;
    const matches = records.filter(row => {
      const text = [row.fleet_number,row.category,row.vehicle_detail,row.chassis,row.registration,row.operator,row.livery,row.notes].join(" ").toLowerCase();
      const categoryMatch = cat === "all" || row.category === category.options[Number(cat) + 1]?.textContent;
      return (!q || text.includes(q)) && (cat === "all" || categoryMatch);
    });
    results.querySelectorAll("[data-online-fleet]").forEach(node => node.remove());
    if (!q && cat === "all") return;
    const existing = new Set([...results.querySelectorAll(".fleet-link")].map(a => normalize(a.textContent.replace(/^🎄\s*/, ""))));
    let added = 0;
    for (const row of matches) {
      if (existing.has(normalize(row.fleet_number))) continue;
      existing.add(normalize(row.fleet_number));
      const prefix = classify(row);
      const categoryText = row.category || "Record not categorised";
      const detail = row.vehicle_detail || row.chassis || "";
      const card = document.createElement("article");
      card.className = "record" + (colours[prefix] ? " operator-result--" + colours[prefix] : "");
      card.dataset.onlineFleet = "true";
      card.innerHTML = `<a class="fleet fleet-link" href="${escapeHtml(makeDetailUrl(row))}">${escapeHtml(row.fleet_number)}</a><div class="record-main"><h3>${escapeHtml(categoryText)}</h3>${detail ? `<p>${escapeHtml(detail)}</p>` : ""}</div><div class="record-actions"><span class="tag">${makeTypes(categoryText)}</span></div>`;
      results.appendChild(card);
      added++;
    }
    const staticCount = Math.max(0, Number.parseInt(count.textContent,10) || 0);
    count.textContent = (staticCount + added) + " Records";
    if (noResults) noResults.hidden = results.children.length > 0;
  };
  search.addEventListener("input", () => setTimeout(update, 0));
  category.addEventListener("change", () => setTimeout(update, 0));
  document.getElementById("clear")?.addEventListener("click", () => setTimeout(update, 0));
}
function vehicleDetail(records) {
  const params = new URLSearchParams(location.search);
  const fleet = normalize(params.get("fleet"));
  if (!fleet || document.getElementById("fleetValue")?.textContent !== "—") return;
  const row = records.find(item => normalize(item.fleet_number) === fleet);
  if (!row) return;
  const category = row.category || "Record not categorised";
  const detail = row.vehicle_detail || row.chassis || "";
  const prefix = classify(row);
  const names = {AT:"Auckland Transport",AM:"Auckland Transport",HE:"Howick & Eastern",GB:"Kinetic (Go Bus)",NB:"Kinetic (NZ Bus)",RT:"Ritchies Transport",TR:"Tranzurban",UZ:"Uzabus",BA:"Bayes Coachlines",CW:"Coachways",WB:"Waiheke Bus Company"};
  const palette = {AT:["#00A6A6","#007F83"],AM:["#00A6A6","#007F83"],HE:["#c2410c","#9a3412"],GB:["#15803d","#166534"],NB:["#0f766e","#115e59"],RT:["#b91c1c","#991b1b"],TR:["#6d28d9","#5b21b6"],UZ:["#be185d","#9d174d"],BA:["#a16207","#854d0e"],CW:["#475569","#334155"],WB:["#0369a1","#075985"]};
  document.getElementById("vehicleFleet").textContent = row.fleet_number;
  document.getElementById("vehicleSummary").textContent = detail || "No additional vehicle details have been provided for this record.";
  document.getElementById("fleetValue").textContent = row.fleet_number;
  document.getElementById("categoryValue").textContent = category;
  document.getElementById("liveryValue").textContent = row.livery || "Not recorded";
  document.getElementById("regoValue").textContent = row.registration || "Not recorded";
  document.getElementById("vehicleMessage").textContent = "This vehicle record is from the online fleet records.";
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
} catch (error) {
  console.error("Could not load online fleet records:", error);
}
