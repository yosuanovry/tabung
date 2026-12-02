/* Tabung web app. Everything is stored on this device (IndexedDB); nothing is sent anywhere. */
'use strict';

/* ================= helpers ================= */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sum = (arr, f = x => x) => arr.reduce((s, x) => s + f(x), 0);
const ratio = (a, b) => (b === 0 ? 0 : a / b);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const group3 = n => String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const rp = v => (v < 0 ? '-' : '') + 'Rp ' + group3(v);
const srp = v => (v > 0 ? '+' : v < 0 ? '-' : '') + 'Rp ' + group3(v);
const short = d => (d >= 100 ? String(Math.round(d)) : String(Math.round(d * 10) / 10).replace('.', ','));
function compact(v) {
  const a = Math.abs(v);
  const s = a >= 1e9 ? short(a / 1e9) + ' M' : a >= 1e6 ? short(a / 1e6) + ' jt' : a >= 1e3 ? short(a / 1e3) + ' rb' : group3(a);
  return (v < 0 ? '-' : '') + s;
}
function pct(f) {
  if (!isFinite(f)) return '–';
  const p = f * 100;
  return Math.abs(p) < 10 && Math.abs(p - Math.round(p)) > 0.05 ? String(Math.round(p * 10) / 10).replace('.', ',') + '%' : Math.round(p) + '%';
}
/** Parse 1.234,5 / 1,5 / 0.5 / 1.000 (thousands) into a number. */
function parseNum(str) {
  let t = String(str ?? '').trim().replace(/[^\d.,-]/g, '');
  if (!t) return 0;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if ((t.match(/\./g) || []).length > 1 || /^\d{1,3}\.\d{3}$/.test(t)) t = t.replace(/\./g, '');
  const n = parseFloat(t); return isFinite(n) ? n : 0;
}
function fmtNum(n, maxDec = 4) {
  const neg = n < 0, a = Math.abs(n), int = Math.floor(a + 1e-9), dec = a - int;
  let d = dec > 1e-9 ? dec.toFixed(maxDec).slice(2).replace(/0+$/, '') : '';
  return (neg ? '-' : '') + group3(int) + (d ? ',' + d : '');
}
const parseMoney = s => parseInt(String(s).replace(/\D/g, ''), 10) || 0;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MSHORT = MONTHS.map(m => m.slice(0, 3));
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const ymNow = () => today().slice(0, 7);
const ymY = ym => +ym.slice(0, 4);
const ymM = ym => +ym.slice(5, 7);
function ymAdd(ym, n) { let y = ymY(ym), m = ymM(ym) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return `${y}-${pad(m + 1)}`; }
const daysIn = ym => new Date(ymY(ym), ymM(ym), 0).getDate();
const ymDay = (ym, d) => `${ym}-${pad(Math.min(d, daysIn(ym)))}`;
const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
const diffDays = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
const monthLong = ym => MONTHS[ymM(ym) - 1] + ' ' + ymY(ym);
const monthName = ym => MONTHS[ymM(ym) - 1];
const dayShort = s => { const d = parseISO(s); return DAYS[d.getDay()].slice(0, 3) + ', ' + d.getDate() + ' ' + MSHORT[d.getMonth()]; };
const dayLong = s => { const d = parseISO(s); return DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; };
const dateFull = s => { const d = parseISO(s); return d.getDate() + ' ' + MSHORT[d.getMonth()] + ' ' + d.getFullYear(); };
const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

/* ================= icons ================= */
const sv = p => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const I = {
  gear: sv('<circle cx="12" cy="12" r="8.4" stroke-width="3.2" stroke-dasharray="3.3 3.3" stroke-linecap="butt"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2.2"/>'),
  plus: sv('<path d="M12 5v14M5 12h14"/>'),
  left: sv('<path d="M15 6l-6 6 6 6"/>'),
  right: sv('<path d="M9 6l6 6-6 6"/>'),
  back: sv('<path d="M19 12H5M11 6l-6 6 6 6"/>'),
  x: sv('<path d="M6 6l12 12M18 6L6 18"/>'),
  wallet: sv('<rect x="3" y="6" width="18" height="14" rx="2.5"/><path d="M3 10h18M6 6l9-3 2 3"/><path d="M16 15h2"/>'),
  pie: sv('<path d="M11 3.5a8.5 8.5 0 1 0 9.5 9.5H11z"/><path d="M14 3.2a7 7 0 0 1 6.8 6.8H14z"/>'),
  receipt: sv('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>'),
  chart: sv('<path d="M3 20h18"/><path d="M5 15l5-5 4 3 6-7"/><path d="M16 6h4v4"/>'),
  edit: sv('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  trash: sv('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  check: sv('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  bulb: sv('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.3 1 2.2h5.2c0-.9.4-1.7 1-2.2A6 6 0 0 0 12 3z"/>'),
  warn: sv('<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.2v.3"/>'),
  alert: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.3v.3"/>'),
  cal: sv('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  target: sv('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3"/>'),
  swap: sv('<path d="M4 8h15l-4-4M20 16H5l4 4"/>'),
  review: sv('<rect x="5" y="4.5" width="14" height="16.5" rx="2.5"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>'),
  qr: sv('<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h3v3h-3zM20.5 14v.5M14 20.5h.5M17.5 17.5h3v3h-3z"/>'),
  card: sv('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>'),
  cash: sv('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v.01M18 14.5v.01"/>'),
  dots: sv('<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>'),
  bolt: sv('<path d="M13 2.5L4.5 14H11l-1 7.5L19.5 10H13z"/>'),
  lock: sv('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'),
  sun: sv('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
  moon: sv('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  phone: sv('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
  down: sv('<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>'),
  up: sv('<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>'),
  share: sv('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5v10h14V11h-1"/>'),
  back3: sv('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  sliders: sv('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  copy: sv('<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>'),
  heart: sv('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  coins: sv('<ellipse cx="9" cy="6.5" rx="6" ry="2.5"/><path d="M3 6.5v4c0 1.4 2.7 2.5 6 2.5M3 10.5v4c0 1.4 2.7 2.5 6 2.5"/><ellipse cx="15" cy="13" rx="6" ry="2.5"/><path d="M9 13v4.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V13"/>'),
  refresh: sv('<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/>'),
  bs: sv('<path d="M21 6H9l-6 6 6 6h12z"/><path d="M17 10l-4 4M13 10l4 4"/>'),
};

/* ================= state & storage ================= */
const METHODS = [['qris', 'QRIS', 'qr'], ['transfer', 'Bank transfer', 'swap'], ['card', 'Credit card', 'card'], ['cash', 'Cash', 'cash'], ['other', 'Other', 'dots']];
const methodLabel = m => (METHODS.find(x => x[0] === m) || METHODS[4])[1];
const GROUPS = { income: 'Income', savings: 'Savings', needs: 'Needs', wants: 'Wants' };
const GCOLOR = { income: 'var(--income)', savings: 'var(--savings)', needs: 'var(--needs)', wants: 'var(--wants)' };
const PALETTE = ['#2A9D8F', '#E9A23B', '#5B6CDB', '#E76F51', '#4BA3C7', '#9C6ADE', '#8AB17D', '#D96C9A', '#6D8299', '#C9A227'];
const DEFAULT_DESC = ['Lunch', 'Coffee', 'Groceries', 'Gojek / Grab', 'Parking', 'Online shopping'];
const CARRIED = 'Carried over';
const DEFAULT_GROUPS = ['Cash & bank', 'Forex', 'Gold', 'Stocks', 'Mutual funds', 'Crypto', 'Property', 'Other'];
const KINDS = [['idr', 'Amount in rupiah'], ['forex', 'Foreign currency'], ['gold', 'Gold (grams)'], ['units', 'Units × price (stocks, crypto…)']];
/** Starting guesses only, marked as estimates until updated. IDR per 1 unit; GOLD is IDR per gram. */
function defaultRates() {
  const r = { USD: 16300, SGD: 12500, EUR: 18800, JPY: 107, AUD: 10600, MYR: 3700, CNY: 2250, GBP: 21800, GOLD: 2300000 };
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, { rate: v, at: null, src: 'estimate' }]));
}
const APP_VERSION = '1.7';

let S = null; // the whole saved state
const UI = { tab: 'report', rview: 'plan', page: null, month: ymNow(), reviewMonth: ymAdd(ymNow(), -1), sheet: null, locked: false, lastRoute: '' };

function emptyState() {
  return {
    v: 4, installments: [], assets: [], assetGroups: DEFAULT_GROUPS.slice(), rates: defaultRates(), assetHistory: {}, nextId: 1, accounts: [], cats: [], budgets: {}, txns: [], bills: [], billPaid: {}, subs: [], subCharged: {}, subSkipped: {}, goals: [], debts: [], templates: [], cardPays: [],
    settings: { payday: 25, theme: 'system', alerts: true, descriptions: DEFAULT_DESC.slice(), reviews: {}, pin: null },
  };
}
const nid = () => S.nextId++;

let dbp = null;
function idb() {
  return dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('tabung', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => {
      const db = r.result;
      // iPhone can drop the database connection while the app sleeps; reopen next time.
      db.onclose = () => { dbp = null; };
      db.onversionchange = () => { db.close(); dbp = null; };
      res(db);
    };
    r.onerror = () => { dbp = null; rej(r.error); };
  }));
}
const LS_KEY = 'tabung-state';
async function idbGet(key) {
  const db = await idb();
  return new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
async function idbPut(key, val) {
  const db = await idb();
  return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(val, key); t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('aborted')); });
}
/** Load from IndexedDB and the localStorage mirror; whichever was saved last wins. */
async function loadState() {
  let a = null, b = null;
  for (let i = 0; i < 2 && !a; i++) { try { a = await idbGet('state'); } catch (e) { console.warn('IndexedDB read', e); dbp = null; } }
  try { const raw = localStorage.getItem(LS_KEY); if (raw) b = JSON.parse(raw); } catch (e) { console.warn('mirror read', e); }
  if (a && b) return (b.savedAt || 0) > (a.savedAt || 0) ? b : a;
  return a || b;
}
let saveTimer = null, saveChain = Promise.resolve(), savedFlashTimer = null;
/** Save right away (on the next tick, so several changes in one tap become one write). */
function persist() { if (!saveTimer) saveTimer = setTimeout(writeNow, 0); }
function writeNow() {
  clearTimeout(saveTimer); saveTimer = null;
  if (!S) return saveChain;
  S.savedAt = Date.now();
  const snap = JSON.parse(JSON.stringify(S));
  let mirrored = false;
  try { localStorage.setItem(LS_KEY, JSON.stringify(snap)); mirrored = true; } catch (e) { console.warn('mirror write', e); }
  saveChain = saveChain.then(async () => {
    for (let i = 0; i < 3; i++) {
      try { await idbPut('state', snap); flashSaved(); return; } catch (e) { console.warn('IndexedDB write', e); dbp = null; await new Promise(r => setTimeout(r, 150)); }
    }
    if (mirrored) flashSaved(); else toast('Could not save on this device. Make a backup in Settings.');
  });
  return saveChain;
}
function flashSaved() {
  const el = document.getElementById('saved');
  if (!el) return;
  el.classList.add('on'); clearTimeout(savedFlashTimer); savedFlashTimer = setTimeout(() => el.classList.remove('on'), 1200);
}
/** Apply a change, save it, redraw. */
function commit(fn) { fn(); persist(); rerender(); }

/* ================= first-run data ================= */
function seedLists(withExample) {
  const accNames = ['BCA', 'HSBC', 'Bank 3', 'Bank 4', 'Cash', 'Credit card'];
  const acc = accNames.map(n => ({ id: nid(), name: n, card: n === 'Credit card', ...(n === 'Credit card' ? { limit: 15000000 } : {}) }));
  const [bca, hsbc, bank3, , cash, card] = acc.map(a => a.id);
  S.accounts = acc;
  const lines = [
    ['Monthly Salary', 'income', bca, 7500000], ['Freelance Fee', 'income', null, 1500000], ['Other Income', 'income', null, 1000000],
    ['General Savings', 'savings', bca, 1750000], ['Emergency Funds', 'savings', hsbc, 1250000], ['Deposits', 'savings', bank3, 500000],
    ['Home Rent', 'needs', bca, 1350000], ['Utilities', 'needs', hsbc, 450000], ['Food', 'needs', bca, 1450000], ['Supplies', 'needs', bca, 500000],
    ['Transportation', 'needs', hsbc, 300000], ['Healthcare', 'needs', bca, 200000], ['Debt', 'needs', bca, 250000],
    ['Shopping', 'wants', bca, 1500000], ['Entertainment', 'wants', bank3, 0], ['Gifts', 'wants', bca, 0], ['Travel', 'wants', bank3, 0],
  ];
  const ym = ymNow();
  const ids = {};
  lines.forEach(([name, group, a, amt]) => {
    const id = nid(); ids[name] = id;
    S.cats.push({ id, name, group, acc: a });
    if (withExample && amt > 0) S.budgets[id + '|' + ym] = amt;
  });
  if (!withExample) return;
  const t = (d, desc, cat, amount, a, method = 'qris') => ({ id: nid(), date: ymDay(ym, d), desc, cat: ids[cat], amount, acc: a, method });
  S.txns = [
    t(1, 'Weekly food allowance', 'Food', 450000, bca), t(2, 'Monthly household shopping', 'Supplies', 300000, hsbc, 'transfer'),
    t(3, 'Netflix subscription', 'Entertainment', 65000, card, 'card'), t(4, 'Gopay for transport', 'Transportation', 300000, bca),
    t(5, 'Hanging out with friends', 'Food', 250000, bca), t(6, 'Medicine from Halodoc', 'Healthcare', 199990, hsbc, 'transfer'),
    t(7, 'Extra household shopping', 'Supplies', 100000, hsbc), t(8, 'Groceries', 'Supplies', 450000, bank3),
    t(9, 'Clothes', 'Shopping', 300000, bca), t(10, 'Spotify subscription', 'Entertainment', 65000, card, 'card'),
    t(11, 'Birthday gift', 'Gifts', 175000, bca, 'transfer'), t(12, 'Electricity and water', 'Utilities', 300000, bca, 'transfer'),
    t(13, 'Rent installment', 'Home Rent', 1000000, bca, 'transfer'),
  ];
  S.bills = [
    { id: nid(), name: 'Home rent', amount: 1350000, due: 1, cat: ids['Home Rent'], acc: bca, method: 'transfer' },
    { id: nid(), name: 'Internet', amount: 350000, due: 10, cat: ids.Utilities, acc: hsbc, method: 'transfer' },
    { id: nid(), name: 'BPJS', amount: 150000, due: 10, cat: ids.Healthcare, acc: hsbc, method: 'transfer' },
    { id: nid(), name: 'Phone credit (pulsa)', amount: 100000, due: 20, cat: ids.Utilities, acc: bca, method: 'qris' },
  ];
  const subTx = n => S.txns.find(x => x.desc === n + ' subscription');
  S.subs = [
    { id: nid(), name: 'Netflix', amount: 65000, day: 3, cat: ids.Entertainment, acc: card, start: ymDay(ym, 3), active: true },
    { id: nid(), name: 'Spotify', amount: 65000, day: 10, cat: ids.Entertainment, acc: card, start: ymDay(ym, 10), active: true },
  ];
  S.subs.forEach(sb => { const t = subTx(sb.name); if (t) { t.sub = sb.id; S.subCharged[sb.id + '|' + ym] = t.id; } });
  const td = today();
  const plusMonths = n => { const d = parseISO(td); d.setMonth(d.getMonth() + n); return iso(d); };
  S.goals = [
    { id: nid(), name: 'New laptop', target: 15000000, date: plusMonths(6), saved: 3000000 },
    { id: nid(), name: 'Holiday to Bali', target: 8000000, date: plusMonths(10), saved: 1200000 },
  ];
  S.debts = [
    { id: nid(), person: 'Andi', amount: 200000, lent: true, date: addDays(td, -5), due: null, note: 'Dinner split', settled: false },
    { id: nid(), person: 'Sinta', amount: 150000, lent: false, date: addDays(td, -2), due: addDays(td, 7), note: 'Concert ticket', settled: false },
  ];
  S.assets = [
    { id: nid(), name: 'BCA Tahapan', group: 'Cash & bank', kind: 'idr', value: 12500000, note: '', acc: bca, since: 0 },
    { id: nid(), name: 'Cash in wallet', group: 'Cash & bank', kind: 'idr', value: 500000, note: '', acc: cash, since: 0 },
    { id: nid(), name: 'US dollars (cash)', group: 'Forex', kind: 'forex', cur: 'USD', qty: 500, note: '' },
    { id: nid(), name: 'Singapore dollars', group: 'Forex', kind: 'forex', cur: 'SGD', qty: 200, note: '' },
    { id: nid(), name: 'Antam gold bar', group: 'Gold', kind: 'gold', qty: 10, note: '' },
    { id: nid(), name: 'BBCA shares', group: 'Stocks', kind: 'units', qty: 500, price: 9500, note: '' },
    { id: nid(), name: 'Reksa dana pasar uang', group: 'Mutual funds', kind: 'idr', value: 5000000, note: '' },
  ];
  S.templates = [
    { id: nid(), name: 'Kopi', amount: 25000, cat: ids.Food, acc: bca, method: 'qris' },
    { id: nid(), name: 'Makan siang', amount: 35000, cat: ids.Food, acc: bca, method: 'qris' },
    { id: nid(), name: 'Parkir', amount: 5000, cat: ids.Transportation, acc: cash, method: 'cash' },
  ];
}

