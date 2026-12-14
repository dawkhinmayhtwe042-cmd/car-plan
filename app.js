'use strict';
/* ကားအရစ်ကျ မှတ်တမ်း — Car installment + daily money tracker
   Offline-first, data in localStorage. */

var STORAGE_KEY = 'carplan.v1';

var MONTH_NAMES = ['ဇန်နဝါရီ','ဖေဖော်ဝါရီ','မတ်','ဧပြီ','မေ','ဇွန်','ဇူလိုင်','ဩဂုတ်','စက်တင်ဘာ','အောက်တိုဘာ','နိုဝင်ဘာ','ဒီဇင်ဘာ'];

var TYPES = {
  wife:        { label: 'မိန်းမ ဝင်ငွေ',    icon: '💑', sign:  1, group: 'income',  bg: '#fdeef4' },
  mine:        { label: 'ကိုယ့် ဝင်ငွေ',    icon: '🩺', sign:  1, group: 'income',  bg: '#e8f6f7' },
  pharmacy:    { label: 'ဆေးဆိုင် အမြတ်',  icon: '💊', sign:  1, group: 'income',  bg: '#e6f7ec' },
  other_in:    { label: 'အခြား ဝင်ငွေ',    icon: '💵', sign:  1, group: 'income',  bg: '#fff6e0' },
  expense:     { label: 'အသုံးစရိတ်',       icon: '🛒', sign: -1, group: 'expense', bg: '#fdecea' },
  installment: { label: 'ကား အရစ်ကျ ပေး',  icon: '🚗', sign: -1, group: 'car',     bg: '#e8f0fe' },
  borrow:      { label: 'ချေးယူ',          icon: '🤝', sign:  1, group: 'loan',    bg: '#fff3e0' },
  repay:       { label: 'ချေးဆပ်',         icon: '↩️', sign: -1, group: 'loan',    bg: '#f3e8fd' },
  gold_sell:   { label: 'ရွှေရောင်း',       icon: '🪙', sign:  1, group: 'gold',    bg: '#fff8e1' },
  gold_buy:    { label: 'ရွှေဝယ်',          icon: '✨', sign: -1, group: 'gold',    bg: '#fff8e1' }
};
var INCOME_TYPES = ['wife', 'mine', 'pharmacy', 'other_in'];

function defaultSettings() {
  var now = new Date();
  var y = now.getFullYear(), m = now.getMonth() + 2; // first payment: next month
  if (m > 12) { m -= 12; y += 1; }
  return {
    monthly: 5300000,          // ၅၃ သိန်း
    months: 24,                // ၂ နှစ်
    startMonth: y + '-' + pad2(m),
    dueDay: 1,
    startCash: 1000000,        // ဆယ်သိန်း
    goldTical: 2,              // ရွှေ ၂ ကျပ်သား
    goldPrice: 0               // per tical, 0 = not set
  };
}

function pad2(n) { return (n < 10 ? '0' : '') + n; }

function loadState() {
  var fallback = { settings: defaultSettings(), entries: [] };
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    var parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    var s = defaultSettings();
    if (parsed.settings) {
      for (var k in s) if (parsed.settings[k] !== undefined) s[k] = parsed.settings[k];
    }
    return { settings: s, entries: Array.isArray(parsed.entries) ? parsed.entries : [] };
  } catch (e) { return fallback; }
}

var state = (typeof localStorage !== 'undefined') ? loadState() : { settings: defaultSettings(), entries: [] };

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}

