/* Spacebox — Interactive Size & Suitability Calculator
   Units: item volumes in cubic feet (ft³). Estimate sqft = total ft³ / 8 (typical usable height).
   Recommends the next standard UK size at or above the estimate.
*/

// ---------- Data ----------
const ITEMS = [
  // Home & Furniture
  { id: "sofa3", name: "3-seater sofa", vol: 65, cat: "home", note: "Typical 200cm sofa" },
  { id: "armchair", name: "Armchair", vol: 35, cat: "home" },
  { id: "dblBed", name: "Bed (double) + mattress", vol: 60, cat: "home" },
  { id: "wardrobe", name: "Wardrobe (2-door)", vol: 50, cat: "home" },
  { id: "table6", name: "Dining table (6-seat)", vol: 45, cat: "home" },
  { id: "coffee", name: "Coffee table", vol: 10, cat: "home" },
  { id: "wMachine", name: "Washing machine", vol: 25, cat: "home" },
  { id: "fridge", name: "Fridge-freezer (tall)", vol: 45, cat: "home" },
  { id: "tv55", name: "TV 55\" (boxed)", vol: 8, cat: "home" },
  { id: "suitcase", name: "Suitcase (large)", vol: 6, cat: "home" },

  // Office & Business
  { id: "desk", name: "Office desk", vol: 25, cat: "office" },
  { id: "chair", name: "Office chair", vol: 15, cat: "office" },
  { id: "cab2", name: "Filing cabinet (2-drawer)", vol: 18, cat: "office" },
  { id: "cab4", name: "Filing cabinet (4-drawer)", vol: 28, cat: "office" },
  { id: "shelves", name: "Shelving unit (metal)", vol: 30, cat: "office" },
  { id: "printer", name: "Large office printer", vol: 20, cat: "office" },
  { id: "archive", name: "Archive box (A4)", vol: 1.2, cat: "office" },

  // Tools & Trades
  { id: "toolchest", name: "Tool chest (large)", vol: 22, cat: "tools" },
  { id: "ladder", name: "Ladder (folded)", vol: 7, cat: "tools" },
  { id: "workbench", name: "Workbench", vol: 36, cat: "tools" },

  // Boxes & Misc
  { id: "boxS", name: "Box (small)", vol: 1.5, cat: "misc" },
  { id: "boxM", name: "Box (medium)", vol: 2.5, cat: "misc" },
  { id: "boxL", name: "Box (large)", vol: 4, cat: "misc" },
];

/* Standard UK unit sizes in square feet */
const UNIT_SQFT = [10, 15, 25, 35, 50, 75, 100, 125, 150, 200];

/* Local storage key */
const STORE_KEY = "spacebox_calculator_state_v1";

// ---------- DOM ----------
const yearEl = document.getElementById("year");
const categorySelect = document.getElementById("categorySelect");
const searchInput = document.getElementById("searchInput");
const itemsList = document.getElementById("itemsList");
const totalCftEl = document.getElementById("totalCft");
const estSqftEl = document.getElementById("estSqft");
const recUnitEl = document.getElementById("recUnit");
const barFill = document.getElementById("barFill");
const utilisationEl = document.getElementById("utilisation");
const altSuggestionEl = document.getElementById("altSuggestion");
const bookNowBtn = document.getElementById("bookNow");
const clearAllBtn = document.getElementById("clearAll");

document.addEventListener("DOMContentLoaded", init);
yearEl.textContent = new Date().getFullYear();

// ---------- State ----------
let quantities = {}; // { itemId: number }
let currentUnit = null;

// ---------- Init ----------
function init(){
  loadState();
  renderItems();
  bindFilters();
  bindQuickAdds();
  clearAllBtn.addEventListener("click", clearAll);
  recalc();
}