/* ================= calculations ================= */
const catById = id => S.cats.find(c => c.id === id);
const accById = id => S.accounts.find(a => a.id === id);
const catName = id => catById(id)?.name || 'Uncategorized';
const accName = id => accById(id)?.name || 'No account';
const cats = g => S.cats.filter(c => c.group === g);
const expenseCats = () => [...cats('needs'), ...cats('wants')];
const budget = (catId, ym) => S.budgets[catId + '|' + ym] || 0;
const groupBudget = (g, ym) => sum(cats(g), c => budget(c.id, ym));
const incomeB = ym => groupBudget('income', ym);
const savingsB = ym => groupBudget('savings', ym);
const needsB = ym => groupBudget('needs', ym);
const wantsB = ym => groupBudget('wants', ym);
const expenseB = ym => needsB(ym) + wantsB(ym);
const allocated = ym => savingsB(ym) + expenseB(ym);
const txnsIn = ym => S.txns.filter(t => t.date.startsWith(ym));
const spent = ym => sum(txnsIn(ym), t => t.amount);
const spentBy = (catId, ym) => sum(txnsIn(ym).filter(t => t.cat === catId), t => t.amount);
const remaining = ym => incomeB(ym) - savingsB(ym) - spent(ym);
const isCard = accId => !!accById(accId)?.card;
const cards = () => S.accounts.filter(a => a.card);
const banks = () => S.accounts.filter(a => !a.card);
const cardOwed = id => sum(S.txns.filter(t => t.acc === id && t.date <= today()), t => t.amount) - sum(S.cardPays.filter(p => p.card === id && p.date <= today()), p => p.amount);
/** Installment months not charged yet: the bank already holds this much of the card limit. */
const instLeft = inst => Math.max(0, inst.tenor - instCharged(inst).length) * instMonthly(inst);
const cardInstLeft = id => sum(S.installments.filter(i => i.card === id), instLeft);
const cardAvailable = c => (c.limit || 0) - Math.max(0, cardOwed(c.id)) - cardInstLeft(c.id);
const isCashAcc = a => !!a && !a.card && /^(cash|tunai|uang tunai)$/i.test(a.name.trim());
const cashAcc = () => S.accounts.find(isCashAcc);
const defaultAcc = () => banks().find(a => !isCashAcc(a))?.id ?? banks()[0]?.id ?? S.accounts[0]?.id ?? null;
const cardSpentIn = (id, ym) => sum(txnsIn(ym).filter(t => t.acc === id), t => t.amount);
function accountBalance(accId, ym) {
  const b = sum(expenseCats().filter(c => c.acc === accId), c => budget(c.id, ym));
  const used = sum(txnsIn(ym).filter(t => t.acc === accId), t => t.amount);
  const toCards = sum(S.cardPays.filter(p => p.from === accId && p.date.startsWith(ym)), p => p.amount);
  return b - used - toCards;
}
function nextPayday(d) {
  const ym = d.slice(0, 7);
  const c = ymDay(ym, S.settings.payday);
  if (c >= d) return c;
  return ymDay(ymAdd(ym, 1), S.settings.payday);
}
function safeToSpend(d = today()) {
  const ym = d.slice(0, 7);
  const left = expenseB(ym) - spent(ym);
  let pay = nextPayday(d);
  if (pay === d) pay = nextPayday(addDays(d, 1));
  const toPayday = Math.max(1, diffDays(d, pay));
  const toMonthEnd = daysIn(ym) - parseISO(d).getDate() + 1;
  const days = Math.max(1, Math.min(toPayday, toMonthEnd));
  return { perDay: left > 0 ? Math.floor(left / days) : 0, left, days, toPayday };
}
const billDue = (b, ym) => ymDay(ym, b.due);
const billPaid = (b, ym) => S.billPaid[b.id + '|' + ym];
function billsDueSoon(d = today(), within = 3) {
  const ym = d.slice(0, 7);
  return S.bills.filter(b => !billPaid(b, ym) && billDue(b, ym) <= addDays(d, within));
}
/* ---- subscriptions: charged to a card automatically on their renewal day ---- */
const subDate = (sb, ym) => ymDay(ym, sb.day);
const subState = (sb, ym) => S.subCharged[sb.id + '|' + ym] ? 'charged' : S.subSkipped[sb.id + '|' + ym] ? 'skipped' : 'pending';
const subsMonthly = () => sum(S.subs.filter(x => x.active), x => x.amount);
const subsFor = catId => sum(S.subs.filter(x => x.active && x.cat === catId), x => x.amount);
function chargeSub(sb, ym) {
  const tx = { id: nid(), date: subDate(sb, ym), desc: sb.name, cat: sb.cat, amount: sb.amount, acc: sb.acc, method: isCard(sb.acc) ? 'card' : 'other', sub: sb.id };
  S.txns.push(tx); S.subCharged[sb.id + '|' + ym] = tx.id; delete S.subSkipped[sb.id + '|' + ym];
  return tx;
}
/** Record every renewal that has come due since the subscription's first charge. Returns new records. */
function runSubscriptions() {
  const td = today(), made = [];
  S.subs.filter(x => x.active && x.start).forEach(sb => {
    let ym = sb.start.slice(0, 7);
    for (let i = 0; i < 36 && ym <= td.slice(0, 7); i++, ym = ymAdd(ym, 1)) {
      const d = subDate(sb, ym);
      if (d < sb.start || d > td || subState(sb, ym) !== 'pending') continue;
      made.push(chargeSub(sb, ym));
    }
  });
  return made;
}
/* ---- installments: a card purchase split into monthly charges ---- */
const instMonthly = i => Math.round(i.price / i.tenor + i.price * (i.rate || 0) / 100);
const instTotal = i => instMonthly(i) * i.tenor;
const instCharged = i => S.txns.filter(t => t.inst === i.id);
const instDate = (i, k) => ymDay(ymAdd(i.start, k), i.day);
/** Record every installment month that has come due. */
function runInstallments() {
  const td = today(), made = [];
  S.installments.forEach(i => {
    const have = new Set(instCharged(i).map(t => t.instNo));
    for (let k = 0; k < i.tenor; k++) {
      const d = instDate(i, k);
      if (d > td || have.has(k + 1)) continue;
      const tx = { id: nid(), date: d, desc: `${i.name} (${k + 1}/${i.tenor})`, cat: i.cat, amount: instMonthly(i), acc: i.card, method: 'card', inst: i.id, instNo: k + 1 };
      S.txns.push(tx); made.push(tx);
    }
  });
  return made;
}
function rebuildInstallment(i) { S.txns = S.txns.filter(t => t.inst !== i.id); runInstallments(); }
function undoInstallment(i) {
  S.txns = S.txns.filter(t => t.inst !== i.id);
  if (i.orig) S.txns.push({ ...i.orig });
  S.installments = S.installments.filter(x => x !== i);
}
function unlinkTxn(id) {
  Object.keys(S.billPaid).forEach(k => { if (S.billPaid[k] === id) delete S.billPaid[k]; });
  Object.keys(S.subCharged).forEach(k => { if (S.subCharged[k] === id) { delete S.subCharged[k]; S.subSkipped[k] = true; } });
}
/* ---- assets ---- */
const rateOf = code => S.rates[code]?.rate || 0;
/** Money that left a linked account since its balance was last typed in (spending + card bill payments). */
function assetOutflow(a) {
  if (!a.acc || a.kind !== 'idr') return 0;
  const since = a.since || 0, td = today();
  return sum(S.txns.filter(t => t.acc === a.acc && t.id >= since && t.date <= td), t => t.amount)
    + sum(S.cardPays.filter(p => p.from === a.acc && p.id >= since && p.date <= td), p => p.amount);
}
function assetValue(a) {
  if (a.kind === 'forex') return Math.round((a.qty || 0) * rateOf(a.cur));
  if (a.kind === 'gold') return Math.round((a.qty || 0) * (a.price || rateOf('GOLD')));
  if (a.kind === 'units') return Math.round((a.qty || 0) * (a.price || 0));
  return Math.round((a.value || 0) - assetOutflow(a));
}
const assetsTotal = () => sum(S.assets, assetValue);
function assetDetail(a) {
  if (a.kind === 'forex') return `${a.cur} ${fmtNum(a.qty)} × ${rp(rateOf(a.cur))}`;
  if (a.kind === 'gold') return `${fmtNum(a.qty)} g × ${rp(a.price || rateOf('GOLD'))}${a.price ? '' : '/g'}`;
  if (a.kind === 'units') return `${fmtNum(a.qty)} × ${rp(a.price || 0)}`;
  if (a.acc) { const o = assetOutflow(a); return `Linked to ${accName(a.acc)} · ${rp(a.value || 0)}${o ? ` − ${rp(o)} spent since` : ' when last set'}`; }
  return a.note || 'Rupiah';
}
function recordAssetHistory() {
  const t = assetsTotal(), k = ymNow();
  if (S.assets.length && S.assetHistory[k] !== t) { S.assetHistory[k] = t; persist(); }
}
const owedToYou = () => sum(S.debts.filter(x => x.lent && !x.settled), x => x.amount);
const youOwe = () => sum(S.debts.filter(x => !x.lent && !x.settled), x => x.amount);
const usageClass = f => (f > 1 ? 'bad' : f >= 0.7 ? 'warn' : 'good');
const usageColor = f => `var(--${usageClass(f)})`;

/* ================= recommendations (50/30/20) ================= */
const GUIDE = { needs: 0.5, wants: 0.3, savings: 0.2 };
function planInsights(ym) {
  const income = incomeB(ym);
  if (!income) return [{ k: 'info', t: 'Add your income first', b: 'Fill in your income on the Budget tab and Tabung will suggest how to split it.' }];
  const out = [];
  const needs = needsB(ym), wants = wantsB(ym), savings = savingsB(ym);
  const unalloc = income - needs - wants - savings;
  const gap = Math.round(GUIDE.savings * income - savings);
  if (gap > 0) out.push({ k: 'warn', t: `Save ${rp(gap)} more`, b: `You plan to save ${pct(ratio(savings, income))} of income. Moving ${rp(gap)} into savings gets you to 20%.` });
  else out.push({ k: 'good', t: `Saving ${pct(ratio(savings, income))} of income`, b: "That's at or above the 20% guide. Nice work. Keep paying yourself first on payday." });
  const nOver = Math.round(needs - GUIDE.needs * income);
  if (nOver > 0) out.push({ k: 'warn', t: `Needs are ${pct(ratio(needs, income))} of income`, b: `The guide is 50%. Look for ${rp(nOver)} to trim in bills, transport or groceries.` });
  const wOver = Math.round(wants - GUIDE.wants * income);
  if (wOver > 0) out.push({ k: 'warn', t: `Wants are ${pct(ratio(wants, income))} of income`, b: `The guide is 30%. Cutting ${rp(wOver)} from wants would free that up for savings.` });
  if (unalloc > 0) out.push({ k: 'info', t: `${rp(unalloc)} has no plan yet`, b: gap > 0 ? 'Put it into savings to close the gap to 20%.' : 'Give it a job: an extra savings goal, or a buffer for surprises.' });
  else if (unalloc < 0) out.push({ k: 'bad', t: `Planned ${rp(-unalloc)} more than you earn`, b: 'Lower a few budget lines until the plan fits your income.' });
  if (needs > 0) {
    const hasEm = cats('savings').some(c => /emergency|darurat/i.test(c.name));
    out.push({ k: 'info', t: `Emergency fund target: ${compact(needs * 3)}–${compact(needs * 6)}`, b: `That's 3–6 months of your needs (${rp(needs)} a month).` + (hasEm ? ' Keep topping up your emergency fund until it gets there.' : ' Consider adding an Emergency Funds savings line.') });
  }
  return out;
}
function spendingInsights(ym) {
  const out = [];
  const income = incomeB(ym), bud = expenseB(ym), sp = spent(ym);
  const ec = expenseCats();
  ec.map(c => [c.name, spentBy(c.id, ym), budget(c.id, ym)]).filter(([, s, b]) => b > 0 && s > b).sort((a, b) => (b[1] - b[2]) - (a[1] - a[2]))
    .forEach(([n, s, b]) => out.push({ k: 'bad', t: `${n} is ${pct(ratio(s, b))} of budget`, b: `${rp(s - b)} over. Cover it from wants, or raise this budget next month.` }));
  const unb = ec.filter(c => !budget(c.id, ym) && spentBy(c.id, ym) > 0);
  if (unb.length) out.push({ k: 'warn', t: 'Spending without a budget', b: unb.map(c => `${c.name} (${compact(spentBy(c.id, ym))})`).join(', ') + ". Add a budget so it's planned next time." });
  const near = ec.filter(c => { const b = budget(c.id, ym); const r = ratio(spentBy(c.id, ym), b); return b > 0 && r >= 0.9 && r <= 1; });
  if (near.length) out.push({ k: 'warn', t: 'Almost used up', b: near.map(c => c.name).join(', ') + ` ${near.length === 1 ? 'is' : 'are'} at 90% or more of budget.` });
  const td = today();
  if (td.startsWith(ym) && bud > 0) {
    const dom = parseISO(td).getDate();
    const daysLeft = daysIn(ym) - dom + 1;
    const left = bud - sp;
    const passed = (dom - 1) / daysIn(ym);
    const used = ratio(sp, bud);
    const fast = used > passed + 0.15;
    if (left > 0) out.push({ k: fast ? 'warn' : 'info', t: `About ${compact(Math.floor(left / daysLeft))} a day left`, b: `${rp(left)} left for ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}. ` + (fast ? `You've used ${pct(used)} of your budget with ${pct(1 - passed)} of the month to go, so slow down a little.` : "You're on pace.") });
  }
  const byCat = {};
  txnsIn(ym).forEach(t => { byCat[t.cat] = (byCat[t.cat] || 0) + t.amount; });
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  if (top && sp > 0) out.push({ k: 'info', t: `${catName(+top[0])} is your biggest spend`, b: `${pct(ratio(top[1], sp))} of this month's spending (${rp(top[1])}).` });
  if (income > 0) {
    const rem = remaining(ym);
    if (rem > 0 && sp > 0) out.push({ k: 'good', t: `${rp(rem)} left after savings and spending`, b: `If it's still there at the end of the month, move it to savings. That would lift your savings rate to ${pct(ratio(savingsB(ym) + rem, income))}.` });
    else if (rem < 0) out.push({ k: 'bad', t: `Spent ${rp(-rem)} more than planned`, b: 'Spending plus savings is above your income this month. Check the red lines in Budget vs actual.' });
  }
  if (!out.length) out.push({ k: 'info', t: 'Nothing to flag', b: 'Record spending with the + button and tips will show up here.' });
  return out;
}

/* ================= bunny theme bits ================= */
const isBunny = () => S?.settings?.theme === 'bunny';
/** Our own bunny doodle: round face, one floppy ear, buck teeth. */
function bunny(size = 48, wink = false) {
  const o = '#4A2B3A';
  return `<svg class="bunny" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
  <g stroke="${o}" stroke-width="2" stroke-linejoin="round">
    <path d="M20 27C14 18 13 6 18 3c5-2 9 9 9 21" fill="#fff"/><path d="M19.5 22C17 15 16.5 8 18.5 6.5c2-1 4.5 7 5 15" fill="#FFB3CF" stroke="none"/>
    <path d="M37 25c2-10 8-19 14-17 5 2 1 10-9 20" fill="#fff"/><path d="M40 23c2-7 6-12 9.5-11.5 2.5 1-.5 6-7 12" fill="#FFB3CF" stroke="none"/>
    <ellipse cx="32" cy="41" rx="21" ry="17.5" fill="#fff"/>
  </g>
  ${wink ? `<path d="M22 38.5q3-2.5 6 0" stroke="${o}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` : `<circle cx="25" cy="38" r="2.8" fill="${o}"/><circle cx="26" cy="37" r=".9" fill="#fff"/>`}
  <circle cx="39" cy="38" r="2.8" fill="${o}"/><circle cx="40" cy="37" r=".9" fill="#fff"/>
  <ellipse cx="19.5" cy="45" rx="4" ry="2.6" fill="#FF9EC4" opacity=".7"/><ellipse cx="44.5" cy="45" rx="4" ry="2.6" fill="#FF9EC4" opacity=".7"/>
  <path d="M30 42.5h4l-2 2.2z" fill="#F0679E" stroke="#F0679E" stroke-width="1" stroke-linejoin="round"/>
  <path d="M32 44.7v1.6M28.5 46q3.5 3 3.5 0q0 3 3.5 0" stroke="${o}" stroke-width="1.7" fill="none" stroke-linecap="round"/>
  <rect x="30.2" y="47" width="3.6" height="3.6" rx=".8" fill="#fff" stroke="${o}" stroke-width="1.3"/><path d="M32 47v3.6" stroke="${o}" stroke-width="1"/>
</svg>`;
}
const QUIPS = ['Every rupiah is a carrot saved 🥕', 'Hop, save, repeat 🐰', 'Some bunny is good with money ✨', 'No hare-brained spending today', 'Carrots in, carrots out 🥕', 'You’re doing bunny-tastic 💖', 'Ears up, budget on 🐰'];
const quip = () => QUIPS[(new Date().getDate() + (UI.tab || '').length) % QUIPS.length];
const BUNNY_TOAST = ['Hop hop! ', 'Nom nom! ', 'Yay! ', 'Boing! '];
const empty = t => isBunny() ? `<div class="empty">${bunny(56, true)}<p>${t}</p></div>` : `<p class="small muted" style="margin:0">${t}</p>`;

/* ================= small UI pieces ================= */
const tipIcon = { good: I.check, info: I.bulb, warn: I.warn, bad: I.alert };
const tipBg = { good: 'var(--goodbg);color:var(--good)', info: 'var(--infobg);color:var(--primary)', warn: 'var(--warnbg);color:#B98500', bad: 'var(--badbg);color:var(--badtext)' };
const tips = list => list.map(x => `<div class="tip"><div class="av" style="background:${tipBg[x.k]}">${tipIcon[x.k]}</div><div><b>${esc(x.t)}</b><p>${esc(x.b)}</p></div></div>`).join('');
const card = (title, sub, body, cls = '') => `<section class="card ${cls}">${title ? `<h2>${title}</h2>` : ''}${sub ? `<div class="sub">${sub}</div>` : title ? '<div class="gap"></div>' : ''}${body}</section>`;
const bar = (f, color, tick, cls = '') => `<div class="bar ${cls}"><i style="width:${clamp(f, 0, 1) * 100}%;background:${color}"></i>${tick != null ? `<b style="left:${clamp(tick, 0, 1) * 100}%"></b>` : ''}</div>`;
const pill = (text, cls = '') => `<span class="pill ${cls}">${text}</span>`;
const monthSel = (ym, act = 'month') => `<div class="month"><button data-a="${act}" data-d="-1" aria-label="Previous month">${I.left}</button><div class="mid"><b>${monthName(ym)}</b><span>${ymY(ym)}</span></div><button data-a="${act}" data-d="1" aria-label="Next month">${I.right}</button></div>`;
const dot = c => `<i class="dot" style="background:${c}"></i>`;

function donut(segs, { size = 150, thick = 24, label = '', value = '' } = {}) {
  const r = (size - thick) / 2, C = 2 * Math.PI * r, total = sum(segs, s => s.v);
  const shown = segs.filter(s => s.v > 0);
  const gap = shown.length > 1 ? Math.min(3, C * 0.012) : 0;
  let off = 0, arcs = '';
  shown.forEach(s => {
    const len = (s.v / total) * C;
    arcs += `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${s.c}" stroke-width="${thick}" stroke-dasharray="${Math.max(0.5, len - gap)} ${C}" stroke-dashoffset="${-off}"/>`;
    off += len;
  });
  return `<div class="donut" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" style="transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--sv)" stroke-width="${thick}"/>${arcs}</svg><div class="center"><small>${label}</small><b>${value}</b></div></div>`;
}
const ring = (f, color, value, size = 110, thick = 12) => donut([{ v: clamp(f, 0, 1), c: color }, { v: 1 - clamp(f, 0, 1), c: 'transparent' }], { size, thick, value });

