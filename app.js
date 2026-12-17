'use strict';

/* ============================================================
   إعدادات التطبيق — غيّر الاسم واللون والمطاعم من هنا
   ============================================================ */
const CONFIG = {
  appName: 'توصيل',
  tagline: 'اطلب من مطاعم بورسعيد',
  brandColor: '#0F766E',
  currency: 'ج.م',
  center: [31.2653, 32.3019],          // بورسعيد
  etaMin: 35,
  etaMax: 45,
  paymentLabel: 'كاش عند الاستلام',
  pickupDefault: { lat: 31.2653, lng: 32.3019, label: 'نقطة انطلاق الشركة' },
  accessCode: '1234',
  avgSpeedKmh: 25,          // سرعة متوسطة لتقدير وقت الوصول
  storeCommissionPct: 10,
  coupons: { 'TAWSEEL10': 10, 'WELCOME15': 15 },   // كوبونات تجريبية (نسبة خصم %)
  branch: {
    name: 'فرع بورسعيد',
    address: 'المناخ — بورسعيد (العنوان النهائي بيتحدد من الشركة)',
    hours: 'يوميًا من ١٠ ص إلى ١٢ م',
    mapUrl: 'https://www.google.com/maps/search/?api=1&query=Port+Said+Egypt'
  },
  // أسعار شحن المحافظات المبدئية (بالجنيه) — الشركة تعدلها من هنا
  govPrices: {
    'الإسكندرية': 60, 'القاهرة': 55, 'الجيزة': 55, 'القليوبية': 50, 'المنوفية': 50,
    'الغربية': 50, 'الدقهلية': 50, 'الشرقية': 50, 'كفر الشيخ': 55, 'دمياط': 45,
    'الإسماعيلية': 45, 'السويس': 45, 'البحيرة': 55, 'الفيوم': 65, 'بني سويف': 65,
    'المنيا': 70, 'أسيوط': 75, 'سوهاج': 80, 'قنا': 85, 'الأقصر': 90, 'أسوان': 95,
    'البحر الأحمر': 85, 'مطروح': 80, 'شمال سيناء': 70, 'جنوب سيناء': 80, 'الوادي الجديد': 90
  },
  supabaseUrl: 'https://lmvlqcjroikdkaxoqcjq.supabase.co',
  supabaseKey: 'sb_publishable_fLKf617gj-wLfsr1LOImWw_0-Oo0fe5',
  drivers: [
    { id: 'd1', name: 'أحمد' },
    { id: 'd2', name: 'مصطفى' },
    { id: 'd3', name: 'كريم' }
  ],
  restaurants: [
    {
      id: 'r1', name: 'مطعم الأصيل', area: 'الشرق — بورسعيد', emoji: '🍖',
      pickup: { lat: 31.2599, lng: 32.2907 },
      items: [
        { id: 'i1', name: 'كبدة إسكندراني', price: 95 },
        { id: 'i2', name: 'طاجن بطاطس باللحمة', price: 130 },
        { id: 'i3', name: 'رز معمر', price: 55 }
      ]
    },
    {
      id: 'r2', name: 'كشري وبس', area: 'المناخ — بورسعيد', emoji: '🍚',
      pickup: { lat: 31.2624, lng: 32.3053 },
      items: [
        { id: 'i4', name: 'طبق كشري وسط', price: 45 },
        { id: 'i5', name: 'طبق كشري كبير', price: 60 },
        { id: 'i6', name: 'مكرونة بالصلصة', price: 35 }
      ]
    },
    {
      id: 'r3', name: 'بيتزا روميو', area: 'الشاطئ — بورسعيد', emoji: '🍕',
      pickup: { lat: 31.2685, lng: 32.2985 },
      items: [
        { id: 'i7', name: 'بيتزا مارجريتا وسط', price: 110 },
        { id: 'i8', name: 'بيتزا فراخ وسط', price: 140 },
        { id: 'i9', name: 'كولا ١ لتر', price: 25 }
      ]
    }
  ]
};

/* صوت الكلاكس — Web Audio، من غير ملفات صوت */
const Sfx = {
  ctx: null,
  get muted() { try { return localStorage.getItem('tawseel.muted') === '1'; } catch (e) { return false; } },
  set muted(v) { try { localStorage.setItem('tawseel.muted', v ? '1' : '0'); } catch (e) {} },
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) {}
  },
  honk() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    [[0, 740], [0.2, 560]].forEach(([off, freq]) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0 + off);
      g.gain.exponentialRampToValueAtTime(0.16, t0 + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.18);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t0 + off);
      o.stop(t0 + off + 0.19);
    });
    try { if (navigator.vibrate) navigator.vibrate([90, 70, 90]); } catch (e) {}
  }
};

const STATUS = {
  new:       { label: 'جديد',      cls: 'new' },
  assigned:  { label: 'مع طيار',   cls: 'assigned' },
  picked:    { label: 'في الطريق', cls: 'picked' },
  waiting:   { label: 'مستني طيار', cls: 'new' },
  canceled:  { label: 'ملغي', cls: 'new' },
  delivered: { label: 'اتسلّم',    cls: 'delivered' }
};

/* وضع التطبيق: اللينك يقدر يفتح على شاشة واحدة (?app=customer|driver|company) */
const APP_MODES = ['customer', 'driver', 'company', 'app'];
const APP_MODE = (() => {
  try {
    const p = new URLSearchParams(location.search).get('app');
    return APP_MODES.indexOf(p) >= 0 ? p : null;
  } catch (e) { return null; }
})();
const MODE_ROUTE = { customer: 'customer', driver: 'driver', company: 'dash', app: 'customer' };
const MODE_TITLE = { customer: 'توصيل العميل', driver: 'توصيل الطيار', company: 'توصيل الشركة', app: 'توصيل' };
function unlocked(mode) {
  try { return sessionStorage.getItem('tawseel.unlock.' + mode) === '1'; } catch (e) { return false; }
}
function lock(mode) {
  try { sessionStorage.setItem('tawseel.unlock.' + mode, '1'); } catch (e) {}
}

/* ============================================================
   أدوات مساعدة
   ============================================================ */
const $ = (sel, root) => (root || document).querySelector(sel);
const money = (n) => `${Number(n || 0).toFixed(0)} ${CONFIG.currency}`;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ordNo = (id) => '\u2066#' + String(id).padStart(3, '0') + '\u2069';
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const etaRange = () => `من ${CONFIG.etaMin} إلى ${CONFIG.etaMax} دقيقة`;
function etaClock(o) {
  if (!o || !o.created_at) return `${etaRange()}`;
  const t0 = new Date(o.created_at).getTime();
  const fmt = (mins) => {
    const d = new Date(t0 + mins * 60000);
    let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0');
    const ap = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12;
    return `${h}:${m} ${ap}`;
  };
  return `من ${fmt(num(o.eta_min) || CONFIG.etaMin)} إلى ${fmt(num(o.eta_max) || CONFIG.etaMax)}`;
}
const payText = (o) => (o && o.payment_method && o.payment_method !== 'cod') ? o.payment_method : CONFIG.paymentLabel;