// ---------- Rendering ----------
function renderItems(){
  const term = searchInput.value.trim().toLowerCase();
  const cat = categorySelect.value;

  const frag = document.createDocumentFragment();
  itemsList.innerHTML = "";

  ITEMS.filter(it => {
    const catMatch = (cat === "all") || it.cat === cat;
    const termMatch = !term || it.name.toLowerCase().includes(term);
    return catMatch && termMatch;
  }).forEach(it => {
    const card = document.createElement("div");
    card.className = "item";
    card.innerHTML = `
      <div class="name">${it.name}</div>
      <div class="meta">${it.vol} ft³ ${it.note ? " · " + it.note : ""}</div>
      <div class="qty-row">
        <div class="qty-controls">
          <button class="btn small btn-secondary" data-action="dec" data-id="${it.id}">−</button>
          <input class="qty" inputmode="numeric" pattern="[0-9]*" value="${quantities[it.id] || 0}" data-id="${it.id}" aria-label="Quantity for ${it.name}" />
          <button class="btn small btn-secondary" data-action="inc" data-id="${it.id}">+</button>
        </div>
        <button class="btn small btn-link danger" data-action="zero" data-id="${it.id}">Remove</button>
      </div>
    `;
    frag.appendChild(card);
  });

  itemsList.appendChild(frag);

  // wire up controls
  itemsList.querySelectorAll("button[data-action]").forEach(btn=>{
    btn.addEventListener("click", e=>{
      const id = e.currentTarget.dataset.id;
      const action = e.currentTarget.dataset.action;
      const curr = quantities[id] || 0;
      if(action === "inc") quantities[id] = curr + 1;
      if(action === "dec") quantities[id] = Math.max(0, curr - 1);
      if(action === "zero") quantities[id] = 0;
      syncQtyInput(id);
      recalc();
      saveState();
    });
  });

  itemsList.querySelectorAll("input.qty").forEach(inp=>{
    inp.addEventListener("input", e=>{
      const id = e.currentTarget.dataset.id;
      const val = Math.max(0, parseInt(e.currentTarget.value || "0", 10));
      quantities[id] = isFinite(val) ? val : 0;
      e.currentTarget.value = quantities[id];
      recalc();
      saveState();
    });
  });
}

function syncQtyInput(id){
  const inp = itemsList.querySelector(`input.qty[data-id="${id}"]`);
  if(inp) inp.value = quantities[id] || 0;
}

// ---------- Filters & Quick add ----------
function bindFilters(){
  categorySelect.addEventListener("change", ()=>{
    renderItems();
  });
  searchInput.addEventListener("input", ()=>{
    renderItems();
  });
}

function bindQuickAdds(){
  document.querySelectorAll("[data-quick]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const type = btn.dataset.quick;
      if(type === "boxes10"){
        bump("boxM", 10);
      }else if(type === "archive10"){
        bump("archive", 10);
      }else if(type === "suitcase2"){
        bump("suitcase", 2);
      }
      recalc(); saveState(); renderItems();
    });
  });
}
function bump(id, n){
  quantities[id] = (quantities[id] || 0) + n;
}

// ---------- Calculator ----------
function recalc(){
  const totalVolume = ITEMS.reduce((sum, it) => {
    const q = quantities[it.id] || 0;
    return sum + q * it.vol;
  }, 0);

  const estSqft = totalVolume / 8; // 8 ft usable height
  const rec = recommendUnit(estSqft);

  totalCftEl.textContent = round1(totalVolume);
  estSqftEl.textContent = Math.max(0, Math.ceil(estSqft));
  recUnitEl.textContent = rec ? `${rec} sq ft` : "—";
  currentUnit = rec;

  // utilisation bar (area-based)
  const usedPct = rec ? Math.min(100, Math.round((estSqft / rec) * 100)) : 0;
  barFill.style.width = `${usedPct}%`;
  utilisationEl.textContent = `${usedPct}%`;

  // alt suggestion if utilisation is high
  if(rec && usedPct >= 85){
    const idx = UNIT_SQFT.indexOf(rec);
    const bigger = UNIT_SQFT[idx + 1] || null;
    altSuggestionEl.hidden = false;
    altSuggestionEl.textContent = bigger
      ? `Tight fit. Consider ${bigger} ft² for easier access or future items.`
      : `Tight fit. Consider decluttering or an additional locker.`;
  }else{
    altSuggestionEl.hidden = true;
    altSuggestionEl.textContent = "";
  }

  // update booking URL (can add UTM + size param)
  const bookUrl = new URL("https://www.spaceboxstorage.co.uk/");
  if(rec){
    bookUrl.searchParams.set("unit_size", `${rec}`);
    bookUrl.searchParams.set("utm_source", "calculator");
  }
  bookNowBtn.href = bookUrl.toString();
}

function recommendUnit(estSqft){
  if(estSqft <= 0) return null;
  for(const sz of UNIT_SQFT){
    if(estSqft <= sz) return sz;
  }
  return UNIT_SQFT[UNIT_SQFT.length - 1];
}

function round1(n){ return Math.round(n * 10) / 10; }

// ---------- Clear ----------
function clearAll(){
  if(!Object.keys(quantities).length) return;
  quantities = {};
  renderItems();
  recalc();
  saveState();
}

// ---------- Persistence ----------
function saveState(){
  try{
    const payload = { quantities };
    localStorage.setItem(STORE_KEY, JSON.stringify(payload));
  }catch(e){/* ignore */}
}
function loadState(){
  try{
    const raw = localStorage.getItem(STORE_KEY);
    if(!raw) return;
    const parsed = JSON.parse(raw);
    if(parsed && parsed.quantities) quantities = parsed.quantities;
  }catch(e){/* ignore */}
}