/** columns: [{label, vals:[{v,c}], on, top}] */
function columns(data, height = 140) {
  const max = Math.max(1, ...data.flatMap(d => d.vals.map(x => x.v)));
  return `<div class="cols" style="height:${height}px">${data.map(d => `<div class="c">${d.top ? `<em>${d.top}</em>` : ''}<div class="stack">${d.vals.map(x => `<i style="height:${(x.v / max) * 100}%;background:${x.c}${x.v ? '' : ';min-height:0'}"></i>`).join('')}</div><span class="${d.on ? 'on' : ''}">${d.label}</span></div>`).join('')}</div>`;
}

/** Category slices for a donut: top n then "Others". */
function slices(entries, n = 7) {
  const sorted = entries.filter(e => e.v > 0).sort((a, b) => b.v - a.v);
  const top = sorted.slice(0, n).map((e, i) => ({ ...e, c: PALETTE[i % PALETTE.length] }));
  const rest = sum(sorted.slice(n), e => e.v);
  if (rest > 0) top.push({ name: 'Others', v: rest, c: '#A7ADB5' });
  return top;
}
const legendBelow = (items, total, money = compact) => `<div class="legend below">${items.map(s => `<div class="li">${dot(s.c)}<span class="n">${esc(s.name)}</span><span class="amt">${money(s.v)}</span>${pill(pct(ratio(s.v, total)))}</div>`).join('')}</div>`;

/* ================= header & nav ================= */
function header(title) {
  return `<header class="top">${isBunny() ? bunny(44) : '<img class="logo" src="icons/mark.png" alt="">'}<div class="tt"><div class="brand">${isBunny() ? quip() : 'Tabung'}</div><h1>${title}</h1></div><button class="icon-btn" data-a="go" data-p="settings" aria-label="Settings">${I.gear}</button></header>`;
}
const subHeader = title => `<header class="subtop"><button class="icon-btn" data-a="back" aria-label="Back">${I.back}</button><h1>${title}</h1></header>`;
function nav() {
  const t = (id, label, ic) => `<button class="tab ${UI.tab === id ? 'on' : ''}" data-a="tab" data-t="${id}"><span class="pillbg">${I[ic]}</span>${label}</button>`;
  return `<nav class="nav">${t('budget', 'Budget', 'wallet')}${t('spending', 'Spending', 'receipt')}<button class="add" data-a="spend" aria-label="Add spending">${I.plus}</button>${t('report', 'Report', 'chart')}${t('assets', 'Assets', 'coins')}</nav>`;
}

/* ================= Budget tab ================= */
function budgetView() {
  const ym = UI.month, inc = incomeB(ym), sav = savingsB(ym), nd = needsB(ym), wt = wantsB(ym);
  const un = inc - sav - nd - wt;
  const due = billsDueSoon().length;
  const gT = sum(S.goals, g => g.target), gS = sum(S.goals, g => g.saved);
  const prev = ymAdd(ymNow(), -1);
  const prevLeft = remaining(prev);
  const sc = (p, ic, title, note) => `<button class="tile shortcut" data-a="go" data-p="${p}">${I[ic]}<div class="grow"><b>${title}</b><div class="note ellip">${note}</div></div></button>`;
  let html = monthSel(ym);
  html += `<div class="tiles two">
    ${sc('bills', 'cal', 'Bills', due ? `<span class="c-warn">${due} due soon</span>` : `${S.bills.length} set up`)}
    ${sc('goals', 'target', 'Goals', S.goals.length ? `${pct(ratio(gS, gT))} saved` : 'Add a goal')}
    ${sc('debts', 'swap', 'Debts', `+${compact(owedToYou())} / -${compact(youOwe())}`)}
    ${sc('subs', 'card', 'Subscriptions', `${compact(subsMonthly())} a month`)}
    <div style="grid-column:span 2">${sc('review', 'review', 'Review', `${MSHORT[ymM(prev) - 1]} leftover ${compact(prevLeft)}`)}</div>
  </div>`;

  const segs = [{ name: 'Needs', v: nd, c: 'var(--needs)' }, { name: 'Wants', v: wt, c: 'var(--wants)' }, { name: 'Savings', v: sav, c: 'var(--savings)' }, { name: 'Unallocated', v: Math.max(0, un), c: 'var(--unalloc)' }];
  html += card('Where your income goes', `Share of ${rp(inc)} income`, inc ? `<div class="donut-wrap">${donut(segs, { label: 'Income', value: compact(inc) })}<div class="legend">${segs.map(s => `<div><div class="li">${dot(s.c)}<span class="n">${s.name}</span></div><div class="small muted" style="padding-left:17px">${pct(ratio(s.v, inc))} · ${compact(s.v)}</div></div>`).join('')}</div></div>` : `<p class="muted small">No income planned for ${monthName(ym)} yet. Fill it in below.</p>`);

  const al = allocated(ym), f = ratio(al, inc);
  html += card('Allocated money', '', `<div class="donut-wrap">${ring(f, f > 1 ? 'var(--bad)' : 'var(--primary)', inc ? pct(f) : '–', 104, 12)}<div class="grow"><b>${rp(al)} planned</b><div class="small muted">of ${rp(inc)} income</div><div class="small" style="margin-top:6px">${un >= 0 ? `${rp(un)} not allocated yet` : `<span class="c-bad">${rp(-un)} more than income</span>`}</div></div></div>`);

  const yr = ymY(ym);
  const cols = MONTHS.map((m, i) => { const k = `${yr}-${pad(i + 1)}`; return { label: m[0], on: k === ym, top: k === ym && allocated(k) ? compact(allocated(k)) : '', vals: [{ v: allocated(k), c: 'var(--primary)' }, { v: incomeB(k), c: 'var(--line2)' }] }; });
  html += card(`${yr} at a glance`, 'Allocated vs income each month', columns(cols) + `<div class="row small muted" style="margin-top:10px;gap:14px"><span class="row" style="gap:6px">${dot('var(--primary)')}Allocated</span><span class="row" style="gap:6px">${dot('var(--line2)')}Income</span></div>`);

  const subCats = [...new Set(S.subs.filter(x => x.active).map(x => x.cat))];
  if (subCats.length) {
    const short = subCats.filter(id => catById(id) && budget(id, ym) < subsFor(id));
    html += card('Subscriptions in your budget', `${rp(subsMonthly())} a month, charged to ${esc([...new Set(S.subs.filter(x => x.active).map(x => accName(x.acc)))].join(', '))}`,
      `<div class="list">${subCats.map(id => { const v = subsFor(id), b = budget(id, ym); return `<div class="it"><div class="grow"><div class="t">${esc(catName(id))}</div><div class="s">${esc(S.subs.filter(x => x.active && x.cat === id).map(x => x.name).join(', '))}</div></div><div class="right"><div class="amt">${rp(v)}</div><div class="tiny ${b < v ? 'c-bad' : 'muted'}">${b ? `${pct(ratio(v, b))} of ${compact(b)} budget` : 'no budget'}</div></div></div>`; }).join('')}</div>` +
      (short.length ? `<button class="btn tonal" style="margin-top:10px" data-a="coverSubs">Raise ${short.length === 1 ? '1 budget' : short.length + ' budgets'} to cover subscriptions</button>` : '<div class="small c-good" style="margin-top:6px">Your budgets cover all subscriptions.</div>'));
  }
  html += `<div class="sec-title"><span>Plan for ${monthLong(ym)}</span><button class="link" data-a="copyPrev">${I.copy}Copy last month</button></div>`;
  html += `<button class="btn tonal" data-a="go" data-p="settings" style="margin-bottom:14px">${I.sliders}Add or remove income, savings, needs and wants</button>`;
  ['income', 'savings', 'needs', 'wants'].forEach(g => {
    const total = groupBudget(g, ym);
    const rows = cats(g).map(c => `<div class="it between"><div class="grow"><div class="ellip">${esc(c.name)}</div>${g !== 'income' && (spentBy(c.id, ym) || subsFor(c.id)) ? `<div class="tiny muted">${[spentBy(c.id, ym) ? `Spent ${compact(spentBy(c.id, ym))}` : '', subsFor(c.id) ? `<span class="${subsFor(c.id) > budget(c.id, ym) ? 'c-bad' : ''}">Subs ${compact(subsFor(c.id))}</span>` : ''].filter(Boolean).join(' · ')}</div>` : ''}</div><label class="money"><span>Rp</span><input inputmode="numeric" data-money data-c="budget" data-id="${c.id}" value="${budget(c.id, ym) ? group3(budget(c.id, ym)) : ''}" placeholder="0" aria-label="${esc(c.name)} budget"></label></div>`).join('');
    html += `<section class="card plan"><div class="between"><h2>${GROUPS[g]}</h2><b style="color:${GCOLOR[g]}">${rp(total)}</b></div><div class="sub">${g === 'income' ? `${cats(g).length} sources` : `${pct(ratio(total, inc))} of income`}</div><div class="list">${rows || empty('Nothing here yet. Add some in Settings.')}</div></section>`;
  });
  return html;
}