function distanceM(a, b) {
  const R = 6371000, toRad = (d) => d * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/* ============================================================
   الاتصال بقاعدة البيانات (Supabase REST)
   ============================================================ */
const API = {
  headers(extra) {
    return Object.assign({
      'apikey': CONFIG.supabaseKey,
      'Authorization': 'Bearer ' + CONFIG.supabaseKey,
      'Content-Type': 'application/json'
    }, extra || {});
  },
  async req(path, opts) {
    const res = await fetch(CONFIG.supabaseUrl + '/rest/v1/' + path, Object.assign({ headers: this.headers() }, opts || {}));
    const text = await res.text();
    if (!res.ok) throw new Error(text || ('HTTP ' + res.status));
    return text ? JSON.parse(text) : null;
  },
  listOrders() {
    return this.req('orders?select=*&order=id.desc&limit=1000');
  },
  getOrder(id) {
    return this.req('orders?select=*&id=eq.' + encodeURIComponent(id)).then((r) => (r && r[0]) || null);
  },
  createOrder(o) {
    return this.req('orders', {
      method: 'POST',
      headers: this.headers({ 'Prefer': 'return=representation' }),
      body: JSON.stringify(o)
    }).then((r) => r && r[0]);
  },
  patchOrder(id, patch) {
    return this.req('orders?id=eq.' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: this.headers({ 'Prefer': 'return=representation' }),
      body: JSON.stringify(Object.assign({ updated_at: new Date().toISOString() }, patch))
    });
  },
  findMerchantByPhone(phone) {
    return this.req('merchants?select=*&phone=eq.' + encodeURIComponent(phone)).then((r) => (r && r[0]) || null);
  },
  createMerchant(m) {
    return this.req('merchants', { method: 'POST', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(m) }).then((r) => r && r[0]);
  },
  listCompanies() {
    return this.req('companies?select=*&order=id.asc');
  },
  createCompany(c) {
    return this.req('companies', { method: 'POST', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(c) }).then((r) => r && r[0]);
  },
  patchCompany(id, patch) {
    return this.req('companies?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: this.headers({ 'Prefer': 'return=minimal' }), body: JSON.stringify(patch) });
  },
  listProducts() { return this.req('products?select=*&order=id.asc'); },
  createProduct(p) { return this.req('products', { method: 'POST', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(p) }).then((r) => r && r[0]); },
  patchProduct(id, patch) { return this.req('products?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: this.headers({ 'Prefer': 'return=minimal' }), body: JSON.stringify(patch) }); },
  deleteProduct(id) { return this.req('products?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }); },
  listPenalties() { return this.req('driver_penalties?select=*&order=id.desc&limit=300'); },
  listShifts() { return this.req('driver_shifts?select=id,driver_id,driver_name,started_at,last_seen_at,ended_at&order=started_at.desc&limit=800'); },
  createShift(x) { return this.req('driver_shifts', { method: 'POST', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(x) }).then((r) => r && r[0]); },
  patchShift(id, patch) { return this.req('driver_shifts?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: this.headers({ 'Prefer': 'return=minimal' }), body: JSON.stringify(patch) }); },
  createPenalty(p) { return this.req('driver_penalties', { method: 'POST', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(p) }).then((r) => r && r[0]); },
  listCategories() { return this.req('categories?select=*&order=sort.asc,id.asc'); },
  createCategory(c) { return this.req('categories', { method: 'POST', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(c) }).then((r) => r && r[0]); },
  deleteCategory(id) { return this.req('categories?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }); },
  listMerchants() {
    return this.req('merchants?select=id,name,phone&order=id.asc');
  },
  listRatings() {
    return this.req('ratings?select=*&order=id.desc&limit=500');
  },
  createRating(r) {
    return this.req('ratings', { method: 'POST', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(r) }).then((x) => x && x[0]);
  },
  listComplaints() {
    return this.req('complaints?select=*&order=id.desc&limit=200');
  },
  createComplaint(c) {
    return this.req('complaints', { method: 'POST', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(c) }).then((r) => r && r[0]);
  },
  patchComplaint(id, patch) {
    return this.req('complaints?id=eq.' + id, { method: 'PATCH', headers: this.headers({ 'Prefer': 'return=minimal' }), body: JSON.stringify(patch) });
  },
  listCustomers() {
    return this.req('customers?select=id,name,phone,created_at&order=id.asc');
  },
  createCustomer(c) {
    return this.req('customers', { method: 'POST', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(c) }).then((r) => r && r[0]);
  },
  findCustomerByPhone(phone) {
    return this.req('customers?select=*&phone=eq.' + encodeURIComponent(phone)).then((r) => (r && r[0]) || null);
  },
  listDrivers() {
    return this.req('drivers?select=id,name,phone,active,kind,company_id,lat,lon,loc_at,online,last_seen,created_at&order=id.asc');
  },
  assignIfWaiting(id, d) {
    return this.req('orders?id=eq.' + id + '&status=eq.waiting&select=id', {
      method: 'PATCH',
      headers: this.headers({ 'Prefer': 'return=representation' }),
      body: JSON.stringify({ driver_id: String(d.id), driver_name: d.name, status: 'assigned', assigned_at: new Date().toISOString(), company_id: d.company_id || null })
    }).then((r) => !!(r && r.length));
  },
  patchCustomer(id, patch) {
    return this.req('customers?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: this.headers({ 'Prefer': 'return=minimal' }), body: JSON.stringify(patch) });
  },
  patchMerchant(id, patch) {
    return this.req('merchants?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: this.headers({ 'Prefer': 'return=minimal' }), body: JSON.stringify(patch) });
  },
  patchOrdersBy(field, id, patch) {
    return this.req('orders?' + field + '=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: this.headers({ 'Prefer': 'return=minimal' }), body: JSON.stringify(patch) });
  },
  patchComplaintsByPhone(phone, patch) {
    return this.req('complaints?customer_phone=eq.' + encodeURIComponent(phone), { method: 'PATCH', headers: this.headers({ 'Prefer': 'return=minimal' }), body: JSON.stringify(patch) });
  },
  patchDriverKeepalive(id, patch) {
    try {
      fetch(CONFIG.supabaseUrl + '/rest/v1/drivers?id=eq.' + encodeURIComponent(id), { method: 'PATCH', keepalive: true, headers: this.headers({ 'Prefer': 'return=minimal' }), body: JSON.stringify(patch) });
    } catch (e) {}
  },
  patchDriver(id, patch) {
    return this.req('drivers?id=eq.' + id, { method: 'PATCH', headers: this.headers({ 'Prefer': 'return=minimal' }), body: JSON.stringify(patch) });
  },
  createDriver(d) {
    return this.req('drivers', { method: 'POST', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(d) }).then((r) => r && r[0]);
  },
  findDriverByPhone(phone) {
    return this.req('drivers?select=*&phone=eq.' + encodeURIComponent(phone)).then((r) => (r && r[0]) || null);
  },
  listZones() {
    return this.req('zones?select=*&order=id.asc');
  },
  createZone(z) {
    return this.req('zones', { method: 'POST', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(z) }).then((r) => r && r[0]);
  },
  patchZone(id, patch) {
    return this.req('zones?id=eq.' + encodeURIComponent(id), { method: 'PATCH', headers: this.headers({ 'Prefer': 'return=representation' }), body: JSON.stringify(patch) });
  },
  deleteZone(id) {
    return this.req('zones?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
  },
  async getBaseFee() {
    const r = await this.req('settings?select=*&key=eq.base_fee');
    return r && r[0] ? r[0].value : '';
  },
  setSetting(key, value) {
    return this.req('settings?on_conflict=key', {
      method: 'POST',
      headers: this.headers({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify([{ key: key, value: String(value) }])
    });
  }
};

/* ============================================================
   حالة الواجهة
   ============================================================ */
const state = {
  route: 'customer',
  view: 'home',                 // home | place | checkout | done | track
  mode: 'custom',               // custom (طلب حر) | menu (أصناف جاهزة)
  appMode: APP_MODE,
  locked: false,
  restaurantId: null,
  cart: {},
  draft: { name: '', phone: '', address: '', notes: '', lat: null, lng: null, request: '', shop: '' , gov: '', rname: '', rphone: '', raddr: '', parcel: '' },
  placedOrder: null,
  orders: [],
  zones: [],
  baseFee: '',
  signature: '',
  maps: [],
  dashTab: 'orders',
  account: null,         // حساب مسجل في تطبيق الواحد (عميل أو طيار)
  role: null,            // customer | driver
  customers: [],
  merchants: [],
  products: [],
  categories: [],
  storeMerchantId: null,
  storeCart: {},
  storeGov: '',
  penalties: [],
  storeQuery: '',
  storeCat: '',
  storeCoupon: null,
  editingProduct: null,
  editProfile: false,
  geoStatus: 'pending',
  shifts: [],
  presenceTimer: null,
  presenceWired: false,
  drvMapSig: null,
  geoTimer: null,
  guest: false,
  companies: [],
  complaints: [],
  ratings: [],
  cancelFor: null,
  coupon: null,
  rateDone: {},
  etaTimer: null,
  complaintSent: null,
  logQ: '',
  logFrom: '',
  logTo: '',
  chosenDriver: null,
  geoAsked: false,
  assignedNotice: null,
  notifSeen: 0,
  notifKey: undefined,
  driver: null,          // الطيار المسجل دخوله
  drivers: [],           // كل الطيارين المسجلين (من الداتابيز)
  authMode: 'login',     // login | signup
  authError: '',
  supportPhone: '',
  openMap: {},
  mapZoom: 14,
  newZonePick: null,
  busy: false,
  error: ''
};

function clearMaps() {
  state.maps.forEach((m) => { try { m.remove(); } catch (e) {} });
  state.maps = [];
}

function mountMap(node, center, zoom) {
  const map = L.map(node, { zoomControl: true, attributionControl: true }).setView(center, zoom || 13);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap'
  }).addTo(map);
  state.maps.push(map);
  return map;
}

function pin(color, label) {
  return L.divIcon({
    className: '',
    html: `<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>`,
    iconSize: [26, 26], iconAnchor: [13, 26], popupAnchor: [0, -24]
  });
}

/* ============================================================
   التبويبات والتوجيه
   ============================================================ */
const ROUTES = [
  { id: 'customer', label: 'العميل', icon: '🛒' },
  { id: 'dash', label: 'التوزيع', icon: '📋' },
  { id: 'driver', label: 'الطيار', icon: '🛵' }
];

function go(route, opts) {
  state.route = route;
  if (opts && opts.view) state.view = opts.view;
  if (route !== 'customer' && !opts) state.view = 'home';
  render();
  window.scrollTo(0, 0);
}

function renderTabs() {
  const nav = $('#tabs');
  if (state.appMode) { nav.style.display = 'none'; nav.innerHTML = ''; return; }
  nav.style.display = '';
  nav.innerHTML = ROUTES.map((r) =>
    `<button data-route="${r.id}" class="${state.route === r.id ? 'on' : ''}"><span class="ic">${r.icon}</span>${r.label}</button>`
  ).join('');
  nav.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => go(b.dataset.route)));
}

/* ===== رجوع جوّه التطبيق: كل شاشة بتتسجل عشان زرار الرجوع يرجع خطوة مش يخرج ===== */
function navKey() { return [state.route, state.view, state.mode, state.storeMerchantId || '', state.dashTab || ''].join('|'); }
function navPush() {
  const k = navKey();
  if (state.__navKey === k) return;
  state.__navKey = k;
  state.__navStack = state.__navStack || [];
  state.__navStack.push({ route: state.route, view: state.view, mode: state.mode, storeMerchantId: state.storeMerchantId, dashTab: state.dashTab });
  if (state.__navStack.length > 40) state.__navStack.shift();
}
window.appCanGoBack = function () { return (state.__navStack || []).length > 1; };
window.appGoBack = function () {
  const st = state.__navStack || [];
  if (st.length <= 1) return false;
  st.pop();
  const prev = st[st.length - 1];
  state.route = prev.route; state.view = prev.view; state.mode = prev.mode;
  state.storeMerchantId = prev.storeMerchantId; state.dashTab = prev.dashTab;
  state.__navKey = navKey();
  state.error = '';
  render();
  return true;
};

function render() {
  const boot = document.getElementById('boot');
  if (boot) boot.style.display = 'none';
  if (!window.__firstPaint) window.__firstPaint = Math.round(performance.now());
  navPush();
  clearMaps();
  document.title = state.appMode ? MODE_TITLE[state.appMode] : CONFIG.appName;
  document.documentElement.style.setProperty('--brand', CONFIG.brandColor);
  renderTabs();
  const app = $('#app');
  if (state.appMode === 'app' && state.account && state.account.role === 'merchant') state.route = 'merchant';
  if (state.appMode === 'app' && !state.account && !state.guest) {
    if (state.role) { app.innerHTML = authHTML(); wireAuth(); }
    else { app.innerHTML = roleHTML(); wireRole(); }
    return;
  }
  if (state.locked) { app.innerHTML = lockHTML(); wireLock(); return; }
  if (state.route === 'customer') app.innerHTML = customerHTML();
  else if (state.route === 'dash') app.innerHTML = dashHTML();
  else if (state.route === 'merchant') app.innerHTML = merchantHTML();
  else app.innerHTML = driverHTML();
  wire();
}

/* ============================================================
   شاشة الدخول بالكود (الطيار والشركة)
   ============================================================ */
function lockHTML() {
  const title = MODE_TITLE[state.appMode] || CONFIG.appName;
  const isCompany = state.appMode === 'company';
  const companies = state.companies || [];
  return `${appbar(title)}
  <div class="card">
    <h2>دخول ${esc(title)}</h2>
    <p class="muted" style="margin-top:-4px">${isCompany ? 'ادخل كأدمن التطبيق بالكود، أو كشركة بحسابها.' : 'الشاشة دي محتاجة كود دخول.'}</p>
    <div class="field"><label>كود الأدمن</label>
      <input id="f-code" inputmode="numeric" autocomplete="off" placeholder="اكتب الكود">
    </div>
    <div class="error" id="code-err" style="display:none">الكود غلط، جرّب تاني.</div>
    <button class="btn btn-primary btn-block" id="btn-unlock">دخول الأدمن</button>
  </div>
  ${isCompany ? `<div class="card">
    <h2>دخول شركة</h2>
    <p class="muted" style="margin-top:-4px">كل شركة بتشوف أوردراتها وطيارينها وكشفها هي بس.</p>
    ${companies.length ? `<div class="field"><label>الشركة</label><select id="co-login-id">${companies.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
    <div class="field"><label>كلمة الدخول</label><input id="co-login-pass" type="password" placeholder="********"></div>
    <div class="error" id="co-login-err" style="display:none">كلمة الدخول غلط.</div>
    <button class="btn btn-soft btn-block" id="btn-company-login">دخول الشركة</button>` : '<p class="muted" style="margin:0">مفيش شركات مسجلة لسه.</p>'}
  </div>` : ''}
  <div class="footer-note">نسخة تجريبية — الكود بيتم التأكد منه على الجهاز.</div>`;
}

function wireLock() {
  const btn = $('#btn-unlock'), inp = $('#f-code'), err = $('#code-err');
  const tryUnlock = () => {
    const v = (inp.value || '').trim();
    if (v === CONFIG.accessCode) { lock(state.appMode); state.locked = false; state.error = ''; render(); }
    else { err.style.display = 'block'; inp.value = ''; inp.focus(); }
  };
  if (btn) btn.onclick = tryUnlock;
  if (inp) inp.onkeydown = (e) => { if (e.key === 'Enter') tryUnlock(); };
  const cbtn = document.getElementById('btn-company-login');
  if (cbtn) {
    const goCompany = () => {
      const sel = document.getElementById('co-login-id');
      const pass = document.getElementById('co-login-pass');
      const cerr = document.getElementById('co-login-err');
      const c = (state.companies || []).find((x) => String(x.id) === String(sel && sel.value));
      if (!c) return;
      if (String((pass && pass.value) || '').trim() !== String(c.password || '1234')) { if (cerr) cerr.style.display = 'block'; return; }
      state.companyId = c.id; state.dashTab = 'orders'; state.locked = false; state.error = '';
      try { sessionStorage.setItem('tawseel.company', String(c.id)); } catch (e) {}
      lock(state.appMode); render();
    };
    cbtn.onclick = goCompany;
    const cp = document.getElementById('co-login-pass');
    if (cp) cp.onkeydown = (e) => { if (e.key === 'Enter') goCompany(); };
  }
}

/* ============================================================
   صفحة العميل
   ============================================================ */
function cartLines() {
  const out = [];
  Object.keys(state.cart).forEach((key) => {
    const [rid, iid] = key.split(':');
    const place = CONFIG.restaurants.find((r) => r.id === rid);
    const item = place && place.items.find((i) => i.id === iid);
    const qty = state.cart[key];
    if (place && item && qty > 0) out.push({ rid, place, item, qty, line: item.price * qty });
  });
  return out;
}
function cartCount() { return cartLines().reduce((s, l) => s + l.qty, 0); }
function itemsTotal() { return cartLines().reduce((s, l) => s + l.line, 0); }

function zoneFor(point, zones) {
  if (!point || !zones.length) return null;
  let best = null;
  zones.forEach((z) => {
    const d = distanceM(point, { lat: num(z.lat), lng: num(z.lng) });
    if (d <= num(z.radius_m) && (!best || d < best.d)) best = { zone: z, d };
  });
  return best ? best.zone : null;
}

function feeFor(point) {
  if (!point) return { fee: null, zone: null, reason: 'choose' };
  const zone = zoneFor(point, state.zones);
  if (zone) return { fee: num(zone.price), zone, reason: 'zone' };
  if (String(state.baseFee).trim() !== '') return { fee: num(state.baseFee), zone: null, reason: 'base' };
  return { fee: null, zone: null, reason: 'unavailable' };
}

function appbar(sub) {
  return `<div class="appbar">
    <div class="brand">
      <div class="logo">${esc(CONFIG.appName.slice(0, 1))}</div>
      <div><h1>${esc(CONFIG.appName)}</h1><p>${esc(sub || CONFIG.tagline)}</p></div>
    </div>
  </div>`;
}


/* ============================================================
   المتجر — كل تاجر ليه صفحته وأصنافه
   ============================================================ */
function merchantById(id) { return state.merchants.find((m) => String(m.id) === String(id)) || null; }
function productsOf(mid) { return state.products.filter((p) => String(p.merchant_id) === String(mid)); }
function categoriesOf(mid) { return state.categories.filter((c) => String(c.merchant_id) === String(mid)); }
function storeCartLines() {
  return Object.keys(state.storeCart).map((k) => {
    const p = state.products.find((x) => String(x.id) === String(k));
    const qty = state.storeCart[k];
    return p && qty > 0 ? { p, qty, line: num(p.price) * qty } : null;
  }).filter(Boolean);
}
function storeTotal() { return storeCartLines().reduce((a, l) => a + l.line, 0); }
function storeCount() { return storeCartLines().reduce((a, l) => a + l.qty, 0); }
function storeSummary() { return storeCartLines().map((l) => l.qty + ' × ' + l.p.name).join('، '); }
function storeLink(mid) { return location.origin + location.pathname + '?store=' + mid; }

function productCard(p, mode) {
  const qty = num(state.storeCart[String(p.id)]);
  const img = p.image_url ? `<img src="${esc(p.image_url)}" alt="" style="width:100%;height:120px;object-fit:cover;border-radius:12px" onerror="this.style.display='none'">` : '';
  return `<div class="order">
    ${img}
    <div class="head"><span class="num">${esc(p.name)}</span><b>${money(num(p.price))}</b></div>
    ${p.description ? `<div class="muted" style="font-size:13px">${esc(p.description)}</div>` : ''}
    ${p.available === false ? '<div class="notice">مش متاح دلوقتي</div>' : ''}
    ${mode === 'shop' ? (p.available === false ? '' : (qty ? `<div class="row" style="gap:8px;align-items:center;margin-top:8px">
      <button class="btn btn-soft btn-sm" data-qty-minus="${p.id}">−</button>
      <b>${qty}</b>
      <button class="btn btn-soft btn-sm" data-qty-plus="${p.id}">+</button>
    </div>` : `<button class="btn btn-primary btn-sm" style="margin-top:8px" data-qty-plus="${p.id}">أضف للسلة</button>`)) : ''}
  </div>`;
}

function storeCategories() {
  const names = {};
  state.categories.forEach((c) => { if (c.name) names[c.name] = (names[c.name] || 0) + 1; });
  return Object.keys(names).sort();
}
function storeMatches(m) {
  const q = (state.storeQuery || '').trim();
  const cat = state.storeCat || '';
  const prods = productsOf(m.id);
  if (!prods.length) return false;
  if (cat && !prods.some((p) => String(p.category_id) === String(cat))) return false;
  if (!q) return true;
  if ((m.name || '').indexOf(q) >= 0) return true;
  return prods.some((p) => (p.name || '').indexOf(q) >= 0 || (p.description || '').indexOf(q) >= 0);
}
function storesListHTML() {
  const list = state.merchants.filter(storeMatches);
  if (!list.length) return `<div class="card empty">مفيش متاجر بالاسم/البحث ده. جرّب كلمة تانية.</div>`;
  return list.map((m) => {
    const prods = productsOf(m.id);
    return `<button class="place" data-store="${m.id}">
      <span class="icon">🏪</span>
      <span style="flex:1"><b>${esc(m.name)}</b><small>${prods.length} صنف · ${esc(m.phone || '')}</small></span>
      <span class="muted">›</span>
    </button>`;
  }).join('');
}
function storesHTML() {
  const cats = state.categories;
  const total = state.merchants.filter((m) => productsOf(m.id).length).length;
  return `${appbar('المتاجر')}
  <div class="card">
    <h2>كل المتاجر</h2>
    <p class="muted" style="margin-top:-4px">${total} متجر. دوّر على اللي عايزه — لب، عصير، أدوات، أي حاجة — واطلب من أي متجر في أي وقت.</p>
    <div class="search-wrap">
      <input id="store-q" value="${esc(state.storeQuery || '')}" placeholder="دوّر على متجر أو صنف (مثال: عصير)">
    </div>
    ${cats.length ? `<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">
      <button class="btn btn-sm ${state.storeCat ? 'btn-ghost' : 'btn-soft'}" data-store-cat="">الكل</button>
      ${cats.map((c) => `<button class="btn btn-sm ${String(state.storeCat) === String(c.id) ? 'btn-soft' : 'btn-ghost'}" data-store-cat="${c.id}">${esc(c.name)}</button>`).join('')}
    </div>` : ''}
  </div>
  <div id="stores-list">${storesListHTML()}</div>
  ${supportNote()}`;
}

function storeHTML() {
  const m = merchantById(state.storeMerchantId);
  if (!m) return `${appbar('المتجر')}<div class="card empty">المتجر مش موجود.</div>`;
  const cats = categoriesOf(m.id);
  const prods = productsOf(m.id);
  const grouped = cats.map((c) => ({ c, items: prods.filter((p) => String(p.category_id) === String(c.id)) }))
    .concat([{ c: null, items: prods.filter((p) => !p.category_id || !cats.some((c) => String(c.id) === String(p.category_id))) }]);
  return `${appbar(m.name)}
  ${state.guest ? '' : '<button class="btn btn-ghost btn-block" id="btn-stores-back" style="margin-bottom:10px">‹ كل المتاجر</button>'}
  <div class="card">
    <h2>${esc(m.name)}</h2>
    <p class="muted" style="margin-top:-4px">${esc(m.phone || '')} · الدفع ${esc(CONFIG.paymentLabel)} · التوصيل ${etaRange()}</p>
    ${state.account ? '' : '<div class="muted" style="font-size:12px">بتتفرج كزائر — اكتب اسمك ورقمك عند الطلب وخلاص.</div>'}
  </div>
  ${prods.length ? grouped.filter((g) => g.items.length).map((g) => `<div class="card"><h2>${g.c ? esc(g.c.name) : 'أصناف تانية'}</h2></div>${g.items.map((p) => productCard(p, 'shop')).join('')}`).join('') : '<div class="card empty">المتجر لسه مفيش فيه أصناف.</div>'}
  ${storeCount() ? `<div class="card" style="position:sticky;bottom:10px">
    <div class="item"><span>${storeCount()} صنف في السلة</span><b>${money(storeTotal())}</b></div>
    <button class="btn btn-primary btn-block" id="btn-store-checkout">كمّل الطلب</button>
  </div>` : ''}
  <div class="footer-note">لينك المتجر: ${esc(storeLink(m.id))}</div>`;
}

function storeCheckoutHTML() {
  const m = merchantById(state.storeMerchantId);
  if (!m || !storeCount()) return `${appbar('الطلب')}<div class="card empty">السلة فاضية.</div>`;
  const items = storeTotal();
  const gov = state.storeGov || '';
  const fee = gov ? num(CONFIG.govPrices[gov]) : null;
  const discount = state.storeCoupon ? Math.round(((items + (fee || 0)) * state.storeCoupon.pct) / 100) : 0;
  const total = items + (fee || 0) - discount;
  return `${appbar('تأكيد الطلب')}
  <div class="card">
    <h2>${esc(m.name)}</h2>
    ${storeCartLines().map((l) => `<div class="item"><span>${l.qty} × ${esc(l.p.name)}</span><b>${money(l.line)}</b></div>`).join('')}
    <div class="item"><span>إجمالي الأصناف</span><b>${money(items)}</b></div>
  </div>
  <div class="card">
    <h2>التوصيل والدفع</h2>
    <div class="field"><label>المحافظة</label>
      <select id="s-gov"><option value="">اختار المحافظة</option>${Object.keys(CONFIG.govPrices).sort().map((g) => `<option value="${esc(g)}" ${g === gov ? 'selected' : ''}>${esc(g)} — ${CONFIG.govPrices[g]} ${CONFIG.currency}</option>`).join('')}</select>
    </div>
    <div class="field"><label>كود الخصم (اختياري)</label>
      <input id="s-coupon" value="${esc(state.storeCoupon ? state.storeCoupon.code : '')}" placeholder="مثال: TAWSEEL10">
    </div>
    <div class="field"><label>اسمك</label><input id="s-name" value="${esc(state.draft.name || (state.account ? state.account.name : ''))}" placeholder="اسمك"></div>
    <div class="field"><label>موبايلك</label><input id="s-phone" inputmode="tel" value="${esc(state.draft.phone || (state.account ? state.account.phone : ''))}" placeholder="01xxxxxxxxx"></div>
    <div class="field"><label>العنوان بالتفصيل</label><input id="s-address" value="${esc(state.draft.address || '')}" placeholder="الشارع، العمارة، الدور، علامة مميزة"></div>
    <div class="item"><span>التوصيل</span><b>${fee == null ? 'اختار المحافظة' : money(fee)}</b></div>
    ${discount ? `<div class="item"><span>خصم ${esc(state.storeCoupon.code)}</span><b>− ${money(discount)}</b></div>` : ''}
    <div class="item"><span><b>الإجمالي</b></span><b>${money(total)}</b></div>
    <div class="muted" style="font-size:12px">الدفع ${esc(CONFIG.paymentLabel)}.</div>
    <div class="error" id="s-err" style="display:none">${esc(state.error || '')}</div>
    <button class="btn btn-primary btn-block" id="btn-store-order" style="margin-top:10px" ${state.busy ? 'disabled' : ''}>${state.busy ? 'جاري الإرسال…' : 'أكد الطلب'}</button>
  </div>`;
}

async function placeStoreOrder() {
  if (state.busy) return;
  const m = merchantById(state.storeMerchantId);
  const errBox = document.getElementById('s-err');
  const fail = (msg) => { state.error = msg; if (errBox) { errBox.textContent = msg; errBox.style.display = 'block'; } };
  const name = ((document.getElementById('s-name') || {}).value || '').trim();
  const phone = ((document.getElementById('s-phone') || {}).value || '').trim();
  const address = ((document.getElementById('s-address') || {}).value || '').trim();
  const gov = (document.getElementById('s-gov') || {}).value || '';
  const code = (((document.getElementById('s-coupon') || {}).value || '').trim()).toUpperCase();
  if (!m || !storeCount()) return fail('السلة فاضية.');
  if (!gov) return fail('اختار المحافظة.');
  if (name.length < 2) return fail('اكتب اسمك.');
  if (!/^01[0-9]{9}$/.test(phone)) return fail('رقم الموبايل مش مظبوط.');
  if (address.length < 5) return fail('اكتب العنوان بالتفصيل.');
  const coupon = code && CONFIG.coupons[code] ? { code, pct: CONFIG.coupons[code] } : null;
  state.storeCoupon = coupon;
  if (code && !coupon) return fail('كود الخصم مش صحيح.');
  const items = storeTotal();
  const fee = num(CONFIG.govPrices[gov]);
  const discount = coupon ? Math.round(((items + fee) * coupon.pct) / 100) : 0;
  state.busy = true; state.error = '';
  const payload = {
    customer_id: state.account && state.account.role === 'customer' ? state.account.id : null,
    customer_name: name,
    customer_phone: phone,
    address_text: address,
    restaurant_id: 'store-' + m.id,
    restaurant_name: m.name,
    pickup_lat: CONFIG.pickupDefault.lat,
    pickup_lng: CONFIG.pickupDefault.lng,
    drop_lat: null,
    drop_lng: null,
    items: storeCartLines().map((l) => ({ name: l.p.name, qty: l.qty, price: num(l.p.price) })),
    items_total: items,
    delivery_fee: fee,
    zone_name: gov,
    gov_name: gov,
    coupon_code: coupon ? coupon.code : null,
    discount,
    total: items + fee - discount,
    request_text: storeSummary(),
    shop_name: m.name,
    merchant_id: m.id,
    order_type: 'store',
    store_status: 'pending',
    payment_method: 'cod',
    eta_min: CONFIG.etaMin,
    eta_max: CONFIG.etaMax,
    status: 'waiting'
  };
  try {
    const created = await API.createOrder(payload);
    state.placedOrder = created;
    state.busy = false;
    state.storeCart = {};
    state.storeCoupon = null;
    state.storeGov = '';
    state.view = 'done';
    state.orders = await API.listOrders();
    state.signature = signatureOf(state.orders);
    render();
  } catch (e) {
    state.busy = false;
    fail('الطلب مروحش. جرّب تاني.');
    render();
  }
}

function wireStore() {
  const q = document.getElementById('store-q');
  if (q) {
    q.oninput = () => {
      state.storeQuery = q.value;
      const box = document.getElementById('stores-list');
      if (box) box.innerHTML = storesListHTML();
      document.querySelectorAll('#stores-list [data-store]').forEach((b) => {
        b.onclick = () => { state.storeMerchantId = b.dataset.store; state.view = 'store'; state.error = ''; render(); };
      });
    };
  }
  document.querySelectorAll('[data-store-cat]').forEach((b) => {
    b.onclick = () => { state.storeCat = b.dataset.storeCat || ''; render(); };
  });
  document.querySelectorAll('[data-store]').forEach((b) => {
    b.onclick = () => { state.storeMerchantId = b.dataset.store; state.view = 'store'; state.error = ''; render(); };
  });
  document.querySelectorAll('[data-qty-plus]').forEach((b) => {
    b.onclick = () => { const k = String(b.dataset.qtyPlus); state.storeCart[k] = num(state.storeCart[k]) + 1; render(); };
  });
  document.querySelectorAll('[data-qty-minus]').forEach((b) => {
    b.onclick = () => { const k = String(b.dataset.qtyMinus); state.storeCart[k] = num(state.storeCart[k]) - 1; if (state.storeCart[k] <= 0) delete state.storeCart[k]; render(); };
  });
  const co = document.getElementById('btn-store-checkout');
  if (co) co.onclick = () => { state.view = 'storeCheckout'; state.error = ''; render(); };
  const g = document.getElementById('s-gov');
  if (g) g.onchange = () => { state.storeGov = g.value; render(); };
  const od = document.getElementById('btn-store-order');
  if (od) od.onclick = placeStoreOrder;
  const sback = document.getElementById('btn-stores-back');
  if (sback) sback.onclick = () => { state.view = 'stores'; state.mode = 'stores'; render(); };
  const back = document.getElementById('btn-store-back');
  if (back) back.onclick = () => { state.view = 'store'; render(); };
}


function merchantsPanel() {
  const list = state.merchants;
  if (!list.length) return `<div class="card empty">مفيش تجار مسجلين لسه.</div>`;
  const pct = CONFIG.storeCommissionPct || 10;
  return list.map((m) => {
    const prods = productsOf(m.id);
    const ords = state.orders.filter((o) => String(o.merchant_id) === String(m.id));
    const done = ords.filter((o) => o.status === 'delivered');
    const sales = done.reduce((a, o) => a + (num(o.items_total) || 0), 0);
    const commission = Math.round((sales * pct) / 100);
    const pending = ords.filter((o) => o.store_status === 'pending' && o.status !== 'canceled');
    return `<div class="order">
      <div class="head"><span class="num">${esc(m.name)}</span><span class="chip new">${prods.length} صنف</span></div>
      <div class="muted" style="font-size:12px">${esc(m.phone || '')}</div>
      <div class="item"><span>أوردرات المتجر</span><b>${ords.length}</b></div>
      <div class="item"><span>اتسلّم</span><b>${done.length}</b></div>
      <div class="item"><span>إجمالي المبيعات</span><b>${money(sales)}</b></div>
      <div class="item"><span>عمولة التطبيق (${pct}%)</span><b>${money(commission)}</b></div>
      ${pending.length ? `<div class="notice">${pending.length} أوردر مستني موافقة التاجر</div>` : ''}
      <div class="muted" style="font-size:12px;margin-top:6px">${prods.slice(0, 6).map((p) => esc(p.name) + ' — ' + money(num(p.price))).join(' · ') || 'مفيش أصناف'}</div>
    </div>`;
  }).join('');
}

function merchantProductsHTML(me) {
  const cats = categoriesOf(me.id);
  const prods = productsOf(me.id);
  const ed = state.editingProduct ? prods.find((p) => String(p.id) === String(state.editingProduct)) : null;
  return `<div class="card">
    <h2>أصنافي</h2>
    <p class="muted" style="margin-top:-4px">ضيف صنف باسمه وسعره وصورته، وحدد متاح ولا لأ.</p>
    <div class="field"><label>اسم القسم</label>
      <div class="row" style="gap:8px"><input id="mp-cat" placeholder="مثال: مستلزمات كهرباء" style="flex:1"><button class="btn btn-soft btn-sm" id="btn-mp-cat">إضافة قسم</button></div>
    </div>
    ${cats.length ? `<div class="muted" style="font-size:12px;margin-bottom:8px">أقسامك: ${cats.map((c) => `${esc(c.name)} <button class="btn btn-ghost btn-sm" data-cat-del="${c.id}" style="padding:0 6px">×</button>`).join(' · ')}</div>` : ''}
    <div class="field"><label>${ed ? 'تعديل: ' + esc(ed.name) : 'صنف جديد'}</label>
      <input id="mp-name" value="${ed ? esc(ed.name) : ''}" placeholder="اسم الصنف">
    </div>
    <div class="field"><label>القسم</label>
      <select id="mp-cat-id"><option value="">بدون قسم</option>${cats.map((c) => `<option value="${c.id}" ${ed && String(ed.category_id) === String(c.id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    </div>
    <div class="field"><label>السعر (${CONFIG.currency})</label><input id="mp-price" inputmode="decimal" value="${ed ? num(ed.price) : ''}" placeholder="0"></div>
    <div class="field"><label>الوصف / المواصفات</label><textarea id="mp-desc" placeholder="مثال: لمبة ليد ١٢ وات، ضمان سنة">${ed ? esc(ed.description || '') : ''}</textarea></div>
    <div class="field"><label>لينك الصورة (اختياري)</label><input id="mp-img" value="${ed ? esc(ed.image_url || '') : ''}" placeholder="https://..."></div>
    <div class="field"><label>متاح للبيع</label>
      <select id="mp-avail"><option value="1" ${!ed || ed.available !== false ? 'selected' : ''}>متاح</option><option value="0" ${ed && ed.available === false ? 'selected' : ''}>مش متاح</option></select>
    </div>
    <div class="error" id="mp-err" style="display:none"></div>
    <button class="btn btn-primary btn-block" id="btn-mp-save">${ed ? 'حفظ التعديل' : 'إضافة الصنف'}</button>
    ${ed ? '<button class="btn btn-ghost btn-block" id="btn-mp-cancel" style="margin-top:8px">إلغاء التعديل</button>' : ''}
  </div>
  ${prods.length ? prods.map((p) => `<div class="order">
    <div class="head"><span class="num">${esc(p.name)}</span><b>${money(num(p.price))}</b></div>
    ${p.description ? `<div class="muted" style="font-size:12px">${esc(p.description)}</div>` : ''}
    <div class="muted" style="font-size:12px">${p.available === false ? 'مش متاح' : 'متاح'}${p.category_id && cats.find((c) => String(c.id) === String(p.category_id)) ? ' · ' + esc(cats.find((c) => String(c.id) === String(p.category_id)).name) : ''}</div>
    <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">
      <button class="btn btn-soft btn-sm" data-p-edit="${p.id}">تعديل</button>
      <button class="btn btn-soft btn-sm" data-p-avail="${p.id}">${p.available === false ? 'خلّيه متاح' : 'وقفه'}</button>
      <button class="btn btn-ghost btn-sm" data-p-del="${p.id}">حذف</button>
    </div>
  </div>`).join('') : '<div class="card empty">مفيش أصناف لسه.</div>'}
  <div class="card"><h2>لينك متجرك</h2>
    <p class="muted" style="margin-top:-4px">ابعته لأي حد على واتساب، يفتحه ويطلب من غير ما يعمل حساب.</p>
    <div class="muted" style="font-size:12px;word-break:break-all">${esc(storeLink(me.id))}</div>
  </div>`;
}

function merchantStoreOrdersHTML(me) {
  const ords = state.orders.filter((o) => String(o.merchant_id) === String(me.id) && o.order_type === 'store').sort((a, b) => b.id - a.id);
  if (!ords.length) return '';
  return `<div class="card"><h2>طلبات المتجر</h2>
    <p class="muted" style="margin-top:-4px">وافق على الطلب أو ارفضه واكتب السبب.</p></div>
  ${ords.map((o) => `<div class="order">
    <div class="head"><span class="num">${ordNo(o.id)}</span><span class="chip ${o.status === 'delivered' ? 'delivered' : (o.store_status === 'pending' ? 'new' : 'assigned')}">${o.store_status === 'pending' ? 'مستني موافقتك' : (o.store_status === 'rejected' ? 'مرفوض' : (STATUS[o.status] ? STATUS[o.status].label : o.status))}</span></div>
    <div><b>${esc(o.customer_name || '')}</b> · <span class="muted">${esc(o.customer_phone || '')}</span></div>
    <div class="req">${esc((o.items || []).map((i) => i.qty + ' × ' + i.name).join('، ') || o.request_text || '')}</div>
    <div class="muted" style="font-size:12px">${esc(o.address_text || '')} · ${money(num(o.total))} · كاش عند الاستلام</div>
    ${o.store_status === 'pending' ? `<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">
      <input data-reject-note="${o.id}" placeholder="سبب الرفض" style="flex:1;min-width:120px">
      <button class="btn btn-primary btn-sm" data-store-accept="${o.id}">موافق</button>
      <button class="btn btn-ghost btn-sm" data-store-reject="${o.id}">رفض</button>
    </div>` : ''}
  </div>`).join('')}`;
}


/* ============================================================
   تعديل بياناتي (طيار / عميل / تاجر)
   ============================================================ */
function profileAccount() {
  if (state.appMode === 'driver') return state.driver;
  return state.account;
}
function profileBlock() {
  const acc = profileAccount();
  if (!acc) return '';
  if (!state.editProfile) {
    return `<button class="btn btn-soft btn-sm" id="btn-edit-profile">تعديل بياناتي</button>`;
  }
  return `<div class="card">
    <h2>تعديل بياناتي</h2>
    <p class="muted" style="margin-top:-4px">غيّر اسمك أو موبايلك، وتقدر تغيّر الباسورد كمان.</p>
    <div class="field"><label>الاسم</label><input id="ep-name" value="${esc(acc.name || '')}" placeholder="اسمك"></div>
    <div class="field"><label>الموبايل</label><input id="ep-phone" inputmode="tel" value="${esc(acc.phone || '')}" placeholder="01xxxxxxxxx"></div>
    <div class="field"><label>الباسورد الحالي</label><input id="ep-old" type="password" placeholder="مطلوب للتأكيد"></div>
    <div class="field"><label>باسورد جديد (اختياري)</label><input id="ep-new" type="password" placeholder="اتركه فاضي لو مش هتغيّره"></div>
    <div class="error" id="ep-err" style="display:none"></div>
    <button class="btn btn-primary btn-block" id="btn-save-profile">حفظ</button>
    <button class="btn btn-ghost btn-block" id="btn-cancel-profile" style="margin-top:8px">إلغاء</button>
  </div>`;
}
function wireProfile() {
  const open = document.getElementById('btn-edit-profile');
  if (open) open.onclick = () => { state.editProfile = true; render(); };
  const cancel = document.getElementById('btn-cancel-profile');
  if (cancel) cancel.onclick = () => { state.editProfile = false; render(); };
  const save = document.getElementById('btn-save-profile');
  if (!save) return;
  save.onclick = async () => {
    const acc = profileAccount();
    const errBox = document.getElementById('ep-err');
    const fail = (m) => { if (errBox) { errBox.textContent = m; errBox.style.display = 'block'; } };
    const name = ((document.getElementById('ep-name') || {}).value || '').trim();
    const phone = ((document.getElementById('ep-phone') || {}).value || '').trim();
    const oldPass = ((document.getElementById('ep-old') || {}).value || '');
    const newPass = ((document.getElementById('ep-new') || {}).value || '');
    if (!acc) return fail('مفيش حساب.');
    if (name.length < 2) return fail('اكتب اسمك.');
    if (!/^01[0-9]{9}$/.test(phone)) return fail('رقم الموبايل مش مظبوط.');
    if (String(oldPass) !== String(acc.password || '123456')) return fail('الباسورد الحالي غلط.');
    if (newPass && newPass.length < 6) return fail('الباسورد الجديد لازم 6 حروف أو أرقام على الأقل.');
    save.disabled = true;
    const patch = { name, phone };
    if (newPass) patch.password = newPass;
    try {
      if (acc.role === 'driver') {
        await API.patchDriver(acc.id, patch);
        await API.patchOrdersBy('driver_id', acc.id, { driver_name: name }).catch(() => {});
        if (state.driver && String(state.driver.id) === String(acc.id)) state.driver = Object.assign({}, state.driver, patch);
        try { localStorage.setItem('tawseel.driver', JSON.stringify(Object.assign({}, acc, patch))); } catch (e) {}
      } else if (acc.role === 'merchant') {
        await API.patchMerchant(acc.id, patch);
        await API.patchOrdersBy('merchant_id', acc.id, { shop_name: name, restaurant_name: name }).catch(() => {});
        await API.patchComplaintsByPhone(acc.phone || '', { customer_name: name, customer_phone: phone }).catch(() => {});
      } else {
        await API.patchCustomer(acc.id, patch);
        await API.patchOrdersBy('customer_id', acc.id, { customer_name: name, customer_phone: phone }).catch(() => {});
        await API.patchComplaintsByPhone(acc.phone || '', { customer_name: name, customer_phone: phone }).catch(() => {});
      }
      state.account = Object.assign({}, state.account || acc, patch);
      if (!state.account.id) state.account.id = acc.id;
      if (!state.account.role) state.account.role = acc.role;
      persistAccount(state.account);
      state.editProfile = false;
      state.orders = await API.listOrders().catch(() => state.orders);
      render();
    } catch (e) {
      save.disabled = false;
      fail('التعديل مروحش، جرّب تاني.');
    }
  };
}

function merchantHTML() {
  const me = state.account;
  if (!me || me.role !== 'merchant') return authHTML();
  const mine = state.orders.filter((o) => String(o.merchant_id) === String(me.id)).sort((a, b) => b.id - a.id);
  const done = mine.filter((o) => o.status === 'delivered');
  const collected = done.reduce((sum, o) => sum + (num(o.cod_amount) || 0), 0);
  const due = mine.filter((o) => o.status !== 'delivered' && o.status !== 'canceled').reduce((sum, o) => sum + (num(o.cod_amount) || 0), 0);
  const govs = Object.keys(CONFIG.govPrices).sort();
  const gov = state.draft.gov || '';
  return `${appbar('تاجر: ' + me.name)}
  <div class="row" style="margin-bottom:10px">
    <span class="muted">${esc(me.phone)}</span>
    <button class="btn btn-ghost btn-sm" id="btn-logout-m">تسجيل خروج</button>
  </div>
  <div class="row" style="margin-bottom:10px">${profileBlock()}</div>
  <div class="card">
    <h2>شحنة جديدة</h2>
    <div class="field"><label>المحافظة</label>
      <select id="m-gov">
        <option value="">اختار المحافظة</option>
        ${govs.map((g) => `<option value="${esc(g)}" ${g === gov ? 'selected' : ''}>${esc(g)} — ${CONFIG.govPrices[g]} ${CONFIG.currency}</option>`).join('')}
      </select>
    </div>
    <div class="field"><label>اسم المستلم</label><input id="m-rname" value="${esc(state.draft.rname || '')}" placeholder="اسم اللي هيستلم"></div>
    <div class="field"><label>موبايل المستلم</label><input id="m-rphone" inputmode="tel" value="${esc(state.draft.rphone || '')}" placeholder="01xxxxxxxxx"></div>
    <div class="field"><label>العنوان بالتفصيل</label><input id="m-raddr" value="${esc(state.draft.raddr || '')}" placeholder="المدينة، الشارع، علامة مميزة"></div>
    <div class="field"><label>وصف الشحنة</label><textarea id="m-parcel" placeholder="مثال: طلب أونلاين — كرتونة">${esc(state.draft.parcel || '')}</textarea></div>
    <div class="field"><label>المبلغ المطلوب تحصيله (اختياري)</label><input id="m-cod" inputmode="decimal" value="${esc(state.draft.cod || '')}" placeholder="مثال: 250"></div>
    <div class="item"><span>سعر الشحن${gov ? ' — ' + esc(gov) : ''}</span><b id="m-fee">${gov ? money(CONFIG.govPrices[gov]) : '—'}</b></div>
    <div class="muted" style="font-size:12px">سعر الشحن بيتأكد من الشركة. الأسعار مبدئية وقابلة للتعديل.</div>
    <button class="btn btn-primary btn-block" id="btn-merchant-ship" style="margin-top:10px" ${state.busy ? 'disabled' : ''}>${state.busy ? 'جاري الإرسال…' : 'أرسل الشحنة'}</button>
  </div>
  <div class="card">
    <h2>كشف حساب</h2>
    <div class="item"><span>عدد الشحنات</span><b>${mine.length}</b></div>
    <div class="item"><span>اتسلّم</span><b>${done.length}</b></div>
    <div class="item"><span>اتحصّل (كاش)</span><b>${money(collected)}</b></div>
    <div class="item"><span>مستحق (شحنات لسه)</span><b>${money(due)}</b></div>
    <div class="item"><span>تقييمك</span><b>${ratingAvg('merchant', me.id) != null ? '⭐ ' + ratingAvg('merchant', me.id) : 'لسه مفيش تقييم'}</b></div>
  </div>
  ${merchantProductsHTML(me)}
  ${merchantStoreOrdersHTML(me)}
  <div class="card">
    <h2>شحناتي</h2>
    ${mine.length ? mine.map((o) => `<div class="order">
      <div class="head"><span class="num">${ordNo(o.id)}</span><span class="chip ${STATUS[o.status] ? STATUS[o.status].cls : 'new'}">${STATUS[o.status] ? STATUS[o.status].label : o.status}</span></div>
      <div><b>${esc(o.receiver_name || '')}</b> · <span class="muted">${esc(o.receiver_phone || '')}</span></div>
      <div class="muted" style="font-size:12px">${esc(o.gov_name || '')} · ${esc(o.receiver_address || '')}</div>
      <div class="muted" style="font-size:12px">تحصيل: ${money(num(o.cod_amount) || 0)} · شحن: ${money(o.delivery_fee)} · ${dateText(o.created_at)}</div>
    </div>`).join('') : '<p class="muted" style="margin:0">مفيش شحنات لسه.</p>'}
  </div>
  ${supportNote()}`;
}

function wireMerchant() {
  wireProfile();
  const lo = document.getElementById('btn-logout-m');
  if (lo) lo.onclick = () => {
    state.account = null; state.role = null;
    try { localStorage.removeItem('tawseel.account'); } catch (e) {}
    render();
  };
  const sel = document.getElementById('m-gov');
  if (sel) sel.onchange = () => { state.draft.gov = sel.value; render(); };
  const bindT = (id, key) => { const el = document.getElementById(id); if (el) el.oninput = () => { state.draft[key] = el.value; }; };
  bindT('m-rname', 'rname'); bindT('m-rphone', 'rphone'); bindT('m-raddr', 'raddr'); bindT('m-parcel', 'parcel'); bindT('m-cod', 'cod');
  const b = document.getElementById('btn-merchant-ship');
  if (b) b.onclick = () => submitMerchant();
  const me = state.account;
  if (me && me.role === 'merchant') {
    const catBtn = document.getElementById('btn-mp-cat');
    if (catBtn) catBtn.onclick = async () => {
      const el = document.getElementById('mp-cat');
      const name = (el && el.value || '').trim();
      if (name.length < 2) return;
      catBtn.disabled = true;
      try { await API.createCategory({ merchant_id: me.id, name }); await refreshNow(); } catch (e) { catBtn.disabled = false; }
    };
    document.querySelectorAll('[data-cat-del]').forEach((x) => {
      x.onclick = async () => { x.disabled = true; try { await API.deleteCategory(x.dataset.catDel); await refreshNow(); } catch (e) { x.disabled = false; } };
    });
    const save = document.getElementById('btn-mp-save');
    if (save) save.onclick = async () => {
      const errBox = document.getElementById('mp-err');
      const fail = (m) => { if (errBox) { errBox.textContent = m; errBox.style.display = 'block'; } };
      const name = ((document.getElementById('mp-name') || {}).value || '').trim();
      const price = num((document.getElementById('mp-price') || {}).value);
      const desc = ((document.getElementById('mp-desc') || {}).value || '').trim();
      const img = ((document.getElementById('mp-img') || {}).value || '').trim();
      const catId = (document.getElementById('mp-cat-id') || {}).value || null;
      const avail = (document.getElementById('mp-avail') || {}).value !== '0';
      if (name.length < 2) return fail('اكتب اسم الصنف.');
      if (!(price > 0)) return fail('اكتب سعر أكبر من صفر.');
      save.disabled = true;
      const body = { merchant_id: me.id, name, price, description: desc || null, image_url: img || null, category_id: catId ? Number(catId) : null, available: avail };
      try {
        if (state.editingProduct) { await API.patchProduct(state.editingProduct, body); state.editingProduct = null; }
        else { await API.createProduct(body); }
        await refreshNow();
      } catch (e) { save.disabled = false; fail('الصنف مروحش، جرّب تاني.'); }
    };
    const cancel = document.getElementById('btn-mp-cancel');
    if (cancel) cancel.onclick = () => { state.editingProduct = null; render(); };
    document.querySelectorAll('[data-p-edit]').forEach((x) => { x.onclick = () => { state.editingProduct = x.dataset.pEdit; render(); }; });
    document.querySelectorAll('[data-p-del]').forEach((x) => {
      x.onclick = async () => { x.disabled = true; try { await API.deleteProduct(x.dataset.pDel); await refreshNow(); } catch (e) { x.disabled = false; } };
    });
    document.querySelectorAll('[data-p-avail]').forEach((x) => {
      x.onclick = async () => {
        const p = state.products.find((y) => String(y.id) === String(x.dataset.pAvail));
        if (!p) return;
        x.disabled = true;
        try { await API.patchProduct(p.id, { available: p.available === false }); await refreshNow(); } catch (e) { x.disabled = false; }
      };
    });
    document.querySelectorAll('[data-store-accept]').forEach((x) => {
      x.onclick = async () => { x.disabled = true; try { await API.patchOrder(x.dataset.storeAccept, { store_status: 'accepted' }); await refreshNow(); } catch (e) { x.disabled = false; } };
    });
    document.querySelectorAll('[data-store-reject]').forEach((x) => {
      x.onclick = async () => {
        const note = (document.querySelector('[data-reject-note="' + x.dataset.storeReject + '"]') || {}).value || '';
        x.disabled = true;
        try { await API.patchOrder(x.dataset.storeReject, { store_status: 'rejected', status: 'canceled', canceled_at: new Date().toISOString(), cancel_reason: 'رفض التاجر', cancel_note: (note || '').trim() || null }); await refreshNow(); } catch (e) { x.disabled = false; }
      };
    });
  }
}

async function submitMerchant() {
  if (state.busy) return;
  const me = state.account;
  const gov = state.draft.gov || '';
  const rname = (state.draft.rname || '').trim();
  const rphone = (state.draft.rphone || '').trim();
  const raddr = (state.draft.raddr || '').trim();
  const parcel = (state.draft.parcel || '').trim();
  if (!gov || !rname || !rphone || !raddr || !parcel) { state.error = 'كمّل بيانات الشحنة.'; render(); return; }
  state.busy = true; state.error = '';
  const fee = CONFIG.govPrices[gov];
  const cod = (state.draft.cod || '').trim() ? Number(state.draft.cod) : null;
  const payload = {
    customer_id: null, merchant_id: me.id,
    customer_name: me.name, customer_phone: me.phone,
    address_text: raddr, notes: null,
    restaurant_id: 'gov', restaurant_name: 'شحن تاجر',
    pickup_lat: CONFIG.pickupDefault.lat, pickup_lng: CONFIG.pickupDefault.lng,
    drop_lat: null, drop_lng: null, items: [], items_total: 0,
    delivery_fee: fee, zone_name: null, total: fee,
    request_text: parcel, shop_name: null, payment_method: 'cod',
    eta_min: null, eta_max: null, order_type: 'gov', gov_name: gov,
    receiver_name: rname, receiver_phone: rphone, receiver_address: raddr, parcel_desc: parcel,
    cod_amount: cod, driver_id: null, driver_name: null, customer_picked: false, status: 'new'
  };
  try {
    const created = await API.createOrder(payload);
    state.placedOrder = created;
    state.draft = { name: '', phone: '', address: '', notes: '', lat: null, lng: null, request: '', shop: '', gov: '', rname: '', rphone: '', raddr: '', parcel: '', cod: '' };
    state.busy = false;
    await refreshNow();
  } catch (e) {
    state.busy = false;
    state.error = 'الشحنة مروحتش. جرّب تاني.';
    render();
  }
}

function dateText(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const day = String(d.getDate()).padStart(2, '0');
  const mon = String(d.getMonth() + 1).padStart(2, '0');
  return day + '/' + mon + ' — ' + clockText(d);
}
function clockText(d) {
  let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0');
  const ap = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12;
  return h + ':' + m + ' ' + ap;
}

function customerHTML() {
  if (state.view === 'courier') return courierHTML();
  if (state.view === 'store') return storeHTML();
  if (state.view === 'storeCheckout') return storeCheckoutHTML();
  if (state.view === 'stores') return storesHTML();
  if (state.view === 'place') return placeHTML();
  if (state.view === 'checkout') return checkoutHTML();
  if (state.view === 'done') return doneHTML();
  if (state.view === 'track') return trackHTML();
  const c = cartCount();
  return `${appbar(state.account && state.account.role === 'customer' ? 'أهلاً ' + state.account.name : '')}
  ${state.account && state.account.role === 'customer' ? `<div class="row" style="margin-bottom:10px">${profileBlock()}</div>` : ''}
  <div class="card">
    <h2>عايز إيه النهاردة؟</h2>
    <p class="muted" style="margin-top:-4px">اطلب من متجر جاهز، أو من مندوب يجيبه لك من أي مكان.</p>
    <div class="row" style="gap:10px;margin-top:8px">
      <button class="btn btn-primary" id="btn-path-store" style="flex:1">🛒 اطلب من متجر</button>
      <button class="btn btn-soft" id="btn-path-courier" style="flex:1">🛵 اطلب من مندوب</button>
    </div>
  </div>
  ${myOrdersHTML()}
  ${branchesHTML()}
  <div class="driver-chips" style="margin-bottom:12px">
    <button data-mode="custom" class="${state.mode === 'custom' ? 'on' : ''}">اطلب اللي محتاجه</button>
    <button data-mode="menu" class="${state.mode === 'menu' ? 'on' : ''}">من المطاعم</button>
    <button data-mode="gov" class="${state.mode === 'gov' ? 'on' : ''}">شحن لمحافظة</button>
    <button data-mode="stores" class="${state.mode === 'stores' ? 'on' : ''}">المتاجر</button>
  </div>
  ${state.mode === 'custom' ? customFormHTML() : (state.mode === 'gov' ? govFormHTML() : menuHomeHTML(c))}`;
}

function courierHTML() {
  return `${appbar('اطلب من مندوب')}
  <button class="btn btn-ghost btn-block" id="btn-courier-back" style="margin-bottom:10px">‹ رجوع</button>
  ${customFormHTML()}`;
}

function menuHomeHTML(c) {
  return `
  <div class="card">
    <h2>المطاعم المتاحة</h2>
    <p class="muted" style="margin-top:-4px">اختار مطعم وابدأ أوردرك.</p>
  </div>
  <div class="note">التوصيل في حدود ${etaRange()} · الدفع ${esc(CONFIG.paymentLabel)}.</div>
  <button class="place" id="btn-open-stores">
    <span class="icon">🏪</span>
    <span style="flex:1"><b>متاجر التجار</b><small>أصناف بأسعارها وصورها — اطلب من غير ما تكلم حد</small></span>
    <span class="muted">›</span>
  </button>
  ${CONFIG.restaurants.map((r) => `
    <button class="place" data-place="${r.id}">
      <span class="icon">${r.emoji || '🍽️'}</span>
      <span style="flex:1"><b>${esc(r.name)}</b><small>${esc(r.area)}</small></span>
      <span class="muted">›</span>
    </button>`).join('')}
  ${c ? cartBar() : ''}
  ${supportNote()}
  <div class="footer-note">نسخة تجريبية — الأوردرات بتتحفظ فعلياً في قاعدة البيانات.</div>`;
}

function supportNote() {
  return state.supportPhone
    ? `<div class="note">لو فيه مشكلة في التوصيل أو استلام الأوردر، كلم الدعم: <a href="tel:${esc(state.supportPhone)}" style="color:inherit;font-weight:800">${esc(state.supportPhone)}</a></div>`
    : '';
}

function customFormHTML() {
  return `
  <div class="card">
    <h2>اطلب اللي محتاجه</h2>
    <p class="muted" style="margin-top:-4px">اكتب طلبك بكلامك، وإحنا نوصّله لك.</p>
    <div class="field"><label>طلبك</label>
      <textarea id="f-request" placeholder="مثال: ٢ كشري من عند عبد المعبود، وسلطة">${esc(state.draft.request)}</textarea>
    </div>
    <div class="field"><label>اسم المحل (اختياري)</label>
      <input id="f-shop" value="${esc(state.draft.shop)}" placeholder="مثال: عبد المعبود">
    </div>
  </div>

  <div class="card">
    <h2>بياناتك</h2>
    <div class="field"><label>الاسم</label><input id="f-name" value="${esc(state.draft.name)}" placeholder="اسمك"></div>
    <div class="field"><label>الموبايل</label><input id="f-phone" value="${esc(state.draft.phone)}" inputmode="tel" placeholder="01xxxxxxxxx"></div>
    <div class="field"><label>العنوان (وصف المكان)</label><input id="f-address" value="${esc(state.draft.address)}" placeholder="مثال: شارع ٢٣ يوليو، عمارة ٥، الدور ٣"></div>
    ${savedAddresses().length ? `<div class="muted" style="font-size:12px;margin-bottom:6px">عناوينك المحفوظة:</div>
      <div class="driver-chips" style="margin-bottom:10px;flex-wrap:wrap">
        ${savedAddresses().map((a, i) => `<button class="btn btn-ghost btn-sm" data-saved="${i}">${esc(a.address_text.slice(0, 24))}</button>`).join('')}
      </div>` : ''}
    <div class="field"><label>ملاحظات (اختياري)</label><input id="f-notes" value="${esc(state.draft.notes)}" placeholder="أي تفاصيل تهم الطيار"></div>
  </div>

  <div class="card">
    <h2>مكان التسليم على الخريطة</h2>
    <p class="muted" style="margin-top:-4px">دوس على الخريطة عند مكانك، أو ابحث بالعنوان.</p>
    <div class="search-wrap">
      <input id="f-search" placeholder="اكتب اسم الشارع أو المنطقة">
      <button class="btn btn-soft btn-sm" id="btn-search">ابحث</button>
    </div>
    <div class="map" id="map-pick"></div>
    <div class="map-tools">
      <button class="btn btn-ghost btn-sm" id="btn-geo">📍 موقعي الحالي</button>
      <span class="muted" id="geo-info">${state.draft.lat != null ? 'تم تحديد الموقع' : 'لسه محددتش الموقع'}</span>
    </div>
    <div class="error" id="unavail" style="margin-top:10px;margin-bottom:0;display:none">التوصيل مش متاح للمنطقة دي.</div>
  </div>

  <div id="driver-picker"></div>

  <div class="card">
    <h2>ملخص الطلب</h2>
    <div class="item"><span id="fee-label">سعر التوصيل</span><b id="fee-val">—</b></div>
    <div class="item"><span>قيمة الطلب</span><b class="muted">تتأكد من الشركة</b></div>
    <div class="item"><span>وقت التوصيل المتوقع</span><b>${etaRange()}</b></div>
    <div class="item"><span>طريقة الدفع</span><b>${esc(CONFIG.paymentLabel)}</b></div>
    <div class="item"><span>كوبون خصم</span><b id="cp-line">${state.coupon ? '-' + state.coupon.pct + '% (' + esc(state.coupon.code) + ')' : '—'}</b></div>
    <div class="search-wrap" style="margin-top:8px">
      <input id="cp-code" placeholder="كود الخصم (مثال: TAWSEEL10)">
      <button class="btn btn-soft btn-sm" id="btn-coupon">تطبيق</button>
    </div>
  </div>

  <button class="btn btn-primary btn-block" id="btn-confirm" disabled>أرسل الطلب</button>
  <div style="height:10px"></div>
  ${supportNote()}`;
}

function cartBar() {
  return `<div class="cartbar"><div class="inner">
    <span><b>${cartCount()}</b> صنف · <b>${money(itemsTotal())}</b></span>
    <button class="btn" style="background:#fff;color:var(--brand)" data-go="checkout">أكمل الأوردر</button>
  </div></div>`;
}

function placeHTML() {
  const place = CONFIG.restaurants.find((r) => r.id === state.restaurantId);
  if (!place) { state.view = 'home'; return customerHTML(); }
  return `${appbar(place.name)}
  <div class="card">
    <div class="row"><h2>${esc(place.name)}</h2><span class="muted">${esc(place.area)}</span></div>
    ${place.items.map((it) => {
      const key = place.id + ':' + it.id;
      const qty = state.cart[key] || 0;
      return `<div class="item">
        <div><b>${esc(it.name)}</b><div class="price">${money(it.price)}</div></div>
        <div class="qty">
          ${qty > 0 ? `<button data-dec="${key}">−</button><span>${qty}</span>` : ''}
          <button class="add" data-inc="${key}">+</button>
        </div>
      </div>`;
    }).join('')}
  </div>
  <button class="btn btn-ghost btn-block" data-go="home">رجوع للمطاعم</button>
  ${cartCount() ? cartBar() : ''}`;
}

function checkoutHTML() {
  const lines = cartLines();
  if (!lines.length) { state.view = 'home'; return customerHTML(); }
  const f = feeFor(state.draft.lat != null ? { lat: state.draft.lat, lng: state.draft.lng } : null);
  const total = itemsTotal() + (f.fee || 0);
  const canOrder = !state.busy && state.draft.name.trim() && state.draft.phone.trim() && state.draft.address.trim() && state.draft.lat != null && f.fee != null;
  return `${appbar('تأكيد الأوردر')}
  ${state.error ? `<div class="error">${esc(state.error)}</div>` : ''}
  <div class="card">
    <h2>الأوردر</h2>
    ${lines.map((l) => `<div class="item"><span>${esc(l.item.name)} × ${l.qty}</span><b>${money(l.line)}</b></div>`).join('')}
    <div class="item"><span>الأصناف</span><b>${money(itemsTotal())}</b></div>
    <div class="item"><span id="fee-label">التوصيل</span><b id="fee-val">—</b></div>
    <div class="item"><span>وقت التوصيل المتوقع</span><b>${etaRange()}</b></div>
    <div class="item"><span>طريقة الدفع</span><b>${esc(CONFIG.paymentLabel)}</b></div>
    <div class="item" style="border-top:1px solid var(--line);border-bottom:0"><b>الإجمالي</b><span class="total" id="total-val">${money(total)}</span></div>
  </div>

  <div class="card">
    <h2>بياناتك</h2>
    <div class="field"><label>الاسم</label><input id="f-name" value="${esc(state.draft.name)}" placeholder="اسمك"></div>
    <div class="field"><label>الموبايل</label><input id="f-phone" value="${esc(state.draft.phone)}" inputmode="tel" placeholder="01xxxxxxxxx"></div>
    <div class="field"><label>العنوان (وصف المكان)</label><input id="f-address" value="${esc(state.draft.address)}" placeholder="مثال: شارع ٢٣ يوليو، عمارة ٥، الدور ٣"></div>
    <div class="field"><label>ملاحظات (اختياري)</label><input id="f-notes" value="${esc(state.draft.notes)}" placeholder="أي تفاصيل تهم الطيار"></div>
  </div>

  <div class="card">
    <h2>مكان التسليم على الخريطة</h2>
    <p class="muted" style="margin-top:-4px">دوس على الخريطة عند مكانك، أو ابحث بالعنوان.</p>
    <div class="search-wrap">
      <input id="f-search" placeholder="اكتب اسم الشارع أو المنطقة">
      <button class="btn btn-soft btn-sm" id="btn-search">ابحث</button>
    </div>
    <div class="map" id="map-pick"></div>
    <div class="map-tools">
      <button class="btn btn-ghost btn-sm" id="btn-geo">📍 موقعي الحالي</button>
      <span class="muted" id="geo-info">${state.draft.lat != null ? 'تم تحديد الموقع' : 'لسه محددتش الموقع'}</span>
    </div>
    <div class="error" id="unavail" style="margin-top:10px;margin-bottom:0;display:none">التوصيل مش متاح للمنطقة دي.</div>
  </div>

  <div id="driver-picker"></div>

  <button class="btn btn-primary btn-block" id="btn-confirm" ${canOrder ? '' : 'disabled'}>${state.busy ? 'جاري الإرسال…' : 'تأكيد الأوردر — ' + money(total)}</button>
  <div style="height:10px"></div>
  <button class="btn btn-ghost btn-block" data-go="home">رجوع</button>`;
}

function govFormHTML() {
  const govs = Object.keys(CONFIG.govPrices).sort();
  const gov = state.draft.gov || '';
  const fee = gov ? CONFIG.govPrices[gov] : null;
  return `<div class="card">
    <h2>شحن لمحافظة تانية</h2>
    <p class="muted" style="margin-top:-4px">بنوصّل شحنتك لمحافظات مصر. الدفع كاش عند الاستلام، وسعر الشحن بيتأكد من الشركة.</p>
    <div class="field"><label>المحافظة</label>
      <select id="g-gov">
        <option value="">اختار المحافظة</option>
        ${govs.map((g) => `<option value="${esc(g)}" ${g === gov ? 'selected' : ''}>${esc(g)} — ${CONFIG.govPrices[g]} ${CONFIG.currency}</option>`).join('')}
      </select>
    </div>
    <div class="field"><label>اسم المستلم</label><input id="g-rname" value="${esc(state.draft.rname || '')}" placeholder="اسم اللي هيستلم"></div>
    <div class="field"><label>موبايل المستلم</label><input id="g-rphone" inputmode="tel" value="${esc(state.draft.rphone || '')}" placeholder="01xxxxxxxxx"></div>
    <div class="field"><label>عنوان المستلم بالتفصيل</label><input id="g-raddr" value="${esc(state.draft.raddr || '')}" placeholder="المحافظة، المدينة، الشارع، علامة مميزة"></div>
    <div class="field"><label>وصف الشحنة</label><textarea id="g-parcel" placeholder="مثال: شنطة هدوم، مستندات في ظرف مقفول">${esc(state.draft.parcel || '')}</textarea></div>
    <div class="field"><label>ملاحظات (اختياري)</label><input id="g-notes" value="${esc(state.draft.notes || '')}" placeholder="أي تفاصيل تهم المندوب"></div>
  </div>
  <div class="card">
    <h2>ملخص الشحنة</h2>
    <div class="item"><span>سعر الشحن${gov ? ' — ' + esc(gov) : ''}</span><b id="g-fee">${fee == null ? '—' : money(fee)}</b></div>
    <div class="item"><span>وقت الوصول</span><b class="muted">بيتأكد من الشركة</b></div>
    <div class="item"><span>طريقة الدفع</span><b>${esc(CONFIG.paymentLabel)}</b></div>
    <div class="muted" style="font-size:12px;margin-top:6px">الأسعار مبدئية وقابلة للتعديل من الشركة.</div>
  </div>
  <button class="btn btn-primary btn-block" id="btn-gov" ${state.busy ? 'disabled' : ''}>${state.busy ? 'جاري الإرسال…' : 'أرسل الشحنة'}</button>
  <div style="height:10px"></div>
  ${supportNote()}`;
}

async function submitGov() {
  if (state.busy) return;
  const gov = state.draft.gov || '';
  const rname = (state.draft.rname || '').trim();
  const rphone = (state.draft.rphone || '').trim();
  const raddr = (state.draft.raddr || '').trim();
  const parcel = (state.draft.parcel || '').trim();
  if (!gov || !rname || !rphone || !raddr || !parcel) { state.error = 'كمّل بيانات الشحنة كلها.'; render(); return; }
  state.busy = true; state.error = '';
  const fee = CONFIG.govPrices[gov];
  const me = state.account || {};
  const payload = {
    customer_id: me.role === 'customer' ? me.id : null,
    customer_name: me.name || rname,
    customer_phone: me.phone || rphone,
    address_text: raddr,
    notes: (state.draft.notes || '').trim() || null,
    restaurant_id: 'gov',
    restaurant_name: 'شحن محافظات',
    pickup_lat: CONFIG.pickupDefault.lat,
    pickup_lng: CONFIG.pickupDefault.lng,
    drop_lat: null,
    drop_lng: null,
    items: [],
    items_total: 0,
    delivery_fee: fee,
    zone_name: null,
    total: fee,
    request_text: parcel,
    shop_name: null,
    payment_method: 'cod',
    eta_min: null,
    eta_max: null,
    order_type: 'gov',
    gov_name: gov,
    receiver_name: rname,
    receiver_phone: rphone,
    receiver_address: raddr,
    parcel_desc: parcel,
    driver_id: null,
    driver_name: null,
    customer_picked: false,
    status: 'new'
  };
  try {
    const created = await API.createOrder(payload);
    state.placedOrder = created;
    state.draft = { name: '', phone: '', address: '', notes: '', lat: null, lng: null, request: '', shop: '', gov: '', rname: '', rphone: '', raddr: '', parcel: '' };
    state.busy = false;
    state.view = 'done';
    state.orders = await API.listOrders();
    state.signature = signatureOf(state.orders);
    render();
  } catch (e) {
    state.busy = false;
    state.error = 'الشحنة مروحتش. جرّب تاني.';
    render();
  }
}

function doneHTML() {
  const o = state.placedOrder;
  if (!o) { state.view = 'home'; return customerHTML(); }
  return `${appbar('تم الأوردر')}
  <div class="card ok-box">
    <div class="muted">رقم الأوردر</div>
    <div class="big">${ordNo(o.id)}</div>
    <p class="muted">استلمناه وهيظهر في لوحة التوزيع حالاً.</p>
    <button class="btn btn-primary btn-block" id="btn-track">تابع حالة الأوردر</button>
  </div>
  ${state.supportPhone ? `<div class="note">لو فيه مشكلة في التوصيل أو استلام الأوردر، كلم الدعم: <a href="tel:${esc(state.supportPhone)}" style="color:inherit;font-weight:800">${esc(state.supportPhone)}</a></div>` : ''}
  <button class="btn btn-ghost btn-block" data-go="home">أوردر جديد</button>`;
}

function driverById(id) {
  return state.drivers.find((d) => String(d.id) === String(id)) || null;
}
function liveEtaMinutes(o) {
  if (!o || o.drop_lat == null || o.drop_lng == null) return null;
  const d = driverById(o.driver_id);
  if (!d || d.lat == null || d.lon == null) return null;
  const km = kmBetween(d.lat, d.lon, o.drop_lat, o.drop_lng);
  const mins = Math.round((km / CONFIG.avgSpeedKmh) * 60) + 3;
  return { km: km, mins: Math.max(3, mins) };
}
function savedAddresses() {
  const me = state.account;
  if (!me || me.role !== 'customer') return [];
  const seen = {};
  return state.orders
    .filter((o) => String(o.customer_id) === String(me.id) && o.address_text && o.drop_lat != null && (o.order_type || 'local') !== 'gov')
    .filter((o) => { if (seen[o.address_text]) return false; seen[o.address_text] = 1; return true; })
    .slice(0, 4);
}
function penaltyPoints(driverId) {
  return (state.penalties || []).filter((p) => String(p.driver_id) === String(driverId)).reduce((a, p) => a + (num(p.points) || 0), 0);
}
function effectiveRating(driverId) {
  const base = ratingAvg('driver', driverId);
  const pen = penaltyPoints(driverId);
  if (base == null && !pen) return null;
  const val = (base == null ? 5 : base) - pen;
  return Math.max(0, Math.round(val * 10) / 10);
}
function ratingAvg(type, id) {
  const list = state.ratings.filter((r) => r.target_type === type && (id == null || String(r.target_id) === String(id)));
  if (!list.length) return null;
  return Math.round((list.reduce((a, r) => a + num(r.stars), 0) / list.length) * 10) / 10;
}
function starsRow(type, id, key) {
  if (state.rateDone[key]) return `<div class="muted" style="font-size:12px">تم التقييم ✓</div>`;
  return `<div class="row" style="gap:6px;flex-wrap:wrap">
    ${[1,2,3,4,5].map((n) => `<button class="btn btn-ghost btn-sm" data-rate="${type}:${id}:${n}:${key}">${n} ★</button>`).join('')}
  </div>`;
}

function deadlineMs(o) {
  if (!o || !o.created_at || !o.eta_max) return null;
  return new Date(o.created_at).getTime() + num(o.eta_max) * 60000;
}
function isDelayed(o) {
  const d = deadlineMs(o);
  if (!d) return false;
  if (o.status === 'delivered' || o.status === 'canceled') return false;
  return Date.now() > d;
}
const CANCEL_REASONS = ['العميل طلب الإلغاء','مفيش طيار متاح','العنوان غلط','الطلب اتكرر','حاجة تانية'];

function cancelBox(o) {
  if (String(state.cancelFor) !== String(o.id)) return '';
  return `<div class="notice">
    <div class="field"><label>سبب الإلغاء</label>
      <select id="cx-reason">${CANCEL_REASONS.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join('')}</select>
    </div>
    <div class="field"><label>ملاحظة (اختياري)</label><input id="cx-note" placeholder="تفاصيل إضافية"></div>
    <div class="row" style="gap:8px">
      <button class="btn btn-primary btn-sm" data-cancel-confirm="${o.id}">تأكيد الإلغاء</button>
      <button class="btn btn-ghost btn-sm" data-cancel-abort="${o.id}">رجوع</button>
    </div>
  </div>`;
}

function cardLine(o) {
  const name = o.receiver_name || o.customer_name || '';
  const phone = o.receiver_phone || o.customer_phone || '';
  const amount = num(o.cod_amount) || num(o.total) || num(o.delivery_fee) || 0;
  return `<div class="muted" style="font-size:12px;margin-top:4px">${dateText(o.created_at)} · ${esc(name)} · ${esc(phone)} · ${money(amount)}</div>`;
}

function stepsHTML(status) {
  const order = ['new', 'assigned', 'picked', 'delivered'];
  const idx = status === 'waiting' ? 0 : order.indexOf(status);
  return `<div class="steps">${order.map((s, i) =>
    `<div class="${i <= idx ? 'on' : ''}"><div class="bar"></div>${STATUS[s].label}</div>`).join('')}</div>`;
}

function stageRows(o) {
  const rows = [
    ['اتعمل', o.created_at],
    ['مع طيار', o.assigned_at],
    ['في الطريق', o.picked_at],
    ['اتسلّم', o.delivered_at]
  ];
  return rows.map(([label, ts]) => `<div class="item"><span>${label}</span><b>${ts ? dateText(ts) : '—'}</b></div>`).join('');
}

function waLink(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const intl = digits.startsWith('0') ? '20' + digits.slice(1) : digits;
  return 'https://wa.me/' + intl;
}

function trackHTML() {
  const o = state.placedOrder;
  if (!o) { state.view = 'home'; return customerHTML(); }
  const delayed = isDelayed(o);
  return `${appbar('حالة الأوردر')}
  <div class="card">
    <div class="row"><h2>أوردر ${ordNo(o.id)}</h2><span class="chip ${STATUS[o.status] ? STATUS[o.status].cls : 'new'}">${STATUS[o.status] ? STATUS[o.status].label : o.status}</span></div>
    ${cardLine(o)}
    ${stepsHTML(o.status)}
    ${(o.driver_name && (o.status === 'assigned' || o.status === 'picked')) ? `<div class="notice ok">تم تعيين طيار: <b>${esc(o.driver_name)}</b> — في السكة عليك.</div>` : ''}
    ${o.status === 'canceled' ? `<div class="error">الأوردر اتلغي${o.cancel_reason ? ' — السبب: ' + esc(o.cancel_reason) : ''}${o.cancel_note ? ' (' + esc(o.cancel_note) + ')' : ''}</div>` : ''}
    ${(o.status === 'waiting' && o.rejected_by) ? `<div class="notice">المندوب ${esc(o.rejected_by)} مش قادر يستلم الأوردر — بندور لك على مندوب تاني دلوقتي، والأوردر زي ما هو مش ملغي.</div>` : ''}
    ${((o.status === 'assigned' || o.status === 'picked') && o.rejected_by && o.driver_name && o.driver_name !== o.rejected_by) ? `<div class="notice ok">المندوب السابق ${esc(o.rejected_by)} اعتذر، والأوردر بقى مع ${esc(o.driver_name)}.</div>` : ''}
    ${delayed ? `<div class="error">الأوردر اتأخر عن الوقت المتوقع (${etaClock(o)}). لو محتاج مساعدة كلم الدعم على طول.</div>` : ''}
    <p class="muted" style="margin-top:10px">${o.driver_name ? 'الطيار: ' + esc(o.driver_name) : (o.status === 'waiting' ? 'مستنيين أول طيار يفضى — أول ما يبقى فيه طيار فاضي هيتبعتلك على طول.' : 'لسه بيتم تعيين طيار.')}</p>
    ${(() => {
      const eta = liveEtaMinutes(o);
      if (!eta || o.status === 'delivered' || o.status === 'canceled') return '';
      const far = eta.km >= 1;
      return `<div class="notice ok">${far ? `فاضل <b>${eta.km.toFixed(1)} كم</b> — حوالي <b>${eta.mins} دقيقة</b>` : `وقت الوصول التقديري: <b>~${eta.mins} دقيقة</b> (${eta.km.toFixed(1)} كم)`} — بيتحدث كل دقيقة.</div>`;
    })()}
    ${(o.status === 'assigned' || o.status === 'picked') && o.drop_lat != null && driverById(o.driver_id) && driverById(o.driver_id).lat != null ? `<div class="map" id="track-map"></div>` : ''}
    <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap">
      ${state.supportPhone ? `<a class="btn btn-ghost btn-sm" href="tel:${esc(state.supportPhone)}">كلم الدعم</a>` : ''}
      ${state.supportPhone ? `<a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="${waLink(state.supportPhone)}">واتساب الدعم</a>` : ''}
    </div>
  </div>
  <div class="card">
    <h2>مراحل الأوردر</h2>
    ${stageRows(o)}
    ${o.canceled_at ? `<div class="item"><span>اتلغي</span><b>${dateText(o.canceled_at)}</b></div>` : ''}
  </div>
  <div class="card">
    <h2>عندي مشكلة</h2>
    <p class="muted" style="margin-top:-4px">اكتب المشكلة وهنسجلها للشركة برقم شكوى.</p>
    <div class="field"><label>النوع</label>
      <select id="cmp-kind">
        <option value="complaint">شكوى</option>
        <option value="refund">طلب استرداد / تعويض</option>
      </select>
    </div>
    <div class="field"><label>المبلغ المطلوب (للاسترداد بس)</label><input id="cmp-amount" inputmode="decimal" placeholder="مثال: 25"></div>
    <div class="field"><textarea id="cmp-body" placeholder="مثال: الطيار اتأخر أو الأوردر ناقص"></textarea></div>
    <button class="btn btn-soft btn-sm" id="btn-cmp">ابعت</button>
    ${state.complaintSent ? `<div class="notice ok">شكوتك اتسجلت — رقم الشكوى <b>#${state.complaintSent}</b>. الشركة هتراجعها.</div>` : ''}
  </div>
  ${o.status === 'delivered' ? `<div class="card">
    <h2>قيّم التجربة</h2>
    ${o.driver_id ? `<div class="item"><span>الطيار ${esc(o.driver_name || '')}</span></div>${starsRow('driver', o.driver_id, o.id + ':driver')}` : ''}
    ${(o.merchant_id || o.restaurant_id) ? `<div class="item" style="margin-top:8px"><span>التاجر ${esc(o.shop_name || o.restaurant_name || '')}</span></div>${starsRow('merchant', o.merchant_id || 0, o.id + ':merchant')}` : ''}
  </div>` : ''}
  ${o.request_text ? `<div class="card"><h2>طلبك</h2><div class="req">${esc(o.request_text)}</div></div>` : ''}
  <div class="card">
    ${o.request_text
      ? `<div class="item"><span>قيمة الطلب</span><b class="muted">تتأكد من الشركة</b></div>`
      : `<div class="item"><span>الأصناف</span><b>${money(o.items_total)}</b></div>`}
    <div class="item"><span>التوصيل${o.zone_name ? ' — ' + esc(o.zone_name) : ''}</span><b>${money(o.delivery_fee)}</b></div>
    <div class="item"><span>الإجمالي</span><b class="total">${money(num(o.total) || num(o.delivery_fee) || 0)}</b></div>
    <div class="item"><span>طريقة الدفع</span><b>${esc(payText(o))}</b></div>
  </div>
  <button class="btn btn-ghost btn-block" data-go="home">أوردر جديد</button>`;
}

function doneHTML() {
  const o = state.placedOrder;
  if (!o) { state.view = 'home'; return customerHTML(); }
  return `${appbar('تم الأوردر')}
  <div class="card ok-box">
    <div class="muted">رقم الأوردر</div>
    <div class="big">${ordNo(o.id)}</div>
    <p class="muted">استلمناه وهيظهر في لوحة التوزيع حالاً.</p>
    <button class="btn btn-primary btn-block" id="btn-track">تابع حالة الأوردر</button>
  </div>
  ${state.supportPhone ? `<div class="note">لو فيه مشكلة في التوصيل أو استلام الأوردر، كلم الدعم: <a href="tel:${esc(state.supportPhone)}" style="color:inherit;font-weight:800">${esc(state.supportPhone)}</a></div>` : ''}
  <button class="btn btn-ghost btn-block" data-go="home">أوردر جديد</button>`;
}

function deadlineMs(o) {
  if (!o || !o.created_at || !o.eta_max) return null;
  return new Date(o.created_at).getTime() + num(o.eta_max) * 60000;
}
function isDelayed(o) {
  const d = deadlineMs(o);
  if (!d) return false;
  if (o.status === 'delivered' || o.status === 'canceled') return false;
  return Date.now() > d;
}
function cardLine(o) {
  const name = o.receiver_name || o.customer_name || '';
  const phone = o.receiver_phone || o.customer_phone || '';
  const amount = num(o.cod_amount) || num(o.total) || num(o.delivery_fee) || 0;
  return `<div class="muted" style="font-size:12px;margin-top:4px">${dateText(o.created_at)} · ${esc(name)} · ${esc(phone)} · ${money(amount)}</div>`;
}

function stepsHTML(status) {
  const order = ['new', 'assigned', 'picked', 'delivered'];
  const idx = status === 'waiting' ? 0 : order.indexOf(status);
  return `<div class="steps">${order.map((s, i) =>
    `<div class="${i <= idx ? 'on' : ''}"><div class="bar"></div>${STATUS[s].label}</div>`).join('')}</div>`;
}

/* ===== نطاق الشركة: لو شركة داخلة بحسابها بتشوف شغلها هي بس ===== */
function myCompany() { return state.companyId ? state.companies.find((c) => String(c.id) === String(state.companyId)) : null; }
function myDrivers() { return state.companyId ? state.drivers.filter((d) => String(d.company_id) === String(state.companyId)) : state.drivers; }
function inMyCompany(o) {
  if (!state.companyId) return true;
  const cid = String(state.companyId);
  if (o.company_id && String(o.company_id) === cid) return true;
  return myDrivers().some((d) => String(d.id) === String(o.driver_id));
}
function scopedOrders() { return state.orders.filter(inMyCompany); }

function dashHTML() {
  const comp = myCompany();
  const openComplaints = state.complaints.filter((c) => c.status !== 'resolved').filter((c) => !comp || !c.order_id || scopedOrders().some((o) => String(o.id) === String(c.order_id))).length;
  const allTabs = [
    ['orders', 'الأوردرات'],
    ['zones', 'أسعار التوصيل'],
    ['drivers', 'الطيارين'],
    ['customers', 'العملاء'],
    ['gov', 'المحافظات'],
    ['companies', 'الشركات'],
    ['merchants', 'التجار'],
    ['complaints', 'الشكاوى' + (openComplaints ? ' (' + openComplaints + ')' : '')],
    ['notifs', '🔔 الإشعارات'],
    ['settings', 'الإعدادات']
  ];
  const adminOnly = { zones: 1, customers: 1, companies: 1, merchants: 1, settings: 1 };
  const tabs = allTabs.filter(([k]) => !comp || !adminOnly[k]);
  const tab = comp && adminOnly[state.dashTab] ? 'orders' : state.dashTab;
  const body = tab === 'orders' ? ordersPanel()
    : tab === 'zones' ? zonesPanel()
    : tab === 'drivers' ? driversPanel()
    : tab === 'customers' ? customersPanel()
    : tab === 'notifs' ? notifsPanel()
    : tab === 'gov' ? govPanel()
    : tab === 'complaints' ? complaintsPanel()
    : tab === 'merchants' ? merchantsPanel()
    : tab === 'companies' ? companiesPanel()
    : settingsPanel();
  return `${appbar(comp ? comp.name : 'لوحة التوزيع')}
  ${comp ? `<div class="card"><div class="row" style="justify-content:space-between;align-items:center;gap:8px">
    <div><b>${esc(comp.name)}</b><div class="muted" style="font-size:12px">${esc(comp.gov || '')} · عمولة ${money(num(comp.commission_per_order) || 0)} لكل أوردر</div></div>
    <button class="btn btn-ghost btn-sm" id="btn-company-out">خروج</button>
  </div></div>` : ''}
  <div class="driver-chips dash-tabs" style="margin-bottom:14px">
    ${tabs.map(([k, label]) => `<button data-dashtab="${k}" class="${tab === k ? 'on' : ''}">${label}</button>`).join('')}
  </div>
  ${state.error ? `<div class="error">${esc(state.error)}</div>` : ''}
  ${body}`;
}

function ordersPanel() {
  if (!state.orders.length) return `<div class="card empty">مفيش أوردرات لسه. اعمل أوردر من صفحة العميل.</div>`;
  const inRange = (o) => {
    if (state.logQ && String(o.id) !== String(state.logQ).replace(/[^0-9]/g, '')) return false;
    if (state.logFrom) { const d = new Date(o.created_at); if (d < new Date(state.logFrom + 'T00:00:00')) return false; }
    if (state.logTo) { const d = new Date(o.created_at); if (d > new Date(state.logTo + 'T23:59:59')) return false; }
    return true;
  };
  const localOrders = scopedOrders().filter((o) => (o.order_type || 'local') !== 'gov').filter(inRange);
  const queue = localOrders.filter((o) => o.status === 'waiting' && !o.driver_id).sort((a, b) => a.id - b.id);
  const shown = queue.concat(localOrders.filter((o) => !(o.status === 'waiting' && !o.driver_id)));
  const queueNote = queue.length
    ? `<div class="notice">طابور الانتظار: ${queue.length} أوردر مستني طيار — متاح دلوقتي ${myDrivers().filter((d) => driverIsAvailable(d)).length} طيار. أول ما طيار يفضى أو يفتح التطبيق بيتعيّن له الأقدم أوتوماتيك.</div>`
    : '';
  const filterBar = `<div class="card">
    <h2>سجل الأوردرات</h2>
    <div class="search-wrap">
      <input id="log-q" value="${esc(state.logQ)}" placeholder="ابحث برقم الأوردر">
      <button class="btn btn-soft btn-sm" id="btn-log-q">بحث</button>
    </div>
    <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">
      <input id="log-from" type="date" value="${esc(state.logFrom)}" style="flex:1">
      <input id="log-to" type="date" value="${esc(state.logTo)}" style="flex:1">
      <button class="btn btn-ghost btn-sm" id="btn-log-clear">مسح</button>
    </div>
  </div>`;
  return filterBar + queueNote + shown.map((o) => {
    const s = STATUS[o.status] || STATUS.new;
    const items = (o.items || []).map((i) => `${esc(i.name)} × ${i.qty}`).join('، ');
    return `<div class="order">
      <div class="head">
        <span class="num">${ordNo(o.id)}</span>
        <span class="chip ${s.cls}">${s.label}${o.status === 'waiting' ? ' — دور ' + (queue.findIndex((q) => q.id === o.id) + 1) : ''}${isDelayed(o) ? ' · متأخر' : ''}</span>
      </div>
      ${cardLine(o)}
      ${o.status === 'canceled' ? `<div class="error">اتلغي — ${esc(o.cancel_reason || '')}${o.cancel_note ? ' (' + esc(o.cancel_note) + ')' : ''}</div>` : ''}
      <div><b>${esc(o.customer_name)}</b> · <span class="muted">${esc(o.customer_phone)}</span></div>
      ${o.customer_picked ? `<div class="muted" style="font-size:12px">العميل اختار الطيار: <b>${esc(o.driver_name || '')}</b></div>` : ''}
      ${(o.status === 'waiting' && o.rejected_by) ? `<div class="notice">مرفوض من ${esc(o.rejected_by)}${o.reject_reason ? ' — السبب: ' + esc(o.reject_reason) : ''} — رجع الطابور ومستني طيار تاني.</div>` : ''}
      ${o.request_text ? `<div class="req"><b>طلب العميل</b>${esc(o.request_text)}</div>` : `<ul><li>${items}</li></ul>`}
      <div class="path">
        <div class="pt"><span class="dot pick"></span><span>الاستلام: ${esc(o.restaurant_name)}</span></div>
        <div class="pt"><span class="dot drop"></span><span>التسليم: ${esc(o.address_text)}</span></div>
      </div>
      <div class="muted" style="font-size:12px">متوقع: ${etaClock(o)} · ${esc(payText(o))}</div>
      <div class="row">
        <span class="muted">توصيل ${money(o.delivery_fee)}${o.zone_name ? ' — ' + esc(o.zone_name) : ''}${o.request_text ? ' · قيمة الطلب تتأكد من الشركة' : ' · إجمالي <b class="total">' + money(o.total) + '</b>'}</span>
        <button class="btn btn-soft btn-sm" data-map="${o.id}">الخريطة</button>
      </div>
      ${state.openMap && state.openMap[o.id] ? (o.pickup_lat != null && o.drop_lat != null ? `<div class="map" id="dash-map-${o.id}" style="margin-top:10px"></div>` : '<div class="muted" style="font-size:12px;margin-top:8px">الخريطة مش متاحة للأوردر ده (العنوان مكتوب بس).</div>') : ''}
      <div class="row" style="margin-top:10px">
        ${o.status === 'new' || !o.driver_id
          ? (state.drivers.length
              ? `<select class="btn btn-ghost btn-sm" data-driver-select="${o.id}" style="flex:1">
                   <option value="">اختار طيار…</option>
                   ${state.drivers.map((d) => `<option value="${d.id}" ${String(o.driver_id) === String(d.id) ? 'selected' : ''}>${esc(d.name)} — ${esc(d.phone)}</option>`).join('')}
                 </select>
                 <button class="btn btn-primary btn-sm" data-assign="${o.id}">تعيين</button>`
              : `<span class="muted">مفيش طيارين مسجلين — يسجلوا من تطبيق الطيار.</span>`)
          : `<span class="muted">الطيار: <b>${esc(o.driver_name)}</b></span>
             <button class="btn btn-ghost btn-sm" data-reassign="${o.id}">تغيير الطيار</button>`}
      </div>
      ${state.openMap && state.openMap[o.id] ? `<div class="map-tools"><a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="${dirsUrl(o)}">افتح الاتجاهات</a></div>` : ''}
      ${(o.status !== 'delivered' && o.status !== 'canceled') ? `<div class="row" style="margin-top:8px"><button class="btn btn-ghost btn-sm" data-cancel-open="${o.id}">إلغاء الأوردر</button></div>${cancelBox(o)}` : ''}
    </div>`;
  }).join('');
}

function dirsUrl(o) {
  return `https://www.google.com/maps/dir/?api=1&origin=${o.pickup_lat},${o.pickup_lng}&destination=${o.drop_lat},${o.drop_lng}&travelmode=driving`;
}

function driversPanel() {
  const list = myDrivers();
  if (!list.length) {
    return `<div class="card empty">مفيش طيارين مسجلين لسه.<br>الطيار بيعمل حسابه من تطبيق الطيار.</div>`;
  }
  const withLoc = list.filter((d) => d.lat != null && d.lon != null);
  return `<div class="card"><h2>الطيارين على الخريطة</h2>
    <p class="muted" style="margin-top:-4px">آخر موقع مسجل لكل طيار. الخريطة بتتحدث لوحدها كل دقيقة.</p>
    ${withLoc.length ? `<div class="map" id="drv-overview-map" style="height:280px"></div>` : '<div class="muted">مفيش مواقع متسجلة لسه — أول ما الطيار يفتح شاشته هيتسجل موقعه من الـGPS.</div>'}
    <div class="muted" style="font-size:12px;margin-top:8px">لو الطيار قافل التطبيق، الدبوس بيفضل على آخر مكان اتسجل — وآخر تحديث مكتوب جنبه.</div>
  </div>
  ${list.map((d) => {
    const mine = state.orders.filter((o) => String(o.driver_id) === String(d.id));
    const open = mine.filter((o) => o.status === 'assigned' || o.status === 'picked');
    const busy = open.length > 0;
    const rt = effectiveRating(d.id);
    const pen = penaltyPoints(d.id);
    const loc = d.loc_at ? 'آخر تحديث للموقع: ' + relTime(d.loc_at) : 'الموقع مش متسجل';
    return `<div class="order">
      <div class="head">
        <span class="num">${esc(d.name)}</span>
        <span class="chip ${busy ? 'assigned' : (driverIsAvailable(d) ? 'picked' : 'new')}">${busy ? 'مشغول — معاه أوردر' + (open[0] ? ' ' + ordNo(open[0].id) : '') : (driverIsAvailable(d) ? 'متاح' : 'مش متاح — قافل التطبيق')}</span>
      </div>
      <div class="muted">${esc(d.phone)}${rt != null ? ' · ⭐ ' + rt : ''}${pen ? ' · خصم رفض ' + (Math.round(pen * 10) / 10) : ''}</div>
      <div class="muted" style="font-size:12px">${esc(loc)}${d.last_seen ? ' · آخر ظهور ' + relTime(d.last_seen) : ''}${d.lat != null ? ' · (' + Number(d.lat).toFixed(4) + ', ' + Number(d.lon).toFixed(4) + ')' : ''}</div>
      <div class="muted" style="font-size:12px">ساعات العمل: النهاردة <b>${hrs(shiftTotals(d.id).day)}</b> · آخر ٧ أيام <b>${hrs(shiftTotals(d.id).week)}</b> · الشهر <b>${hrs(shiftTotals(d.id).month)}</b></div>
      <div class="row" style="margin-top:8px">
        <span class="muted">أوردرات مفتوحة: <b>${open.length}</b></span>
        <span class="muted">إجمالي أوردراته: <b>${mine.length}</b></span>
      </div>
    </div>`;
  }).join('')}`;
}

function orderEvents() {
  const ev = [];
  scopedOrders().forEach((o) => {
    const t = o.updated_at || o.created_at;
    if (o.status === 'delivered' && o.driver_name) ev.push({ at: t, text: o.driver_name + ' سلّم الأوردر ' + ordNo(o.id) + ' وبقى متاح' });
    else if (o.status === 'assigned' && o.driver_name) ev.push({ at: t, text: (o.customer_picked ? 'العميل اختار ' + o.driver_name + ' للأوردر ' : 'الأوردر ' + ordNo(o.id) + ' اتعيّن أوتوماتيك لـ') + (o.customer_picked ? ordNo(o.id) : o.driver_name) });
    else if (o.status === 'waiting') ev.push({ at: t, text: 'الأوردر ' + ordNo(o.id) + ' في طابور الانتظار — مستني طيار يفضى' });
  });
  return ev.filter((e) => e.at).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 12);
}

function notifyChange(orders) {
  let key;
  if (state.route === 'driver' && state.driver) {
    key = 'd:' + (orders || []).filter((o) => String(o.driver_id) === String(state.driver.id) && o.status !== 'delivered').map((o) => o.id).join(',');
  } else if (state.route === 'customer') {
    key = state.placedOrder ? 'c:' + state.placedOrder.status + ':' + (state.placedOrder.driver_name || '') : '';
  } else {
    key = 'e:' + orderEvents().slice(0, 2).map((e) => e.text).join('|');
  }
  if (state.notifKey === undefined) { state.notifKey = key; return; }
  if (key !== state.notifKey) {
    state.notifKey = key;
    Sfx.honk();
  }
}

function relTime(iso) {
  const diff = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (diff < 60) return 'دلوقتي';
  if (diff < 3600) return Math.round(diff / 60) + ' دقيقة';
  if (diff < 86400) return Math.round(diff / 3600) + ' ساعة';
  return Math.round(diff / 86400) + ' يوم';
}

function notifsPanel() {
  const ev = orderEvents();
  if (!ev.length) return `<div class="card empty">مفيش إشعارات لسه.</div>`;
  return `<div class="card"><h2>الإشعارات</h2>
    <p class="muted" style="margin-top:-4px">آخر الأحداث من الأوردرات — بيتحدث لوحده.</p>
    <div class="row" style="gap:8px;margin:6px 0 10px;flex-wrap:wrap">
      <button class="btn btn-ghost btn-sm" id="btn-enable-notif">شغّل إشعارات المتصفح</button>
      <button class="btn btn-ghost btn-sm" id="btn-sound">${Sfx.muted ? '🔇 الصوت مقفول' : '🔔 صوت الكلاكس شغال'}</button>
      <button class="btn btn-ghost btn-sm" id="btn-test-sound">جرّب الصوت</button>
    </div>
    ${ev.map((e) => `<div class="notif"><span>${esc(e.text)}</span><span class="muted">${relTime(e.at)}</span></div>`).join('')}
  </div>`;
}

const GOV_STATUS = { new: 'جديد', assigned: 'مع مندوب المحافظات', picked: 'في الطريق', delivered: 'اتسلّم' };

function companiesPanel() {
  const comp = myCompany();
  const list = comp ? [comp] : state.companies;
  const govs = ['كل المحافظات'].concat(Object.keys(CONFIG.govPrices).sort());
  const form = comp ? '' : `<div class="card">
    <h2>إضافة شركة</h2>
    <p class="muted" style="margin-top:-4px">كل شركة ليها طياريها وحسابها وكلمة دخول لوحدها.</p>
    <div class="field"><label>اسم الشركة</label><input id="co-name" placeholder="مثال: شركة النيل للتوصيل"></div>
    <div class="field"><label>المحافظة</label><select id="co-gov">${govs.map((g) => `<option value="${esc(g)}">${esc(g)}</option>`).join('')}</select></div>
    <div class="field"><label>موبايل الشركة</label><input id="co-phone" inputmode="tel" placeholder="01xxxxxxxxx"></div>
    <div class="field"><label>عمولة التطبيق لكل أوردر (ج.م)</label><input id="co-commission" inputmode="numeric" placeholder="5"></div>
    <div class="field"><label>كلمة دخول الشركة</label><input id="co-pass" placeholder="1234" value="1234"></div>
    <div class="error" id="co-err" style="display:none"></div>
    <button class="btn btn-primary btn-block" id="btn-co-add">إضافة الشركة</button>
  </div>`;
  if (!list.length) return form || `<div class="card empty">مفيش شركات مسجلة لسه.</div>`;
  return form + list.map((c) => {
    const drv = state.drivers.filter((d) => String(d.company_id) === String(c.id));
    const ids = drv.map((d) => String(d.id));
    const ords = state.orders.filter((o) => (o.company_id && String(o.company_id) === String(c.id)) || (o.driver_id && ids.indexOf(String(o.driver_id)) >= 0));
    const done = ords.filter((o) => o.status === 'delivered');
    const cash = done.reduce((a, o) => a + (num(o.delivery_fee) || 0), 0);
    const commission = done.length * (num(c.commission_per_order) || 0);
    return `<div class="order">
      <div class="head"><span class="num">${esc(c.name)}</span><span class="chip new">${drv.length} طيار</span></div>
      <div class="muted" style="font-size:12px">${esc(c.gov || '')} · ${esc(c.phone || '')} · عمولة ${money(num(c.commission_per_order) || 0)} لكل أوردر</div>
      <div class="item"><span>أوردرات الشركة</span><b>${ords.length}</b></div>
      <div class="item"><span>اتسلّم</span><b>${done.length}</b></div>
      <div class="item"><span>كاش محصّل</span><b>${money(cash)}</b></div>
      <div class="item"><span>عمولة التطبيق المستحقة</span><b>${money(commission)}</b></div>
      <div style="margin-top:8px">
        ${drv.length ? drv.map((d) => {
          const dOrds = state.orders.filter((o) => String(o.driver_id) === String(d.id));
          const dDone = dOrds.filter((o) => o.status === 'delivered');
          const dCash = dDone.reduce((a, o) => a + (num(o.delivery_fee) || 0), 0);
          const rt = effectiveRating(d.id);
          const pen = penaltyPoints(d.id);
          return `<div class="item" style="border-top:1px solid var(--line);padding-top:6px">
            <span><b>${esc(d.name)}</b><div class="muted" style="font-size:12px">${esc(d.phone)} · ${dOrds.length} أوردر · ${rt != null ? '⭐ ' + rt : 'بدون تقييم'}${pen ? ' · خصم ' + (Math.round(pen * 10) / 10) : ''}</div></span>
            <b>${money(dCash)}</b>
          </div>`;
        }).join('') : '<div class="muted" style="font-size:12px">مفيش طيارين على الشركة دي.</div>'}
      </div>
      ${comp ? '' : `<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:10px">
        <input data-co-commission="${c.id}" inputmode="numeric" value="${num(c.commission_per_order) || 0}" style="max-width:120px" placeholder="عمولة">
        <input data-co-pass="${c.id}" value="${esc(c.password || '')}" style="max-width:140px" placeholder="كلمة الدخول">
        <button class="btn btn-soft btn-sm" data-co-save="${c.id}">حفظ</button>
      </div>`}
    </div>`;
  }).join('');
}

function complaintsPanel() {
  const list = state.complaints.filter((c) => !state.companyId || (c.order_id && scopedOrders().some((o) => String(o.id) === String(c.order_id))));
  if (!list.length) return `<div class="card empty">مفيش شكاوى لسه.</div>`;
  return list.map((c) => `<div class="order">
    <div class="head"><span class="num">شكوى #${c.id}</span>
      <span class="chip ${c.status === 'resolved' ? 'delivered' : 'new'}">${c.status === 'resolved' ? 'اتحلت' : 'مفتوحة'}</span></div>
    <div><b>${esc(c.customer_name || '')}</b> · <span class="muted">${esc(c.customer_phone || '')}</span></div>
    <div class="req">${esc(c.body || '')}</div>
    <div class="muted" style="font-size:12px">النوع: ${c.kind === 'refund' ? 'استرداد / تعويض' : 'شكوى'}${c.amount ? ' · المبلغ: ' + money(c.amount) : ''}</div>
    <div class="muted" style="font-size:12px">${c.order_id ? 'أوردر ' + ordNo(c.order_id) + ' · ' : ''}${dateText(c.created_at)}</div>
    ${c.resolved_note ? `<div class="notice ok">${esc(c.resolved_note)}</div>` : ''}
    ${c.status !== 'resolved' ? `<div class="row" style="gap:8px;margin-top:8px">
      <button class="btn btn-soft btn-sm" data-cmp-done="${c.id}">اتحلت</button>
      ${c.kind === 'refund' ? `<button class="btn btn-primary btn-sm" data-cmp-refund="${c.id}">اتعمل الاسترداد</button>` : ''}
    </div>` : ''}
  </div>`).join('');
}

function govPanel() {
  const list = scopedOrders().filter((o) => o.order_type === 'gov').sort((a, b) => b.id - a.id);
  const couriers = state.drivers.filter((d) => (d.kind || 'driver') === 'courier');
  if (!list.length) return `<div class="card empty">مفيش شحنات محافظات لسه.<br>العميل بيعملها من «شحن لمحافظة» في التطبيق.</div>`;
  return list.map((o) => `<div class="order">
    <div class="head">
      <span class="num">${ordNo(o.id)}</span>
      <span class="chip ${o.status === 'delivered' ? 'delivered' : (o.status === 'picked' ? 'picked' : (o.status === 'assigned' ? 'assigned' : 'new'))}">${GOV_STATUS[o.status] || GOV_STATUS.new}${isDelayed(o) ? ' · متأخر' : ''}</span>
    </div>
    ${cardLine(o)}
    ${o.merchant_id ? `<div class="muted" style="font-size:12px">من تاجر: <b>${esc(o.customer_name || '')}</b></div>` : ''}
    ${o.cod_amount ? `<div class="muted" style="font-size:12px">تحصيل من المستلم: <b>${money(o.cod_amount)}</b></div>` : ''}
    ${o.status === 'canceled' ? `<div class="error">اتلغي — ${esc(o.cancel_reason || '')}</div>` : ''}
    <div><b>${esc(o.receiver_name || '')}</b> · <span class="muted">${esc(o.receiver_phone || '')}</span></div>
    <div class="muted" style="font-size:12px">من: ${esc(o.customer_name || '')} · ${esc(o.customer_phone || '')}</div>
    <div class="req"><b>المحافظة</b>${esc(o.gov_name || '')}</div>
    <div class="req"><b>الشحنة</b>${esc(o.parcel_desc || o.request_text || '')}</div>
    <div class="path"><div class="pt"><span class="dot drop"></span><span>التسليم: ${esc(o.receiver_address || '')}</span></div></div>
    <div class="muted" style="font-size:12px">سعر الشحن ${money(o.delivery_fee)} · بيتأكد من الشركة · ${esc(payText(o))}</div>
    <div class="row" style="margin-top:10px">
      ${o.driver_name ? `<span class="muted">المندوب: <b>${esc(o.driver_name)}</b></span>` : ''}
      ${couriers.length ? `<select class="btn btn-ghost btn-sm" data-courier-select="${o.id}" style="flex:1">
        <option value="">اختار مندوب محافظات…</option>
        ${couriers.map((d) => `<option value="${d.id}" ${String(o.driver_id) === String(d.id) ? 'selected' : ''}>${esc(d.name)} — ${esc(d.phone)}</option>`).join('')}
      </select>
      <button class="btn btn-primary btn-sm" data-courier-assign="${o.id}">تعيين</button>`
      : `<span class="muted">مفيش مندوب محافظات مسجل.</span>`}
    </div>
    <div class="row" style="margin-top:8px">
      ${o.status !== 'picked' && o.status !== 'delivered' && o.driver_id ? `<button class="btn btn-soft btn-sm" data-gov-pick="${o.id}">استلم الشحنة</button>` : ''}
      ${o.status !== 'delivered' && o.status !== 'canceled' ? `<button class="btn btn-primary btn-sm" data-gov-done="${o.id}">اتسلّمت</button>
      <button class="btn btn-ghost btn-sm" data-cancel-open="${o.id}">إلغاء</button>` : ''}
      ${cancelBox(o)}
    </div>
  </div>`).join('');
}

function customersPanel() {
  if (!state.customers.length) {
    return `<div class="card empty">مفيش عملاء مسجلين لسه.<br>العميل بيعمل حسابه من تطبيق توصيل.</div>`;
  }
  return `<div class="card"><h2>العملاء المسجلين</h2>
    <p class="muted" style="margin-top:-4px">اللي عملوا حساب من التطبيق.</p></div>
  ${state.customers.filter((c) => !state.companyId || scopedOrders().some((o) => String(o.customer_id) === String(c.id))).map((c) => {
    const mine = scopedOrders().filter((o) => String(o.customer_id) === String(c.id));
    return `<div class="order">
      <div class="head"><span class="num">${esc(c.name)}</span><span class="chip new">${mine.length} أوردر</span></div>
      <div class="muted">${esc(c.phone)}</div>
    </div>`;
  }).join('')}`;
}

function zonesPanel() {
  return `
  <div class="card">
    <h2>مناطق التوصيل وسعر كل منطقة</h2>
    <p class="muted" style="margin-top:-4px">السعر ده اللي بيتحسب للعميل حسب مكانه.</p>
    ${state.zones.length ? state.zones.map((z) => `
      <div class="order">
        <div class="field" style="margin-bottom:8px"><label>اسم المنطقة</label><input data-zname="${z.id}" value="${esc(z.name)}"></div>
        <div style="display:flex;gap:8px">
          <div class="field" style="flex:1;margin-bottom:8px"><label>السعر</label><input data-zprice="${z.id}" inputmode="decimal" value="${num(z.price)}"></div>
          <div class="field" style="flex:1;margin-bottom:8px"><label>نصف القطر (متر)</label><input data-zradius="${z.id}" inputmode="numeric" value="${num(z.radius_m)}"></div>
        </div>
        <div class="muted" style="font-size:12px;margin-bottom:8px">المركز: ${num(z.lat).toFixed(4)}، ${num(z.lng).toFixed(4)}</div>
        <div class="row">
          <button class="btn btn-soft btn-sm" data-zsave="${z.id}">حفظ التعديل</button>
          <button class="btn btn-ghost btn-sm" data-zdel="${z.id}">حذف</button>
        </div>
      </div>`).join('') : `<div class="empty">مفيش مناطق. ضيف منطقة من تحت.</div>`}
  </div>

  <div class="card">
    <h2>إضافة منطقة</h2>
    <p class="muted" style="margin-top:-4px">دوس على الخريطة عند مركز المنطقة.</p>
    <div class="field"><label>اسم المنطقة</label><input id="nz-name" placeholder="مثال: الزهور"></div>
    <div style="display:flex;gap:8px">
      <div class="field" style="flex:1"><label>السعر</label><input id="nz-price" inputmode="decimal" placeholder="15"></div>
      <div class="field" style="flex:1"><label>نصف القطر (متر)</label><input id="nz-radius" inputmode="numeric" value="1500"></div>
    </div>
    <div class="map" id="map-zone"></div>
    <div class="muted" id="nz-info" style="margin-top:6px">${state.newZonePick ? 'تم تحديد مركز المنطقة' : 'لسه محددتش المركز على الخريطة'}</div>
    <div style="height:8px"></div>
    <button class="btn btn-primary btn-block" id="btn-addzone">إضافة المنطقة</button>
  </div>`;
}

function settingsPanel() {
  return `
  <div class="card">
    <h2>رقم الدعم</h2>
    <p class="muted" style="margin-top:-4px">الرقم ده بيظهر للعميل وللطيار.</p>
    <div class="field"><input id="s-support" value="${esc(state.supportPhone)}" inputmode="tel" placeholder="01xxxxxxxxx"></div>
    <button class="btn btn-primary btn-sm" id="btn-save-support">حفظ رقم الدعم</button>
  </div>
  <div class="card">
    <h2>سعر أساسي للتوصيل</h2>
    <p class="muted" style="margin-top:-4px">بيتطبق على أي مكان بره المناطق. سيبه فاضي يعني التوصيل بره المناطق مش متاح.</p>
    <div class="field"><input id="s-base" value="${esc(state.baseFee)}" inputmode="decimal" placeholder="فاضي = مش متاح"></div>
    <button class="btn btn-primary btn-sm" id="btn-save-base">حفظ السعر الأساسي</button>
  </div>
  <div class="card">
    <h2>بيانات التطبيق</h2>
    <div class="item"><span>الاسم</span><b>${esc(CONFIG.appName)}</b></div>
    <div class="item"><span>اللون</span><b style="color:${esc(CONFIG.brandColor)}">${esc(CONFIG.brandColor)}</b></div>
    <div class="item"><span>عدد المطاعم</span><b>${CONFIG.restaurants.length}</b></div>
    <div class="item"><span>عدد الطيارين المسجلين</span><b>${state.drivers.length}</b></div>
  </div>`;
}

/* ============================================================
   شاشة الطيار
   ============================================================ */

/* ===== موقع الطيار: GPS تلقائي بدون أي كتابة ===== */
function saveDriverLoc(me, lat, lon) {
  me.lat = lat; me.lon = lon; me.loc_at = new Date().toISOString();
  try { persistDriver(me); } catch (e) {}
  return API.patchDriver(me.id, { lat: lat, lon: lon, loc_at: me.loc_at }).catch(() => {});
}
function locateDriver(force) {
  const me = state.driver;
  if (!me || !navigator.geolocation) { if (state.geoStatus !== 'unsupported') { state.geoStatus = 'unsupported'; render(); } return; }
  navigator.geolocation.getCurrentPosition(async (pos) => {
    const lat = Math.round(pos.coords.latitude * 1e5) / 1e5;
    const lon = Math.round(pos.coords.longitude * 1e5) / 1e5;
    const changed = me.lat == null || Math.abs(me.lat - lat) > 2e-4 || Math.abs(me.lon - lon) > 2e-4;
    const wasStatus = state.geoStatus;
    state.geoStatus = 'ok';
    if (changed || force) await saveDriverLoc(me, lat, lon);
    if (changed || wasStatus !== 'ok') { if (state.route === 'driver') render(); }
  }, (err) => {
    state.geoStatus = err && err.code === 1 ? 'denied' : 'unavailable';
    if (state.route === 'driver') render();
  }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
}
function startGeoTimer() {
  if (state.geoTimer) return;
  state.geoTimer = setInterval(() => {
    if (state.route === 'driver' && state.driver) locateDriver(false);
  }, 45000);
}

/* ===== الحضور: الطيار متاح بس لو التطبيق مفتوح والموقع شغال ===== */
const PRESENCE_TTL_MS = 90000;

function driverOnlineNow() {
  return !!(state.driver && state.geoStatus === 'ok' && document.visibilityState !== 'hidden');
}

function driverIsAvailable(d) {
  if (!d || (d.kind || 'driver') === 'courier') return false;
  if (d.online !== true || !d.last_seen) return false;
  if (Date.now() - new Date(d.last_seen).getTime() > PRESENCE_TTL_MS) return false;
  return d.lat != null && d.lon != null;
}

/* ===== ساعات العمل ===== */
function getOpenShift() {
  try {
    const raw = localStorage.getItem('tawseel.shift');
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || !o.id || !o.driver_id) return null;
    if (!state.driver || String(o.driver_id) !== String(state.driver.id)) return null;
    return o;
  } catch (e) { return null; }
}
function setOpenShift(o) {
  try { o ? localStorage.setItem('tawseel.shift', JSON.stringify(o)) : localStorage.removeItem('tawseel.shift'); } catch (e) {}
}
async function openShift(me) {
  const cur = getOpenShift();
  const ts = new Date().toISOString();
  if (cur) {
    const row = (state.shifts || []).find((x) => String(x.id) === String(cur.id));
    if (row && !row.ended_at) { row.last_seen_at = ts; API.patchShift(cur.id, { last_seen_at: ts }).catch(() => {}); return; }
  }
  try {
    const row = await API.createShift({ driver_id: me.id, driver_name: me.name, started_at: ts, last_seen_at: ts });
    if (row && row.id) { setOpenShift({ id: row.id, driver_id: me.id }); state.shifts = [row].concat(state.shifts || []); }
  } catch (e) {}
}
function closeShift(ts) {
  const cur = getOpenShift();
  if (!cur) return;
  setOpenShift(null);
  const row = (state.shifts || []).find((x) => String(x.id) === String(cur.id));
  if (row) { row.ended_at = ts; row.last_seen_at = ts; }
  API.patchShift(cur.id, { ended_at: ts, last_seen_at: ts }).catch(() => {});
}
function shiftSecs(sh) {
  const start = new Date(sh.started_at).getTime();
  if (!start) return 0;
  const endRaw = sh.ended_at || sh.last_seen_at || sh.started_at;
  const end = new Date(endRaw).getTime() + (sh.ended_at ? 0 : PRESENCE_TTL_MS);
  return Math.max(0, Math.round((Math.min(Date.now(), end) - start) / 1000));
}
function shiftTotals(driverId) {
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const weekStart = dayStart - 6 * 86400000;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  let day = 0, week = 0, month = 0, total = 0, count = 0;
  (state.shifts || []).filter((sh) => String(sh.driver_id) === String(driverId)).forEach((sh) => {
    const secs = shiftSecs(sh);
    if (!secs) return;
    total += secs; count++;
    const t = new Date(sh.started_at).getTime();
    if (t >= dayStart) day += secs;
    if (t >= weekStart) week += secs;
    if (t >= monthStart) month += secs;
  });
  return { day, week, month, total, count };
}
function hrs(secs) {
  if (!secs) return '0 د';
  const h = Math.floor(secs / 3600);
  const m = Math.round((secs % 3600) / 60);
  if (!h) return m + ' د';
  return h + ' س' + (m ? ' ' + m + ' د' : '');
}

async function presenceBeat() {
  const me = state.driver;
  if (!me) return;
  const ok = driverOnlineNow();
  const ts = new Date().toISOString();
  const patch = { online: ok, last_seen: ts };
  if (ok) {
    patch.lat = me.lat == null ? null : me.lat;
    patch.lon = me.lon == null ? null : me.lon;
    patch.loc_at = me.loc_at || ts;
  }
  me.online = ok; me.last_seen = ts;
  if (ok) await openShift(me); else closeShift(ts);
  API.patchDriver(me.id, patch).catch(() => {});
}
function startPresence() {
  if (state.presenceTimer) return;
  presenceBeat();
  state.presenceTimer = setInterval(presenceBeat, 25000);
}
function stopPresence(sendOff) {
  if (state.presenceTimer) { clearInterval(state.presenceTimer); state.presenceTimer = null; }
  const me = state.driver;
  if (!me) return;
  const ts = new Date().toISOString();
  closeShift(ts);
  if (sendOff) {
    me.online = false; me.last_seen = ts;
    API.patchDriverKeepalive(me.id, { online: false, last_seen: ts });
  }
}
function wirePresenceEvents() {
  if (state.presenceWired) return;
  state.presenceWired = true;
  window.addEventListener('pagehide', () => { if (state.driver) stopPresence(true); });
  document.addEventListener('visibilitychange', () => {
    if (!state.driver) return;
    if (document.visibilityState === 'hidden') stopPresence(true);
    else { presenceBeat(); startPresence(); }
  });
}

function driverHTML() {
  if (!state.driver) return authHTML();
  const me = state.driver;
  const mine = state.orders.filter((o) => String(o.driver_id) === String(me.id) && o.status !== 'delivered');
  const done = state.orders.filter((o) => String(o.driver_id) === String(me.id) && o.status === 'delivered');
  return `${appbar('الطيار: ' + me.name)}
  <div class="row" style="margin-bottom:10px">
    <span class="muted">${esc(me.phone)}</span>
    <button class="btn btn-ghost btn-sm" id="btn-logout">تسجيل خروج</button>
    <button class="btn btn-ghost btn-sm" id="btn-sound-drv">${Sfx.muted ? '🔇' : '🔔'}</button>
  </div>
  <div class="row" style="margin-bottom:10px">${profileBlock()}</div>
  <div class="card">
    <h2>حالة الاستلام</h2>
    ${driverOnlineNow()
      ? `<div class="notice ok">متاح — الأوردرات بتوصلك أوتوماتيك.</div>`
      : `<div class="error">مش متاح — مش هتوصلك أوردرات دلوقتي.</div>
         <div class="muted" style="font-size:12px;margin-top:6px">عشان تبقى متاح: التطبيق مفتوح والموقع شغال. لو قفلت التطبيق أو قفلت الموقع، بترجع لوحدك «مش متاح».</div>`}
  </div>
  <div class="card">
    <h2>موقعي</h2>
    ${state.geoStatus === 'ok' ? `<p class="muted" style="margin-top:-4px">موقعك بيتاخد من الـGPS لوحده وبيتحدث كل دقيقة تقريبًا — مش محتاج تكتب حاجة.</p>
      <div class="notice ok">موقعك متسجل ✓ ${me.lat != null ? '(' + Number(me.lat).toFixed(4) + ', ' + Number(me.lon).toFixed(4) + ')' : ''}</div>`
    : (state.geoStatus === 'denied' ? `<p class="muted" style="margin-top:-4px">الموقع مقفول للتطبيق. فعّل الموقع من إعدادات الموبايل (الإعدادات ← التطبيقات ← توصيل ← الأذونات ← الموقع ← السماح).</p>
      <div class="error">مش قادرين ناخد موقعك. لحد ما تفتحه، اكتب منطقتك هنا كحل احتياطي:</div>
      <div class="search-wrap"><input id="d-loc" placeholder="مثال: المناخ بورسعيد"><button class="btn btn-soft btn-sm" id="btn-d-loc">حدّد</button></div>
      <div class="muted" id="d-loc-info">${me.lat != null && me.lon != null ? 'موقعك متسجل ✓' : 'موقعك مش متسجل — العملاء هيشوفوا «مكانه مش محدد»'}</div>`
    : state.geoStatus === 'unsupported' ? `<p class="muted" style="margin-top:-4px">الجهاز ده مش بيدعم تحديد الموقع. اكتب منطقتك:</p>
      <div class="search-wrap"><input id="d-loc" placeholder="مثال: المناخ بورسعيد"><button class="btn btn-soft btn-sm" id="btn-d-loc">حدّد</button></div>`
    : `<p class="muted" style="margin-top:-4px">بنجيب موقعك من الـGPS دلوقتي…</p>
      <div class="muted" id="d-loc-info">لو الموبايل طلب إذن الموقع، دوس «سماح» عشان العملاء يشوفوا مكانك.</div>`)}
  </div>
  ${!mine.length ? `<div class="card empty">مفيش أوردرات معاك دلوقتي.</div>` : ''}
  ${mine.map((o) => `
    <div class="order">
      <div class="head">
        <span class="num">${ordNo(o.id)}</span>
        <span class="chip ${STATUS[o.status].cls}">${STATUS[o.status].label}</span>
      </div>
      <div><b>${esc(o.customer_name)}</b> · <span class="muted">${esc(o.customer_phone)}</span></div>
      <div class="row" style="margin-top:10px;margin-bottom:4px">
        ${o.status === 'assigned' ? `<button class="btn btn-primary btn-block" data-pickup="${o.id}">استلمت الأوردر</button>` : ''}
        ${o.status === 'picked' ? `<button class="btn btn-primary btn-block" data-delivered="${o.id}">سلّمت الأوردر</button>` : ''}
      </div>
      ${cardLine(o)}
      ${isDelayed(o) ? `<div class="error">متأخر عن الوقت المتوقع (${etaClock(o)})</div>` : ''}
      ${o.request_text ? `<div class="req"><b>طلب العميل</b>${esc(o.request_text)}</div>` : ''}
      <div class="path">
        <div class="pt"><span class="dot pick"></span><span>الاستلام: ${esc(o.restaurant_name)}</span></div>
        <div class="pt"><span class="dot drop"></span><span>التسليم: ${esc(o.address_text)}</span></div>
      </div>
      <div class="muted" style="font-size:12px">متوقع: ${etaClock(o)} · ${esc(payText(o))}</div>
      ${o.pickup_lat != null && o.drop_lat != null ? `<div class="map" id="drv-map-${o.id}"></div>` : '<div class="muted" style="font-size:12px">الخريطة مش متاحة للأوردر ده (العنوان مكتوب بس).</div>'}
      <div class="map-tools">
        <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="${dirsUrl(o)}">افتح الاتجاهات</a>
        ${state.supportPhone ? `<a class="btn btn-ghost btn-sm" href="tel:${esc(state.supportPhone)}">كلم الدعم</a>` : ''}
        ${o.customer_phone ? `<a class="btn btn-ghost btn-sm" href="tel:${esc(o.customer_phone)}">كلم العميل</a>` : ''}
      </div>
      <div class="muted" style="margin-top:6px">${o.request_text ? 'قيمة الطلب تتأكد من الشركة — ' : 'إجمالي التحصيل: <b>' + money(o.total) + '</b> — '}${esc(payText(o))}</div>
    </div>`).join('')}
  <div class="card">
    <h2>محفظتي</h2>
    <div class="item"><span>محصّل (أوردرات اتسلّمت)</span><b>${money(done.reduce((a, o) => a + (num(o.delivery_fee) || 0), 0))}</b></div>
    <div class="item"><span>مستحق (شغال عليه)</span><b>${money(mine.reduce((a, o) => a + (num(o.delivery_fee) || 0), 0))}</b></div>
    <div class="item"><span>عدد الأوردرات المسلّمة</span><b>${done.length}</b></div>
  </div>
  <div class="card">
    <h2>ساعات عملي</h2>
    ${(() => { const t = shiftTotals(me.id); return `<div class="item"><span>النهاردة</span><b>${hrs(t.day)}</b></div>
      <div class="item"><span>آخر ٧ أيام</span><b>${hrs(t.week)}</b></div>
      <div class="item"><span>الشهر ده</span><b>${hrs(t.month)}</b></div>
      <div class="item"><span>الإجمالي المسجل</span><b>${hrs(t.total)}</b></div>
      <div class="muted" style="font-size:12px;margin-top:6px">الساعات بتتحسب لوحدها طول ما التطبيق مفتوح والموقع شغال، وبتتسجل في تاريخك.</div>`; })()}
  </div>
  <div class="card">
    <h2>تقييمي</h2>
    ${(() => {
      const base = ratingAvg('driver', me.id);
      const pen = penaltyPoints(me.id);
      const eff = effectiveRating(me.id);
      const myPen = (state.penalties || []).filter((p) => String(p.driver_id) === String(me.id)).slice(0, 5);
      return `<div class="item"><span>تقييم العملاء</span><b>${base != null ? '⭐ ' + base : 'لسه مفيش تقييم'}</b></div>
      <div class="item"><span>خصم الرفض</span><b>${pen ? '− ' + (Math.round(pen * 10) / 10) : 'مفيش'}</b></div>
      <div class="item"><span>تقييمك النهائي</span><b>${eff != null ? '⭐ ' + eff : '—'}</b></div>
      <div class="muted" style="font-size:12px;margin-top:6px">كل أوردر بترفضه بيتخصم منه نص نجمة.${myPen.length ? '' : ' ومفيش عليك أي خصم لحد دلوقتي.'}</div>
      ${myPen.length ? myPen.map((p) => `<div class="muted" style="font-size:12px;margin-top:4px">• ${esc(p.reason || 'رفض أوردر')}${p.order_id ? ' — أوردر ' + ordNo(p.order_id) : ''} · ${dateText(p.created_at)}</div>`).join('') : ''}`;
    })()}
  </div>
  ${done.length ? `<div class="card"><h2>اتسلّم معاك</h2>${done.slice(0, 5).map((o) =>
    `<div class="item"><span>${ordNo(o.id)} — ${esc(o.customer_name)}</span><b>${money(o.total)}</b></div>`).join('')}</div>` : ''}
  ${state.supportPhone ? `<div class="note">لو فيه مشكلة في التوصيل أو استلام الأوردر، كلم الدعم: <a href="tel:${esc(state.supportPhone)}" style="color:inherit;font-weight:800">${esc(state.supportPhone)}</a></div>` : ''}`;
}

function roleHTML() {
  return `${appbar('أهلاً بيك')}
  <div class="card">
    <h2>انت مين؟</h2>
    <p class="muted" style="margin-top:-4px">اختار نوع حسابك عشان نكمل.</p>
  </div>
  <button class="place" data-role="customer">
    <span class="icon">🛒</span>
    <span style="flex:1"><b>أنا عميل</b><small>اطلب اللي محتاجه وتابعه</small></span>
    <span class="muted">›</span>
  </button>
  <button class="place" data-role="driver">
    <span class="icon">🛵</span>
    <span style="flex:1"><b>أنا طيار</b><small>استلم الأوردرات وسلّمها</small></span>
    <span class="muted">›</span>
  </button>
  <button class="place" data-role="merchant">
    <span class="icon">🏪</span>
    <span style="flex:1"><b>أنا تاجر</b><small>ابعت شحنات لمحافظات وتابعها</small></span>
    <span class="muted">›</span>
  </button>
  <div class="footer-note">الحساب بيتخزن في قاعدة البيانات وبيظهر في لوحة الشركة.</div>`;
}

function wireRole() {
  document.querySelectorAll('[data-role]').forEach((b) => {
    b.onclick = () => { state.role = b.dataset.role; state.authMode = 'login'; state.authError = ''; render(); };
  });
}

function authHTML() {
  const login = state.authMode === 'login';
  const isDriver = state.role === 'driver';
  const isMerchant = state.role === 'merchant';
  const who = isMerchant ? 'التاجر' : (isDriver ? 'الطيار' : 'العميل');
  return `${appbar('تطبيق ' + who)}
  <div class="driver-chips" style="margin-bottom:12px">
    <button data-auth="login" class="${login ? 'on' : ''}">دخول</button>
    <button data-auth="signup" class="${login ? '' : 'on'}">إنشاء حساب ${who}</button>
  </div>
  ${state.authError ? `<div class="error">${esc(state.authError)}</div>` : ''}
  <div class="card">
    <h2>${login ? 'دخول ' + who : 'حساب ' + who + ' جديد'}</h2>
    ${login ? '' : `<div class="field"><label>الاسم</label><input id="a-name" placeholder="اسمك"></div>`}
    ${(!login && isDriver && state.companies.length) ? `<div class="field"><label>الشركة</label>
      <select id="a-company">${state.companies.filter((c) => c.gov !== 'كل المحافظات').map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
    </div>` : ''}
    <div class="field"><label>الموبايل</label><input id="a-phone" inputmode="tel" placeholder="01xxxxxxxxx"></div>
    <div class="field"><label>الباسوورد</label><input id="a-pass" type="password" placeholder="********"></div>
    <button class="btn btn-primary btn-block" id="btn-auth">${login ? 'دخول' : 'إنشاء الحساب'}</button>
  </div>
  ${state.appMode === 'app' ? `<button class="btn btn-ghost btn-block" id="btn-back-role">رجوع</button>` : ''}
  <div class="footer-note">الحساب بيتخزن في قاعدة البيانات وبيظهر في لوحة الشركة.</div>`;
}

function persistAccount(a) {
  try { localStorage.setItem('tawseel.account', JSON.stringify(a)); } catch (e) {}
}
function restoreAccount() {
  try {
    const raw = localStorage.getItem('tawseel.account');
    if (!raw) return null;
    const a = JSON.parse(raw);
    return a && a.id && a.role ? a : null;
  } catch (e) { return null; }
}

function wireAuth() {
  document.querySelectorAll('[data-auth]').forEach((b) => {
    b.onclick = () => { state.authMode = b.dataset.auth; state.authError = ''; render(); };
  });
  const back = $('#btn-back-role');
  if (back) back.onclick = () => { state.role = null; state.authError = ''; render(); };
  const btn = $('#btn-auth');
  if (!btn) return;
  btn.onclick = async () => {
    const phone = ($('#a-phone').value || '').trim();
    const pass = ($('#a-pass').value || '').trim();
    const nameEl = $('#a-name');
    const name = nameEl ? (nameEl.value || '').trim() : '';
    const isDriver = state.role === 'driver';
    const isMerchant = state.role === 'merchant';
    if (!phone || !pass || (state.authMode === 'signup' && !name)) { state.authError = 'كمّل البيانات كلها الأول.'; render(); return; }
    btn.disabled = true;
    try {
      const api = isDriver
        ? { find: API.findDriverByPhone.bind(API), create: API.createDriver.bind(API) }
        : (isMerchant
          ? { find: API.findMerchantByPhone.bind(API), create: API.createMerchant.bind(API) }
          : { find: API.findCustomerByPhone.bind(API), create: API.createCustomer.bind(API) });
      let rec;
      if (state.authMode === 'signup') {
        const existing = await api.find(phone);
        if (existing) { state.authError = 'الرقم ده مسجل قبل كده — ادخل بيه.'; state.authMode = 'login'; render(); return; }
        const cEl = document.getElementById('a-company');
        const extra = (isDriver && cEl) ? { company_id: Number(cEl.value) } : {};
        rec = await api.create(Object.assign({ name: name, phone: phone, password: pass }, extra));
      } else {
        rec = await api.find(phone);
        if (!rec || rec.password !== pass) { state.authError = 'الرقم أو الباسوورد غلط.'; btn.disabled = false; render(); return; }
      }
      const account = { role: state.role, id: rec.id, name: rec.name, phone: rec.phone };
      state.account = account;
      persistAccount(account);
      state.authError = '';
      if (isMerchant) { state.route = 'merchant'; }
      else if (isDriver) { state.driver = rec; persistDriver(rec); state.route = 'driver'; }
      else {
        state.route = 'customer';
        state.view = 'home';
        state.draft.name = rec.name || '';
        state.draft.phone = rec.phone || '';
      }
      await refreshNow();
    } catch (e) {
      state.authError = 'حصلت مشكلة، جرّب تاني.';
      btn.disabled = false;
      render();
    }
  };
}

function branchesHTML() {
  return `<div class="card">
    <h2>فروعنا</h2>
    <div class="item"><span>${esc(CONFIG.branch.name)}</span><b>${esc(CONFIG.branch.hours)}</b></div>
    <div class="muted" style="font-size:12px">${esc(CONFIG.branch.address)}</div>
    <div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap">
      ${state.supportPhone ? `<a class="btn btn-ghost btn-sm" href="tel:${esc(state.supportPhone)}">اتصل بالفرع</a>` : ''}
      <a class="btn btn-ghost btn-sm" target="_blank" rel="noopener" href="${esc(CONFIG.branch.mapUrl)}">افتح على الخريطة</a>
    </div>
  </div>`;
}

function myOrdersHTML() {
  if (!state.account || state.account.role !== 'customer') return '';
  const mine = state.orders.filter((o) => String(o.customer_id) === String(state.account.id));
  return `<div class="card">
    <div class="row"><h2>أوردراتي</h2>
      <button class="btn btn-ghost btn-sm" id="btn-logout-c">تسجيل خروج</button></div>
    ${mine.length ? mine.slice(0, 5).map((o) => `
      <div class="item">
        <span>${ordNo(o.id)} · <span class="chip ${STATUS[o.status].cls}">${STATUS[o.status].label}</span></span>
        <button class="btn btn-ghost btn-sm" data-track="${o.id}">تابع</button>
      </div>`).join('') : `<p class="muted" style="margin:0">مفيش أوردرات لسه — ابدأ أوردرك من تحت.</p>`}
  </div>`;
}

function persistDriver(d) {
  try { localStorage.setItem('tawseel.driver', JSON.stringify({ id: d.id, name: d.name, phone: d.phone })); } catch (e) {}
}
function restoreDriver() {
  try {
    const raw = localStorage.getItem('tawseel.driver');
    if (!raw) return null;
    const d = JSON.parse(raw);
    return d && d.id ? d : null;
  } catch (e) { return null; }
}

function wire() {
  document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { state.view = b.dataset.go; state.error = ''; render(); }; });
  document.querySelectorAll('[data-place]').forEach((b) => { b.onclick = () => { state.restaurantId = b.dataset.place; state.view = 'place'; render(); }; });
  document.querySelectorAll('[data-inc]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.inc, rid = k.split(':')[0];
      const other = Object.keys(state.cart).find((x) => x.split(':')[0] !== rid);
      if (other) state.cart = {};
      state.cart[k] = (state.cart[k] || 0) + 1;
      render();
    };
  });
  document.querySelectorAll('[data-dec]').forEach((b) => {
    b.onclick = () => {
      const k = b.dataset.dec;
      state.cart[k] = Math.max(0, (state.cart[k] || 0) - 1);
      if (!state.cart[k]) delete state.cart[k];
      render();
    };
  });

  if (state.route === 'customer') {
    const lc = $('#btn-logout-c');
    if (lc) lc.onclick = () => {
      state.account = null; state.role = null;
      try { localStorage.removeItem('tawseel.account'); } catch (e) {}
      render();
    };
    document.querySelectorAll('[data-saved]').forEach((b) => {
      b.onclick = () => {
        const list = savedAddresses();
        const a = list[Number(b.dataset.saved)];
        if (!a) return;
        state.draft.address = a.address_text;
        state.draft.lat = a.drop_lat;
        state.draft.lng = a.drop_lng;
        render();
      };
    });
    const cpBtn = document.getElementById('btn-coupon');
    if (cpBtn) cpBtn.onclick = () => {
      const el = document.getElementById('cp-code');
      const code = el ? el.value.trim().toUpperCase() : '';
      if (CONFIG.coupons[code]) { state.coupon = { code: code, pct: CONFIG.coupons[code] }; }
      else { state.coupon = null; state.error = 'الكوبون مش صحيح.'; }
      render();
    };
    document.querySelectorAll('[data-rate]').forEach((b) => {
      b.onclick = async () => {
        const [type, id, stars, key] = b.dataset.rate.split(':');
        b.disabled = true;
        try {
          const o = state.placedOrder || {};
          await API.createRating({ order_id: o.id || null, target_type: type, target_id: Number(id) || null, stars: Number(stars), comment: null });
          state.rateDone[key] = true;
          state.ratings = await API.listRatings();
      state.shifts = await API.listShifts();
          render();
        } catch (e) { b.disabled = false; }
      };
    });
    const cmpBtn = document.getElementById('btn-cmp');
    if (cmpBtn) cmpBtn.onclick = async () => {
      const body = (document.getElementById('cmp-body').value || '').trim();
      if (!body) return;
      cmpBtn.disabled = true;
      try {
        const o = state.placedOrder || {};
        const kindEl = document.getElementById('cmp-kind');
        const amountEl = document.getElementById('cmp-amount');
        const c = await API.createComplaint({
          order_id: o.id || null,
          customer_name: (state.account && state.account.name) || o.customer_name || null,
          customer_phone: (state.account && state.account.phone) || o.customer_phone || null,
          body: body, status: 'open',
          kind: kindEl ? kindEl.value : 'complaint',
          amount: amountEl && amountEl.value.trim() ? Number(amountEl.value) : null
        });
        state.complaintSent = c ? c.id : null;
        state.complaints = await API.listComplaints();
        render();
      } catch (e) { cmpBtn.disabled = false; }
    };
    if (state.view === 'track' && state.placedOrder) {
      const t = state.placedOrder;
      const dm = driverById(t.driver_id);
      const node = document.getElementById('track-map');
      if (node && dm && dm.lat != null && t.drop_lat != null) {
        const map = mountMap(node, [t.drop_lat, t.drop_lng], 13);
        L.marker([t.drop_lat, t.drop_lng], { icon: pin('#1F8A5B') }).addTo(map).bindPopup('عنوان التسليم');
        L.marker([dm.lat, dm.lon], { icon: pin('#0F766E') }).addTo(map).bindPopup('الطيار: ' + (dm.name || ''));
        L.polyline([[dm.lat, dm.lon], [t.drop_lat, t.drop_lng]], { color: CONFIG.brandColor, weight: 4, opacity: 0.7, dashArray: '8 6' }).addTo(map);
        map.fitBounds([[t.drop_lat, t.drop_lng], [dm.lat, dm.lon]], { padding: [30, 30] });
      }
      if (state.etaTimer) { clearInterval(state.etaTimer); }
      state.etaTimer = setInterval(() => {
        if (state.route === 'customer' && state.view === 'track') refreshNow();
        else { clearInterval(state.etaTimer); state.etaTimer = null; }
      }, 60000);
    } else if (state.etaTimer) { clearInterval(state.etaTimer); state.etaTimer = null; }
    document.querySelectorAll('[data-track]').forEach((b) => {
      b.onclick = () => {
        const o = state.orders.find((x) => String(x.id) === String(b.dataset.track));
        if (o) { state.placedOrder = o; state.view = 'track'; render(); }
      };
    });
    document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => { state.mode = b.dataset.mode; state.error = ''; if (b.dataset.mode === 'stores') state.view = 'stores'; else if (state.view === 'stores') state.view = 'home'; render(); }; });
    wireStore();
    wireProfile();
    const pathStore = document.getElementById('btn-path-store');
    if (pathStore) pathStore.onclick = () => { state.view = 'stores'; state.mode = 'stores'; render(); window.scrollTo(0, 0); };
    const pathCourier = document.getElementById('btn-path-courier');
    if (pathCourier) pathCourier.onclick = () => { state.view = 'courier'; state.mode = 'custom'; state.error = ''; render(); window.scrollTo(0, 0); };
    const courierBack = document.getElementById('btn-courier-back');
    if (courierBack) courierBack.onclick = () => { state.view = 'home'; render(); window.scrollTo(0, 0); };
    const openStores = document.getElementById('btn-open-stores');
    if (openStores) openStores.onclick = () => { state.view = 'stores'; render(); };
    const t = $('#btn-track');
    if (t) t.onclick = () => { state.view = 'track'; render(); };
    if (state.view === 'checkout' || (state.view === 'home' && state.mode === 'custom') || state.view === 'courier') wireCheckout();
    if (state.view === 'home' && state.mode === 'gov') {
      const sel = document.getElementById('g-gov');
      if (sel) sel.onchange = () => { state.draft.gov = sel.value; render(); };
      const bindT = (id, key) => { const el = document.getElementById(id); if (el) el.oninput = () => { state.draft[key] = el.value; }; };
      bindT('g-rname', 'rname'); bindT('g-rphone', 'rphone');
      bindT('g-raddr', 'raddr'); bindT('g-parcel', 'parcel'); bindT('g-notes', 'notes');
      const bg = document.getElementById('btn-gov');
      if (bg) bg.onclick = () => submitGov();
    }
  }
  if (state.route === 'dash') wireDash();
  if (state.route === 'driver') { if (state.driver) wireDriver(); else wireAuth(); }
  if (state.route === 'merchant') { if (state.account && state.account.role === 'merchant') wireMerchant(); else wireAuth(); }
}

/* ---------- صفحة العميل ---------- */
function wireCheckout() {
  const bind = (id, key) => { const el = $('#' + id); if (el) el.oninput = () => { state.draft[key] = el.value; updateFee(); }; };
  bind('f-name', 'name'); bind('f-phone', 'phone'); bind('f-address', 'address'); bind('f-notes', 'notes');
  bind('f-request', 'request'); bind('f-shop', 'shop');

  const node = $('#map-pick');
  if (node) {
    const start = state.draft.lat != null ? [state.draft.lat, state.draft.lng] : CONFIG.center;
    const map = mountMap(node, start, state.mapZoom || 14);
    let marker = null;
    const setPoint = (lat, lng, zoom) => {
      state.draft.lat = lat; state.draft.lng = lng;
      if (marker) marker.setLatLng([lat, lng]);
      else marker = L.marker([lat, lng], { icon: pin(CONFIG.brandColor), draggable: true }).addTo(map);
      marker.on('dragend', () => { const p = marker.getLatLng(); state.draft.lat = p.lat; state.draft.lng = p.lng; updateFee(); });
      if (zoom) map.setView([lat, lng], zoom);
      updateFee();
    };
    if (state.draft.lat != null) setPoint(state.draft.lat, state.draft.lng);
    map.on('click', (e) => setPoint(e.latlng.lat, e.latlng.lng));
    map.on('zoomend', () => { state.mapZoom = map.getZoom(); });
    state.setPoint = setPoint;

    const geo = $('#btn-geo');
    if (geo) geo.onclick = () => {
      if (!navigator.geolocation) { alert('جهازك مش بيدعم تحديد الموقع'); return; }
      geo.textContent = '… جاري التحديد';
      navigator.geolocation.getCurrentPosition(
        (pos) => { geo.textContent = '📍 موقعي الحالي'; setPoint(pos.coords.latitude, pos.coords.longitude, 16); },
        () => { geo.textContent = '📍 موقعي الحالي'; alert('مقدرناش نجيب موقعك، دوس على الخريطة.'); },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    };

    const sBtn = $('#btn-search');
    const sInp = $('#f-search');
    if (sBtn && sInp) sBtn.onclick = async () => {
      const q = sInp.value.trim();
      if (!q) return;
      sBtn.textContent = '…';
      try {
        const res = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=eg&q=' + encodeURIComponent(q));
        const arr = await res.json();
        if (arr && arr[0]) {
          setPoint(Number(arr[0].lat), Number(arr[0].lon), 15);
          if (!state.draft.address.trim()) { state.draft.address = arr[0].display_name.split(',').slice(0, 3).join('، '); const a = $('#f-address'); if (a) a.value = state.draft.address; }
        } else { alert('مفيش نتايج للعنوان ده. دوس على الخريطة.'); }
      } catch (e) { alert('البحث مش شغال دلوقتي، دوس على الخريطة.'); }
      sBtn.textContent = 'ابحث';
      updateFee();
    };
  }

  const btn = $('#btn-confirm');
  if (btn) btn.onclick = placeOrder;
  updateFee();
}

function updateFee() {
  const custom = state.mode === 'custom';
  const p = state.draft.lat != null ? { lat: state.draft.lat, lng: state.draft.lng } : null;
  const f = feeFor(p);
  const baseTotal = custom ? (f.fee || 0) : itemsTotal() + (f.fee || 0);
  const disc = state.coupon ? Math.round(baseTotal * state.coupon.pct / 100) : 0;
  const total = baseTotal - disc;
  const cpLine = $('#cp-line');
  if (cpLine) cpLine.textContent = state.coupon ? '-' + disc + ' ج.م (' + state.coupon.code + ')' : '—';
  const fl = $('#fee-label'), fv = $('#fee-val'), tv = $('#total-val'), un = $('#unavail'), gi = $('#geo-info'), btn = $('#btn-confirm');
  if (fl) fl.textContent = (custom ? 'سعر التوصيل' : 'التوصيل') + (f.zone ? ' — ' + f.zone.name : (f.reason === 'base' ? ' — سعر أساسي' : ''));
  if (fv) fv.textContent = f.fee == null ? '—' : money(f.fee);
  if (tv) tv.textContent = money(total);
  if (un) un.style.display = (f.reason === 'unavailable' && p) ? 'block' : 'none';
  if (gi) gi.textContent = p ? 'تم تحديد الموقع' : 'لسه محددتش الموقع';
  const reqOk = !custom || state.draft.request.trim().length > 0;
  const ok = !state.busy && reqOk && state.draft.name.trim() && state.draft.phone.trim() && state.draft.address.trim() && p && f.fee != null;
  if (btn) {
    btn.disabled = !ok;
    btn.textContent = state.busy ? 'جاري الإرسال…' : (custom ? 'أرسل الطلب' : 'تأكيد الأوردر — ' + money(total));
  }
  renderDriverPicker();
}

/* ---------- اختيار الطيار من ناحية العميل ---------- */
function kmBetween(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function driverBusy(d) {
  return state.orders.some((o) => String(o.driver_id) === String(d.id) && (o.status === 'assigned' || o.status === 'picked'));
}
function distText(km) {
  if (km == null) return 'مكانه مش محدد';
  if (km < 1) return Math.max(50, Math.round(km * 1000 / 50) * 50) + ' متر';
  return km.toFixed(1) + ' كم';
}
function renderDriverPicker() {
  const box = document.getElementById('driver-picker');
  if (!box) return;
  if (state.draft.lat == null) {
    box.innerHTML = `<div class="card"><h2>اختار الطيار</h2>
      <p class="muted" style="margin:0">حدد مكان التسليم الأول عشان تشوف الطيارين ومسافتهم منك.</p></div>`;
    return;
  }
  const govNow = state.draft.gov || '';
  const companyServes = (d) => {
    if (!d.company_id) return true;
    const c = state.companies.find((x) => String(x.id) === String(d.company_id));
    if (!c) return true;
    if (!c.gov || c.gov === 'كل المحافظات') return true;
    return govNow ? c.gov === govNow : true;
  };
  const rows = state.drivers.filter((d) => (d.kind || 'driver') !== 'courier')
    .filter(companyServes)
    .map((d) => {
    const busy = driverBusy(d);
    const dist = d.lat != null && d.lon != null ? kmBetween(state.draft.lat, state.draft.lng, d.lat, d.lon) : null;
    return { d, busy, dist };
  }).sort((a, b) => ((a.dist == null ? 1 : 0) - (b.dist == null ? 1 : 0)) || ((a.dist == null ? 0 : a.dist) - (b.dist == null ? 0 : b.dist)) || (a.busy - b.busy));
  const anyFree = rows.some((r) => !r.busy);
  box.innerHTML = `<div class="card">
    <h2>اختار الطيار</h2>
    <p class="muted" style="margin-top:-4px">الأقرب الأول. الطيار المشغول مش هينفع تختاره.</p>
    ${rows.length && !anyFree ? `<div class="notice">كل الطيارين مشغولين — الشركة هتختارلك أول طيار فاضي.</div>` : ''}
    ${!rows.length ? `<div class="notice">مفيش طيارين مسجلين — الشركة هتختارلك أول طيار فاضي.</div>` : ''}
    ${rows.length ? rows.map(({ d, busy, dist }) => {
      const chosen = state.chosenDriver && String(state.chosenDriver.id) === String(d.id);
      return `<div class="item driver-row${busy ? ' off' : ''}${chosen ? ' sel' : ''}">
        <div><b>${esc(d.name)}</b><div class="muted" style="font-size:12px">${distText(dist)}</div></div>
        <div class="row" style="gap:8px;align-items:center">
          <span class="chip ${busy ? 'picked' : 'new'}">${busy ? 'مشغول' : 'متاح'}</span>
          ${chosen ? '<span class="chip assigned">مختار ✓</span>' : `<button class="btn btn-soft btn-sm" data-pick-driver="${d.id}" ${busy ? 'disabled' : ''}>اختار</button>`}
        </div>
      </div>`;
    }).join('') : '<p class="muted" style="margin:0">مفيش طيارين مسجلين لسه.</p>'}
    ${state.chosenDriver ? `<button class="btn btn-ghost btn-sm btn-block" id="btn-clear-driver" style="margin-top:8px">شيل الاختيار — الشركة تختار</button>` : ''}
  </div>`;
  box.querySelectorAll('[data-pick-driver]').forEach((b) => {
    b.onclick = () => {
      const d = state.drivers.find((x) => String(x.id) === String(b.dataset.pickDriver));
      if (!d || driverBusy(d)) return;
      state.chosenDriver = { id: d.id, name: d.name };
      render();
    };
  });
  const cl = document.getElementById('btn-clear-driver');
  if (cl) cl.onclick = () => { state.chosenDriver = null; render(); };
}

async function placeOrder() {
  if (state.busy) return;
  const custom = state.mode === 'custom';
  const lines = custom ? [] : cartLines();
  if (!custom && !lines.length) return;
  if (custom && !state.draft.request.trim()) return;
  const f = feeFor({ lat: state.draft.lat, lng: state.draft.lng });
  if (f.fee == null) return;
  const place = custom
    ? { id: 'custom', name: (state.draft.shop.trim() || CONFIG.pickupDefault.label), pickup: CONFIG.pickupDefault }
    : lines[0].place;
  state.busy = true; state.error = '';
  updateFee();
  const payload = {
    customer_id: state.account && state.account.role === 'customer' ? state.account.id : null,
    customer_name: state.draft.name.trim(),
    customer_phone: state.draft.phone.trim(),
    address_text: state.draft.address.trim(),
    notes: state.draft.notes.trim() || null,
    restaurant_id: place.id,
    restaurant_name: place.name,
    pickup_lat: place.pickup.lat,
    pickup_lng: place.pickup.lng,
    drop_lat: state.draft.lat,
    drop_lng: state.draft.lng,
    items: custom ? [] : lines.map((l) => ({ name: l.item.name, qty: l.qty, price: l.item.price })),
    items_total: custom ? 0 : itemsTotal(),
    delivery_fee: f.fee,
    zone_name: f.zone ? f.zone.name : null,
    coupon_code: state.coupon ? state.coupon.code : null,
    discount: state.coupon ? Math.round(((custom ? 0 : itemsTotal()) + f.fee) * state.coupon.pct / 100) : 0,
    total: (custom ? 0 : itemsTotal()) + f.fee - (state.coupon ? Math.round(((custom ? 0 : itemsTotal()) + f.fee) * state.coupon.pct / 100) : 0),
    request_text: custom ? state.draft.request.trim() : null,
    shop_name: custom ? (state.draft.shop.trim() || null) : null,
    payment_method: 'cod',
    eta_min: CONFIG.etaMin,
    eta_max: CONFIG.etaMax,
    driver_id: state.chosenDriver ? state.chosenDriver.id : null,
    company_id: (() => { const d = state.chosenDriver ? driverById(state.chosenDriver.id) : null; return d ? (d.company_id || null) : null; })(),
    driver_name: state.chosenDriver ? state.chosenDriver.name : null,
    customer_picked: !!state.chosenDriver,
    status: state.chosenDriver ? 'assigned' : 'waiting'
  };
  try {
    const created = await API.createOrder(payload);
    state.placedOrder = created;
    state.chosenDriver = null;
    state.cart = {};
    state.draft = { name: '', phone: '', address: '', notes: '', lat: null, lng: null, request: '', shop: '' };
    state.busy = false;
    state.view = 'done';
    state.orders = await API.listOrders();
    state.signature = signatureOf(state.orders);
    render();
  } catch (e) {
    state.busy = false;
    state.error = 'الأوردر مروحش. جرّب تاني.';
    render();
  }
}

/* ---------- لوحة التوزيع ---------- */
function wireDash() {
  document.querySelectorAll('[data-dashtab]').forEach((b) => { b.onclick = () => { state.dashTab = b.dataset.dashtab; render(); }; });
  const ovMap = document.getElementById('drv-overview-map');
  if (ovMap) {
    const pts = myDrivers().filter((d) => d.lat != null && d.lon != null);
    const sig = JSON.stringify(pts.map((d) => [d.id, d.lat, d.lon]));
    if (pts.length && state.drvMapSig !== sig) {
      state.drvMapSig = sig;
      const center = [pts[0].lat, pts[0].lon];
      const map = mountMap(ovMap, center, 13);
      const bounds = [];
      pts.forEach((d) => {
        const open = state.orders.filter((o) => String(o.driver_id) === String(d.id) && (o.status === 'assigned' || o.status === 'picked'));
        const label = esc(d.name) + (open.length ? ' — مشغول ' + ordNo(open[0].id) : ' — متاح');
        L.marker([d.lat, d.lon], { icon: pin(open.length ? '#D97706' : '#0F766E') }).addTo(map).bindPopup(label);
        bounds.push([d.lat, d.lon]);
      });
      if (bounds.length > 1) map.fitBounds(bounds, { padding: [30, 30] });
    }
  }
  const cout = document.getElementById('btn-company-out');
  if (cout) cout.onclick = () => { state.companyId = null; state.dashTab = 'orders'; try { sessionStorage.removeItem('tawseel.company'); } catch (e) {} state.locked = true; render(); };
  const coAdd = document.getElementById('btn-co-add');
  if (coAdd) coAdd.onclick = async () => {
    const errBox = document.getElementById('co-err');
    const fail = (m) => { if (errBox) { errBox.textContent = m; errBox.style.display = 'block'; } };
    const name = ((document.getElementById('co-name') || {}).value || '').trim();
    const gov = (document.getElementById('co-gov') || {}).value || '';
    const phone = ((document.getElementById('co-phone') || {}).value || '').trim();
    const commission = num((document.getElementById('co-commission') || {}).value);
    const pass = (((document.getElementById('co-pass') || {}).value || '').trim()) || '1234';
    if (name.length < 3) return fail('اكتب اسم الشركة.');
    if (!/^01[0-9]{9}$/.test(phone)) return fail('رقم موبايل الشركة مش مظبوط.');
    coAdd.disabled = true;
    try {
      await API.createCompany({ name, gov, phone, commission_per_order: commission, password: pass });
      await refreshNow();
    } catch (e) { coAdd.disabled = false; fail('الشركة مروحتش، جرّب تاني.'); }
  };
  document.querySelectorAll('[data-co-save]').forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.coSave;
      const cEl = document.querySelector('[data-co-commission="' + id + '"]');
      const pEl = document.querySelector('[data-co-pass="' + id + '"]');
      b.disabled = true;
      try {
        await API.patchCompany(id, { commission_per_order: num(cEl && cEl.value), password: ((pEl && pEl.value) || '').trim() || '1234' });
        await refreshNow();
      } catch (e) { b.disabled = false; }
    };
  });
  const snd = document.getElementById('btn-sound');
  if (snd) snd.onclick = () => { Sfx.muted = !Sfx.muted; render(); };
  const tst = document.getElementById('btn-test-sound');
  if (tst) tst.onclick = () => { Sfx.unlock(); Sfx.honk(); };
  document.querySelectorAll('[data-cancel-open]').forEach((b) => {
    b.onclick = () => { state.cancelFor = b.dataset.cancelOpen; render(); };
  });
  document.querySelectorAll('[data-cancel-abort]').forEach((b) => {
    b.onclick = () => { state.cancelFor = null; render(); };
  });
  document.querySelectorAll('[data-cancel-confirm]').forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.cancelConfirm;
      const rs = document.getElementById('cx-reason');
      const nt = document.getElementById('cx-note');
      const reason = rs ? rs.value : 'حاجة تانية';
      const note = nt ? (nt.value || '').trim() : '';
      b.disabled = true;
      try {
        await API.patchOrder(id, { status: 'canceled', canceled_at: new Date().toISOString(), cancel_reason: reason, cancel_note: note || null });
        state.cancelFor = null;
        await refreshNow();
      } catch (e) { b.disabled = false; }
    };
  });
  const lq = document.getElementById('btn-log-q');
  if (lq) lq.onclick = () => { const el = document.getElementById('log-q'); state.logQ = el ? el.value.trim() : ''; render(); };
  const lf = document.getElementById('log-from');
  if (lf) lf.onchange = () => { state.logFrom = lf.value; render(); };
  const lt = document.getElementById('log-to');
  if (lt) lt.onchange = () => { state.logTo = lt.value; render(); };
  const lc = document.getElementById('btn-log-clear');
  if (lc) lc.onclick = () => { state.logQ = ''; state.logFrom = ''; state.logTo = ''; render(); };
  document.querySelectorAll('[data-cmp-done]').forEach((b) => {
    b.onclick = async () => {
      b.disabled = true;
      try { await API.patchComplaint(b.dataset.cmpDone, { status: 'resolved' }); await refreshNow(); } catch (e) { b.disabled = false; }
    };
  });
  document.querySelectorAll('[data-cmp-refund]').forEach((b) => {
    b.onclick = async () => {
      b.disabled = true;
      try { await API.patchComplaint(b.dataset.cmpRefund, { status: 'resolved', resolved_note: 'تم الاسترداد / التعويض' }); await refreshNow(); } catch (e) { b.disabled = false; }
    };
  });
  document.querySelectorAll('[data-courier-assign]').forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.courierAssign;
      const sel = document.querySelector('[data-courier-select="' + id + '"]');
      const did = sel && sel.value;
      if (!did) return;
      const d = state.drivers.find((x) => String(x.id) === String(did));
      b.disabled = true;
      try { await API.patchOrder(id, { driver_id: String(did), driver_name: d ? d.name : null, status: 'assigned', assigned_at: new Date().toISOString(), company_id: d ? (d.company_id || null) : null }); await refreshNow(); } catch (e) { b.disabled = false; }
    };
  });
  document.querySelectorAll('[data-gov-pick]').forEach((b) => {
    b.onclick = async () => { b.disabled = true; try { await API.patchOrder(b.dataset.govPick, { status: 'picked', picked_at: new Date().toISOString() }); await refreshNow(); } catch (e) { b.disabled = false; } };
  });
  document.querySelectorAll('[data-gov-done]').forEach((b) => {
    b.onclick = async () => { b.disabled = true; try { await API.patchOrder(b.dataset.govDone, { status: 'delivered', delivered_at: new Date().toISOString() }); await refreshNow(); } catch (e) { b.disabled = false; } };
  });
  const en = document.getElementById('btn-enable-notif');
  if (en) en.onclick = async () => {
    try {
      if (!('Notification' in window)) { en.textContent = 'المتصفح مش بيدعم الإشعارات'; return; }
      const p = await Notification.requestPermission();
      en.textContent = p === 'granted' ? 'إشعارات المتصفح شغالة ✓' : 'المتصفح رفض الإشعارات';
    } catch (e) { en.textContent = 'مش متاح هنا'; }
  };

  document.querySelectorAll('[data-map]').forEach((b) => {
    b.onclick = () => {
      state.openMap = state.openMap || {};
      const id = b.dataset.map;
      state.openMap[id] = !state.openMap[id];
      render();
    };
  });
  Object.keys(state.openMap || {}).forEach((id) => {
    if (!state.openMap[id]) return;
    const o = state.orders.find((x) => String(x.id) === String(id));
    const node = $('#dash-map-' + id);
    if (!o || !node || o.pickup_lat == null || o.drop_lat == null) return;
    const map = mountMap(node, [o.pickup_lat, o.pickup_lng], 13);
    L.marker([o.pickup_lat, o.pickup_lng], { icon: pin('#D97706') }).addTo(map).bindPopup('الاستلام: ' + o.restaurant_name);
    L.marker([o.drop_lat, o.drop_lng], { icon: pin('#1F8A5B') }).addTo(map).bindPopup('التسليم: ' + o.customer_name);
    map.fitBounds([[o.pickup_lat, o.pickup_lng], [o.drop_lat, o.drop_lng]], { padding: [30, 30] });
  });

  document.querySelectorAll('[data-assign]').forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.assign;
      const sel = document.querySelector('[data-driver-select="' + id + '"]');
      const did = sel && sel.value;
      if (!did) { alert('اختار طيار الأول'); return; }
      const d = state.drivers.find((x) => String(x.id) === String(did));
      b.disabled = true;
      try {
        await API.patchOrder(id, { driver_id: String(d.id), driver_name: d.name, status: 'assigned' });
        await refreshNow();
      } catch (e) { alert('التعيين مروحش، جرّب تاني.'); b.disabled = false; }
    };
  });

  document.querySelectorAll('[data-reassign]').forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.reassign;
      b.disabled = true;
      try { await API.patchOrder(id, { driver_id: null, driver_name: null, status: 'new' }); await refreshNow(); }
      catch (e) { b.disabled = false; }
    };
  });

  document.querySelectorAll('[data-zsave]').forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.zsave;
      const name = document.querySelector('[data-zname="' + id + '"]').value.trim();
      const price = document.querySelector('[data-zprice="' + id + '"]').value.trim();
      const radius = document.querySelector('[data-zradius="' + id + '"]').value.trim();
      b.disabled = true;
      try {
        await API.patchZone(id, { name: name, price: num(price), radius_m: Math.round(num(radius)) || 1500 });
        state.zones = await API.listZones();
        render();
      } catch (e) { alert('الحفظ مروحش'); b.disabled = false; }
    };
  });

  document.querySelectorAll('[data-zdel]').forEach((b) => {
    b.onclick = async () => {
      if (!confirm('تحذف المنطقة دي؟')) return;
      b.disabled = true;
      try { await API.deleteZone(b.dataset.zdel); state.zones = await API.listZones(); render(); }
      catch (e) { b.disabled = false; }
    };
  });

  const zmap = $('#map-zone');
  if (zmap) {
    const map = mountMap(zmap, state.newZonePick ? [state.newZonePick.lat, state.newZonePick.lng] : CONFIG.center, 12);
    let marker = null;
    if (state.newZonePick) marker = L.marker([state.newZonePick.lat, state.newZonePick.lng], { icon: pin('#D97706') }).addTo(map);
    map.on('click', (e) => {
      state.newZonePick = { lat: e.latlng.lat, lng: e.latlng.lng };
      if (marker) marker.setLatLng(e.latlng); else marker = L.marker(e.latlng, { icon: pin('#D97706') }).addTo(map);
      const info = $('#nz-info'); if (info) info.textContent = 'تم تحديد مركز المنطقة';
    });
  }

  const addZone = $('#btn-addzone');
  if (addZone) addZone.onclick = async () => {
    const name = $('#nz-name').value.trim();
    const price = $('#nz-price').value.trim();
    const radius = $('#nz-radius').value.trim();
    if (!name) { alert('اكتب اسم المنطقة'); return; }
    if (!state.newZonePick) { alert('دوس على الخريطة عند مركز المنطقة'); return; }
    addZone.disabled = true;
    try {
      await API.createZone({ name: name, price: num(price), lat: state.newZonePick.lat, lng: state.newZonePick.lng, radius_m: Math.round(num(radius)) || 1500 });
      state.newZonePick = null;
      state.zones = await API.listZones();
      render();
    } catch (e) { alert('المنطقة مضافتش'); addZone.disabled = false; }
  };

  const sSup = $('#btn-save-support');
  if (sSup) sSup.onclick = async () => {
    const v = $('#s-support').value.trim();
    sSup.disabled = true;
    try { await API.setSetting('support_phone', v); state.supportPhone = v; sSup.textContent = 'تم الحفظ ✓'; setTimeout(() => { sSup.textContent = 'حفظ رقم الدعم'; sSup.disabled = false; }, 1500); }
    catch (e) { alert('الحفظ مروحش'); sSup.disabled = false; }
  };
  const sBase = $('#btn-save-base');
  if (sBase) sBase.onclick = async () => {
    const v = $('#s-base').value.trim();
    sBase.disabled = true;
    try { await API.setSetting('base_fee', v); state.baseFee = v; sBase.textContent = 'تم الحفظ ✓'; setTimeout(() => { sBase.textContent = 'حفظ السعر الأساسي'; sBase.disabled = false; }, 1500); }
    catch (e) { alert('الحفظ مروحش'); sBase.disabled = false; }
  };
}