/* ---------- formatting ---------- */
function fmt(n) {
  n = Math.round(Number(n) || 0);
  var neg = n < 0; n = Math.abs(n);
  var s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + s;
}
function lakh(n) {
  var v = (Number(n) || 0) / 100000;
  var r = Math.round(v * 10) / 10;
  return (r % 1 === 0 ? String(r) : r.toFixed(1)) + ' သိန်း';
}
function money(n) { return fmt(n) + ' ကျပ်'; }
function moneyLakh(n) {
  return Math.abs(n) >= 100000 ? fmt(n) + ' (' + lakh(n) + ')' : fmt(n);
}
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* ---------- dates ---------- */
function todayStr(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function parseDateStr(s) {
  var p = String(s).split('-');
  return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}
function dateLabel(s) {
  var d = parseDateStr(s);
  return d.getDate() + ' ' + MONTH_NAMES[d.getMonth()] + ' ' + d.getFullYear();
}
function monthLabel(key) {
  var p = key.split('-');
  return MONTH_NAMES[Number(p[1]) - 1] + ' ' + p[0];
}
function addMonthsToKey(key, add) {
  var p = key.split('-');
  var total = Number(p[0]) * 12 + (Number(p[1]) - 1) + add;
  return Math.floor(total / 12) + '-' + pad2((total % 12) + 1);
}
function dueDateStr(monthKey, dueDay) {
  var p = monthKey.split('-');
  var y = Number(p[0]), m = Number(p[1]);
  var lastDay = new Date(y, m, 0).getDate();
  var d = Math.min(Math.max(1, dueDay || 1), lastDay);
  return y + '-' + pad2(m) + '-' + pad2(d);
}
function daysBetween(aStr, bStr) {
  var ms = parseDateStr(bStr) - parseDateStr(aStr);
  return Math.round(ms / 86400000);
}

/* ---------- calculations ---------- */
function entriesOf(st) { return (st || state).entries; }
function settingsOf(st) { return (st || state).settings; }

function cashBalance(st) {
  var s = settingsOf(st), total = Number(s.startCash) || 0;
  entriesOf(st).forEach(function (e) {
    var t = TYPES[e.type];
    if (t) total += t.sign * (Number(e.amount) || 0);
  });
  return total;
}

function loanByPerson(st) {
  var map = {};
  entriesOf(st).forEach(function (e) {
    if (e.type !== 'borrow' && e.type !== 'repay') return;
    var name = (e.person || '').trim() || 'အမည် မပါ';
    if (!map[name]) map[name] = 0;
    map[name] += (e.type === 'borrow' ? 1 : -1) * (Number(e.amount) || 0);
  });
  return map;
}
function loanOutstanding(st) {
  var map = loanByPerson(st), total = 0;
  for (var k in map) total += map[k];
  return total;
}

function goldNow(st) {
  var g = Number(settingsOf(st).goldTical) || 0;
  entriesOf(st).forEach(function (e) {
    if (e.type === 'gold_sell') g -= Number(e.gold) || 0;
    if (e.type === 'gold_buy') g += Number(e.gold) || 0;
  });
  return Math.round(g * 1000) / 1000;
}

function schedule(st) {
  var s = settingsOf(st), out = [];
  var count = Math.max(1, Math.min(120, Number(s.months) || 24));
  for (var i = 0; i < count; i++) {
    var key = addMonthsToKey(s.startMonth, i);
    out.push({ idx: i, key: key, label: monthLabel(key), due: dueDateStr(key, s.dueDay), amount: Number(s.monthly) || 0 });
  }
  return out;
}

function paidMap(st) {
  var map = {};
  entriesOf(st).forEach(function (e) {
    if (e.type === 'installment' && e.monthKey) map[e.monthKey] = e;
  });
  return map;
}

function nextUnpaid(st) {
  var paid = paidMap(st), sch = schedule(st);
  for (var i = 0; i < sch.length; i++) {
    if (!paid[sch[i].key]) return sch[i];
  }
  return null;
}

function sumWhere(st, pred) {
  var total = 0;
  entriesOf(st).forEach(function (e) { if (pred(e)) total += Number(e.amount) || 0; });
  return total;
}

function monthIncomeBySource(st, monthKey) {
  var out = { wife: 0, mine: 0, pharmacy: 0, other_in: 0 };
  entriesOf(st).forEach(function (e) {
    if (INCOME_TYPES.indexOf(e.type) >= 0 && String(e.date).slice(0, 7) === monthKey) {
      out[e.type] += Number(e.amount) || 0;
    }
  });
  return out;
}

function dayTotals(st, dateStr) {
  var inn = 0, out = 0;
  entriesOf(st).forEach(function (e) {
    if (e.date !== dateStr) return;
    var t = TYPES[e.type];
    if (!t) return;
    if (INCOME_TYPES.indexOf(e.type) >= 0) inn += Number(e.amount) || 0;
    else if (e.type === 'expense') out += Number(e.amount) || 0;
  });
  return { income: inn, expense: out };
}

/* Average daily income over the last N days (income types only). */
function avgDailyIncome(st, days, today) {
  today = today || todayStr();
  var from = parseDateStr(today);
  from.setDate(from.getDate() - (days - 1));
  var fromStr = todayStr(from);
  var total = 0, count = 0;
  entriesOf(st).forEach(function (e) {
    if (INCOME_TYPES.indexOf(e.type) >= 0 && e.date >= fromStr && e.date <= today) {
      total += Number(e.amount) || 0; count++;
    }
  });
  return { avg: total / days, total: total, count: count };
}

function progressInfo(st) {
  var sch = schedule(st), paid = paidMap(st);
  var paidCount = 0, totalPaid = 0;
  sch.forEach(function (m) {
    if (paid[m.key]) { paidCount++; totalPaid += Number(paid[m.key].amount) || 0; }
  });
  var monthly = Number(settingsOf(st).monthly) || 0;
  return {
    total: sch.length,
    paidCount: paidCount,
    totalPaid: totalPaid,
    remainingCount: sch.length - paidCount,
    remainingAmount: monthly * (sch.length - paidCount)
  };
}

/* ---------- rendering ---------- */
var currentView = 'home';
var historyFilter = 'all';

function entryTitle(e) {
  var t = TYPES[e.type];
  var title = t ? t.label : e.type;
  if ((e.type === 'borrow' || e.type === 'repay') && e.person) title += ' — ' + e.person;
  if (e.type === 'installment' && e.monthKey) title += ' (' + monthLabel(e.monthKey) + ')';
  return title;
}

function entryRowHtml(e, showDate) {
  var t = TYPES[e.type] || { icon: '•', sign: 1, bg: '#eef4f4' };
  var amt = Number(e.amount) || 0;
  var cls = t.sign > 0 ? 'amt-in' : 'amt-out';
  var signTxt = t.sign > 0 ? '+' : '−';
  var sub = [];
  if (showDate) sub.push(dateLabel(e.date));
  if (e.note) sub.push(e.note);
  if ((e.type === 'gold_sell' || e.type === 'gold_buy') && e.gold) sub.push('ရွှေ ' + e.gold + ' ကျပ်သား');
  return '<button class="entry-row" data-edit="' + e.id + '">' +
    '<span class="entry-icon" style="background:' + t.bg + '">' + t.icon + '</span>' +
    '<span class="entry-main"><span class="entry-title">' + esc(entryTitle(e)) + '</span>' +
    (sub.length ? '<span class="entry-sub">' + esc(sub.join(' · ')) + '</span>' : '') + '</span>' +
    '<span class="entry-amt ' + cls + '">' + signTxt + fmt(amt) +
    (amt >= 100000 ? '<small>' + lakh(amt) + '</small>' : '') + '</span></button>';
}

function sortedEntries() {
  return state.entries.slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
}

function renderHeaderSub() {
  var el = document.getElementById('headerSub');
  if (!el) return;
  var p = progressInfo(state);
  el.textContent = 'အရစ်ကျ ' + p.paidCount + '/' + p.total + ' လ ပေးပြီး';
}

function renderHome() {
  var s = state.settings;
  var today = todayStr();
  var cash = cashBalance(state);
  var loan = loanOutstanding(state);
  var gold = goldNow(state);
  var next = nextUnpaid(state);
  var p = progressInfo(state);
  var html = '';

  /* hero: next payment */
  if (next) {
    var daysLeft = daysBetween(today, next.due);
    var pct = next.amount > 0 ? Math.min(100, Math.max(0, cash / next.amount * 100)) : 100;
    var shortfall = Math.max(0, next.amount - cash);
    var dueTxt;
    if (daysLeft > 1) dueTxt = 'နောက် <b>' + daysLeft + ' ရက်</b>';
    else if (daysLeft === 1) dueTxt = '<b>မနက်ဖြန်</b>';
    else if (daysLeft === 0) dueTxt = '<b>ဒီနေ့</b> ပေးရမယ်';
    else dueTxt = '<b>' + Math.abs(daysLeft) + ' ရက် လွန်နေပြီ</b>';

    var note;
    if (shortfall <= 0) {
      note = 'လက်ကျန်ငွေနဲ့ <b>လုံလောက်ပြီ ✓</b>';
    } else if (daysLeft > 0) {
      var perDay = Math.ceil(shortfall / daysLeft / 1000) * 1000;
      note = 'လိုသေးတယ် <b>' + moneyLakh(shortfall) + '</b> — တစ်နေ့ <b>' + moneyLakh(perDay) + '</b> စုရင် မီမယ်';
    } else {
      note = 'လိုသေးတယ် <b>' + moneyLakh(shortfall) + '</b>';
    }

    var proj = '';
    var avg = avgDailyIncome(state, 30, today);
    if (avg.count >= 3 && daysLeft > 0 && shortfall > 0) {
      var projected = cash + avg.avg * daysLeft;
      proj = '<div class="hero-proj">ရက် ၃၀ အတွင်း တစ်နေ့ ပျမ်းမျှ ဝင်ငွေ ' + moneyLakh(Math.round(avg.avg)) +
        ' — ဒီအတိုင်းဝင်ရင် ပေးရမယ့်ရက်မှာ ' + moneyLakh(Math.round(projected)) +
        (projected >= next.amount ? ' ရှိမယ်၊ လောက်မယ် ✓' : ' ပဲ ရှိမယ်၊ မလောက်သေးဘူး') + '</div>';
    }

    html += '<div class="hero">' +
      '<div class="hero-label">နောက်တစ်ကြိမ် ပေးရမည် — ' + esc(next.label) + '</div>' +
      '<div class="hero-amount">' + fmt(next.amount) + ' <small>ကျပ် (' + lakh(next.amount) + ')</small></div>' +
      '<div class="hero-due">' + dateLabel(next.due) + ' · ' + dueTxt + '</div>' +
      '<div class="progress-track"><div class="progress-fill' + (pct >= 100 ? ' full' : '') + '" style="width:' + pct + '%"></div></div>' +
      '<div class="hero-note">လက်ကျန်ငွေ ' + moneyLakh(cash) + ' · ' + note + '</div>' + proj +
      '</div>';
  } else {
    html += '<div class="hero"><div class="hero-label">🎉 အရစ်ကျ အားလုံး ပြီးပြီ</div>' +
      '<div class="hero-amount">' + p.total + ' လ လုံး <small>ပေးပြီးပါပြီ</small></div>' +
      '<div class="hero-due">စုစုပေါင်း ပေးခဲ့တာ ' + moneyLakh(p.totalPaid) + ' ကျပ်</div></div>';
  }

  /* cash + gold */
  var goldValue = s.goldPrice > 0 ? gold * s.goldPrice : 0;
  html += '<div class="stat-row">' +
    '<div class="card"><div class="stat-label">💰 လက်ကျန်ငွေ</div>' +
    '<div class="stat-value' + (cash < 0 ? ' warn' : '') + '">' + fmt(cash) + ' <small>ကျပ်</small></div>' +
    '<div class="stat-sub">' + lakh(Math.abs(cash)) + (cash < 0 ? ' အနုတ်' : '') + '</div></div>' +
    '<div class="card"><div class="stat-label">🪙 ရွှေ အရံ</div>' +
    '<div class="stat-value">' + gold + ' <small>ကျပ်သား</small></div>' +
    '<div class="stat-sub">' + (s.goldPrice > 0 ? 'တန်ဖိုး ≈ ' + moneyLakh(Math.round(goldValue)) + ' ကျပ်' : 'ဆက်တင်မှာ ဈေးထည့်ရင် တန်ဖိုးပြမယ်') + '</div></div>' +
    '</div>';

  if (loan > 0) {
    var byPerson = loanByPerson(state);
    var rows = Object.keys(byPerson).filter(function (k) { return byPerson[k] > 0; })
      .map(function (k) { return '<div class="kv"><span>' + esc(k) + '</span><b>' + moneyLakh(byPerson[k]) + ' ကျပ်</b></div>'; }).join('');
    html += '<div class="card"><h2>🤝 ချေးငွေ ပြန်ဆပ်ရန် ကျန်</h2>' + rows +
      '<div class="kv"><span>စုစုပေါင်း</span><b class="warn">' + moneyLakh(loan) + ' ကျပ်</b></div></div>';
  }

  /* today */
  var dt = dayTotals(state, today);
  html += '<div class="card"><h2>ဒီနေ့ (' + dateLabel(today) + ')</h2>' +
    '<div class="today-grid">' +
    '<div><div class="t-label">ဝင်ငွေ</div><div class="t-value amt-in">+' + fmt(dt.income) + '</div></div>' +
    '<div><div class="t-label">အသုံးစရိတ်</div><div class="t-value amt-out">−' + fmt(dt.expense) + '</div></div>' +
    '</div></div>';

  /* this month income by source */
  var thisMonth = today.slice(0, 7);
  var src = monthIncomeBySource(state, thisMonth);
  var srcTotal = src.wife + src.mine + src.pharmacy + src.other_in;
  var srcMax = Math.max(src.wife, src.mine, src.pharmacy, src.other_in, 1);
  function srcRow(icon, name, val, color) {
    return '<div class="src-row"><span class="src-name">' + icon + ' ' + name + '</span>' +
      '<span class="src-bar"><span style="display:block;height:100%;width:' + Math.round(val / srcMax * 100) + '%;background:' + color + '"></span></span>' +
      '<span class="src-amt">' + fmt(val) + '</span></div>';
  }
  html += '<div class="card"><h2>ဒီလ ဝင်ငွေ (' + monthLabel(thisMonth) + ') — စုစုပေါင်း ' + moneyLakh(srcTotal) + ' ကျပ်</h2>' +
    srcRow('💑', 'မိန်းမ', src.wife, '#e5638c') +
    srcRow('🩺', 'ကိုယ်တိုင်', src.mine, '#0e7c86') +
    srcRow('💊', 'ဆေးဆိုင်', src.pharmacy, '#27ae60') +
    (src.other_in > 0 ? srcRow('💵', 'အခြား', src.other_in, '#f39c12') : '') +
    '</div>';

  /* overall progress */
  html += '<div class="card"><h2>🚗 အရစ်ကျ တိုးတက်မှု</h2>' +
    '<div class="kv"><span>ပေးပြီး</span><b>' + p.paidCount + ' / ' + p.total + ' လ</b></div>' +
    '<div class="progress-line"><div style="width:' + (p.total ? Math.round(p.paidCount / p.total * 100) : 0) + '%"></div></div>' +
    '<div class="kv"><span>ပေးခဲ့ပြီး စုစုပေါင်း</span><b>' + moneyLakh(p.totalPaid) + ' ကျပ်</b></div>' +
    '<div class="kv"><span>ကျန်သေးတယ်</span><b>' + p.remainingCount + ' လ · ' + moneyLakh(p.remainingAmount) + ' ကျပ်</b></div>' +
    '</div>';

  /* recent entries */
  var recent = sortedEntries().slice(0, 5);
  html += '<div class="card"><h2>နောက်ဆုံး မှတ်တမ်းများ</h2>';
  if (!recent.length) {
    html += '<div class="empty"><span class="empty-icon">📝</span>မှတ်တမ်း မရှိသေးဘူး။<br>အောက်က ＋ ခလုတ်နဲ့ ဒီနေ့ ဝင်ငွေ စမှတ်ပါ။</div>';
  } else {
    html += recent.map(function (e) { return entryRowHtml(e, true); }).join('') +
      '<button class="link-btn" data-goto="history">အားလုံး ကြည့်ရန် →</button>';
  }
  html += '</div>';
  return html;
}

var FILTERS = [
  { id: 'all', label: 'အားလုံး' },
  { id: 'income', label: 'ဝင်ငွေ' },
  { id: 'expense', label: 'အသုံး' },
  { id: 'car', label: 'ကား အရစ်ကျ' },
  { id: 'loan', label: 'ချေးငွေ' },
  { id: 'gold', label: 'ရွှေ' }
];

function renderHistory() {
  var html = '<div class="chips">' + FILTERS.map(function (f) {
    return '<button class="chip' + (historyFilter === f.id ? ' active' : '') + '" data-filter="' + f.id + '">' + f.label + '</button>';
  }).join('') + '</div>';

  var list = sortedEntries().filter(function (e) {
    if (historyFilter === 'all') return true;
    var t = TYPES[e.type];
    return t && t.group === historyFilter;
  });

  if (!list.length) {
    return html + '<div class="card"><div class="empty"><span class="empty-icon">🧾</span>မှတ်တမ်း မရှိသေးဘူး။</div></div>';
  }

  var today = todayStr();
  var yesterday = todayStr(new Date(Date.now() - 86400000));
  var currentDay = null, dayNet = 0, dayRows = '';

  function flushDay() {
    if (!currentDay) return '';
    var label = currentDay === today ? 'ဒီနေ့' : currentDay === yesterday ? 'မနေ့က' : dateLabel(currentDay);
    var netCls = dayNet >= 0 ? 'amt-in' : 'amt-out';
    var netTxt = (dayNet >= 0 ? '+' : '−') + fmt(Math.abs(dayNet));
    return '<div class="day-head"><span>' + label + ' <span style="font-weight:600;color:#6b878e">' + dateLabel(currentDay) + '</span></span>' +
      '<span class="day-net ' + netCls + '">' + netTxt + '</span></div>' +
      '<div class="day-card">' + dayRows + '</div>';
  }

  list.forEach(function (e) {
    if (e.date !== currentDay) {
      html += flushDay();
      currentDay = e.date; dayNet = 0; dayRows = '';
    }
    var t = TYPES[e.type];
    if (t) dayNet += t.sign * (Number(e.amount) || 0);
    dayRows += entryRowHtml(e, false);
  });
  html += flushDay();
  html += '<p style="text-align:center;color:#6b878e;font-size:13px;margin-top:16px">မှတ်တမ်းကို နှိပ်ရင် ပြင်/ဖျက် လို့ရတယ်</p>';
  return html;
}

function renderMonths() {
  var sch = schedule(state), paid = paidMap(state), today = todayStr();
  var next = nextUnpaid(state);
  var p = progressInfo(state);
  var html = '<div class="card"><h2>📅 လစဉ် အရစ်ကျ စာရင်း</h2>' +
    '<div class="kv"><span>တစ်လ ပေးရမည်</span><b>' + moneyLakh(state.settings.monthly) + ' ကျပ်</b></div>' +
    '<div class="kv"><span>ပေးပြီး</span><b>' + p.paidCount + ' / ' + p.total + ' လ</b></div>' +
    '<div class="progress-line"><div style="width:' + (p.total ? Math.round(p.paidCount / p.total * 100) : 0) + '%"></div></div>' +
    '<div class="kv"><span>ကျန်သေးတယ်</span><b>' + moneyLakh(p.remainingAmount) + ' ကျပ်</b></div></div>';

  sch.forEach(function (m) {
    var paidEntry = paid[m.key];
    var isNext = next && next.key === m.key;
    var overdue = !paidEntry && m.due < today;
    var cls = 'month-card' + (paidEntry ? ' paid' : '') + (isNext && !overdue ? ' next' : '') + (overdue ? ' overdue' : '');
    var badge = paidEntry ? '<span class="badge badge-paid">ပေးပြီး ✓</span>'
      : overdue ? '<span class="badge badge-overdue">ရက်လွန်</span>'
      : isNext ? '<span class="badge badge-next">နောက်တစ်ကြိမ်</span>' : '';
    var sub = paidEntry
      ? dateLabel(paidEntry.date) + ' မှာ ပေးခဲ့တယ်'
      : 'ပေးရမည့်ရက် ' + dateLabel(m.due);
    html += '<div class="' + cls + '">' +
      '<div class="month-num">' + (m.idx + 1) + '</div>' +
      '<div class="month-main"><div class="month-title">' + esc(m.label) + badge + '</div>' +
      '<div class="month-sub">' + sub + '</div>' +
      (!paidEntry ? '<button class="btn-pay" data-pay="' + m.key + '">ပေးပြီး မှတ်မယ်</button>' : '') +
      '</div>' +
      '<div class="month-amt">' + fmt(paidEntry ? paidEntry.amount : m.amount) + '<div class="month-sub">' + lakh(paidEntry ? paidEntry.amount : m.amount) + '</div></div>' +
      '</div>';
  });
  return html;
}

function renderSettings() {
  var s = state.settings;
  return '<div class="card"><h2>🚗 အရစ်ကျ အချက်အလက်</h2>' +
    '<label class="field">တစ်လ ပေးရမည့် ပမာဏ (ကျပ်)' +
    '<input id="setMonthly" type="text" inputmode="numeric" value="' + fmt(s.monthly) + '">' +
    '<span class="field-hint" id="setMonthlyHint">' + lakh(s.monthly) + '</span></label>' +
    '<label class="field">စုစုပေါင်း လ အရေအတွက်' +
    '<input id="setMonths" type="text" inputmode="numeric" value="' + s.months + '"></label>' +
    '<label class="field">ပထမဆုံး ပေးရမည့် လ' +
    '<input id="setStartMonth" type="month" value="' + esc(s.startMonth) + '"></label>' +
    '<label class="field">လတိုင်း ပေးရမည့် ရက် (၁–၃၁)' +
    '<input id="setDueDay" type="text" inputmode="numeric" value="' + s.dueDay + '"></label>' +
    '</div>' +
    '<div class="card"><h2>💰 အစပိုင်း လက်ကျန်</h2>' +
    '<label class="field">အစပိုင်း လက်ကျန်ငွေ (ကျပ်)' +
    '<input id="setStartCash" type="text" inputmode="numeric" value="' + fmt(s.startCash) + '">' +
    '<span class="field-hint" id="setStartCashHint">' + lakh(s.startCash) + '</span></label>' +
    '<label class="field">ရွှေ (ကျပ်သား)' +
    '<input id="setGold" type="text" inputmode="decimal" value="' + s.goldTical + '"></label>' +
    '<label class="field">ရွှေ တစ်ကျပ်သား ဈေး (ကျပ်) — မထည့်လည်း ရတယ်' +
    '<input id="setGoldPrice" type="text" inputmode="numeric" value="' + (s.goldPrice ? fmt(s.goldPrice) : '') + '" placeholder="ဥပမာ 8,500,000">' +
    '<span class="field-hint">ထည့်ထားရင် ပင်မမှာ ရွှေတန်ဖိုး ပြမယ်</span></label>' +
    '<button class="btn" id="btnSaveSettings">သိမ်းမယ်</button>' +
    '</div>' +
    '<div class="card"><h2>💾 အရန်သိမ်း (Backup)</h2>' +
    '<p style="font-size:14.5px;color:#4d6b72;margin:0">မှတ်တမ်းအားလုံးကို ဖိုင်အဖြစ် သိမ်းထားပါ။ ဖုန်းပြောင်း/ပျောက်ရင် ဒီဖိုင်နဲ့ ပြန်ထည့်လို့ရတယ်။</p>' +
    '<button class="btn btn-secondary" id="btnExport">Backup ဖိုင် ထုတ်မယ်</button>' +
    '<button class="btn btn-secondary" id="btnImport">Backup ဖိုင် ပြန်ထည့်မယ်</button>' +
    '<input type="file" id="importFile" accept=".json,application/json" class="hidden">' +
    '</div>' +
    '<div class="card"><h2>⚠️ အန္တရာယ် ဇုန်</h2>' +
    '<button class="btn btn-danger" id="btnReset">မှတ်တမ်းအားလုံး ဖျက်ပြီး အသစ်စမယ်</button>' +
    '</div>' +
    '<p style="text-align:center;color:#6b878e;font-size:13px">ကားအရစ်ကျ မှတ်တမ်း v1.0 · အင်တာနက်မလိုဘဲ သုံးလို့ရတယ်</p>';
}

function render() {
  var view = document.getElementById('view');
  if (!view) return;
  renderHeaderSub();
  document.querySelectorAll('#tabbar .tab').forEach(function (b) {
    b.classList.toggle('active', b.getAttribute('data-view') === currentView);
  });
  if (currentView === 'home') view.innerHTML = renderHome();
  else if (currentView === 'history') view.innerHTML = renderHistory();
  else if (currentView === 'months') view.innerHTML = renderMonths();
  else if (currentView === 'settings') { view.innerHTML = renderSettings(); wireSettings(); }
  window.scrollTo(0, 0);
}

/* ---------- add / edit sheet ---------- */
var sheetState = null; // {mode:'add'|'edit', type, entryId, monthKey}

function openSheet(html) {
  document.getElementById('sheet').innerHTML = '<div class="sheet-grab"></div>' + html;
  document.getElementById('sheetWrap').classList.remove('hidden');
}
function closeSheet() {
  document.getElementById('sheetWrap').classList.add('hidden');
  sheetState = null;
}

function openTypePicker() {
  sheetState = { mode: 'add' };
  var groups = [
    { label: 'ဝင်ငွေ', types: ['wife', 'mine', 'pharmacy', 'other_in'] },
    { label: 'အသုံးနှင့် ကား', types: ['expense', 'installment'] },
    { label: 'ချေးငွေ (မလုံလောက်ရင်)', types: ['borrow', 'repay'] },
    { label: 'ရွှေ အရံ', types: ['gold_sell', 'gold_buy'] }
  ];
  var html = '<div class="sheet-title">ဘာမှတ်မလဲ ဆရာ</div>' +
    '<div class="sheet-sub">အမျိုးအစား ရွေးပါ</div>';
  groups.forEach(function (g) {
    html += '<div class="type-group-label">' + g.label + '</div><div class="type-grid">' +
      g.types.map(function (id) {
        var t = TYPES[id];
        return '<button class="type-btn" data-type="' + id + '">' +
          '<span class="t-icon">' + t.icon + '</span><span class="t-name">' + t.label + '</span></button>';
      }).join('') + '</div>';
  });
  openSheet(html);
}

function personSuggestions() {
  var seen = {};
  state.entries.forEach(function (e) { if (e.person) seen[e.person] = true; });
  return Object.keys(seen);
}

function openEntryForm(type, preset) {
  preset = preset || {};
  var editing = preset.entry || null;
  sheetState = {
    mode: editing ? 'edit' : 'add',
    type: type,
    entryId: editing ? editing.id : null,
    monthKey: preset.monthKey || (editing ? editing.monthKey : null)
  };
  var t = TYPES[type];
  var amount = editing ? editing.amount : (preset.amount || '');
  var date = editing ? editing.date : todayStr();
  var note = editing ? (editing.note || '') : '';
  var person = editing ? (editing.person || '') : '';
  var gold = editing ? (editing.gold || '') : '';

  var extra = '';
  if (type === 'borrow' || type === 'repay') {
    extra += '<label class="field">' + (type === 'borrow' ? 'ဘယ်သူ့ဆီက ချေးတာလဲ' : 'ဘယ်သူ့ကို ဆပ်တာလဲ') +
      '<input id="fPerson" type="text" list="personList" value="' + esc(person) + '" placeholder="အမည်">' +
      '<datalist id="personList">' + personSuggestions().map(function (p) { return '<option value="' + esc(p) + '">'; }).join('') + '</datalist></label>';
  }
  if (type === 'gold_sell' || type === 'gold_buy') {
    extra += '<label class="field">ရွှေ ပမာဏ (ကျပ်သား)' +
      '<input id="fGold" type="text" inputmode="decimal" value="' + esc(gold) + '" placeholder="ဥပမာ 0.5"></label>';
  }
  if (type === 'installment') {
    var sch = schedule(state), paid = paidMap(state);
    var opts = sch.map(function (m) {
      var sel = sheetState.monthKey === m.key ? ' selected' : '';
      var tag = paid[m.key] && (!editing || editing.monthKey !== m.key) ? ' (ပေးပြီး)' : '';
      return '<option value="' + m.key + '"' + sel + '>' + (m.idx + 1) + '. ' + esc(m.label) + tag + '</option>';
    }).join('');
    if (!sheetState.monthKey) {
      var n = nextUnpaid(state);
      sheetState.monthKey = n ? n.key : sch[0].key;
      opts = sch.map(function (m) {
        var sel = sheetState.monthKey === m.key ? ' selected' : '';
        var tag = paid[m.key] ? ' (ပေးပြီး)' : '';
        return '<option value="' + m.key + '"' + sel + '>' + (m.idx + 1) + '. ' + esc(m.label) + tag + '</option>';
      }).join('');
    }
    extra += '<label class="field">ဘယ်လအတွက် ပေးတာလဲ<select id="fMonth">' + opts + '</select></label>';
    if (!amount) amount = state.settings.monthly;
  }

  var html = '<div class="sheet-title">' + t.icon + ' ' + t.label + (editing ? ' (ပြင်မယ်)' : '') + '</div>' +
    '<div class="amount-wrap">' +
    '<input id="fAmount" class="amount-input" type="text" inputmode="numeric" placeholder="0" value="' + (amount ? fmt(amount) : '') + '">' +
    '<div class="amount-lakh" id="fLakh">' + (amount ? lakh(amount) : 'ပမာဏ ထည့်ပါ (ကျပ်)') + '</div>' +
    '<div class="quick-row">' +
    '<button class="quick-chip" data-add="100000">+၁ သိန်း</button>' +
    '<button class="quick-chip" data-add="500000">+၅ သိန်း</button>' +
    '<button class="quick-chip" data-add="1000000">+၁၀ သိန်း</button>' +
    '<button class="quick-chip" data-add="5300000">+၅၃ သိန်း</button>' +
    '<button class="quick-chip" id="fClear">ရှင်းမယ်</button>' +
    '</div></div>' +
    extra +
    '<label class="field">ရက်စွဲ<input id="fDate" type="date" value="' + date + '"></label>' +
    '<label class="field">မှတ်ချက် (မထည့်လည်း ရတယ်)<input id="fNote" type="text" value="' + esc(note) + '" placeholder="ဥပမာ ဆေးဖိုး၊ လစာ"></label>' +
    '<button class="btn" id="fSave">' + (editing ? 'ပြင်ပြီး သိမ်းမယ်' : 'သိမ်းမယ်') + '</button>' +
    (editing ? '<button class="btn btn-danger" id="fDelete">ဒီမှတ်တမ်း ဖျက်မယ်</button>' : '') +
    '<button class="btn btn-ghost" id="fCancel">မလုပ်တော့ဘူး</button>';
  openSheet(html);

  var amtInput = document.getElementById('fAmount');
  var lakhEl = document.getElementById('fLakh');
  function refreshLakh() {
    var v = parseAmount(amtInput.value);
    lakhEl.textContent = v > 0 ? lakh(v) : 'ပမာဏ ထည့်ပါ (ကျပ်)';
  }
  amtInput.addEventListener('input', function () {
    var v = parseAmount(amtInput.value);
    amtInput.value = v ? fmt(v) : '';
    refreshLakh();
  });
  document.querySelectorAll('.quick-chip[data-add]').forEach(function (b) {
    b.addEventListener('click', function () {
      var v = parseAmount(amtInput.value) + Number(b.getAttribute('data-add'));
      amtInput.value = fmt(v);
      refreshLakh();
    });
  });
  document.getElementById('fClear').addEventListener('click', function () {
    amtInput.value = ''; refreshLakh(); amtInput.focus();
  });
  document.getElementById('fCancel').addEventListener('click', closeSheet);
  document.getElementById('fSave').addEventListener('click', saveEntryFromForm);
  var del = document.getElementById('fDelete');
  if (del) del.addEventListener('click', deleteCurrentEntry);
  setTimeout(function () { amtInput.focus(); }, 250);
}

function parseAmount(str) {
  var digits = String(str == null ? '' : str).replace(/[^0-9]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

function saveEntryFromForm() {
  var amount = parseAmount(document.getElementById('fAmount').value);
  if (!amount || amount <= 0) { toast('ပမာဏ ထည့်ပါ ဆရာ'); return; }
  var date = document.getElementById('fDate').value || todayStr();
  var note = document.getElementById('fNote').value.trim();
  var entry = {
    id: sheetState.mode === 'edit' ? sheetState.entryId : 'e' + Date.now() + Math.floor(Math.random() * 1000),
    date: date,
    type: sheetState.type,
    amount: amount,
    note: note,
    createdAt: Date.now()
  };
  var personEl = document.getElementById('fPerson');
  if (personEl) entry.person = personEl.value.trim();
  var goldEl = document.getElementById('fGold');
  if (goldEl) entry.gold = parseFloat(goldEl.value) || 0;
  var monthEl = document.getElementById('fMonth');
  if (monthEl) entry.monthKey = monthEl.value;
  else if (sheetState.monthKey) entry.monthKey = sheetState.monthKey;

  if (entry.type === 'installment' && entry.monthKey) {
    var clash = state.entries.some(function (e) {
      return e.type === 'installment' && e.monthKey === entry.monthKey && e.id !== entry.id;
    });
    if (clash && !confirm(monthLabel(entry.monthKey) + ' အတွက် ပေးပြီး မှတ်ထားတာ ရှိပြီးသား။ ထပ်ထည့်မလား?')) return;
  }

  if (sheetState.mode === 'edit') {
    var i = state.entries.findIndex(function (e) { return e.id === entry.id; });
    if (i >= 0) { entry.createdAt = state.entries[i].createdAt || entry.createdAt; state.entries[i] = entry; }
  } else {
    state.entries.push(entry);
  }
  saveState();
  closeSheet();
  render();
  toast('သိမ်းပြီးပြီ ✓');
}

function deleteCurrentEntry() {
  if (!confirm('ဒီမှတ်တမ်းကို ဖျက်မှာ သေချာလား?')) return;
  state.entries = state.entries.filter(function (e) { return e.id !== sheetState.entryId; });
  saveState();
  closeSheet();
  render();
  toast('ဖျက်ပြီးပြီ');
}

/* ---------- settings actions ---------- */
function wireSettings() {
  function bindHint(inputId, hintId) {
    var input = document.getElementById(inputId), hint = document.getElementById(hintId);
    if (!input || !hint) return;
    input.addEventListener('input', function () {
      var v = parseAmount(input.value);
      input.value = v ? fmt(v) : '';
      hint.textContent = v ? lakh(v) : '';
    });
  }
  bindHint('setMonthly', 'setMonthlyHint');
  bindHint('setStartCash', 'setStartCashHint');

  document.getElementById('btnSaveSettings').addEventListener('click', function () {
    var monthly = parseAmount(document.getElementById('setMonthly').value);
    var months = parseAmount(document.getElementById('setMonths').value);
    var startMonth = document.getElementById('setStartMonth').value;
    var dueDay = parseAmount(document.getElementById('setDueDay').value);
    var startCash = parseAmount(document.getElementById('setStartCash').value);
    var gold = parseFloat(document.getElementById('setGold').value);
    var goldPrice = parseAmount(document.getElementById('setGoldPrice').value);
    if (!monthly || !months || !startMonth || !dueDay) { toast('အချက်အလက် ပြည့်စုံအောင် ထည့်ပါ'); return; }
    state.settings = {
      monthly: monthly,
      months: Math.max(1, Math.min(120, months)),
      startMonth: startMonth,
      dueDay: Math.max(1, Math.min(31, dueDay)),
      startCash: startCash,
      goldTical: isNaN(gold) ? 0 : gold,
      goldPrice: goldPrice
    };
    saveState();
    render();
    toast('ဆက်တင် သိမ်းပြီးပြီ ✓');
  });

  document.getElementById('btnExport').addEventListener('click', exportBackup);
  var importFile = document.getElementById('importFile');
  document.getElementById('btnImport').addEventListener('click', function () { importFile.click(); });
  importFile.addEventListener('change', function () {
    if (importFile.files && importFile.files[0]) importBackup(importFile.files[0]);
    importFile.value = '';
  });

  document.getElementById('btnReset').addEventListener('click', function () {
    if (!confirm('မှတ်တမ်းအားလုံး ပျက်သွားမယ်။ သေချာလား ဆရာ?')) return;
    if (!confirm('နောက်တစ်ခါ အတည်ပြုပါ — တကယ် ဖျက်မလား?')) return;
    state = { settings: defaultSettings(), entries: [] };
    saveState();
    currentView = 'home';
    render();
    toast('အသစ် စပြီးပြီ');
  });
}

function exportBackup() {
  var data = JSON.stringify({ app: 'car-plan', version: 1, exportedAt: new Date().toISOString(), state: state }, null, 2);
  var blob = new Blob([data], { type: 'application/json' });
  var name = 'car-plan-backup-' + todayStr() + '.json';
  if (navigator.share && navigator.canShare) {
    var file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'ကားအရစ်ကျ Backup' }).catch(function () {});
      return;
    }
  }
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast('Backup ဖိုင် ထုတ်ပြီးပြီ ✓');
}