/* ================= Summary tab ================= */
function summaryHead() {
  const td = today();
  const pay = nextPayday(td), days = diffDays(td, pay);
  const lastPay = ymDay(ymAdd(pay.slice(0, 7), -1), S.settings.payday);
  const period = Math.max(1, diffDays(lastPay, pay));
  let html = '';
  html += `<section class="card hero"><div class="row"><div class="av" style="background:var(--primary);color:var(--onprimary);width:46px;height:46px;border-radius:23px">${I.cash}</div><div><b style="font-size:18px">${days === 0 ? 'Payday is today' : `Next payday in ${days} ${days === 1 ? 'day' : 'days'}`}</b><div class="small">${dayLong(pay)}</div></div></div>${bar(1 - days / period, 'var(--primary)', null, 'thick')}</section>`;
  const due = billsDueSoon();
  if (due.length) html += `<button class="hint warn" style="width:100%;text-align:left" data-a="go" data-p="bills">${I.cal}<span><b>${due.length === 1 ? '1 bill' : due.length + ' bills'} due soon:</b> ${due.map(b => esc(b.name) + ' ' + compact(b.amount)).join(', ')}</span></button>`;
  return html;
}
function summaryView() {
  const ym = UI.month, inc = incomeB(ym);
  let html = '';
  const g3 = ['needs', 'wants', 'savings'];
  html += `<div class="tiles">${g3.map(g => `<div class="tile"><div class="lbl" style="color:${GCOLOR[g]}">${GROUPS[g]}</div><div class="val">${pct(ratio(groupBudget(g, ym), inc))}</div><div class="note">${compact(groupBudget(g, ym))}</div></div>`).join('')}</div>`;

  let rec = '';
  if (inc) rec += g3.map(g => { const v = groupBudget(g, ym), f = ratio(v, inc); return `<div style="margin-bottom:12px"><div class="between"><b style="color:${GCOLOR[g]}">${GROUPS[g]}</b><span class="small muted">You ${pct(f)} · Guide ${pct(GUIDE[g])}</span></div>${bar(f, GCOLOR[g], GUIDE[g])}<div class="small muted">Suggested ${rp(Math.round(GUIDE[g] * inc))} · you planned ${rp(v)}</div></div>`; }).join('');
  html += card('Recommended for your income', 'Your plan vs the 50/30/20 guide (tick = guide)', rec + tips(planInsights(ym)));

  const lines = [...cats('savings'), ...expenseCats()].map(c => ({ name: c.name, v: budget(c.id, ym) }));
  const al = allocated(ym);
  const sl = slices(lines);
  html += card('Budget lines', 'Each line as a share of all planned money', al ? `<div style="display:grid;place-items:center">${donut(sl, { size: 190, thick: 30, label: 'Allocated', value: compact(al) })}</div>${legendBelow(sl, al)}` : empty('No budget planned for this month yet.'));

  const accRows = S.accounts.map(a => ({ a, v: sum([...cats('savings'), ...expenseCats()].filter(c => c.acc === a.id), c => budget(c.id, ym)) }));
  const noAcc = sum([...cats('savings'), ...expenseCats()].filter(c => !c.acc || !accById(c.acc)), c => budget(c.id, ym));
  if (noAcc) accRows.push({ a: { name: 'No account set' }, v: noAcc });
  html += card('By account', 'Planned savings and spending held in each account', accRows.map((r, i) => `<div style="margin-bottom:10px"><div class="between"><span>${esc(r.a.name)}</span><span class="row" style="gap:8px"><b>${rp(r.v)}</b>${pill(pct(ratio(r.v, al)))}</span></div>${bar(ratio(r.v, al), PALETTE[(i + 2) % PALETTE.length])}</div>`).join(''));

  const ranked = [...cats('savings'), ...expenseCats()].map(c => ({ c, v: budget(c.id, ym) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  html += card('Ranked by size', `Percent of total income (${rp(inc)})`, `<div class="list">${ranked.map((x, i) => `<div class="it"><div class="av" style="background:var(--sv);color:${GCOLOR[x.c.group]}">${i + 1}</div><div class="grow"><div class="t ellip">${esc(x.c.name)}</div><div class="s">${GROUPS[x.c.group]} · ${esc(accName(x.c.acc))}</div></div><div class="right"><div class="amt">${rp(x.v)}</div><div class="small" style="color:${GCOLOR[x.c.group]}">${pct(ratio(x.v, inc))}</div></div></div>`).join('') || empty('Nothing planned yet.')}</div>`);
  return html;
}

/* ================= Spending tab ================= */
function spendingView() {
  const ym = UI.month, td = today(), isNow = td.startsWith(ym);
  const bud = expenseB(ym), sp = spent(ym), left = bud - sp;
  let html = monthSel(ym);
  if (isNow) {
    const s = safeToSpend(td);
    html += `<section class="card hero"><div class="small" style="font-weight:600">Safe to spend today</div><div class="big">${rp(s.perDay)}</div><div class="small">${s.left > 0 ? `${rp(s.left)} left over ${s.days} ${s.days === 1 ? 'day' : 'days'} · payday in ${s.toPayday} ${s.toPayday === 1 ? 'day' : 'days'}` : 'Your spending budget for this month is used up.'}</div>${isBunny() && s.perDay > 0 ? `<div class="cheer">That's about ${group3(Math.floor(s.perDay / 5000))} carrots a day 🥕</div>` : isBunny() ? '<div class="cheer">Time for a carrot-only diet 🥕😅</div>' : ''}</section>`;
  }
  const f = ratio(sp, bud);
  const accChips = S.accounts.map(a => { const v = a.card ? -cardSpentIn(a.id, ym) : accountBalance(a.id, ym); return `<div class="tile" style="padding:8px 10px;min-width:84px"><div class="tiny muted ellip">${esc(a.name)}</div><b class="${v < 0 ? 'c-bad' : ''}" style="font-size:14px">${compact(v)}</b></div>`; }).join('');
  html += card('Left to spend', '', `<div class="big ${left < 0 ? 'c-bad' : ''}">${rp(left)}</div>${bar(f, usageColor(f), null, 'thick')}<div class="small muted">Spent ${rp(sp)} of ${rp(bud)} · ${pct(f)}</div><div class="row" style="overflow-x:auto;margin-top:12px;gap:8px;padding-bottom:2px">${accChips}</div>`);

  const byCat = {};
  txnsIn(ym).forEach(t => { byCat[t.cat] = (byCat[t.cat] || 0) + t.amount; });
  const sl = slices(Object.entries(byCat).map(([id, v]) => ({ name: catName(+id), v })), 6);
  html += card('By category', '', sp ? `<div class="donut-wrap">${donut(sl, { size: 130, thick: 22, label: 'Spent', value: compact(sp) })}<div class="legend">${sl.map(s => `<div class="li">${dot(s.c)}<span class="n">${esc(s.name)}</span>${pill(pct(ratio(s.v, sp)))}</div>`).join('')}</div></div>` : empty('No spending recorded this month.'));

  if (cards().length) {
    const pays = S.cardPays.filter(p => p.date.startsWith(ym)).sort((a, b) => b.date.localeCompare(a.date));
    html += card('Credit cards', "Card purchases count as spending. Paying the card bill doesn't, so nothing is counted twice.",
      cards().map(c => { const o = cardOwed(c.id), il = cardInstLeft(c.id), av = cardAvailable(c), used = (c.limit || 0) - av; return `<div style="margin-bottom:14px"><div class="between"><div class="row">${I.card}<div><b>${esc(c.name)}</b><div class="small muted">${rp(cardSpentIn(c.id, ym))} charged in ${monthName(ym)}</div></div></div><div class="right"><div class="tiny muted">You owe</div><b style="white-space:nowrap" class="${o > 0 ? 'c-bad' : 'c-good'}">${rp(o)}</b></div></div>${c.limit ? `${bar(ratio(used, c.limit), usageColor(ratio(used, c.limit)), null, 'thick')}<div class="between small"><span>Available <b class="${av < 0 ? 'c-bad' : ''}">${rp(av)}</b></span><span class="muted">limit ${rp(c.limit)}</span></div>` : `<button class="link" data-a="editAcc" data-id="${c.id}">${I.plus}Set card limit</button>`}${il ? `<div class="tiny muted">Includes ${rp(il)} of installments still to come</div>` : ''}</div>`; }).join('') +
      (S.installments.length ? `<button class="btn outline" style="margin-bottom:10px" data-a="go" data-p="installments">${I.cal}Installments (${S.installments.length})</button>` : '') +
      `<button class="btn tonal" data-a="payCard">Pay card bill</button>` +
      (pays.length ? `<div class="list" style="margin-top:12px">${pays.map(p => `<div class="it"><div class="grow small">Paid ${rp(p.amount)} to ${esc(accName(p.card))} from ${esc(accName(p.from))} · ${dayShort(p.date)}</div><button class="icon-btn" data-a="delCardPay" data-id="${p.id}" aria-label="Remove payment">${I.x}</button></div>`).join('')}</div>` : ''));
  }

  const byM = {};
  txnsIn(ym).forEach(t => { (byM[t.method] = byM[t.method] || { v: 0, n: 0 }); byM[t.method].v += t.amount; byM[t.method].n++; });
  const mRows = METHODS.filter(m => byM[m[0]]).map((m, i) => `<div style="margin-bottom:10px"><div class="between"><span class="row" style="gap:8px">${I[m[2]]}${m[1]}</span><span class="row" style="gap:8px"><span class="small muted">${rp(byM[m[0]].v)} · ${byM[m[0]].n}×</span>${pill(pct(ratio(byM[m[0]].v, sp)))}</span></div>${bar(ratio(byM[m[0]].v, sp), PALETTE[[2, 4, 3, 0, 8][METHODS.indexOf(m)]])}</div>`).join('');
  html += card('Paid with', "Share of this month's spending by payment method", mRows || empty('Nothing yet.'));

  const nd = daysIn(ym), daily = Array.from({ length: nd }, (_, i) => sum(txnsIn(ym).filter(t => +t.date.slice(8) === i + 1), t => t.amount));
  const spentDays = daily.filter(v => v > 0).length;
  const maxV = Math.max(...daily), tdDay = isNow ? parseISO(td).getDate() : 0;
  html += card('Daily spending', spentDays ? `Average ${rp(Math.round(sp / spentDays))} on days you spent` : 'Nothing spent yet', columns(daily.map((v, i) => ({ label: [1, 6, 11, 16, 21, 26, nd].includes(i + 1) ? i + 1 : '', on: i + 1 === tdDay, top: v === maxV && v > 0 ? compact(v) : '', vals: [{ v, c: i + 1 === tdDay ? 'var(--primary)' : 'var(--savings)' }] })), 120));

  const txns = txnsIn(ym).slice().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  html += `<div class="sec-title"><span>Transactions</span><span class="small muted">${txns.length}</span></div>`;
  const days = [...new Set(txns.map(t => t.date))];
  html += days.map(d => { const list = txns.filter(t => t.date === d); return card('', '', `<div class="between" style="margin-bottom:6px"><b>${dayShort(d)}</b><span class="small muted">${rp(sum(list, t => t.amount))}</span></div><div class="list">${list.map(txnRow).join('')}</div>`); }).join('') || card('', '', empty('No spending yet. Tap + to add one.'));
  return html;
}
function txnRow(t) {
  const c = catById(t.cat), col = c ? GCOLOR[c.group] : 'var(--muted)';
  return `<button class="it" style="width:100%;text-align:left" data-a="editTxn" data-id="${t.id}"><div class="av" style="background:var(--sv);color:${col}">${esc((t.desc || catName(t.cat))[0].toUpperCase())}</div><div class="grow"><div class="t ellip">${esc(t.desc || catName(t.cat))}</div><div class="s ellip">${esc(catName(t.cat))} · ${esc(accName(t.acc))} · ${t.sub ? 'Subscription' : t.inst ? 'Installment' : methodLabel(t.method)}</div></div><div class="amt">-${rp(t.amount)}</div></button>`;
}

/* ================= Report tab ================= */
/** Report tab: the old Summary (plan) and Report (actual) behind one switch. */
function reportTab() {
  const v = UI.rview || 'plan';
  const sw = `<div class="seg" style="margin-bottom:14px">${[['plan', 'Plan', 'pie'], ['actual', 'Actual', 'chart']].map(([k, l, ic]) => `<button class="${v === k ? 'on' : ''}" data-a="rview" data-v="${k}">${I[ic]}${l}</button>`).join('')}</div>`;
  return summaryHead() + monthSel(UI.month) + sw + (v === 'plan' ? summaryView() : reportView());
}
function reportView() {
  const ym = UI.month, inc = incomeB(ym), sav = savingsB(ym), sp = spent(ym), rem = remaining(ym);
  let html = '';
  const tile = (c, l, v, n) => `<div class="tile"><div class="lbl">${dot(c)}${l}</div><div class="val m ${v < 0 ? 'c-bad' : ''}">${rp(v)}</div><div class="note">${n}</div></div>`;
  html += `<div class="tiles two">${tile('var(--income)', 'Total income', inc, `${cats('income').filter(c => budget(c.id, ym)).length} sources`)}${tile('var(--savings)', 'Savings', sav, `${pct(ratio(sav, inc))} of income`)}${tile('var(--wants)', 'Spending', sp, `${pct(ratio(sp, inc))} of income`)}${tile('var(--good)', 'Remaining', rem, `${pct(ratio(rem, inc))} of income`)}</div>`;
  html += card(`Tips for ${monthName(ym)}`, 'Based on your income, budget and spending', tips(spendingInsights(ym)));
  const sr = ratio(sav, inc);
  html += card('Savings rate', '', `<div class="donut-wrap">${ring(sr, 'var(--savings)', inc ? pct(sr) : '–', 110, 12)}<div class="grow small">${inc ? `You set aside ${pct(sr)} of your income.` : 'Add income to see your savings rate.'}<div class="muted" style="margin-top:4px">Remaining = income − savings − spending</div></div></div>`);

  const ec = expenseCats().filter(c => budget(c.id, ym) || spentBy(c.id, ym));
  const legend = `<div class="row small muted" style="gap:12px;margin-bottom:10px">${dot('var(--good)')}Under 70%${dot('var(--warn)')}70–100%${dot('var(--bad)')}Over 100%</div>`;
  html += card('Budget vs actual', "How much of each budget you've used", legend + (ec.map(c => { const b = budget(c.id, ym), s = spentBy(c.id, ym), f = b ? s / b : (s ? 2 : 0); return `<div style="margin-bottom:10px"><div class="between"><span>${esc(c.name)}</span><b class="c-${usageClass(f)}">${b ? pct(f) : '–'}</b></div><div class="small muted">${rp(s)} of ${b ? rp(b) : 'no budget'}</div>${bar(b ? f : (s ? 1 : 0), usageColor(f))}</div>`; }).join('') || empty('No budgets this month.')));

  const byCat = {};
  txnsIn(ym).forEach(t => { byCat[t.cat] = (byCat[t.cat] || 0) + t.amount; });
  const sl = slices(Object.entries(byCat).map(([id, v]) => ({ name: catName(+id), v })));
  html += card('Spending by category', '', sp ? `<div style="display:grid;place-items:center">${donut(sl, { size: 190, thick: 30, label: 'Total spent', value: compact(sp) })}</div>${legendBelow(sl, sp, rp)}` : empty('No spending this month.'));

  const ndS = sum(txnsIn(ym).filter(t => catById(t.cat)?.group === 'needs'), t => t.amount);
  const wtS = sum(txnsIn(ym).filter(t => catById(t.cat)?.group === 'wants'), t => t.amount);
  const other = sp - ndS - wtS;
  html += card('Needs vs wants', 'Actual spending against plan', [['needs', ndS], ['wants', wtS]].map(([g, v]) => { const b = groupBudget(g, ym); return `<div style="margin-bottom:10px"><div class="between"><b style="color:${GCOLOR[g]}">${GROUPS[g]}</b><span class="small">${rp(v)} of ${rp(b)} · ${b ? pct(v / b) : '–'}</span></div>${bar(ratio(v, b), GCOLOR[g])}</div>`; }).join('') + (other ? `<div class="small muted">Uncategorized: ${rp(other)}</div>` : ''));

  const yr = ymY(ym);
  const months = MONTHS.map((m, i) => `${yr}-${pad(i + 1)}`);
  const ys = sum(months, spent), yi = sum(months, incomeB), ysv = sum(months, savingsB);
  html += card(`${yr} spending trend`, `Spent ${rp(ys)} this year · saved ${rp(ysv)} of ${rp(yi)} income (${pct(ratio(ysv, yi))})`, columns(months.map((k, i) => ({ label: MONTHS[i][0], on: k === ym, top: k === ym && spent(k) ? compact(spent(k)) : '', vals: [{ v: spent(k), c: k === ym ? 'var(--wants)' : 'color-mix(in srgb, var(--wants) 45%, transparent)' }, { v: expenseB(k), c: 'var(--line2)' }] }))) + `<div class="row small muted" style="margin-top:10px;gap:14px"><span class="row" style="gap:6px">${dot('var(--wants)')}Spent</span><span class="row" style="gap:6px">${dot('var(--line2)')}Budget</span></div>`);
  return html;
}

/* ================= Assets tab ================= */
function assetsView() {
  const total = assetsTotal();
  recordAssetHistory();
  const usedCur = [...new Set(S.assets.filter(a => a.kind === 'forex').map(a => a.cur))];
  const usesGold = S.assets.some(a => a.kind === 'gold' && !a.price);
  const lastAt = Object.values(S.rates).map(r => r.at).filter(Boolean).sort().pop();
  let html = `<section class="card hero"><div class="small" style="font-weight:600">Total assets</div><div class="big">${rp(total)}</div><div class="small">${S.assets.length} ${S.assets.length === 1 ? 'item' : 'items'} · everything converted to rupiah${lastAt ? ` · rates from ${dayShort(lastAt.slice(0, 10))}` : ''}</div></section>`;
  html += `<button class="btn" style="margin-bottom:14px" data-a="editAsset" data-id="0">${I.plus}Add asset</button>`;
  const groups = [...S.assetGroups, ...new Set(S.assets.map(a => a.group).filter(g => !S.assetGroups.includes(g)))];
  const gv = groups.map((g, i) => ({ name: g, v: sum(S.assets.filter(a => a.group === g), assetValue), c: PALETTE[i % PALETTE.length] })).filter(x => x.v > 0);
  if (total > 0) html += card('What you own', 'Share of total assets by group', `<div class="donut-wrap">${donut(gv, { size: 140, thick: 24, label: 'Total', value: compact(total) })}<div class="legend">${gv.map(x => `<div class="li">${dot(x.c)}<span class="n">${esc(x.name)}</span>${pill(pct(ratio(x.v, total)))}</div>`).join('')}</div></div>`);
  groups.forEach((g, gi) => {
    const items = S.assets.filter(a => a.group === g);
    if (!items.length) return;
    const v = sum(items, assetValue), col = PALETTE[gi % PALETTE.length];
    html += `<section class="card"><div class="between"><h2 class="row" style="gap:8px">${dot(col)}${esc(g)}</h2><b>${rp(v)}</b></div><div class="sub">${pct(ratio(v, total))} of your assets</div><div class="list">${items.map(a => `<button class="it" style="width:100%;text-align:left" data-a="editAsset" data-id="${a.id}"><div class="grow"><div class="t ellip">${esc(a.name)}</div><div class="s ellip">${esc(assetDetail(a))}</div></div><div class="right"><div class="amt">${rp(assetValue(a))}</div><div class="tiny muted">${pct(ratio(assetValue(a), total))}</div></div></button>`).join('')}</div></section>`;
  });
  if (!S.assets.length) html += card('', '', empty('Add what you own now: rupiah savings, US dollars, gold, stocks, mutual funds, crypto, property…'));
  const rateCodes = [...usedCur, ...(usesGold || S.assets.some(a => a.kind === 'gold') ? ['GOLD'] : [])];
  const shownCodes = rateCodes.length ? rateCodes : ['USD', 'GOLD'];
  html += card('Exchange rates', 'Used to convert forex and gold into rupiah. Tap a rate to type your own (for example your bank or Antam price). Works offline with the last saved rate.',
    `<div class="list">${shownCodes.map(c => { const r = S.rates[c] || {}; return `<button class="it" style="width:100%;text-align:left" data-a="editRate" data-v="${c}"><div class="grow"><div class="t">${c === 'GOLD' ? 'Gold, 1 gram' : `1 ${c}`}</div><div class="s">${r.src === 'estimate' || !r.rate ? '<span class="c-warn">Estimate, please update</span>' : `${r.src === 'manual' ? 'Typed by you' : 'Online rate'}${r.at ? ' · ' + dayShort(r.at.slice(0, 10)) : ''}`}</div></div><div class="amt">${r.rate ? rp(r.rate) : 'Not set'}</div></button>`; }).join('')}</div><button class="btn tonal" style="margin-top:10px" data-a="updateRates">${I.refresh}Update rates online</button><p class="tiny muted" style="margin:8px 0 0">Online gold is the world spot price converted to rupiah per gram; shop prices like Antam are usually a little higher.</p>`);
  const yr = ymY(ymNow());
  const hist = MONTHS.map((m, i) => { const k = `${yr}-${pad(i + 1)}`; return { label: m[0], on: k === ymNow(), top: k === ymNow() && S.assetHistory[k] ? compact(S.assetHistory[k]) : '', vals: [{ v: S.assetHistory[k] || 0, c: 'var(--savings)' }] }; });
  if (Object.keys(S.assetHistory).length) html += card(`${yr} total by month`, 'Your total assets as last seen in each month', columns(hist));
  html += card('Asset groups', 'Rename, add or remove the groups', `<div class="list">${S.assetGroups.map((g, i) => `<div class="it"><div class="grow">${esc(g)}</div><button class="icon-btn" data-a="editGroup" data-id="${i}" aria-label="Edit">${I.edit}</button><button class="icon-btn" data-a="delGroup" data-id="${i}" aria-label="Remove">${I.trash}</button></div>`).join('')}</div><button class="link" data-a="editGroup" data-new="1">${I.plus}Add group</button>`);
  return html;
}

/* ================= sub pages ================= */
function billsView() {
  const ym = ymNow(), td = today();
  const paidN = S.bills.filter(b => billPaid(b, ym)).length;
  const total = sum(S.bills, b => b.amount), paidV = sum(S.bills.filter(b => billPaid(b, ym)), b => b.amount);
  let html = subHeader('Bills & subscriptions');
  html += card(`${monthLong(ym)}`, `${paidN} of ${S.bills.length} paid`, `<div class="row" style="align-items:baseline;gap:6px"><span class="big">${rp(paidV)}</span><span class="small muted">of ${rp(total)}</span></div>${bar(ratio(paidV, total), 'var(--good)', null, 'thick')}<div class="small muted">Marking a bill paid also records it as spending. On iPhone, reminders show here and on the Report tab when a bill is due within 3 days.</div>`);
  html += `<button class="hint" style="width:100%;text-align:left" data-a="go" data-p="subs">${I.card}<span>Card subscriptions like Netflix are on the <b>Subscriptions</b> page and are recorded automatically.</span></button>`;
  const sorted = S.bills.slice().sort((a, b) => a.due - b.due);
  html += sorted.map(b => {
    const p = billPaid(b, ym), dueD = billDue(b, ym), dd = diffDays(td, dueD);
    const st = p ? '<span class="c-good small">Paid</span>' : dd < 0 ? `<span class="c-bad small">Overdue ${-dd} ${dd === -1 ? 'day' : 'days'}</span>` : dd <= 3 ? `<span class="c-warn small">Due ${dd === 0 ? 'today' : `in ${dd} ${dd === 1 ? 'day' : 'days'}`}</span>` : `<span class="small muted">Due in ${dd} days</span>`;
    return `<section class="card"><div class="row"><button class="av" style="background:${p ? 'var(--goodbg);color:var(--good)' : dd <= 3 ? 'var(--warnbg);color:#B98500' : 'var(--sv);color:var(--muted)'}" data-a="editBill" data-id="${b.id}">${p ? I.check : I.cal}</button><button class="grow" style="text-align:left" data-a="editBill" data-id="${b.id}"><div class="t">${esc(b.name)}</div><div class="s">Every ${ordinal(b.due)} · ${esc(catName(b.cat))} · ${esc(accName(b.acc))}</div>${st}</button><div class="right"><div class="amt" style="margin-bottom:6px">${rp(b.amount)}</div>${p ? `<button class="btn sm tonal" data-a="unpayBill" data-id="${b.id}">Undo</button>` : `<button class="btn sm" data-a="payBill" data-id="${b.id}">Mark paid</button>`}</div></div></section>`;
  }).join('') || card('', '', empty('No bills yet. Add rent, internet, BPJS, subscriptions…'));
  html += `<button class="fab" data-a="editBill" data-id="0">${I.plus}Add bill</button>`;
  return html;
}
function subsView() {
  const ym = ymNow(), td = today();
  let html = subHeader('Subscriptions');
  const act = S.subs.filter(x => x.active);
  const chargedV = sum(act.filter(x => subState(x, ym) === 'charged'), x => x.amount);
  html += card(`${rp(subsMonthly())} a month`, `${act.length} active · ${rp(subsMonthly() * 12)} a year`, `${bar(ratio(chargedV, subsMonthly()), 'var(--savings)', null, 'thick')}<div class="small muted">${rp(chargedV)} charged so far in ${monthName(ym)}. Each renewal is recorded as spending on its day, on the card and in the category you pick, so it counts in your budget. Paying the card bill later isn't counted again.</div>`);
  html += S.subs.slice().sort((a, b) => (b.active - a.active) || a.day - b.day).map(sb => {
    const st = subState(sb, ym), d = subDate(sb, ym), dd = diffDays(td, d);
    let status, btn;
    if (!sb.active) { status = '<span class="small muted">Paused</span>'; btn = ''; }
    else if (st === 'charged') { status = `<span class="c-good small">Charged ${dayShort(d)}</span>`; btn = `<button class="btn sm tonal" data-a="subUndo" data-id="${sb.id}">Undo</button>`; }
    else if (st === 'skipped') { status = '<span class="small muted">Skipped this month</span>'; btn = `<button class="btn sm" data-a="subCharge" data-id="${sb.id}">Charge</button>`; }
    else { status = `<span class="small ${dd <= 3 ? 'c-warn' : 'muted'}">Renews ${dd === 0 ? 'today' : dd > 0 ? `in ${dd} ${dd === 1 ? 'day' : 'days'}` : dayShort(d)}</span>`; btn = `<button class="btn sm outline" data-a="subCharge" data-id="${sb.id}">Charge now</button>`; }
    return `<section class="card" style="${sb.active ? '' : 'opacity:.6'}"><div class="row"><button class="av" style="background:var(--infobg);color:var(--primary)" data-a="editSub" data-id="${sb.id}">${I.card}</button><button class="grow" style="text-align:left" data-a="editSub" data-id="${sb.id}"><div class="t">${esc(sb.name)}</div><div class="s">Every ${ordinal(sb.day)} · ${esc(catName(sb.cat))} · ${esc(accName(sb.acc))}</div>${status}</button><div class="right"><div class="amt" style="margin-bottom:6px">${rp(sb.amount)}</div>${btn}</div></div></section>`;
  }).join('') || card('', '', empty('No subscriptions yet. Add Netflix, Spotify, iCloud, YouTube Premium…'));
  html += `<button class="fab" data-a="editSub" data-id="0">${I.plus}Add subscription</button>`;
  return html;
}
function goalsView() {
  const td = today();
  let html = subHeader('Savings goals');
  const T = sum(S.goals, g => g.target), Sv = sum(S.goals, g => g.saved);
  html += card('All goals', `${S.goals.length} ${S.goals.length === 1 ? 'goal' : 'goals'}`, `<div class="row" style="align-items:baseline;gap:6px"><span class="big">${rp(Sv)}</span><span class="small muted">of ${rp(T)}</span></div>${bar(ratio(Sv, T), 'var(--savings)', null, 'thick')}<div class="small muted">${pct(ratio(Sv, T))} saved</div>`);
  html += S.goals.map(g => {
    const left = Math.max(0, g.target - g.saved), f = ratio(g.saved, g.target);
    let plan = '';
    if (left === 0) plan = '<span class="c-good">Reached. Well done!</span>';
    else if (g.date) {
      const months = Math.max(1, (ymY(g.date) - ymY(td)) * 12 + ymM(g.date) - ymM(td));
      plan = g.date < td ? `<span class="c-bad">Target date passed · ${rp(left)} to go</span>` : `Save ${rp(Math.ceil(left / months))} a month to reach it by ${dateFull(g.date)}`;
    } else plan = `${rp(left)} to go`;
    return `<section class="card"><div class="between"><button style="text-align:left" class="grow" data-a="editGoal" data-id="${g.id}"><div class="t" style="font-weight:700">${esc(g.name)}</div><div class="small muted">${rp(g.saved)} of ${rp(g.target)}</div></button><b style="color:var(--savings)">${pct(f)}</b></div>${bar(f, 'var(--savings)', null, 'thick')}<div class="small muted">${plan}</div><div class="row" style="margin-top:10px"><button class="btn sm" data-a="goalAdd" data-id="${g.id}">${I.plus}Add money</button><button class="btn sm outline" data-a="goalTake" data-id="${g.id}">Take out</button></div></section>`;
  }).join('') || card('', '', empty('Add something to save up for, like a laptop or a holiday.'));
  html += `<button class="fab" data-a="editGoal" data-id="0">${I.plus}Add goal</button>`;
  return html;
}
function debtsView() {
  let html = subHeader('Debts & lending');
  html += `<div class="tiles two"><div class="tile"><div class="lbl c-good">Owed to you</div><div class="val m">${rp(owedToYou())}</div></div><div class="tile"><div class="lbl c-bad">You owe</div><div class="val m">${rp(youOwe())}</div></div></div>`;
  const td = today();
  const row = d => `<div class="it"><button class="grow" style="text-align:left" data-a="editDebt" data-id="${d.id}"><div class="t">${esc(d.person)}</div><div class="s">${esc(d.note || (d.lent ? 'You lent' : 'You borrowed'))} · ${dateFull(d.date)}${d.due && !d.settled ? ` · <span class="${d.due < td ? 'c-bad' : ''}">due ${dateFull(d.due)}</span>` : ''}</div></button><div class="right"><div class="amt ${d.settled ? 'muted' : d.lent ? 'c-good' : 'c-bad'}" style="${d.settled ? 'text-decoration:line-through' : ''}">${rp(d.amount)}</div><button class="link" data-a="settleDebt" data-id="${d.id}">${d.settled ? 'Reopen' : 'Settled'}</button></div></div>`;
  const sec = (title, list) => card(title, '', list.length ? `<div class="list">${list.map(row).join('')}</div>` : empty('Nothing here.'));
  const open = S.debts.filter(d => !d.settled);
  html += sec('People who owe you', open.filter(d => d.lent));
  html += sec('People you owe', open.filter(d => !d.lent));
  const done = S.debts.filter(d => d.settled);
  if (done.length) html += sec('Settled', done);
  html += `<button class="fab" data-a="editDebt" data-id="0">${I.plus}Add</button>`;
  return html;
}
let reviewGoal = null;
function reviewView() {
  const ym = UI.reviewMonth, inc = incomeB(ym), sav = savingsB(ym), sp = spent(ym), left = remaining(ym);
  const note = S.settings.reviews[ym];
  let html = subHeader('Monthly review') + monthSel(ym, 'rmonth');
  html += card('', '', `<div class="small muted">Left over in ${monthName(ym)}</div><div class="big ${left < 0 ? 'c-bad' : ''}">${rp(left)}</div><div class="gap"></div><div class="between small"><span>Income</span><span>${srp(inc)}</span></div><div class="between small" style="margin-top:6px"><span>Savings</span><span style="color:var(--savings)">${srp(-sav)}</span></div><div class="between small" style="margin-top:6px"><span>Spending</span><span class="c-warn">${srp(-sp)}</span></div>`);
  const ec = expenseCats().filter(c => budget(c.id, ym) || spentBy(c.id, ym));
  html += card('Budget by budget', 'Positive means money left in that budget', ec.map(c => { const v = budget(c.id, ym) - spentBy(c.id, ym); return `<div class="between small" style="padding:4px 0"><span>${esc(c.name)}</span><b class="${v < 0 ? 'c-bad' : 'c-good'}">${srp(v)}</b></div>`; }).join('') || empty('No budgets this month.'));
  let body;
  if (note) body = `<div class="hint">${I.check}<span>${esc(note)}</span></div><button class="link" data-a="reviewUndoNote">Review again</button>`;
  else if (left <= 0) body = `<p class="small muted" style="margin:0">Nothing left over to move this month.</p>`;
  else {
    if (reviewGoal && !S.goals.find(g => g.id === reviewGoal)) reviewGoal = null;
    if (!reviewGoal && S.goals[0]) reviewGoal = S.goals[0].id;
    body = (S.goals.length ? `<div class="small" style="font-weight:600;margin-bottom:8px">Move it to a savings goal</div><div class="chips" style="margin-bottom:12px">${S.goals.map(g => `<button class="chip ${g.id === reviewGoal ? 'on' : ''}" data-a="reviewPick" data-id="${g.id}">${esc(g.name)}</button>`).join('')}</div><div class="btns"><button class="btn" data-a="reviewGoal">Move ${rp(left)} to goal</button>` : '<div class="btns">') +
      `<button class="btn outline" data-a="reviewCarry">Carry over to ${monthName(ymAdd(ym, 1))}</button></div><p class="tiny muted">Carrying over adds it to next month's income as "${CARRIED}".</p>`;
  }
  html += card('Where should it go?', '', body);
  return html;
}

function settingsView() {
  const st = S.settings;
  let html = subHeader('Settings');
  if (!isStandalone()) html += `<div class="hint">${I.share}<span><b>Install on your iPhone:</b> open this page in Safari, tap the Share button, then <b>Add to Home Screen</b>. Tabung then opens full screen and works with no internet.</span></div>`;
  const th = [['system', 'System', 'phone'], ['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['bunny', 'Bunny', 'heart']];
  html += card('Theme', st.theme === 'system' ? "Follows your phone's light or dark setting" : st.theme === 'bunny' ? 'Pink Bunny: cute, pink and a little silly 🐰' : '', `<div class="seg">${th.map(([v, l, ic]) => `<button class="${st.theme === v ? 'on' : ''}" data-a="theme" data-v="${v}">${st.theme === v ? I.check : I[ic]}${l}</button>`).join('')}</div>`);
  html += card('Payday', 'Used for the countdown and safe-to-spend', `<div class="between"><span>Day ${st.payday} of every month</span><div class="row"><button class="month" style="margin:0" data-a="payday" data-d="-1"><span class="icon-btn" style="background:var(--pc);color:var(--onpc)">−</span></button><button style="margin:0" data-a="payday" data-d="1"><span class="icon-btn" style="background:var(--pc);color:var(--onpc)">+</span></button></div></div>`);
  const editRow = (title, sub, act, id) => `<div class="it"><div class="grow"><div>${esc(title)}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div><button class="icon-btn" data-a="${act}" data-id="${id}" aria-label="Edit">${I.edit}</button><button class="icon-btn" data-a="${act}Del" data-id="${id}" aria-label="Remove">${I.trash}</button></div>`;
  const addBtn = (label, act, extra = '') => `<button class="link" data-a="${act}" data-id="0" ${extra}>${I.plus}${label}</button>`;
  html += card('Accounts', 'Banks, e-wallets and credit cards. One list for budgets and spending', `<div class="list">${S.accounts.map(a => editRow(a.name, a.card ? `Credit card${a.limit ? ' · limit ' + compact(a.limit) : ''}` : isCashAcc(a) ? 'Cash' : 'Bank / e-wallet', 'editAcc', a.id)).join('')}</div>${addBtn('Add account', 'editAcc')}`);
  ['income', 'savings', 'needs', 'wants'].forEach(g => {
    html += card(`<span class="between">${g === 'income' ? 'Income sources' : GROUPS[g]}${dot(GCOLOR[g])}</span>`, '', `<div class="list">${cats(g).map(c => editRow(c.name, esc(c.acc ? accName(c.acc) : 'No account'), 'editCat', c.id)).join('')}</div>${addBtn(`Add ${g === 'income' ? 'income' : GROUPS[g].toLowerCase()} category`, 'editCat', `data-g="${g}"`)}`);
  });
  html += card('Descriptions', 'Quick picks under the Description box when adding spending', `<div class="list">${st.descriptions.map((d, i) => editRow(d, '', 'editDesc', i)).join('')}</div>${addBtn('Add description', 'editDesc', 'data-new="1"')}`);
  html += card('Quick add', 'One-tap spending shown at the top of the + form', `<div class="list">${S.templates.map(t => editRow(`${t.name} · ${rp(t.amount)}`, `${esc(catName(t.cat))} · ${esc(accName(t.acc))} · ${methodLabel(t.method)}`, 'editTpl', t.id)).join('')}</div>${addBtn('Add quick add', 'editTpl')}`);
  html += card('Alerts', '', `<label class="toggle"><span><div>Budget alerts</div><div class="small muted">Shows a message when a category reaches 80% and 100% of its budget</div></span><span class="sw"><input type="checkbox" data-c="alerts" ${st.alerts ? 'checked' : ''}><i></i></span></label>`);
  html += card('App lock', st.pin ? 'Tabung asks for your PIN when it opens' : 'Ask for a PIN when Tabung opens', st.pin ? `<div class="btns"><button class="btn tonal" data-a="setPin">${I.lock}Change PIN</button><button class="btn danger" data-a="removePin">Turn off app lock</button></div>` : `<button class="btn tonal" data-a="setPin">${I.lock}Set a PIN</button>`);
  html += card('Backup', "Your data lives only on this phone, and the home-screen app keeps its own copy separate from Safari. Save a backup file now and then (for example to iCloud Drive).", `<div class="small" style="margin-bottom:10px">On this phone now: ${describe(S)}.</div><div class="btns"><button class="btn tonal" data-a="backup">${I.down}Save backup file</button><label class="btn outline">${I.up}Restore from backup<input type="file" data-c="restore" hidden></label>${UI.snapshot ? `<button class="btn outline" data-a="undoRestore">${I.back3}Undo last restore</button>` : ''}</div>`);
  html += card('Data', '', `<div class="btns"><button class="btn danger" data-a="clearMoney">Clear all budgets and spending</button><button class="btn danger" data-a="eraseAll">Erase everything and start over</button></div>`);
  html += card('About Tabung on iPhone', '', `<p class="small muted" style="margin:0">Works fully offline once opened; nothing is sent to any server. The home-screen widget and background notifications from the Android app aren't available for iPhone web apps, so bill reminders and budget alerts appear inside the app. Subscriptions are recorded when you open Tabung on or after their renewal day. Face ID isn't used; the app lock uses a PIN.</p><p class="tiny muted" style="margin:8px 0 0">Version ${APP_VERSION} (web)</p>`);
  return html;
}

/* ================= first run & lock ================= */
function welcomeView() {
  return `<div class="welcome"><img src="icons/mark.png" alt=""><h1>Welcome to Tabung</h1><p>Plan your month, record spending in seconds and see where your rupiah go. Everything stays on this phone.</p>
  <div class="btns"><button class="btn" data-a="start" data-v="example">Start with example data</button><button class="btn outline" data-a="start" data-v="empty">Start empty</button></div>
  <p class="small" style="margin-top:14px">Example data fills this month with the spreadsheet's sample so every chart has something to show. You can clear it later in Settings.</p>
  ${isStandalone() ? '' : `<section class="card" style="text-align:left;margin-top:20px"><h2>Install on iPhone</h2><div class="gap"></div><ol class="steps"><li>Open this page in <b>Safari</b>.</li><li>Tap the <b>Share</b> button.</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol><p class="small muted" style="margin:8px 0 0">Then open Tabung from the home screen. It runs full screen and works without internet.</p></section>`}</div>`;
}
let pinEntry = '';
function lockView() {
  const len = S.settings.pin.len;
  return `<div class="lock">${isBunny() ? bunny(84) : '<img src="icons/mark.png" alt="">'}<b style="font-size:19px">${isBunny() ? 'Psst… the secret carrot code?' : 'Enter your PIN'}</b><div class="pins" id="pins">${Array.from({ length: len }, (_, i) => `<i class="${i < pinEntry.length ? 'on' : ''}"></i>`).join('')}</div>${keypad('unlockKey')}</div>`;
}
const keypad = act => `<div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-a="${act}" data-v="${n}">${n}</button>`).join('')}<span></span><button data-a="${act}" data-v="0">0</button><button class="ghost" data-a="${act}" data-v="bs" aria-label="Delete">${I.bs}</button></div>`;
async function hashPin(salt, pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* ================= sheets (forms) ================= */
let F = null; // spending form state
function openSpend(t) {
  const firstBank = defaultAcc();
  F = t ? { ...t, amountS: group3(t.amount) } : { id: 0, amountS: '', method: 'qris', cat: null, acc: firstBank, date: today(), desc: '' };
  UI.sheet = { kind: 'spend' };
  renderSheet();
}
function spendSheet() {
  const amt = parseMoney(F.amountS);
  const chip = (on, act, v, label, ic = '') => `<button class="chip ${on ? 'on' : ''}" data-a="${act}" data-v="${v}">${ic}${label}</button>`;
  let h = `<div class="ph"><button class="icon-btn" data-a="closeSheet" aria-label="Close">${I.x}</button><h2>${F.id ? 'Edit spending' : 'New spending'}</h2></div>`;
  if (!F.id && S.templates.length) h += `<div class="lbl-g" style="margin-top:4px;color:var(--primary)">Quick add · one tap saves</div><div class="chips">${S.templates.map(t => `<button class="chip" data-a="quick" data-id="${t.id}">${I.bolt}${esc(t.name)} · ${compact(t.amount)}</button>`).join('')}</div><div class="gap"></div>`;
  h += `<div class="field" style="margin-top:12px"><input class="input amount-in" inputmode="numeric" data-money data-i="f_amount" placeholder="Rp 0" value="${F.amountS ? 'Rp ' + F.amountS : ''}" aria-label="Amount"></div>`;
  h += `<div class="lbl-g">Paid with</div><div class="chips">${METHODS.map(m => chip(F.method === m[0], 'f_method', m[0], m[1], I[m[2]])).join('')}</div>`;
  ['needs', 'wants'].forEach(g => { if (cats(g).length) h += `<div class="lbl-g" style="color:${GCOLOR[g]}">${GROUPS[g]}</div><div class="chips">${cats(g).map(c => chip(F.cat === c.id, 'f_cat', c.id, esc(c.name))).join('')}</div>`; });
  h += `<div class="small" id="f_hint" style="margin-top:10px">${spendHint()}</div>`;
  h += `<div class="lbl-g">From account</div><div class="chips">${S.accounts.map(a => chip(F.acc === a.id, 'f_acc', a.id, esc(a.name), a.card ? I.card : isCashAcc(a) ? I.cash : '')).join('')}</div>`;
  if (!S.accounts.length) h += `<div class="small c-bad" style="margin-top:6px">Add an account in Settings first.</div>`;
  if (isCard(F.acc)) {
    const c = accById(F.acc), old = F.id ? S.txns.find(t => t.id === F.id) : null;
    const avail = cardAvailable(c) + (old && old.acc === c.id && old.date <= today() ? old.amount : 0) - amt;
    h += `<div class="small" style="margin-top:8px">${c.limit ? `Card limit left after this: <b class="${avail < 0 ? 'c-bad' : ''}">${rp(avail)}</b> of ${rp(c.limit)}${avail < 0 ? ' · over the limit' : ''}` : 'No limit set for this card. Add one in Settings → Accounts.'}</div>`;
  } else if (F.acc) {
    const linked = S.assets.filter(a => a.acc === F.acc && a.kind === 'idr');
    if (linked.length) h += `<div class="small muted" style="margin-top:8px">Comes out of ${esc(linked.map(a => a.name).join(', '))} on the Assets tab (${rp(sum(linked, assetValue))} now).</div>`;
  }
  h += `<div class="lbl-g">Date</div><input class="input" type="date" data-i="f_date" value="${F.date}">`;
  h += `<div class="lbl-g">Description</div><input class="input" data-i="f_desc" value="${esc(F.desc)}" placeholder="Description (optional)" maxlength="80"><div class="chips" style="margin-top:8px">${S.settings.descriptions.map((d, i) => chip(F.desc === d, 'f_desc', i, esc(d))).join('')}</div>`;
  h += `<div class="btns" style="margin-top:20px"><button class="btn" data-a="f_save" ${amt > 0 && F.cat && F.acc ? '' : 'disabled'}>Save spending</button>${F.id && F.inst ? `<button class="btn tonal" data-a="go" data-p="installments">${I.cal}Part of an installment · view</button>` : ''}${F.id && !F.inst && isCard(F.acc) ? `<button class="btn tonal" data-a="f_inst">${I.cal}Turn into installment</button>` : ''}${F.id && !F.inst ? `<button class="btn danger" data-a="f_delete">${I.trash}Delete</button>` : ''}</div>`;
  return `<div class="overlay"><div class="panel full">${h}</div></div>`;
}
function spendHint() {
  if (!F.cat || !catById(F.cat)) return '';
  const amt = parseMoney(F.amountS), ym = F.date.slice(0, 7), b = budget(F.cat, ym);
  const old = F.id ? S.txns.find(t => t.id === F.id) : null;
  const before = spentBy(F.cat, ym) - (old && old.cat === F.cat && old.date.startsWith(ym) ? old.amount : 0);
  const after = before + amt;
  return b ? `${esc(catName(F.cat))}: ${pct(before / b)} used → <b class="c-${usageClass(after / b)}">${pct(after / b)}</b> of ${rp(b)} after this` : `${esc(catName(F.cat))} has no budget in ${monthName(ym)}`;
}
function saveSpend() {
  const amount = parseMoney(F.amountS);
  if (!amount || !F.cat || !F.acc) return;
  const t = { id: F.id || nid(), date: F.date || today(), desc: F.desc.trim(), cat: F.cat, amount, acc: F.acc ?? null, method: F.method };
  const old = F.id && S.txns.find(x => x.id === F.id); if (old?.sub) t.sub = old.sub; if (old?.inst) { t.inst = old.inst; t.instNo = old.instNo; }
  const before = t.date.slice(0, 7);
  commit(() => {
    const i = S.txns.findIndex(x => x.id === t.id);
    if (i >= 0) S.txns[i] = t; else S.txns.push(t);
  });
  closeSheet();
  if (!F.id) budgetAlert(t, before); else toast('Saved');
}
function budgetAlert(t, ym) {
  const b = budget(t.cat, ym);
  const after = spentBy(t.cat, ym), prev = after - t.amount;
  let msg = `Saved ${rp(t.amount)} · ${catName(t.cat)}`;
  if (S.settings.alerts && b) {
    if (prev <= b && after > b) msg = `${catName(t.cat)} is over budget: ${pct(after / b)} of ${rp(b)}`;
    else if (prev < b && after >= b) msg = `${catName(t.cat)} budget is used up (100%)`;
    else if (prev < 0.8 * b && after >= 0.8 * b) msg = `${catName(t.cat)} is at ${pct(after / b)} of its budget`;
  }
  toast(msg);
}

/** Generic form sheet. fields: [{k, label, type: text|money|select|toggle|date|day, opts:[[v,l]], ph}] */
function openForm(spec) { UI.sheet = { kind: 'form', ...spec }; renderSheet(); setTimeout(() => $('#sheet .input')?.focus(), 250); }
function formSheet(sp) {
  const v = sp.values || {};
  const f = sp.fields.filter(x => !x.when || x.when(v)).map(x => {
    const val = v[x.k];
    if (x.type === 'toggle') return `<label class="toggle"><span><div>${x.label}</div>${x.help ? `<div class="small muted">${x.help}</div>` : ''}</span><span class="sw"><input type="checkbox" name="${x.k}" ${val ? 'checked' : ''} ${x.refresh ? 'data-refresh="1"' : ''}><i></i></span></label>`;
    let input;
    if (x.type === 'select') input = `<select class="input" name="${x.k}" ${x.refresh ? 'data-refresh="1"' : ''}>${x.opts.map(([ov, ol]) => `<option value="${esc(ov)}" ${String(ov) === String(val ?? '') ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select>`;
    else if (x.type === 'money') input = `<input class="input" name="${x.k}" inputmode="numeric" data-money placeholder="Rp 0" value="${val ? 'Rp ' + group3(val) : ''}">`;
    else if (x.type === 'date') input = `<input class="input" type="date" name="${x.k}" value="${val || ''}">`;
    else if (x.type === 'day') input = `<input class="input" name="${x.k}" inputmode="numeric" maxlength="2" value="${val || ''}" placeholder="1–31">`;
    else input = `<input class="input" name="${x.k}" value="${esc(val ?? '')}" placeholder="${esc(x.ph || '')}" maxlength="60" autocomplete="off" ${x.dec ? 'inputmode="decimal"' : ''}>`;
    return `<div class="field"><label>${x.label}</label>${input}${x.help ? `<div class="tiny muted" style="margin-top:4px">${x.help}</div>` : ''}</div>`;
  }).join('');
  return `<div class="overlay" data-a="overlay"><div class="panel"><div class="ph"><button class="icon-btn" data-a="closeSheet" aria-label="Close">${I.x}</button><h2>${sp.title}</h2></div>${sp.note ? `<p class="small muted" style="margin:0 0 12px">${sp.note}</p>` : ''}<form id="gform">${f}<div class="btns" style="margin-top:8px"><button class="btn" type="submit">${sp.saveLabel || 'Save'}</button>${sp.onDelete ? `<button class="btn danger" type="button" data-a="formDelete">${I.trash}${sp.deleteLabel || 'Delete'}</button>` : ''}</div></form></div></div>`;
}
function readForm(sp) {
  const fm = $('#gform'), out = {};
  sp.fields.forEach(x => {
    const el = fm.elements[x.k];
    if (!el) return;
    if (x.type === 'toggle') out[x.k] = el.checked;
    else if (x.type === 'money') out[x.k] = parseMoney(el.value);
    else if (x.type === 'day') out[x.k] = clamp(parseInt(el.value, 10) || 1, 1, 31);
    else if (x.type === 'select') { const raw = el.value; out[x.k] = raw === '' ? null : (x.num ? +raw : raw); }
    else out[x.k] = el.value.trim() || (x.type === 'date' ? null : '');
  });
  return out;
}
function confirmSheet(title, text, yesLabel, onYes) { UI.sheet = { kind: 'confirm', title, text, yesLabel, onYes }; renderSheet(); }
function pinSheet() {
  const s = UI.sheet;
  return `<div class="overlay"><div class="panel full"><div class="ph"><button class="icon-btn" data-a="closeSheet" aria-label="Close">${I.x}</button><h2>${s.step === 1 ? 'Choose a PIN' : 'Enter it again'}</h2></div><div class="lock" style="min-height:70vh"><span class="small muted">${s.step === 1 ? '4 to 6 digits. Tap OK when done.' : 'To make sure it matches'}</span><div class="pins" id="pins">${Array.from({ length: Math.max(4, s.entry.length) }, (_, i) => `<i class="${i < s.entry.length ? 'on' : ''}"></i>`).join('')}</div>${keypad('pinKey')}<button class="btn" style="max-width:260px" data-a="pinOk" ${s.entry.length >= 4 ? '' : 'disabled'}>OK</button></div></div></div>`;
}
function renderSheet() {
  const el = $('#sheet'), s = UI.sheet;
  if (!s) { el.innerHTML = ''; document.body.classList.remove('noscroll'); return; }
  document.body.classList.add('noscroll');
  const keep = el.querySelector('.panel')?.scrollTop || 0;
  if (s.kind === 'spend') el.innerHTML = spendSheet();
  else if (s.kind === 'form') el.innerHTML = formSheet(s);
  else if (s.kind === 'pin') el.innerHTML = pinSheet();
  else if (s.kind === 'backupDone') el.innerHTML = `<div class="overlay" data-a="overlay"><div class="panel"><div class="ph"><button class="icon-btn" data-a="closeSheet" aria-label="Close">${I.x}</button><h2>Your backup file</h2></div><p class="small" style="margin:0 0 14px">Tap <b>Download</b>, then save it to Files. If nothing happens, tap <b>Copy backup text</b> and paste it into a note; you can restore from a saved text file too.</p><div class="btns"><a class="btn" href="${s.url}" download="${s.name}">${I.down}Download ${esc(s.name)}</a><button class="btn outline" data-a="copyBackup">${I.copy}Copy backup text</button></div></div></div>`;
  else if (s.kind === 'confirm') el.innerHTML = `<div class="overlay" data-a="overlay"><div class="panel"><div class="ph"><h2>${s.title}</h2></div><p class="small" style="margin:0 0 16px">${s.text}</p><div class="btns"><button class="btn" style="background:var(--bad);color:#fff" data-a="confirmYes">${s.yesLabel}</button><button class="btn outline" data-a="closeSheet">Cancel</button></div></div></div>`;
  const p = el.querySelector('.panel'); if (p && s.keepScroll) p.scrollTop = keep;
  s.keepScroll = true;
  const fm = $('#gform');
  if (fm) fm.onsubmit = e => { e.preventDefault(); const vals = readForm(s); if (s.onSave(vals) !== false) closeSheet(); };
}
function closeSheet() { UI.sheet = null; renderSheet(); }

/* ================= form specs ================= */
const catOpts = (groups = ['needs', 'wants']) => groups.flatMap(g => cats(g).map(c => [c.id, `${GROUPS[g]} · ${c.name}`]));
const accOpts = () => [['', 'No account'], ...S.accounts.map(a => [a.id, a.name + (a.card ? ' (card)' : '')])];
const accOptsReq = () => S.accounts.map(a => [a.id, a.name + (a.card ? ' (card)' : '')]);
const methodOpts = () => METHODS.map(m => [m[0], m[1]]);
function editAccount(id) {
  const a = accById(id);
  openForm({
    title: a ? 'Edit account' : 'New account', values: a || { card: false },
    fields: [{ k: 'name', label: 'Name', ph: 'BCA, GoPay, Jenius, Cash…' }, { k: 'limit', label: 'Credit limit', type: 'money', when: v => v.card, help: 'Available limit = limit − what you owe − installments still to come.' }, { k: 'card', label: 'Credit card or paylater', type: 'toggle', refresh: true, help: 'Spending on it counts normally; what you owe is tracked until you pay the bill.' }],
    onSave: v => { if (!v.name) return toastFalse('Give it a name'); if (!v.card) v.limit = 0; commit(() => { if (a) Object.assign(a, v); else S.accounts.push({ id: nid(), ...v }); }); },
  });
}
function editCategory(id, g) {
  const c = catById(id);
  const grp = c ? c.group : g;
  openForm({
    title: c ? `Edit ${GROUPS[grp].toLowerCase()} line` : `New ${grp === 'income' ? 'income source' : GROUPS[grp].toLowerCase() + ' category'}`, values: c || { acc: defaultAcc() },
    fields: [{ k: 'name', label: 'Name' }, { k: 'acc', label: 'Account', type: 'select', num: true, opts: accOpts(), help: 'Which account this money sits in (used on the Report tab, Plan view).' }],
    onSave: v => { if (!v.name) return toastFalse('Give it a name'); commit(() => { if (c) Object.assign(c, v); else S.cats.push({ id: nid(), group: grp, ...v }); }); },
  });
}
function editBill(id) {
  const b = S.bills.find(x => x.id === id);
  if (!catOpts().length) return toast('Add a needs or wants category first');
  openForm({
    title: b ? 'Edit bill' : 'New bill', values: b || { due: 1, method: 'transfer', cat: catOpts()[0][0], acc: defaultAcc() },
    fields: [{ k: 'name', label: 'Name', ph: 'Netflix, Internet, BPJS…' }, { k: 'amount', label: 'Amount', type: 'money' }, { k: 'due', label: 'Due day of the month', type: 'day' }, { k: 'cat', label: 'Category', type: 'select', num: true, opts: catOpts() }, { k: 'acc', label: 'Paid from', type: 'select', num: true, opts: accOptsReq(), help: 'Pick your credit card if it is charged to the card.' }, { k: 'method', label: 'Paid with', type: 'select', opts: methodOpts() }],
    onSave: v => { if (!v.name || !v.amount) return toastFalse('Add a name and amount'); if (isCard(v.acc)) v.method = 'card'; commit(() => { if (b) Object.assign(b, v); else S.bills.push({ id: nid(), ...v }); }); },
    onDelete: b ? () => commit(() => { S.bills = S.bills.filter(x => x !== b); Object.keys(S.billPaid).filter(k => k.startsWith(b.id + '|')).forEach(k => delete S.billPaid[k]); }) : null,
  });
}
function editSub(id) {
  const sb = S.subs.find(x => x.id === id);
  if (!catOpts().length) return toast('Add a needs or wants category first');
  const ent = cats('wants').find(c => /entertain|hiburan/i.test(c.name)) || cats('wants')[0];
  const ym = ymNow();
  openForm({
    title: sb ? 'Edit subscription' : 'New subscription',
    note: 'Recorded as spending automatically on each renewal day. You can undo a month on the Subscriptions page.',
    values: sb || { day: parseISO(today()).getDate(), cat: (ent || catById(catOpts()[0][0])).id, acc: cards()[0]?.id ?? banks()[0]?.id ?? null, start: subDate({ day: parseISO(today()).getDate() }, ym), active: true },
    fields: [{ k: 'name', label: 'Name', ph: 'Netflix, Spotify, iCloud…' }, { k: 'amount', label: 'Amount each month', type: 'money' }, { k: 'day', label: 'Renews on day', type: 'day' },
      { k: 'cat', label: 'Budget category', type: 'select', num: true, opts: catOpts(), help: 'It counts against this budget on the Budget, Spending and Report tabs.' },
      { k: 'acc', label: 'Charged to', type: 'select', num: true, opts: accOptsReq() },
      { k: 'start', label: 'First renewal to record', type: 'date', help: 'Renewals from this date on are added to spending. Pick a past date to fill in earlier months.' },
      { k: 'active', label: 'Active', type: 'toggle', help: 'Turn off to pause it. Past charges stay in spending.' }],
    onSave: v => {
      if (!v.name || !v.amount) return toastFalse('Add a name and amount');
      v.start = v.start || today();
      let made = [];
      commit(() => { if (sb) Object.assign(sb, v); else S.subs.push({ id: nid(), ...v }); made = runSubscriptions(); });
      if (made.length) toast(`Recorded ${made.length} ${made.length === 1 ? 'charge' : 'charges'} for ${v.name}`);
    },
    onDelete: sb ? () => commit(() => { S.subs = S.subs.filter(x => x !== sb); S.txns.forEach(t => { if (t.sub === sb.id) delete t.sub; }); Object.keys(S.subCharged).concat(Object.keys(S.subSkipped)).filter(k => k.startsWith(sb.id + '|')).forEach(k => { delete S.subCharged[k]; delete S.subSkipped[k]; }); }) : null,
    deleteLabel: 'Delete subscription (keeps past spending)',
  });
}
function editAsset(id) {
  const a = S.assets.find(x => x.id === id);
  const guessKind = g => /forex|valas|currency/i.test(g) ? 'forex' : /gold|emas/i.test(g) ? 'gold' : /stock|saham|crypto|fund|reksa/i.test(g) ? 'units' : 'idr';
  const v0 = a ? { ...a, value: a.kind === 'idr' ? assetValue(a) : a.value, qtyS: a.qty != null ? fmtNum(a.qty) : '', priceS: a.price ? group3(a.price) : '' } : { group: S.assetGroups[0], kind: guessKind(S.assetGroups[0] || ''), cur: 'USD' };
  openForm({
    title: a ? 'Edit asset' : 'New asset', values: v0,
    fields: [
      { k: 'name', label: 'Name', ph: 'BCA savings, USD cash, Antam 10 g…' },
      { k: 'group', label: 'Group', type: 'select', opts: [...new Set([...S.assetGroups, ...(a ? [a.group] : [])])].map(g => [g, g]), refresh: true },
      { k: 'kind', label: 'How to value it', type: 'select', opts: KINDS, refresh: true },
      { k: 'value', label: 'Amount', type: 'money', when: v => v.kind === 'idr' },
      { k: 'cur', label: 'Currency code', ph: 'USD, SGD, EUR, JPY…', when: v => v.kind === 'forex', help: 'Three-letter code. Converted with the rate on the Assets tab.' },
      { k: 'qtyS', label: 'How much', type: 'text', dec: true, when: v => v.kind !== 'idr', ph: '1.000 or 2,5', help: 'For gold: grams. For stocks: number of shares. For crypto: coins.' },
      { k: 'priceS', label: 'Price per unit in rupiah', type: 'text', dec: true, when: v => v.kind === 'units' || v.kind === 'gold', help: 'For gold, leave empty to use the gold rate on the Assets tab.' },
      { k: 'acc', label: 'Linked account', type: 'select', num: true, opts: [['', 'Not linked'], ...banks().map(x => [x.id, x.name])], when: v => v.kind === 'idr', help: 'Spending and card bill payments from this account lower this asset automatically. Type the real balance above whenever you check it.' },
      { k: 'note', label: 'Note (optional)' },
    ],
    onSave: v => {
      if (!v.name) return toastFalse('Give it a name');
      const rec = { name: v.name, group: v.group, kind: v.kind, note: v.note || '' };
      if (v.kind === 'idr') { rec.value = v.value || 0; rec.acc = v.acc || null; rec.since = S.nextId; }
      else {
        rec.qty = parseNum(v.qtyS);
        if (v.kind === 'forex') { rec.cur = (v.cur || 'USD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); if (!S.rates[rec.cur]) S.rates[rec.cur] = { rate: 0, at: null, src: 'estimate' }; }
        if (v.kind === 'units' || v.kind === 'gold') rec.price = Math.round(parseNum(v.priceS)) || 0;
      }
      commit(() => { if (a) { ['value', 'qty', 'cur', 'price', 'acc', 'since'].forEach(k => delete a[k]); Object.assign(a, rec); } else S.assets.push({ id: nid(), ...rec }); });
      if (rec.kind === 'forex' && !rateOf(rec.cur)) toast(`Set the ${rec.cur} rate on the Assets tab`);
    },
    onDelete: a ? () => commit(() => { S.assets = S.assets.filter(x => x !== a); }) : null,
  });
}
function editRate(code) {
  const r = S.rates[code] || {};
  openForm({
    title: code === 'GOLD' ? 'Gold price per gram' : `Rate for 1 ${code}`, values: { rate: r.rate || 0 },
    fields: [{ k: 'rate', label: code === 'GOLD' ? 'Rupiah per gram' : `Rupiah for 1 ${code}`, type: 'money' }],
    onSave: v => { if (!v.rate) return toastFalse('Enter the rate'); commit(() => { S.rates[code] = { rate: v.rate, at: new Date().toISOString(), src: 'manual' }; }); },
  });
}
async function updateRates() {
  if (!navigator.onLine) return toast("You're offline. Using the last saved rates.");
  toast('Updating rates…');
  const at = new Date().toISOString();
  let got = 0, usd = 0;
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/IDR', { cache: 'no-store' }).then(x => x.json());
    if (r && r.rates) {
      const codes = new Set([...Object.keys(S.rates).filter(c => c !== 'GOLD'), ...S.assets.filter(a => a.kind === 'forex').map(a => a.cur)]);
      codes.forEach(c => { const per = r.rates[c]; if (per > 0) { S.rates[c] = { rate: Math.round((1 / per) * 100) / 100, at, src: 'online' }; got++; } });
      if (r.rates.USD > 0) usd = 1 / r.rates.USD;
    }
  } catch (e) { console.warn('fx', e); }
  try {
    const g = await fetch('https://api.gold-api.com/price/XAU', { cache: 'no-store' }).then(x => x.json());
    if (!usd) usd = rateOf('USD');
    if (g && g.price > 0 && usd > 0) { S.rates.GOLD = { rate: Math.round((g.price / 31.1035) * usd), at, src: 'online' }; got++; }
  } catch (e) { console.warn('gold', e); }
  persist(); rerender();
  toast(got ? `Updated ${got} ${got === 1 ? 'rate' : 'rates'}` : "Couldn't reach the rate service. Kept the saved rates.");
}
function editGroup(i, isNew) {
  const old = S.assetGroups[i];
  openForm({
    title: isNew ? 'New group' : 'Rename group', values: { g: isNew ? '' : old }, fields: [{ k: 'g', label: 'Group name', ph: 'Deposits, Bonds, Pension…' }],
    onSave: v => { if (!v.g) return toastFalse('Type a name'); commit(() => { if (isNew) { if (!S.assetGroups.includes(v.g)) S.assetGroups.push(v.g); } else { S.assetGroups[i] = v.g; S.assets.forEach(a => { if (a.group === old) a.group = v.g; }); } }); },
  });
}
/** Start an installment from a card spending (t), or edit an existing one (inst). */
function installmentForm(t, inst) {
  const base = inst || { name: t.desc || catName(t.cat), price: t.amount, cat: t.cat, tenor: 3, rate: 0, start: t.date.slice(0, 7) };
  openForm({
    title: inst ? 'Edit installment' : 'Turn into installment',
    note: inst ? `${esc(accName(inst.card))} · ${instCharged(inst).length} of ${inst.tenor} months recorded so far.` : `The ${rp(t.amount)} spending is replaced by monthly spendings on ${esc(accName(t.acc))}, one each month on day ${parseISO(t.date).getDate()}. Nothing is counted twice, and you can undo it.`,
    values: { ...base, rateS: String(base.rate || 0).replace('.', ','), startD: ymDay(base.start, 1) },
    fields: [
      { k: 'name', label: 'Name' },
      { k: 'price', label: 'Price', type: 'money' },
      { k: 'tenor', label: 'Months', type: 'select', num: true, opts: Array.from({ length: 12 }, (_, i) => [i + 1, `${i + 1} ${i ? 'months' : 'month'}`]) },
      { k: 'rateS', label: 'Interest per month (%)', dec: true, ph: '0', help: 'Flat interest on the price each month, e.g. 0 for 0% cicilan, 1,75 for 1,75%.' },
      { k: 'cat', label: 'Budget category', type: 'select', num: true, opts: catOpts() },
      { k: 'startD', label: 'First monthly payment', type: 'date', help: 'Months before today are recorded right away.' },
    ],
    saveLabel: inst ? 'Save' : 'Split into monthly payments',
    onSave: v => {
      if (!v.price || !v.name) return toastFalse('Add a name and price');
      const rate = parseNum(v.rateS);
      if (rate < 0 || rate > 10) return toastFalse('Interest should be between 0 and 10% a month');
      const start = (v.startD || today()).slice(0, 7);
      let i;
      commit(() => {
        if (inst) { Object.assign(inst, { name: v.name, price: v.price, tenor: v.tenor, rate, cat: v.cat, start }); i = inst; rebuildInstallment(inst); }
        else {
          i = { id: nid(), name: v.name, price: v.price, tenor: v.tenor, rate, cat: v.cat, start, day: parseISO(t.date).getDate(), card: t.acc, orig: { ...t } };
          S.txns = S.txns.filter(x => x.id !== t.id); unlinkTxn(t.id);
          S.installments.push(i); runInstallments();
        }
      });
      toast(`${i.tenor} × ${rp(instMonthly(i))} a month${i.rate ? ` (total ${rp(instTotal(i))})` : ''}`);
    },
    onDelete: inst ? () => confirmSheet('Undo this installment?', `Removes its monthly spendings and puts back the original ${rp(inst.orig?.amount || inst.price)} spending.`, 'Undo installment', () => { commit(() => undoInstallment(inst)); toast('Installment undone'); }) : null,
    deleteLabel: 'Undo installment',
  });
}
function installmentsView() {
  let html = subHeader('Installments');
  const all = S.installments.slice().sort((a, b) => instLeft(b) - instLeft(a));
  const left = sum(all, instLeft);
  html += card(`${rp(left)} still to pay`, `${all.length} ${all.length === 1 ? 'installment' : 'installments'}`, `<p class="small muted" style="margin:0">To start one, open a credit card spending and tap <b>Turn into installment</b>. Each month's payment is recorded as spending on its day, so it counts in that month's budget. The part still to pay is held against the card limit.</p>`);
  html += all.map(i => {
    const n = instCharged(i).length, f = n / i.tenor;
    const next = n < i.tenor ? instDate(i, n) : null;
    return `<section class="card"><button style="width:100%;text-align:left" data-a="editInst" data-id="${i.id}"><div class="between"><div class="t">${esc(i.name)}</div><b>${rp(instMonthly(i))}<span class="small muted">/mo</span></b></div><div class="s">${esc(accName(i.card))} · ${esc(catName(i.cat))} · ${i.rate ? `${String(i.rate).replace('.', ',')}% a month` : '0% interest'}</div>${bar(f, 'var(--primary)', null, 'thick')}<div class="between small"><span>${n} of ${i.tenor} paid</span><span class="muted">${next ? `Next ${dayShort(next)}` : 'Done'}</span></div><div class="tiny muted" style="margin-top:4px">Price ${rp(i.price)} · total ${rp(instTotal(i))}${i.rate ? ` (interest ${rp(instTotal(i) - i.price)})` : ''} · ${rp(instLeft(i))} left</div></button></section>`;
  }).join('') || card('', '', empty('No installments yet.'));
  return html;
}
function editGoal(id) {
  const g = S.goals.find(x => x.id === id);
  openForm({
    title: g ? 'Edit goal' : 'New goal', values: g || {},
    fields: [{ k: 'name', label: 'Name', ph: 'New laptop' }, { k: 'target', label: 'Target amount', type: 'money' }, { k: 'saved', label: 'Saved so far', type: 'money' }, { k: 'date', label: 'Target date (optional)', type: 'date' }],
    onSave: v => { if (!v.name || !v.target) return toastFalse('Add a name and target'); commit(() => { if (g) Object.assign(g, v); else S.goals.push({ id: nid(), ...v }); }); },
    onDelete: g ? () => commit(() => { S.goals = S.goals.filter(x => x !== g); }) : null,
  });
}
function editDebt(id) {
  const d = S.debts.find(x => x.id === id);
  openForm({
    title: d ? 'Edit' : 'New debt or loan', values: d ? { ...d, kind: d.lent ? 'lent' : 'owe' } : { kind: 'lent', date: today() },
    fields: [{ k: 'kind', label: 'Type', type: 'select', opts: [['lent', 'I lent money (they owe me)'], ['owe', 'I borrowed (I owe them)']] }, { k: 'person', label: 'Person' }, { k: 'amount', label: 'Amount', type: 'money' }, { k: 'note', label: 'Note (optional)' }, { k: 'date', label: 'Date', type: 'date' }, { k: 'due', label: 'Due date (optional)', type: 'date' }],
    onSave: v => { if (!v.person || !v.amount) return toastFalse('Add a person and amount'); const rec = { person: v.person, amount: v.amount, note: v.note, date: v.date || today(), due: v.due, lent: v.kind === 'lent' }; commit(() => { if (d) Object.assign(d, rec); else S.debts.push({ id: nid(), settled: false, ...rec }); }); },
    onDelete: d ? () => commit(() => { S.debts = S.debts.filter(x => x !== d); }) : null,
  });
}
function editTemplate(id) {
  const t = S.templates.find(x => x.id === id);
  if (!catOpts().length) return toast('Add a needs or wants category first');
  openForm({
    title: t ? 'Edit quick add' : 'New quick add', values: t || { method: 'qris', cat: catOpts()[0][0], acc: defaultAcc() },
    fields: [{ k: 'name', label: 'Name', ph: 'Kopi' }, { k: 'amount', label: 'Amount', type: 'money' }, { k: 'cat', label: 'Category', type: 'select', num: true, opts: catOpts() }, { k: 'acc', label: 'From account', type: 'select', num: true, opts: accOptsReq() }, { k: 'method', label: 'Paid with', type: 'select', opts: methodOpts() }],
    onSave: v => { if (!v.name || !v.amount) return toastFalse('Add a name and amount'); commit(() => { if (t) Object.assign(t, v); else S.templates.push({ id: nid(), ...v }); }); },
  });
}
function editDesc(i, isNew) {
  const list = S.settings.descriptions;
  openForm({
    title: isNew ? 'New description' : 'Edit description', values: { d: isNew ? '' : list[i] }, fields: [{ k: 'd', label: 'Description' }],
    onSave: v => { if (!v.d) return toastFalse('Type something'); commit(() => { if (isNew) { if (!list.includes(v.d)) list.push(v.d); } else list[i] = v.d; }); },
  });
}
function payCardForm() {
  const c = cards();
  openForm({
    title: 'Pay card bill', note: "Moves money from a bank account to the card. It isn't counted as spending.",
    values: { card: c[0].id, from: banks()[0]?.id ?? null, amount: Math.max(0, cardOwed(c[0].id)), date: today() },
    fields: [{ k: 'card', label: 'Card', type: 'select', num: true, opts: c.map(a => [a.id, `${a.name} · owe ${rp(cardOwed(a.id))}`]) }, { k: 'from', label: 'Paid from', type: 'select', num: true, opts: [['', 'No account'], ...banks().map(a => [a.id, a.name])] }, { k: 'amount', label: 'Amount', type: 'money' }, { k: 'date', label: 'Date', type: 'date' }],
    saveLabel: 'Record payment',
    onSave: v => { if (!v.amount) return toastFalse('Enter the amount'); commit(() => S.cardPays.push({ id: nid(), ...v, date: v.date || today() })); toast(`Paid ${rp(v.amount)} to ${accName(v.card)}`); },
  });
}
function goalMoney(id, sign) {
  const g = S.goals.find(x => x.id === id);
  openForm({
    title: sign > 0 ? `Add to ${g.name}` : `Take out of ${g.name}`, values: {}, fields: [{ k: 'amount', label: 'Amount', type: 'money' }],
    onSave: v => { if (!v.amount) return toastFalse('Enter an amount'); commit(() => { g.saved = Math.max(0, g.saved + sign * v.amount); }); },
  });
}
function toastFalse(m) { toast(m); return false; }

/* ================= actions ================= */
const A = {
  tab: el => { UI.tab = el.dataset.t; UI.page = null; history.replaceState({}, '', '#' + UI.tab); render(true); },
  go: el => { UI.page = el.dataset.p; history.pushState({ page: UI.page }, '', '#' + UI.page); render(true); },
  back: () => { if (history.state?.page) history.back(); else { UI.page = null; render(true); } },
  rview: el => { UI.rview = el.dataset.v; render(); },
  month: el => { UI.month = ymAdd(UI.month, +el.dataset.d); render(); },
  rmonth: el => { UI.reviewMonth = ymAdd(UI.reviewMonth, +el.dataset.d); render(); },
  spend: () => openSpend(null),
  editTxn: el => openSpend(S.txns.find(t => t.id === +el.dataset.id)),
  closeSheet: () => closeSheet(),
  overlay: (el, e) => { if (e.target === el) closeSheet(); },
  f_method: el => { F.method = el.dataset.v; if (F.method === 'card' && !isCard(F.acc) && cards()[0]) F.acc = cards()[0].id; else if (F.method === 'cash' && cashAcc()) F.acc = cashAcc().id; else if (F.method !== 'card' && isCard(F.acc)) F.acc = defaultAcc(); else if (F.method !== 'cash' && isCashAcc(accById(F.acc))) F.acc = defaultAcc(); renderSheet(); },
  f_cat: el => { F.cat = +el.dataset.v; renderSheet(); },
  f_acc: el => { F.acc = +el.dataset.v; if (isCard(F.acc)) F.method = 'card'; else if (isCashAcc(accById(F.acc))) F.method = 'cash'; else if (F.method === 'card' || F.method === 'cash') F.method = 'qris'; renderSheet(); },
  f_inst: () => { const t = S.txns.find(x => x.id === F.id); closeSheet(); if (t) installmentForm(t, null); },
  f_desc: el => { F.desc = S.settings.descriptions[+el.dataset.v]; renderSheet(); },
  f_save: () => saveSpend(),
  f_delete: () => { const id = F.id; closeSheet(); commit(() => { S.txns = S.txns.filter(t => t.id !== id); unlinkTxn(id); }); toast('Deleted'); },
  quick: el => { const t = S.templates.find(x => x.id === +el.dataset.id); const tx = { id: nid(), date: today(), desc: t.name, cat: t.cat, amount: t.amount, acc: t.acc, method: t.method }; commit(() => S.txns.push(tx)); closeSheet(); budgetAlert(tx, tx.date.slice(0, 7)); },
  copyPrev: () => {
    const ym = UI.month, prev = ymAdd(ym, -1);
    const n = S.cats.filter(c => budget(c.id, prev) > 0).length;
    if (!n) return toast(`Nothing planned in ${monthName(prev)} to copy`);
    commit(() => S.cats.forEach(c => { const v = budget(c.id, prev); if (v > 0) S.budgets[c.id + '|' + ym] = v; }));
    toast(`Copied ${n} lines from ${monthName(prev)}`);
  },
  theme: el => commit(() => { S.settings.theme = el.dataset.v; }),
  payday: el => commit(() => { S.settings.payday = clamp(S.settings.payday + +el.dataset.d, 1, 31); }),
  editAcc: el => editAccount(+el.dataset.id),
  editAccDel: el => { const a = accById(+el.dataset.id); confirmSheet(`Remove ${esc(a.name)}?`, 'Budget lines and spending that used it will show "No account". Card payments to it are removed.', 'Remove', () => commit(() => { S.accounts = S.accounts.filter(x => x !== a); S.cats.forEach(c => { if (c.acc === a.id) c.acc = null; }); S.txns.forEach(t => { if (t.acc === a.id) t.acc = null; }); S.bills.forEach(b => { if (b.acc === a.id) b.acc = null; }); S.templates.forEach(t => { if (t.acc === a.id) t.acc = null; }); S.cardPays = S.cardPays.filter(p => p.card !== a.id); S.assets.forEach(x => { if (x.acc === a.id) x.acc = null; }); S.cardPays.forEach(p => { if (p.from === a.id) p.from = null; }); })); },
  editCat: el => editCategory(+el.dataset.id, el.dataset.g),
  editCatDel: el => { const c = catById(+el.dataset.id); confirmSheet(`Remove ${esc(c.name)}?`, 'Its budgets are removed. Past spending stays and shows as "Uncategorized".', 'Remove', () => commit(() => { S.cats = S.cats.filter(x => x !== c); Object.keys(S.budgets).filter(k => k.startsWith(c.id + '|')).forEach(k => delete S.budgets[k]); })); },
  editDesc: el => editDesc(+el.dataset.id, !!el.dataset.new),
  editDescDel: el => commit(() => S.settings.descriptions.splice(+el.dataset.id, 1)),
  editTpl: el => editTemplate(+el.dataset.id),
  editTplDel: el => commit(() => { S.templates = S.templates.filter(t => t.id !== +el.dataset.id); }),
  editBill: el => editBill(+el.dataset.id),
  payBill: el => {
    const b = S.bills.find(x => x.id === +el.dataset.id), ym = ymNow();
    const tx = { id: nid(), date: today(), desc: b.name, cat: b.cat, amount: b.amount, acc: b.acc, method: b.method };
    commit(() => { S.txns.push(tx); S.billPaid[b.id + '|' + ym] = tx.id; });
    budgetAlert(tx, ym);
  },
  unpayBill: el => { const b = S.bills.find(x => x.id === +el.dataset.id), k = b.id + '|' + ymNow(), tid = S.billPaid[k]; commit(() => { S.txns = S.txns.filter(t => t.id !== tid); delete S.billPaid[k]; }); toast('Marked unpaid and removed from spending'); },
  editGoal: el => editGoal(+el.dataset.id),
  editInst: el => { const i = S.installments.find(x => x.id === +el.dataset.id); if (i) installmentForm(null, i); },
  editAsset: el => editAsset(+el.dataset.id),
  editRate: el => editRate(el.dataset.v),
  updateRates: () => updateRates(),
  editGroup: el => editGroup(+el.dataset.id, !!el.dataset.new),
  delGroup: el => { const i = +el.dataset.id, g = S.assetGroups[i], n = S.assets.filter(a => a.group === g).length; if (n) return toast(`Move or remove the ${n} ${n === 1 ? 'item' : 'items'} in ${g} first`); commit(() => S.assetGroups.splice(i, 1)); },
  editSub: el => editSub(+el.dataset.id),
  subCharge: el => { const sb = S.subs.find(x => x.id === +el.dataset.id); let tx; commit(() => { tx = chargeSub(sb, ymNow()); }); budgetAlert(tx, ymNow()); },
  subUndo: el => { const sb = S.subs.find(x => x.id === +el.dataset.id), k = sb.id + '|' + ymNow(), tid = S.subCharged[k]; commit(() => { S.txns = S.txns.filter(t => t.id !== tid); unlinkTxn(tid); }); toast(`Removed this month's ${sb.name} charge`); },
  coverSubs: () => { const ym = UI.month; let n = 0; commit(() => S.cats.forEach(c => { const v = subsFor(c.id); if (v > budget(c.id, ym)) { S.budgets[c.id + '|' + ym] = v; n++; } })); toast(`Raised ${n} ${n === 1 ? 'budget' : 'budgets'} for ${monthName(ym)}`); },
  goalAdd: el => goalMoney(+el.dataset.id, 1),
  goalTake: el => goalMoney(+el.dataset.id, -1),
  editDebt: el => editDebt(+el.dataset.id),
  settleDebt: el => commit(() => { const d = S.debts.find(x => x.id === +el.dataset.id); d.settled = !d.settled; }),
  payCard: () => payCardForm(),
  delCardPay: el => commit(() => { S.cardPays = S.cardPays.filter(p => p.id !== +el.dataset.id); }),
  reviewPick: el => { reviewGoal = +el.dataset.id; render(); },
  reviewGoal: () => { const ym = UI.reviewMonth, left = remaining(ym), g = S.goals.find(x => x.id === reviewGoal); commit(() => { g.saved += left; S.settings.reviews[ym] = `Moved ${rp(left)} to ${g.name}`; }); toast(`Moved ${rp(left)} to ${g.name}`); },
  reviewCarry: () => {
    const ym = UI.reviewMonth, left = remaining(ym), next = ymAdd(ym, 1);
    commit(() => {
      let c = S.cats.find(x => x.group === 'income' && x.name === CARRIED);
      if (!c) { c = { id: nid(), name: CARRIED, group: 'income', acc: null }; S.cats.unshift(c); }
      S.budgets[c.id + '|' + next] = budget(c.id, next) + left;
      S.settings.reviews[ym] = `Carried ${rp(left)} into ${monthLong(next)}`;
    });
    toast(`Added ${rp(left)} to ${monthName(next)} income`);
  },
  reviewUndoNote: () => commit(() => { delete S.settings.reviews[UI.reviewMonth]; }),
  setPin: () => { UI.sheet = { kind: 'pin', step: 1, entry: '', first: '' }; renderSheet(); },
  pinKey: el => { const s = UI.sheet, v = el.dataset.v; if (v === 'bs') s.entry = s.entry.slice(0, -1); else if (s.entry.length < 6) s.entry += v; renderSheet(); },
  pinOk: async () => {
    const s = UI.sheet;
    if (s.step === 1) { s.first = s.entry; s.entry = ''; s.step = 2; renderSheet(); return; }
    if (s.entry !== s.first) { s.step = 1; s.entry = ''; s.first = ''; renderSheet(); toast("PINs didn't match. Try again."); return; }
    const salt = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
    const hash = await hashPin(salt, s.entry);
    commit(() => { S.settings.pin = { salt, hash, len: s.entry.length }; });
    closeSheet(); toast('App lock is on');
  },
  removePin: () => confirmSheet('Turn off app lock?', 'Tabung will open without asking for a PIN.', 'Turn off', () => commit(() => { S.settings.pin = null; })),
  unlockKey: async el => {
    const v = el.dataset.v, p = S.settings.pin;
    if (v === 'bs') pinEntry = pinEntry.slice(0, -1); else if (pinEntry.length < p.len) pinEntry += v;
    if (pinEntry.length === p.len) {
      const ok = (await hashPin(p.salt, pinEntry)) === p.hash;
      pinEntry = '';
      if (ok) { UI.locked = false; render(true); return; }
      render(); $('#pins')?.classList.add('shake'); return;
    }
    render();
  },
  confirmYes: () => { const s = UI.sheet; closeSheet(); s.onYes(); },
  formDelete: () => { const s = UI.sheet; closeSheet(); s.onDelete(); },
  clearMoney: () => confirmSheet('Clear all budgets and spending?', 'Accounts, categories, bills, goals and debts stay. This cannot be undone, so save a backup first if unsure.', 'Clear', () => { commit(() => { S.budgets = {}; S.txns = []; S.billPaid = {}; S.cardPays = []; S.settings.reviews = {}; }); toast('Cleared'); }),
  eraseAll: () => confirmSheet('Erase everything?', 'All data on this phone is deleted and Tabung starts fresh. This cannot be undone.', 'Erase', () => { S = emptyState(); S.welcome = true; persist(); UI.page = null; UI.tab = 'report'; render(true); }),
  backup: () => backup(),
  undoRestore: () => undoRestore(),
  copyBackup: async () => { try { await navigator.clipboard.writeText(UI.sheet.json); toast('Backup copied'); } catch { toast('Copy failed'); } },
  start: el => { const ex = el.dataset.v === 'example'; S = emptyState(); seedLists(ex); delete S.welcome; autoCharge(); persist(); UI.tab = ex ? 'report' : 'budget'; render(true); if (!ex) toast('Fill in your income and budgets for this month'); },
};

/** A short description of what a saved state holds, shown before restoring. */
function describe(d) {
  const months = [...new Set((d.txns || []).map(t => String(t.date).slice(0, 7)))].sort();
  const span = months.length ? (months.length === 1 ? monthLong(months[0]) : `${monthLong(months[0])} – ${monthLong(months[months.length - 1])}`) : 'no months';
  return `${(d.txns || []).length} spending records (${span}), ${(d.accounts || []).length} accounts, ${(d.cats || []).length} budget lines, ${Object.keys(d.budgets || {}).length} budget amounts, ${(d.goals || []).length} goals, ${(d.assets || []).length} assets, ${(d.installments || []).length} installments`;
}
/** Tap handler: the file is built before any waiting so iPhone still treats it as a tap (needed for the share sheet). */
function backup() {
  clearTimeout(saveTimer); writeNow();
  const name = `tabung-backup-${today()}.json`;
  const json = JSON.stringify({ ...S, backup: { app: 'Tabung', version: APP_VERSION, at: new Date().toISOString() } });
  const blob = new Blob([json], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  const fallback = () => {
    const url = URL.createObjectURL(blob);
    UI.sheet = { kind: 'backupDone', url, name, json };
    renderSheet();
  };
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'Tabung backup' })
      .then(() => toast('Backup saved. Keep the file in Files or iCloud Drive.'))
      .catch(e => { if (e.name !== 'AbortError') fallback(); });
  } else fallback();
}
/** Turn any older backup into the current shape (fills missing lists, runs migrations). */
function fromBackup(data) {
  const base = emptyState();
  const st = Object.assign(base, data);
  delete st.backup; delete st.welcome;
  st.settings = Object.assign(emptyState().settings, data.settings || {});
  ['accounts', 'cats', 'txns', 'bills', 'goals', 'debts', 'templates', 'cardPays', 'subs', 'assets', 'installments'].forEach(k => { if (!Array.isArray(st[k])) st[k] = []; });
  if (!Array.isArray(st.assetGroups) || !st.assetGroups.length) st.assetGroups = DEFAULT_GROUPS.slice();
  st.rates = Object.assign(defaultRates(), data.rates || {});
  ['budgets', 'billPaid', 'subCharged', 'subSkipped', 'assetHistory'].forEach(k => { if (!st[k] || typeof st[k] !== 'object') st[k] = {}; });
  const maxId = Math.max(0, ...['accounts', 'cats', 'txns', 'bills', 'goals', 'debts', 'templates', 'cardPays', 'subs', 'assets', 'installments'].flatMap(k => st[k].map(x => +x.id || 0)));
  st.nextId = Math.max(+st.nextId || 1, maxId + 1);
  if (!st.v) st.v = 1;
  return st;
}
async function restore(file) {
  let data;
  try {
    const text = (await file.text()).replace(/^﻿/, '').trim();
    data = JSON.parse(text);
    if (!data || typeof data !== 'object' || !Array.isArray(data.txns) || !Array.isArray(data.accounts)) throw new Error("this doesn't look like a Tabung backup");
  } catch (e) { toast("Couldn't read that file: " + e.message); return; }
  const when = data.backup?.at ? ` saved ${dateFull(data.backup.at.slice(0, 10))}` : '';
  const warn = data.txns.length < S.txns.length ? `<br><br><b class="c-bad">Heads up: this backup has fewer spending records than this phone now (${S.txns.length}).</b>` : '';
  confirmSheet('Restore this backup?', `The backup${when} holds ${describe(data)}.<br><br>It replaces what's on this phone now (${describe(S)}). You can undo this afterwards in Settings.${warn}`, 'Restore', async () => {
    await saveSnapshot();
    S = fromBackup(data);
    migrate(); runSubscriptions();
    await writeNow();
    UI.page = null; UI.tab = 'report'; render(true);
    toast(`Backup restored: ${S.txns.length} spending records`);
  });
}
/** Keep a copy of the current data before a restore, so it can be undone. */
async function saveSnapshot() {
  try {
    const db = await idb();
    await new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put({ at: new Date().toISOString(), state: JSON.parse(JSON.stringify(S)) }, 'beforeRestore'); t.oncomplete = res; t.onerror = () => rej(t.error); });
    UI.snapshot = true;
  } catch (e) { console.warn(e); }
}
async function loadSnapshot() {
  try {
    const db = await idb();
    return await new Promise(res => { const q = db.transaction('kv').objectStore('kv').get('beforeRestore'); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
  } catch { return null; }
}
async function undoRestore() {
  const snap = await loadSnapshot();
  if (!snap) return toast('Nothing to undo');
  confirmSheet('Undo the last restore?', `Puts back the data from before the restore (${describe(snap.state)}).`, 'Undo restore', async () => {
    await saveSnapshot.call(null); // the restored data becomes the new "before" copy, so this can be flipped back
    S = fromBackup(snap.state); migrate();
    await writeNow(); UI.page = null; render(true); toast('Restore undone');
  });
}

/* ================= events ================= */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  const fn = A[el.dataset.a];
  if (fn) { if (el.dataset.a !== 'overlay') e.preventDefault(); fn(el, e); }
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.hasAttribute('data-money')) {
    const n = parseMoney(el.value);
    const isAmount = el.dataset.i === 'f_amount' || el.closest('#gform');
    el.value = n ? (isAmount ? 'Rp ' : '') + group3(n) : '';
  }
  if (el.dataset.c === 'budget') { const k = el.dataset.id + '|' + UI.month, v = parseMoney(el.value); if (v > 0) S.budgets[k] = v; else delete S.budgets[k]; persist(); }
  if (el.dataset.i === 'f_amount') { F.amountS = el.value.replace(/^Rp /, ''); const b = $('[data-a="f_save"]'); if (b) b.disabled = !(parseMoney(F.amountS) > 0 && F.cat && F.acc); const h = $('#f_hint'); if (h) h.innerHTML = spendHint(); }
  if (el.dataset.i === 'f_desc') F.desc = el.value;
  if (el.dataset.i === 'f_date') { F.date = el.value || today(); }
});
document.addEventListener('change', e => {
  const el = e.target, c = el.dataset.c;
  if (el.dataset.i === 'f_date') { const h = $('#f_hint'); if (h) h.innerHTML = spendHint(); }
  if (c === 'budget') commit(() => { const k = el.dataset.id + '|' + UI.month, v = parseMoney(el.value); if (v > 0) S.budgets[k] = v; else delete S.budgets[k]; });
  if (el.dataset.refresh && UI.sheet?.kind === 'form') {
    const s = UI.sheet, cur = readForm(s);
    if (el.name === 'group' && s.title === 'New asset') { const g = cur.group || ''; cur.kind = /forex|valas|currency/i.test(g) ? 'forex' : /gold|emas/i.test(g) ? 'gold' : /stock|saham|crypto|fund|reksa/i.test(g) ? 'units' : 'idr'; }
    s.values = { ...s.values, ...cur }; renderSheet();
  }
  if (c === 'alerts') commit(() => { S.settings.alerts = el.checked; });
  if (c === 'restore' && el.files[0]) { restore(el.files[0]); el.value = ''; }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset?.c === 'budget') e.target.blur(); });