/* ---------- شاشة الطيار ---------- */
function wireDriver() {
  wireProfile();
  const sd = document.getElementById('btn-sound-drv');
  if (sd) sd.onclick = () => { Sfx.muted = !Sfx.muted; render(); };
  const lo = $('#btn-logout');
  if (lo) lo.onclick = () => {
    stopPresence(true);
    state.driver = null;
    state.account = null;
    state.role = null;
    try { localStorage.removeItem('tawseel.driver'); localStorage.removeItem('tawseel.account'); } catch (e) {}
    render();
  };
  const me = state.driver;
  if (!me) return;
  const dl = document.getElementById('btn-d-loc');
  if (dl) dl.onclick = async () => {
    const q = (document.getElementById('d-loc').value || '').trim();
    if (!q) return;
    dl.disabled = true;
    dl.textContent = '…';
    try {
      const res = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=eg&q=' + encodeURIComponent(q));
      const arr = await res.json();
      if (!arr || !arr.length) throw new Error('notfound');
      const lat = Math.round(parseFloat(arr[0].lat) * 1e5) / 1e5;
      const lon = Math.round(parseFloat(arr[0].lon) * 1e5) / 1e5;
      me.lat = lat; me.lon = lon;
      persistDriver(me);
      await API.patchDriver(me.id, { lat: lat, lon: lon, loc_at: new Date().toISOString() });
      render();
    } catch (e) {
      dl.disabled = false;
      dl.textContent = 'حدّد';
      const info = document.getElementById('d-loc-info');
      if (info) info.textContent = 'معرفناش نجيب المكان ده — جرّب تكتبه بشكل تاني.';
    }
  };
  startGeoTimer();
  wirePresenceEvents();
  startPresence();
  if (!state.geoAsked) { state.geoAsked = true; locateDriver(true); }
  state.orders.filter((o) => String(o.driver_id) === String(me.id) && o.status !== 'delivered').forEach((o) => {
    const node = $('#drv-map-' + o.id);
    if (!node || o.pickup_lat == null || o.drop_lat == null) return;
    const map = mountMap(node, [o.pickup_lat, o.pickup_lng], 13);
    L.marker([o.pickup_lat, o.pickup_lng], { icon: pin('#D97706') }).addTo(map).bindPopup('الاستلام: ' + o.restaurant_name);
    L.marker([o.drop_lat, o.drop_lng], { icon: pin('#1F8A5B') }).addTo(map).bindPopup('التسليم: ' + o.customer_name);
    map.fitBounds([[o.pickup_lat, o.pickup_lng], [o.drop_lat, o.drop_lng]], { padding: [30, 30] });
  });
  document.querySelectorAll('[data-cancel-open]').forEach((b) => {
    b.onclick = () => { state.cancelFor = b.dataset.cancelOpen; render(); };
  });
  document.querySelectorAll('[data-cancel-abort]').forEach((b) => {
    b.onclick = () => { state.cancelFor = null; render(); };
  });
  document.querySelectorAll('[data-cancel-confirm]').forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.cancelConfirm;
      const rs = document.getElementById('cx-reason');
      const nt = document.getElementById('cx-note');
      b.disabled = true;
      try {
        await API.patchOrder(id, { status: 'canceled', canceled_at: new Date().toISOString(), cancel_reason: rs ? rs.value : 'حاجة تانية', cancel_note: nt && nt.value.trim() ? nt.value.trim() : null });
        state.cancelFor = null;
        await refreshNow();
      } catch (e) { b.disabled = false; }
    };
  });
  document.querySelectorAll('[data-pickup]').forEach((b) => {
    b.onclick = async () => { b.disabled = true; try { await API.patchOrder(b.dataset.pickup, { status: 'picked', picked_at: new Date().toISOString() }); await refreshNow(); } catch (e) { b.disabled = false; } };
  });
  document.querySelectorAll('[data-delivered]').forEach((b) => {
    b.onclick = async () => { b.disabled = true; try { await API.patchOrder(b.dataset.delivered, { status: 'delivered', delivered_at: new Date().toISOString() }); await refreshNow(); } catch (e) { b.disabled = false; } };
  });
}