function importBackup(file) {
  var reader = new FileReader();
  reader.onload = function () {
    try {
      var parsed = JSON.parse(reader.result);
      var incoming = parsed && parsed.state ? parsed.state : parsed;
      if (!incoming || !Array.isArray(incoming.entries) || !incoming.settings) throw new Error('bad');
      if (!confirm('လက်ရှိ မှတ်တမ်းတွေကို ဒီ backup နဲ့ အစားထိုးမယ်။ သေချာလား?')) return;
      var s = defaultSettings();
      for (var k in s) if (incoming.settings[k] !== undefined) s[k] = incoming.settings[k];
      state = { settings: s, entries: incoming.entries };
      saveState();
      currentView = 'home';
      render();
      toast('Backup ပြန်ထည့်ပြီးပြီ ✓');
    } catch (e) {
      toast('ဖိုင် မမှန်ဘူး ဆရာ');
    }
  };
  reader.readAsText(file);
}

/* ---------- toast ---------- */
var toastTimer = null;
function toast(msg) {
  var el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.classList.add('hidden'); }, 2200);
}

/* ---------- init ---------- */
function init() {
  document.querySelectorAll('#tabbar .tab').forEach(function (b) {
    b.addEventListener('click', function () {
      currentView = b.getAttribute('data-view');
      render();
    });
  });
  document.getElementById('fab').addEventListener('click', openTypePicker);
  document.getElementById('sheetBackdrop').addEventListener('click', closeSheet);

  document.getElementById('view').addEventListener('click', function (ev) {
    var editBtn = ev.target.closest('[data-edit]');
    if (editBtn) {
      var entry = state.entries.find(function (e) { return e.id === editBtn.getAttribute('data-edit'); });
      if (entry) openEntryForm(entry.type, { entry: entry });
      return;
    }
    var payBtn = ev.target.closest('[data-pay]');
    if (payBtn) {
      openEntryForm('installment', { monthKey: payBtn.getAttribute('data-pay'), amount: state.settings.monthly });
      return;
    }
    var filterBtn = ev.target.closest('[data-filter]');
    if (filterBtn) { historyFilter = filterBtn.getAttribute('data-filter'); render(); return; }
    var gotoBtn = ev.target.closest('[data-goto]');
    if (gotoBtn) { currentView = gotoBtn.getAttribute('data-goto'); render(); }
  });

  document.getElementById('sheet').addEventListener('click', function (ev) {
    var typeBtn = ev.target.closest('[data-type]');
    if (typeBtn) openEntryForm(typeBtn.getAttribute('data-type'));
  });

  render();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    TYPES: TYPES, defaultSettings: defaultSettings, fmt: fmt, lakh: lakh,
    todayStr: todayStr, dateLabel: dateLabel, monthLabel: monthLabel,
    addMonthsToKey: addMonthsToKey, dueDateStr: dueDateStr, daysBetween: daysBetween,
    cashBalance: cashBalance, loanByPerson: loanByPerson, loanOutstanding: loanOutstanding,
    goldNow: goldNow, schedule: schedule, paidMap: paidMap, nextUnpaid: nextUnpaid,
    monthIncomeBySource: monthIncomeBySource, dayTotals: dayTotals,
    avgDailyIncome: avgDailyIncome, progressInfo: progressInfo, parseAmount: parseAmount
  };
}