window.addEventListener('popstate', e => { UI.page = e.state?.page || null; if (UI.sheet) closeSheet(); render(true); });

let hiddenAt = 0;
window.addEventListener('pagehide', () => { if (S) writeNow(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); if (S) writeNow(); }
  else if (S?.settings?.pin && Date.now() - hiddenAt > 60000) { UI.locked = true; pinEntry = ''; closeSheet(); render(); }
  else if (S && !document.hidden) { autoCharge(); rerender(); } // date may have changed
});

/* ================= rendering ================= */
let pendingRender = false;
function rerender() {
  const a = document.activeElement;
  if (a && a.matches('#app input')) { pendingRender = true; return; }
  render();
}
document.addEventListener('focusout', () => setTimeout(() => { if (pendingRender && !document.activeElement?.matches('#app input')) { pendingRender = false; render(); } }, 300));

const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function applyTheme() {
  const t = S?.settings?.theme || 'system';
  if (t === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = t;
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  $('meta[name="theme-color"]').content = t === 'bunny' ? '#FFF1F6' : dark ? '#111312' : '#F4F7FA';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

function render(top = false) {
  pendingRender = false;
  applyTheme();
  const app = $('#app');
  const y = window.scrollY;
  let html, route;
  if (S.welcome) { html = welcomeView(); route = 'welcome'; }
  else if (UI.locked) { html = lockView(); route = 'lock'; }
  else if (UI.page) {
    route = UI.page;
    html = ({ settings: settingsView, bills: billsView, subs: subsView, installments: installmentsView, goals: goalsView, debts: debtsView, review: reviewView }[UI.page] || summaryView)();
  } else {
    route = UI.tab;
    const titles = { budget: 'Budgeting', summary: 'Summary', spending: 'Spending', report: 'Report', assets: 'Assets' };
    html = header(titles[UI.tab]) + ({ budget: budgetView, spending: spendingView, report: reportTab, assets: assetsView }[UI.tab])() + nav();
  }
  app.className = UI.page || S.welcome || UI.locked ? 'sub' : '';
  app.innerHTML = html;
  window.scrollTo(0, top || route !== UI.lastRoute ? 0 : y);
  UI.lastRoute = route;
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = (isBunny() ? BUNNY_TOAST[Math.floor(Math.random() * BUNNY_TOAST.length)] : '') + msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200);
}

/* ================= start ================= */
/** v1 -> v2: bills charged to a credit card become subscriptions. */
function migrate() {
  if (S.v < 4) {
    // v4: every spending has an account (Cash added), card limits, installments.
    if (!Array.isArray(S.installments)) S.installments = [];
    let cash = cashAcc();
    const needCash = [...S.txns, ...S.templates, ...S.bills, ...(S.subs || [])].some(x => !x.acc || !accById(x.acc));
    if (!cash && needCash) { cash = { id: nid(), name: 'Cash', card: false }; S.accounts.push(cash); }
    const fix = x => { if (x.acc && accById(x.acc)) return; x.acc = x.method === 'cash' && cash ? cash.id : x.method === 'card' && cards()[0] ? cards()[0].id : defaultAcc(); };
    [...S.txns, ...S.templates, ...S.bills, ...(S.subs || [])].forEach(fix);
    (S.assets || []).forEach(a => { if (a.since == null) a.since = S.nextId; });
  }
  if (S.v < 3) { if (!Array.isArray(S.assets)) S.assets = []; if (!Array.isArray(S.assetGroups) || !S.assetGroups.length) S.assetGroups = DEFAULT_GROUPS.slice(); S.rates = Object.assign(defaultRates(), S.rates || {}); S.assetHistory = S.assetHistory || {}; }
  if (S.v >= 2) { if (S.v < 4) { S.v = 4; persist(); } return; }
  const ym = ymNow();
  S.bills.filter(b => isCard(b.acc) || b.method === 'card').forEach(b => {
    const sb = { id: nid(), name: b.name, amount: b.amount, day: b.due, cat: b.cat, acc: b.acc, start: subDate({ day: b.due }, ym), active: true };
    const paid = S.billPaid[b.id + '|' + ym];
    if (paid) { S.subCharged[sb.id + '|' + ym] = paid; const t = S.txns.find(x => x.id === paid); if (t) t.sub = sb.id; }
    S.subs.push(sb);
    S.bills = S.bills.filter(x => x !== b);
  });
  S.v = 4; persist();
}
function autoCharge() {
  if (!S || S.welcome) return;
  const made = [...runSubscriptions(), ...runInstallments()];
  if (made.length) { persist(); toast(made.length === 1 ? `Recorded ${made[0].desc} ${rp(made[0].amount)} (subscription)` : `Recorded ${made.length} subscription and installment payments`); }
}
(async function start() {
  const saved = await loadState();
  if (saved && saved.v) { S = Object.assign(emptyState(), saved); S.settings = Object.assign(emptyState().settings, saved.settings); migrate(); }
  else { S = emptyState(); S.welcome = true; }
  const h = location.hash.slice(1);
  if (h === 'summary') UI.tab = 'report'; else if (['budget', 'spending', 'report', 'assets'].includes(h)) UI.tab = h;
  if (S.settings.pin) UI.locked = true;
  UI.snapshot = !!(await loadSnapshot());
  autoCharge();
  render(true);
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW', e));
})();