function signatureOf(list) {
  return (list || []).map((o) => o.id + ':' + o.status + ':' + (o.driver_id || '')).join('|');
}

async function autoAssignOnce() {
  try {
    const orders = await API.listOrders();
    const waiting = orders.filter((o) => o.status === 'waiting' && !o.driver_id).filter((o) => o.store_status !== 'pending').sort((a, b) => a.id - b.id);
    if (!waiting.length) return false;
    const busy = new Set(orders.filter((o) => o.driver_id && (o.status === 'assigned' || o.status === 'picked')).map((o) => String(o.driver_id)));
    const drivers = (state.drivers && state.drivers.length) ? state.drivers : await API.listDrivers();
    const free = drivers.filter((d) => driverIsAvailable(d)).filter((d) => !busy.has(String(d.id)));
    if (!free.length) return false;
    let changed = false;
    for (const o of waiting) {
      const idx = free.findIndex((x) => String(x.name) !== String(o.rejected_by || ''));
      if (idx < 0) break;
      const d = free.splice(idx, 1)[0];
      if (await API.assignIfWaiting(o.id, d)) changed = true;
    }
    return changed;
  } catch (e) { return false; }
}

async function refreshNow() {
  try {
    await autoAssignOnce();
  } catch (e) {}
  try {
    state.orders = await API.listOrders();
    state.signature = signatureOf(state.orders);
  } catch (e) {}
  try {
    state.drivers = await API.listDrivers();
    state.customers = await API.listCustomers();
    state.merchants = await API.listMerchants();
    state.complaints = await API.listComplaints();
    state.ratings = await API.listRatings();
    state.shifts = await API.listShifts();
    state.companies = await API.listCompanies();
    state.products = await API.listProducts();
    state.categories = await API.listCategories();
  } catch (e) {}
  render();
}

async function poll() {
  const watching = state.route === 'dash' || state.route === 'driver' || (state.route === 'customer' && state.view === 'track');
  if (!watching) return;
  const ae = document.activeElement;
  if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) return;
  try {
    await autoAssignOnce();
    const orders = await API.listOrders();
    if (state.route === 'customer' && state.view === 'track' && state.placedOrder) {
      const fresh = orders.find((o) => o.id === state.placedOrder.id);
      let moved = false;
      try {
        const before = JSON.stringify((state.drivers || []).map((d) => [d.id, d.lat, d.lon]));
        state.drivers = await API.listDrivers();
        moved = before !== JSON.stringify(state.drivers.map((d) => [d.id, d.lat, d.lon]));
      } catch (e) {}
      if (moved && fresh && (fresh.status === 'assigned' || fresh.status === 'picked')) { state.placedOrder = fresh; render(); return; }
      if (fresh && (fresh.status !== state.placedOrder.status || fresh.driver_name !== state.placedOrder.driver_name)) {
        if (!state.placedOrder.driver_name && fresh.driver_name) {
          state.assignedNotice = fresh.driver_name;
          try { if (window.Notification && Notification.permission === 'granted') new Notification('توصيل', { body: 'الطيار ' + fresh.driver_name + ' اتكلف بأوردرك ' + ordNo(fresh.id) }); } catch (e) {}
        }
        state.placedOrder = fresh;
        state.orders = orders;
        notifyChange(orders);
        render();
      }
      return;
    }
    let driversMoved = false;
    try {
      const before = JSON.stringify((state.drivers || []).map((d) => [d.id, d.lat, d.lon, d.loc_at, d.online, d.last_seen]));
      state.complaints = await API.listComplaints();
      state.ratings = await API.listRatings();
      state.shifts = await API.listShifts();
      state.drivers = await API.listDrivers();
      driversMoved = before !== JSON.stringify(state.drivers.map((d) => [d.id, d.lat, d.lon, d.loc_at, d.online, d.last_seen]));
    } catch (e) {}
    const sig = signatureOf(orders);
    const changed = sig !== state.signature || driversMoved;
    state.orders = orders;
    state.signature = sig;
    notifyChange(orders);
    if (changed) render();
  } catch (e) {}
}

/* ============================================================
   التشغيل
   ============================================================ */
function applySettings(rows) {
  (rows || []).forEach((r) => {
    if (r.key === 'base_fee') state.baseFee = r.value;
    if (r.key === 'support_phone') state.supportPhone = r.value;
  });
}

function saveCache() {
  try {
    const snap = {
      orders: (state.orders || []).slice(0, 300),
      drivers: state.drivers || [],
      companies: state.companies || [],
      merchants: state.merchants || [],
      products: state.products || [],
      categories: state.categories || [],
      complaints: (state.complaints || []).slice(0, 80),
      ratings: (state.ratings || []).slice(0, 200),
      zones: state.zones || [],
      penalties: state.penalties || [],
      supportPhone: state.supportPhone || ''
    };
    localStorage.setItem('tawseel.cache', JSON.stringify(snap));
  } catch (e) {}
}
function restoreCache() {
  try {
    const raw = localStorage.getItem('tawseel.cache');
    if (!raw) return false;
    const c = JSON.parse(raw) || {};
    if (Array.isArray(c.orders)) state.orders = c.orders;
    if (Array.isArray(c.drivers)) state.drivers = c.drivers;
    if (Array.isArray(c.companies)) state.companies = c.companies;
    if (Array.isArray(c.merchants)) state.merchants = c.merchants;
    if (Array.isArray(c.products)) state.products = c.products;
    if (Array.isArray(c.categories)) state.categories = c.categories;
    if (Array.isArray(c.complaints)) state.complaints = c.complaints;
    if (Array.isArray(c.ratings)) state.ratings = c.ratings;
    if (Array.isArray(c.zones)) state.zones = c.zones;
    if (Array.isArray(c.penalties)) state.penalties = c.penalties;
    if (c.supportPhone) state.supportPhone = c.supportPhone;
    state.signature = signatureOf(state.orders);
    return true;
  } catch (e) { return false; }
}

async function init() {
  if (state.appMode) {
    state.route = MODE_ROUTE[state.appMode];
    state.locked = state.appMode === 'company' && !unlocked(state.appMode);
    if (state.appMode === 'company') {
      let cid = null;
      try { cid = sessionStorage.getItem('tawseel.company'); } catch (e) {}
      if (cid) { state.companyId = Number(cid) || null; if (state.companyId) state.locked = false; }
    }
  }
  if (state.appMode === 'driver') state.driver = restoreDriver();
  if (state.appMode === 'app') {
    state.account = restoreAccount();
    if (state.account) {
      state.role = state.account.role;
      if (state.account.role === 'merchant') state.route = 'merchant';
      else if (state.account.role === 'driver') { state.driver = state.account; state.route = 'driver'; }
      else {
        state.route = 'customer';
        if (!state.draft.name) state.draft.name = state.account.name || '';
        if (!state.draft.phone) state.draft.phone = state.account.phone || '';
      }
    }
  }
  const storeParam = (new URLSearchParams(location.search).get('store') || '').trim();
  if (storeParam) {
    if (!state.appMode) state.appMode = 'app';
    if (!state.account) state.account = restoreAccount();
    if (state.account) state.role = state.account.role;
    state.route = 'customer';
    state.guest = !state.account;
    state.storeMerchantId = storeParam;
    state.view = 'store';
  }

  /* ١) الشاشة بتظهر فورًا من الكاش المحلي — مش مستنية الشبكة */
  restoreCache();
  wireExternalLinks();
  render();

  /* ٢) بعدها بنجيب البيانات الحقيقية ونحدّث الشاشة */
  try {
    const [orders, zones, settings, drivers, customers, merchants, complaints] = await Promise.all([API.listOrders(), API.listZones(), API.req('settings?select=*'), API.listDrivers(), API.listCustomers(), API.listMerchants(), API.listComplaints()]);
    state.merchants = merchants || [];
    state.complaints = complaints || [];
    state.customers = customers || [];
    state.orders = orders || [];
    state.zones = zones || [];
    state.drivers = drivers || [];
    applySettings(settings);
    state.signature = signatureOf(state.orders);
    saveCache();
    render();
    const extra = await Promise.all([
      API.listRatings().catch(() => state.ratings),
      API.listCompanies().catch(() => state.companies),
      API.listProducts().catch(() => state.products),
      API.listCategories().catch(() => state.categories)
    ]);
    state.ratings = extra[0] || [];
    state.companies = extra[1] || [];
    state.products = extra[2] || [];
    state.categories = extra[3] || [];
    state.penalties = await API.listPenalties().catch(() => state.penalties);
    saveCache();
    render();
  } catch (e) {
    if (!state.orders.length) state.error = 'مش قادر أوصل لقاعدة البيانات. اتأكد من الإنترنت.';
    render();
  }
  setInterval(poll, 4000);
}

/* روابط الاتصال والخرايت: بتتفتح في نفس النافذة عشان تطبيق الأندرويد يمسكها ويفتح تطبيق التليفون */
function openExternalLink(href) { window.location.href = href; }
function wireExternalLinks() {
  if (window.__extWired) return;
  window.__extWired = true;
  document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (/^(tel:|sms:|mailto:|whatsapp:|geo:)/i.test(href)) { e.preventDefault(); openExternalLink(href); return; }
    if (a.getAttribute('target') === '_blank') { e.preventDefault(); openExternalLink(href); }
  }, true);
}

/* حالة ضغط بتبان بالعين باللمس: بتفضل ظاهرة ١٨٠ مللي بعد رفع الصباع */
function pressify() {
  const SEL = 'button, .btn, .place, a.btn';
  const HOLD = 180;
  const press = (el) => {
    if (!el || el.disabled) return;
    el.classList.add('is-pressed');
    clearTimeout(el.__pressT);
    el.__pressT = setTimeout(() => el.classList.remove('is-pressed'), HOLD);
  };
  const release = (el) => {
    if (!el) return;
    clearTimeout(el.__pressT);
    el.__pressT = setTimeout(() => el.classList.remove('is-pressed'), HOLD);
  };
  document.addEventListener('touchstart', (e) => {
    const el = e.target.closest && e.target.closest(SEL);
    press(el);
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    const el = e.target.closest && e.target.closest(SEL);
    release(el);
  }, { passive: true });
  document.addEventListener('touchcancel', (e) => {
    const el = e.target.closest && e.target.closest(SEL);
    if (el) { clearTimeout(el.__pressT); el.classList.remove('is-pressed'); }
  }, { passive: true });
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') press(e.target.closest && e.target.closest(SEL));
  });
  document.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') release(e.target.closest && e.target.closest(SEL));
  });
}

/* فتح الصوت على أول لمسة من المستخدم (قيد المتصفحات) */
['pointerdown', 'touchstart', 'click', 'keydown'].forEach((ev) => {
  document.addEventListener(ev, () => Sfx.unlock(), { passive: true });
});

document.addEventListener('DOMContentLoaded', () => { pressify(); init(); });
