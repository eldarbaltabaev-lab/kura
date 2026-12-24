/* Store — учёт магазина. Данные: облако Firebase или localStorage (см. store.js). Иконки: icons.js. */
{
// ───────────── утилиты ─────────────
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const dkey = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const num = v => { const n = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const r2 = n => Math.round(n * 100) / 100;
const DAY = 864e5;
const dayStart = (t = Date.now()) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const when = t => new Date(t).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

// ───────────── данные ─────────────
function seed() {
  const now = Date.now();
  const list = [
    ['Чай сэнча, 100 г', 'Чай', 1800, 3200, 40, 10], ['Матча церемониальная, 30 г', 'Чай', 4200, 7900, 14, 5],
    ['Генмайча, 100 г', 'Чай', 1500, 2700, 22, 8], ['Чайник тэцубин, 0,6 л', 'Посуда', 14000, 24500, 4, 2],
    ['Пиала раку', 'Посуда', 2600, 4800, 18, 6], ['Венчик часэн', 'Посуда', 2200, 3900, 9, 4],
    ['Тетрадь васи, A5', 'Канцелярия', 900, 1700, 35, 10], ['Кисть для каллиграфии', 'Канцелярия', 1300, 2400, 3, 5],
    ['Тушь суми, брусок', 'Канцелярия', 1700, 3100, 12, 4], ['Благовония, сандал', 'Дом', 800, 1500, 50, 15],
    ['Фурошики 70×70', 'Текстиль', 2400, 4600, 11, 4], ['Тэнугуи «Волны»', 'Текстиль', 1600, 2900, 2, 5]
  ];
  const products = list.map((a, i) => ({ id: 'p' + i, sku: 'A-' + (101 + i), barcode: String(4600000000000 + i * 137), name: a[0], cat: a[1], unit: 'шт', cost: a[2], price: a[3], qty: a[4], min: a[5] }));
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const ops = []; let seq = 0;
  for (let d = 20; d >= 0; d--) {
    const n = 2 + Math.floor(rnd() * 5);
    for (let k = 0; k < n; k++) {
      const items = [];
      for (let j = 0, m = 1 + Math.floor(rnd() * 3); j < m; j++) {
        const p = products[Math.floor(rnd() * products.length)];
        if (!items.some(i => i.pid === p.id)) items.push({ pid: p.id, name: p.name, qty: 1 + Math.floor(rnd() * 2), price: p.price, cost: p.cost });
      }
      const total = items.reduce((t, i) => t + i.qty * i.price, 0);
      ops.push({ id: uid() + d + k, type: 'sale', no: ++seq, ts: dayStart(now) - d * DAY + (10 + Math.floor(rnd() * 9)) * 36e5, items, disc: 0, total, pay: rnd() < .55 ? 'card' : rnd() < .7 ? 'cash' : 'transfer' });
    }
  }
  const rin = [0, 1, 6, 9].map(i => ({ pid: products[i].id, name: products[i].name, qty: 20, cost: products[i].cost }));
  ops.push({ id: 'rin1', type: 'in', ts: now - 12 * DAY, supplier: 'Поставщик «Уджи»', items: rin, total: rin.reduce((t, i) => t + i.qty * i.cost, 0) });
  const expenses = [['Аренда', 180000, 16], ['Коммунальные', 24000, 11], ['Упаковка', 9500, 8], ['Реклама', 30000, 5], ['Зарплата', 150000, 2]]
    .map(([cat, sum, d]) => ({ id: uid() + cat, ts: now - d * DAY, cat, sum, note: '', wallet: 'bank', kind: 'out' }));
  ops.sort((a, b) => a.ts - b.ts);
  return {
    v: 1, demo: true, seq, products, ops, expenses, photos: [],
    cfg: { ...DEF(), shop: 'Лавка «Сакура»', budgets: { Аренда: 180000, Упаковка: 15000, Реклама: 25000 }, wallets: { cash: 50000, bank: 200000 } }
  };
}
// настройки по умолчанию; новые поля добавляются к старым сохранениям при загрузке
const DEF = () => ({
  shop: 'Моя лавка', currency: '₸', markup: 80, round: 10, neg: false, v2: true,
  expCats: ['Аренда', 'Зарплата', 'Закуп', 'Коммунальные', 'Упаковка', 'Транспорт', 'Реклама', 'Налоги', 'Хозтовары', 'Еда', 'Прочее'],
  inCats: ['Вложение', 'Возврат', 'Прочий доход'],
  budgets: {}, wallets: { cash: 0, bank: 0 }, learn: {}, catIcons: {}
});
function migrate(d) {
  const c = { ...DEF(), ...d.cfg };
  if (!d.cfg.v2) { c.expCats = [...new Set([...(d.cfg.expCats || []), ...DEF().expCats])]; c.v2 = true; }
  d.cfg = c; d.photos = Array.isArray(d.photos) ? d.photos : []; return d;
}
const blank = () => ({ v: 1, demo: false, seq: 0, products: [], ops: [], expenses: [], photos: [], cfg: DEF() });

let S = null; // состояние приходит из store.js через Kura.start()
const save = () => { if (!Store.save(S)) toast('Не удалось сохранить: память браузера недоступна'); };
const money = n => (r2(n) || 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + '\u00a0' + S.cfg.currency;
const qtyF = n => (r2(n) || 0).toLocaleString('ru-RU');
const P = id => S.products.find(p => p.id === id);
const markup = (price, cost) => cost > 0 ? Math.round((price - cost) / cost * 100) : 0;
const roundP = x => { const r = num(S.cfg.round) || 1; return Math.max(r, Math.round(x / r) * r); };
const cats = () => [...new Set(S.products.map(p => p.cat).filter(Boolean))].sort();
const live = () => S.ops.filter(o => !o.void);
// иконка категории и фото товара (фото — квадрат 480 px в JPEG, хранится в S.photos: { id: id товара, data })
const catIco = (c, cls) => ico(iconKey(c, S.cfg.catIcons), cls);
const PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const photoOf = id => { const d = S.photos.find(x => x.id === id)?.data; return d && PHOTO_RE.test(d) ? d : ''; };
const phBox = (cat, data, cls = '') => `<span class="ph ${cls}" style="--c:${colorOf(cat || '—')}">${data ? `<img src="${data}" alt="" loading="lazy">` : catIco(cat)}</span>`;
const thumb = (p, cls) => phBox(p.cat, photoOf(p.id), cls);
function setPhoto(id, data) { S.photos = S.photos.filter(x => x.id !== id); if (data) S.photos.push({ id, data }); }
async function makePhoto(file) { // обрезка по центру до квадрата и сжатие
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const w = img.naturalWidth, h = img.naturalHeight, m = Math.min(w, h), n = Math.min(480, m);
    const c = document.createElement('canvas'); c.width = c.height = n;
    c.getContext('2d').drawImage(img, (w - m) / 2, (h - m) / 2, m, m, 0, 0, n, n);
    return c.toDataURL('image/jpeg', 0.74);
  } finally { URL.revokeObjectURL(url); }
}
const opt = (v, label, sel) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(label)}</option>`;
const PAY = { cash: 'Наличные', card: 'Карта', transfer: 'Перевод' };
const OPS = { sale: ['Продажа', '売'], in: ['Приход', '入'], adjust: ['Корректировка', '調'], price: ['Переоценка', '価'] };

// ───────────── отчёты ─────────────
function range(k, from, to) {
  const t0 = dayStart(), n = new Date();
  switch (k) {
    case 'today': return [t0, t0 + DAY];
    case 'week': return [t0 - 6 * DAY, t0 + DAY];
    case 'month': return [new Date(n.getFullYear(), n.getMonth(), 1).getTime(), t0 + DAY];
    case 'prev': return [new Date(n.getFullYear(), n.getMonth() - 1, 1).getTime(), new Date(n.getFullYear(), n.getMonth(), 1).getTime()];
    case 'year': return [new Date(n.getFullYear(), 0, 1).getTime(), t0 + DAY];
    case 'custom': return [from ? new Date(from + 'T00:00').getTime() : 0, to ? new Date(to + 'T00:00').getTime() + DAY : Infinity];
    default: return [0, Infinity];
  }
}
function stats(a, b) {
  const ops = live().filter(o => o.ts >= a && o.ts < b);
  const sales = ops.filter(o => o.type === 'sale');
  let rev = 0, cogs = 0, loss = 0;
  const byP = {}, byPay = {}, byCat = {};
  for (const o of sales) {
    rev += o.total;
    byPay[o.pay] = (byPay[o.pay] || 0) + o.total;
    const sub = o.items.reduce((t, i) => t + i.qty * i.price, 0) || 1, k = o.total / sub; // доля после скидки
    for (const i of o.items) {
      cogs += i.qty * i.cost;
      const x = byP[i.pid] || (byP[i.pid] = { name: i.name, qty: 0, sum: 0, profit: 0 });
      x.qty += i.qty; x.sum += i.qty * i.price * k; x.profit += i.qty * (i.price * k - i.cost);
    }
  }
  for (const o of ops) if (o.type === 'adjust') for (const i of o.items) loss -= i.qty * i.cost; // недостача (+) / излишек (−)
  const all = S.expenses.filter(e => e.ts >= a && e.ts < b), ex = all.filter(e => e.kind !== 'in');
  const exp = ex.reduce((t, e) => t + e.sum, 0), inc = all.filter(e => e.kind === 'in').reduce((t, e) => t + e.sum, 0);
  ex.forEach(e => byCat[e.cat] = (byCat[e.cat] || 0) + e.sum);
  return { n: sales.length, rev, cogs, gross: rev - cogs, exp, inc, loss, net: rev - cogs - exp - loss, avg: sales.length ? rev / sales.length : 0, byP, byPay, byCat, ex };
}
const bars = (rows, f = money) => {
  if (!rows.length) return '<p class="empty">Пока нет данных</p>';
  const m = Math.max(...rows.map(r => r[1]), 1);
  return `<div class="bars">${rows.map(([l, v]) => `<div class="bar"><span title="${esc(l)}">${esc(l)}</span><i><b style="width:${Math.max(0, v) / m * 100}%"></b></i><em>${f(v)}</em></div>`).join('')}</div>`;
};
const kpi = (label, value, note, cls = '') => `<div class="kpi"><span>${label}</span><b class="${cls}">${value}</b><small>${note}</small></div>`;

// ───────────── состояние экранов ─────────────
const st = {
  pos: { q: '', cat: '', cart: [], disc: 0, pay: 'cash' },
  stock: { q: '', cat: '', low: false },
  rc: null,
  pr: { cat: '', mode: 'markup', val: null },
  fin: { k: 'month', from: '', to: '' },
  jr: { type: '' }
};
const newRc = () => ({ supplier: '', rows: [{ pid: '', qty: 1, cost: 0 }], upd: false, mk: S.cfg.markup, paid: 'cash' });

// ───────────── экраны ─────────────
const V = {
  dashboard: {
    t: 'Сводка', sub: 'Главное за сегодня и за месяц',
    r() {
      const t0 = dayStart(), [ma] = range('month');
      const t = stats(t0, t0 + DAY), m = stats(ma, t0 + DAY);
      const stockCost = S.products.reduce((s, p) => s + Math.max(0, p.qty) * p.cost, 0);
      const stockRet = S.products.reduce((s, p) => s + Math.max(0, p.qty) * p.price, 0);
      const days = [...Array(14)].map((_, i) => { const s = t0 - (13 - i) * DAY; return [s, stats(s, s + DAY).rev]; });
      const mx = Math.max(...days.map(d => d[1]), 1);
      const low = S.products.filter(p => p.qty <= p.min).sort((a, b) => a.qty - b.qty);
      const top = Object.values(m.byP).sort((a, b) => b.sum - a.sum).slice(0, 6).map(x => [x.name, x.sum]);
      const last = live().slice(-6).reverse();
      return `
      <section class="kpis">
        ${kpi('Выручка сегодня', money(t.rev), `${t.n} чек. · средний ${money(t.avg)}`)}
        ${kpi('Выручка за месяц', money(m.rev), `валовая прибыль ${money(m.gross)}`)}
        ${kpi('Чистая прибыль за месяц', money(m.net), `расходы ${money(m.exp)}`, m.net < 0 ? 'neg' : '')}
        ${kpi('Товар на складе', money(stockCost), `по розничным ценам ${money(stockRet)}`)}
      </section>
      <div class="grid2">
        <section class="card"><h2><span class="kj">売上</span>Выручка за 14 дней</h2>
          <div class="cols">${days.map(([s, v]) => `<div class="col" title="${dkey(s)}: ${money(v)}"><b style="height:${v / mx * 100}%"></b><span>${new Date(s).getDate()}</span></div>`).join('')}</div>
        </section>
        <section class="card"><h2><span class="kj">不足</span>Заканчивается · ${low.length}</h2>
          ${low.length ? `<ul class="list">${low.slice(0, 7).map(p => `<li><span class="pn">${thumb(p, 'sm')}<span>${esc(p.name)}<br><small>осталось ${qtyF(p.qty)} ${esc(p.unit)} · минимум ${qtyF(p.min)}</small></span></span><button class="btn sm ghost" data-act="toReceipt" data-id="${p.id}">Приход</button></li>`).join('')}</ul>` : '<p class="empty">Всего хватает</p>'}
        </section>
        <section class="card"><h2><span class="kj">人気</span>Хиты месяца</h2>${bars(top)}</section>
        <section class="card"><h2><span class="kj">記録</span>Последние операции</h2>
          <ul class="list">${last.map(o => `<li><span>${OPS[o.type][0]}${o.no ? ' №' + o.no : ''}<br><small>${when(o.ts)}</small></span><b>${o.total != null ? money(o.total) : ''}</b></li>`).join('') || '<li class="empty">Пусто</li>'}</ul>
        </section>
      </div>`;
    }
  },

  pos: {
    t: 'Касса', sub: 'Поиск или сканер штрихкода, Enter — добавить в чек',
    r() {
      const p = st.pos;
      return `<div class="pos">
        <section>
          <div class="tools">
            <input id="posQ" type="search" placeholder="Название, артикул или штрихкод" value="${esc(p.q)}" autocomplete="off">
          </div>
          <div class="chips" id="posCats" style="margin:0 0 16px">${posCatChips()}</div>
          <div class="tiles" id="tiles">${posTiles()}</div>
        </section>
        <aside class="card cart" id="cart">${posCart()}</aside>
      </div>`;
    },
    after() { if (matchMedia('(pointer:fine)').matches) $('#posQ')?.focus(); }
  },

  money: {
    t: 'Кошелёк', sub: 'Пишите трату одной строкой: «4500 упаковка коробки», Enter — записать',
    r() {
      return `<div class="mny">
          <section class="card entry" id="entry">${entryForm()}</section>
          <section class="card"><h2><span class="kj">財布</span>Деньги сейчас</h2><div id="wal">${walletsHtml()}</div></section>
        </div>
        <div id="mBody">${moneyBody()}</div>`;
    },
    after() { if (matchMedia('(pointer:fine)').matches) $('#mText')?.focus(); }
  },

  stock: {
    t: 'Склад', sub: 'Товары, остатки и себестоимость',
    r() {
      const s = st.stock;
      return `<div class="tools">
          <input id="stQ" type="search" placeholder="Поиск по названию, артикулу, штрихкоду" value="${esc(s.q)}">
          <select id="stCat">${opt('', 'Все категории', s.cat)}${cats().map(c => opt(c, c, s.cat)).join('')}</select>
          <label class="chk"><input type="checkbox" id="stLow" ${s.low ? 'checked' : ''}>Только заканчивающиеся</label>
          <span class="sp"></span>
          <button class="btn ghost" data-act="icons">Иконки категорий</button>
          <button class="btn pri" data-act="newProd">+ Товар</button>
        </div>
        <section class="card" id="stTable">${stockTable()}</section>`;
    }
  },

  receipt: {
    t: 'Приход', sub: 'Поступление товара от поставщика: остаток и себестоимость пересчитаются',
    r() {
      st.rc ||= newRc();
      const hist = live().filter(o => o.type === 'in').slice(-10).reverse();
      return `<div class="stack-v">
        <section class="card" id="rcCard">${rcForm()}</section>
        <section class="card"><h2><span class="kj">入荷</span>Последние приходы</h2>
          <ul class="list">${hist.map(o => `<li><span>${esc(o.supplier || 'Без поставщика')}<br><small>${when(o.ts)} · ${o.items.length} поз.</small></span><b>${money(o.total)}</b></li>`).join('') || '<li class="empty">Приходов ещё не было</li>'}</ul>
        </section>
      </div>`;
    }
  },

  prices: {
    t: 'Цены', sub: 'Переоценка по наценке или на процент, правка цены прямо в таблице',
    r() {
      const p = st.pr; if (p.val == null) p.val = S.cfg.markup;
      return `<section class="card">
          <div class="tools">
            <select id="prCat">${opt('', 'Все категории', p.cat)}${cats().map(c => opt(c, c, p.cat)).join('')}</select>
            <select id="prMode">${opt('markup', 'Наценка к себестоимости, %', p.mode)}${opt('pct', 'Изменить текущую цену на, %', p.mode)}</select>
            <input id="prVal" inputmode="decimal" value="${esc(p.val)}" style="width:110px" aria-label="Процент">
            <select id="prRound" aria-label="Округление">${[1, 10, 50, 100, 500].map(r => opt(r, 'округлять до ' + r, S.cfg.round)).join('')}</select>
            <span class="sp"></span>
            <button class="btn pri" data-act="applyPrices">Применить</button>
          </div>
          <div id="prTable">${priceTable()}</div>
        </section>`;
    }
  },

  finance: {
    t: 'Финансы', sub: 'Доходы, расходы и прибыль за период',
    r() {
      const f = st.fin;
      const periods = [['today', 'Сегодня'], ['week', '7 дней'], ['month', 'Месяц'], ['prev', 'Прошлый месяц'], ['year', 'Год'], ['all', 'Всё время'], ['custom', 'Период…']];
      return `<div class="tools">
          <div class="seg">${periods.map(([k, l]) => `<button data-act="period" data-k="${k}" aria-pressed="${f.k === k}">${l}</button>`).join('')}</div>
          ${f.k === 'custom' ? `<input type="date" id="finFrom" value="${f.from}" style="width:auto"><input type="date" id="finTo" value="${f.to}" style="width:auto">` : ''}
        </div>
        <div id="finBody">${finBody()}</div>`;
    }
  },

  journal: {
    t: 'Журнал', sub: 'Все операции. Отмена возвращает остатки',
    r() {
      const j = st.jr;
      const ops = S.ops.filter(o => !j.type || o.type === j.type).slice(-300).reverse();
      return `<div class="tools"><div class="seg">${[['', 'Все'], ...Object.entries(OPS).map(([k, v]) => [k, v[0]])].map(([k, l]) => `<button data-act="jType" data-k="${k}" aria-pressed="${j.type === k}">${l}</button>`).join('')}</div></div>
        <section class="card">${ops.map(opRow).join('') || '<p class="empty">Операций нет</p>'}</section>`;
    }
  },

  config: {
    t: 'Настройки', sub: 'Магазин, данные и резервные копии',
    r() {
      const c = S.cfg;
      return `<div class="grid2" style="margin-top:0">
        <section class="card"><h2><span class="kj">店</span>Магазин</h2>
          <div class="fg">
            <label class="w">Название<input id="cfShop" value="${esc(c.shop)}"></label>
            <label>Валюта<input id="cfCur" value="${esc(c.currency)}"></label>
            <label>Наценка по умолчанию, %<input id="cfMk" inputmode="decimal" value="${esc(c.markup)}"></label>
            <label>Округление цен<select id="cfRound">${[1, 10, 50, 100, 500].map(r => opt(r, r, c.round)).join('')}</select></label>
            <label class="chk"><input type="checkbox" id="cfNeg" ${c.neg ? 'checked' : ''}>Продавать в минус</label>
            <label class="w">Статьи расходов (через запятую)<input id="cfExp" value="${esc(c.expCats.join(', '))}"></label>
            <label class="w">Статьи доходов (через запятую)<input id="cfIn" value="${esc(c.inCats.join(', '))}"></label>
            <div class="w"><button type="button" class="btn ghost" data-act="icons">Иконки категорий</button></div>
          </div>
        </section>
        <section class="card"><h2><span class="kj">保存</span>Данные</h2>
          <p class="hint">Всё хранится в этом браузере. Делайте резервную копию хотя бы раз в неделю.</p>
          <div class="acts">
            <button class="btn ai" data-act="export">Скачать копию (.json)</button>
            <button class="btn ghost" data-act="copyJson">Скопировать JSON</button>
            <label class="btn ghost" style="color:var(--ink)">Загрузить копию<input type="file" id="imp" accept=".json,application/json" hidden></label>
          </div>
          <div class="acts">
            ${S.demo ? '<button class="btn ghost danger" data-act="clearDemo">Убрать демо-данные</button>' : ''}
            <button class="btn ghost danger" data-act="wipe">Стереть всё</button>
          </div>
          <p class="hint" style="margin-top:14px">Товаров: ${S.products.length} · операций: ${S.ops.length} · расходов: ${S.expenses.length}</p>
        </section>
        <section class="card"><h2><span class="kj">雲</span>${Store.mode === 'cloud' ? 'Аккаунт и облако' : 'Облако Firebase'}</h2>
          ${Store.mode === 'cloud' ? `<p class="acct">Вы вошли как <b>${esc(Store.user?.email)}</b>.</p>
          <p class="hint">Данные хранятся в Firebase и доступны с любого устройства после входа. Без интернета всё работает и сохранится в облако, когда появится сеть.</p>
          <div class="acts"><button class="btn ghost" data-act="resetPw">Сменить пароль (письмо)</button><button class="btn ghost danger" data-act="logout">Выйти</button></div>`
          : `<p class="hint">Сейчас данные только в этом браузере. Чтобы включить вход и облако, впишите настройки проекта в <code>js/firebase-config.js</code> (инструкция в README). При первом входе Store предложит перенести туда текущие данные.</p>`}
        </section>
      </div>`;
    }
  }
};

// ───────────── касса ─────────────
function posList() {
  const { q, cat } = st.pos, s = q.trim().toLowerCase();
  return S.products.filter(p => (!cat || p.cat === cat) && (!s || p.name.toLowerCase().includes(s) || String(p.sku).toLowerCase().includes(s) || String(p.barcode).includes(s)));
}
const posCatChips = () => [['', 'Все'], ...cats().map(c => [c, c])].map(([v, l]) =>
  `<button class="cchip" style="--c:${v ? colorOf(v) : 'var(--ink)'}" data-act="posCat" data-k="${esc(v)}" aria-pressed="${st.pos.cat === v}">${v ? catIco(v) : ''}${esc(l)}</button>`).join('');
function posTiles() {
  const l = posList();
  return l.map(p => `<button class="tile${p.qty <= 0 ? ' out' : ''}" data-act="add" data-id="${p.id}">${thumb(p)}
      <span class="tb"><span>${esc(p.name)}</span><small>${p.sku ? esc(p.sku) + ' · ' : ''}ост. ${qtyF(p.qty)} ${esc(p.unit)}</small><b>${money(p.price)}</b></span></button>`).join('')
    || '<p class="empty">Ничего не найдено</p>';
}
const cartSub = () => st.pos.cart.reduce((t, c) => t + c.qty * (P(c.pid)?.price || 0), 0);
const cartTotal = () => r2(cartSub() * (1 - Math.min(100, Math.max(0, st.pos.disc)) / 100));
function posCart() {
  const p = st.pos, sub = cartSub(), total = cartTotal();
  return `<h2><span>Чек №${S.seq + 1}</span>${p.cart.length ? '<button class="btn sm ghost" data-act="clearCart">Очистить</button>' : ''}</h2>
    ${p.cart.map(c => { const x = P(c.pid); return x ? `<div class="ci"><span>${esc(x.name)}<small>${money(x.price)} × ${qtyF(c.qty)}</small></span>
      <span class="qty"><button data-act="dec" data-id="${c.pid}" aria-label="Меньше">−</button><span>${qtyF(c.qty)}</span><button data-act="add" data-id="${c.pid}" aria-label="Больше">+</button></span>
      <b>${money(x.price * c.qty)}</b></div>` : ''; }).join('') || '<p class="empty">Выберите товар слева или отсканируйте штрихкод</p>'}
    <div class="fg" style="margin-top:14px"><label>Скидка, %<input id="disc" inputmode="decimal" value="${p.disc || ''}" placeholder="0"></label>
      <label>Без скидки<input value="${money(sub)}" readonly tabindex="-1"></label></div>
    <div class="total"><span>Итого</span><b id="cartTotal">${money(total)}</b></div>
    <div class="seg pay">${Object.entries(PAY).map(([k, l]) => `<button data-act="pay" data-k="${k}" aria-pressed="${p.pay === k}">${l}</button>`).join('')}</div>
    <button class="btn pri go" data-act="checkout" ${p.cart.length ? '' : 'disabled'}>Пробить чек</button>`;
}
const drawCart = () => { const c = $('#cart'); if (c) c.innerHTML = posCart(); };
const drawTiles = () => { const t = $('#tiles'); if (t) t.innerHTML = posTiles(); };
function addToCart(id) {
  const p = P(id); if (!p) return;
  const c = st.pos.cart.find(c => c.pid === id), q = (c ? c.qty : 0) + 1;
  if (!S.cfg.neg && q > p.qty) return toast(`«${p.name}»: на складе только ${qtyF(p.qty)}`);
  c ? c.qty = q : st.pos.cart.push({ pid: id, qty: 1 });
  drawCart();
}
function checkout() {
  const p = st.pos; if (!p.cart.length) return;
  for (const c of p.cart) { const x = P(c.pid); if (!x) return toast('Товар из чека удалён'); if (!S.cfg.neg && c.qty > x.qty) return toast(`Не хватает: ${x.name}`); }
  const items = p.cart.map(c => { const x = P(c.pid); x.qty = r2(x.qty - c.qty); return { pid: x.id, name: x.name, qty: c.qty, price: x.price, cost: x.cost }; });
  const op = { id: uid(), type: 'sale', no: ++S.seq, ts: Date.now(), items, disc: p.disc || 0, total: cartTotal(), pay: p.pay };
  S.ops.push(op); save();
  toast(`Чек №${op.no} на ${money(op.total)} · ${PAY[op.pay]}`);
  p.cart = []; p.disc = 0; drawCart(); drawTiles();
}

// ───────────── склад ─────────────
function stockTable() {
  const { q, cat, low } = st.stock, s = q.trim().toLowerCase();
  const l = S.products.filter(p => (!cat || p.cat === cat) && (!low || p.qty <= p.min) && (!s || (p.name + ' ' + p.sku + ' ' + p.barcode).toLowerCase().includes(s)))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  if (!S.products.length) return '<p class="empty">Склад пуст. Добавьте первый товар кнопкой «+ Товар».</p>';
  const sumQ = l.reduce((t, p) => t + p.qty, 0), sumC = l.reduce((t, p) => t + Math.max(0, p.qty) * p.cost, 0);
  return `<div class="scroll"><table class="stack"><thead><tr><th>Товар</th><th>Категория</th><th class="n">Остаток</th><th class="n">Себест.</th><th class="n">Цена</th><th class="n">Наценка</th><th class="n">Сумма</th></tr></thead>
    <tbody>${l.map(p => `<tr data-act="editProd" data-id="${p.id}" class="${p.qty <= p.min ? 'low' : ''}">
      <td><span class="pn">${thumb(p, 'sm')}<span>${esc(p.name)}<small>${[p.sku, p.barcode].filter(Boolean).map(esc).join(' · ')}</small></span></span></td>
      <td>${p.cat ? `<span class="ct" style="--c:${colorOf(p.cat)}">${catIco(p.cat)}${esc(p.cat)}</span>` : ''}</td>
      <td class="n q">${qtyF(p.qty)} ${esc(p.unit)}</td><td class="n">${money(p.cost)}</td><td class="n">${money(p.price)}</td>
      <td class="n ${p.price < p.cost ? 'neg' : ''}">${markup(p.price, p.cost)}%</td><td class="n">${money(Math.max(0, p.qty) * p.cost)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Позиций: ${l.length}</td><td></td><td class="n">${qtyF(sumQ)}</td><td></td><td></td><td></td><td class="n">${money(sumC)}</td></tr></tfoot></table></div>`;
}

let dlgPhoto; // фото в открытой карточке: undefined — не меняли, null — убрали, строка — новое
function productDlg(id, onSaved) {
  const p = id ? P(id) : { name: '', sku: '', barcode: '', cat: '', unit: 'шт', cost: '', price: '', qty: 0, min: 0 };
  dlgPhoto = undefined;
  const ph = id ? photoOf(id) : '';
  openDlg(`<h3>${id ? 'Карточка товара' : 'Новый товар'}</h3>
    <div class="phrow">
      <span id="dlgPh">${phBox(p.cat, ph, 'big')}</span>
      <div class="acts" style="margin:0"><label class="btn ghost">${ph ? 'Заменить фото' : 'Добавить фото'}<input type="file" id="phFile" accept="image/*" hidden></label>
        <button type="button" class="btn ghost danger" data-act="phDel" ${ph ? '' : 'hidden'}>Убрать фото</button>
        <p class="hint w100">Можно снять на телефон или выбрать из галереи. Фото обрежется до квадрата.</p></div>
    </div>
    <div class="fg">
      <label class="w">Название<input name="name" required value="${esc(p.name)}"></label>
      <label>Артикул<input name="sku" value="${esc(p.sku)}"></label>
      <label>Штрихкод<input name="barcode" inputmode="numeric" value="${esc(p.barcode)}"></label>
      <label>Категория<input name="cat" list="catList" value="${esc(p.cat)}"></label>
      <label>Единица<input name="unit" list="unitList" value="${esc(p.unit)}"></label>
      <label>Себестоимость<input name="cost" inputmode="decimal" value="${esc(p.cost)}"></label>
      <label>Цена продажи<input name="price" inputmode="decimal" value="${esc(p.price)}"></label>
      <label>Остаток${id ? ' (меняется приходом)' : ''}<input name="qty" inputmode="decimal" value="${esc(p.qty)}" ${id ? 'readonly' : ''}></label>
      <label>Минимальный остаток<input name="min" inputmode="decimal" value="${esc(p.min)}"></label>
      <p class="w hint" id="mkHint"></p>
    </div>
    <datalist id="catList">${cats().map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    <datalist id="unitList"><option value="шт"><option value="кг"><option value="г"><option value="л"><option value="м"><option value="уп"></datalist>
    <div class="acts">
      ${id ? `<button type="button" class="btn ghost" data-act="adjust" data-id="${id}">Инвентаризация</button><button type="button" class="btn ghost danger" data-act="delProd" data-id="${id}">Удалить</button>` : ''}
      <span class="sp"></span><button type="button" class="btn" data-act="close">Отмена</button><button class="btn pri">Сохранить</button>
    </div>`, fd => {
    const d = Object.fromEntries(fd);
    const name = d.name.trim(); if (!name) return toast('Укажите название'), false;
    const bc = d.barcode.trim();
    if (bc && S.products.some(x => x.barcode === bc && x.id !== id)) return toast('Такой штрихкод уже есть у другого товара'), false;
    const cost = num(d.cost), price = num(d.price) || roundP(cost * (1 + S.cfg.markup / 100));
    const data = { name, sku: d.sku.trim(), barcode: bc, cat: d.cat.trim(), unit: d.unit.trim() || 'шт', cost, price, min: num(d.min) };
    let saved;
    if (id) saved = Object.assign(P(id), data);
    else { saved = { id: uid(), ...data, qty: num(d.qty) }; S.products.push(saved); }
    if (dlgPhoto !== undefined) setPhoto(saved.id, dlgPhoto);
    save(); toast(id ? 'Товар сохранён' : 'Товар добавлен');
    onSaved ? onSaved(saved) : render();
  });
  mkHint();
}
function mkHint() {
  const f = $('#dlgF'), h = $('#mkHint'); if (!h) return;
  const c = num(f.cost.value), p = num(f.price.value);
  h.textContent = c && p ? `Наценка ${markup(p, c)}% · прибыль с единицы ${money(p - c)}` : c ? `Если цену не указать, будет ${money(roundP(c * (1 + S.cfg.markup / 100)))} (наценка ${S.cfg.markup}%)` : '';
}
function adjustDlg(id) {
  const p = P(id);
  openDlg(`<h3>Инвентаризация</h3><p class="hint" style="margin:-8px 0 14px">${esc(p.name)} · по учёту ${qtyF(p.qty)} ${esc(p.unit)}</p>
    <div class="fg">
      <label>Фактический остаток<input name="real" inputmode="decimal" required value="${esc(p.qty)}"></label>
      <label>Причина<select name="reason">${['Пересчёт', 'Порча / брак', 'Потеря', 'Пересорт', 'Себе / подарок'].map(r => opt(r, r)).join('')}</select></label>
    </div>
    <p class="hint" style="margin-top:12px">Недостача уйдёт в отчёт как списание по себестоимости.</p>
    <div class="acts"><span class="sp"></span><button type="button" class="btn" data-act="close">Отмена</button><button class="btn pri">Провести</button></div>`, fd => {
    const real = num(fd.get('real')), delta = r2(real - p.qty);
    if (!delta) return toast('Остаток не изменился');
    p.qty = real;
    S.ops.push({ id: uid(), type: 'adjust', ts: Date.now(), reason: fd.get('reason'), items: [{ pid: p.id, name: p.name, qty: delta, cost: p.cost }], total: r2(delta * p.cost) });
    save(); toast(`Остаток исправлен: ${delta > 0 ? '+' : ''}${qtyF(delta)}`); render();
  });
}

// ───────────── приход ─────────────
function rcForm() {
  const r = st.rc, sorted = [...S.products].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const total = r.rows.reduce((t, x) => t + num(x.qty) * num(x.cost), 0);
  return `<h2><span class="kj">入荷</span>Новый приход</h2>
    <div class="tools"><input id="rcSup" placeholder="Поставщик" value="${esc(r.supplier)}" style="flex:1 1 260px"><button class="btn ghost" data-act="rcNewProd">+ Новый товар</button></div>
    <div class="scroll"><table class="stack"><thead><tr><th>Товар</th><th class="n">Кол-во</th><th class="n">Цена закупки</th><th class="n">Сумма</th><th></th></tr></thead><tbody>
    ${r.rows.map((x, i) => `<tr>
      <td><select data-rc="pid" data-i="${i}">${opt('', '— выберите товар —', x.pid)}${sorted.map(p => opt(p.id, `${p.name} (ост. ${qtyF(p.qty)})`, x.pid)).join('')}</select></td>
      <td class="n"><input data-rc="qty" data-i="${i}" inputmode="decimal" value="${esc(x.qty)}"></td>
      <td class="n"><input data-rc="cost" data-i="${i}" inputmode="decimal" value="${esc(x.cost)}"></td>
      <td class="n" id="rcS${i}">${money(num(x.qty) * num(x.cost))}</td>
      <td class="n"><button class="btn sm ghost" data-act="rcDel" data-i="${i}" aria-label="Убрать строку">✕</button></td></tr>`).join('')}
    </tbody><tfoot><tr><td><button class="btn sm ghost" data-act="rcAdd">+ Строка</button></td><td></td><td class="n">Итого</td><td class="n" id="rcT">${money(total)}</td><td></td></tr></tfoot></table></div>
    <div class="acts">
      <label class="chk"><input type="checkbox" id="rcUpd" ${r.upd ? 'checked' : ''}>Пересчитать розничные цены с наценкой</label>
      <input id="rcMk" inputmode="decimal" value="${esc(r.mk)}" style="width:90px" aria-label="Наценка, %"> %
      <span class="sp"></span>
      <button class="btn ghost" data-act="rcReset">Очистить</button>
      <select id="rcPaid" style="width:auto" aria-label="Оплата поставщику">${opt('cash', 'Оплачено наличными', r.paid)}${opt('bank', 'Оплачено со счёта', r.paid)}${opt('', 'Не оплачено (в долг)', r.paid)}</select>
      <button class="btn pri" data-act="rcPost">Провести приход</button>
    </div>`;
}
const drawRc = () => { const c = $('#rcCard'); if (c) c.innerHTML = rcForm(); };
function rcPost() {
  const r = st.rc, rows = r.rows.filter(x => x.pid && num(x.qty) > 0);
  if (!rows.length) return toast('Добавьте хотя бы один товар с количеством');
  const items = rows.map(x => {
    const p = P(x.pid), q = num(x.qty), c = num(x.cost), have = Math.max(0, p.qty);
    p.cost = r2((have * p.cost + q * c) / (have + q)); // средневзвешенная себестоимость
    p.qty = r2(p.qty + q);
    if (r.upd) p.price = roundP(p.cost * (1 + num(r.mk) / 100));
    return { pid: p.id, name: p.name, qty: q, cost: c };
  });
  S.ops.push({ id: uid(), type: 'in', ts: Date.now(), supplier: r.supplier.trim(), paid: r.paid || '', items, total: r2(items.reduce((t, i) => t + i.qty * i.cost, 0)) });
  save(); toast(`Приход проведён: ${items.length} поз.`); st.rc = newRc(); render();
}

// ───────────── цены ─────────────
const prList = () => S.products.filter(p => !st.pr.cat || p.cat === st.pr.cat).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
const prNew = p => { const v = num(st.pr.val); return st.pr.mode === 'markup' ? roundP(p.cost * (1 + v / 100)) : roundP(p.price * (1 + v / 100)); };
function priceTable() {
  const l = prList();
  if (!l.length) return '<p class="empty">Нет товаров</p>';
  return `<div class="scroll"><table class="stack"><thead><tr><th>Товар</th><th class="n">Себест.</th><th class="n">Цена сейчас</th><th class="n">Наценка</th><th class="n">Новая цена</th><th class="n">Новая наценка</th></tr></thead><tbody>
    ${l.map(p => { const n = prNew(p); return `<tr><td><span class="pn">${thumb(p, 'sm')}<span>${esc(p.name)}<small>${esc(p.cat)}</small></span></span></td><td class="n">${money(p.cost)}</td>
      <td class="n"><input data-price="${p.id}" inputmode="decimal" value="${p.price}" aria-label="Цена ${esc(p.name)}"></td>
      <td class="n ${p.price < p.cost ? 'neg' : ''}">${markup(p.price, p.cost)}%</td>
      <td class="n"><b class="${n > p.price ? 'pos-v' : n < p.price ? 'neg' : ''}">${money(n)}</b></td><td class="n">${markup(n, p.cost)}%</td></tr>`; }).join('')}
    </tbody></table></div>`;
}
async function applyPrices() {
  const l = prList().filter(p => prNew(p) !== p.price);
  if (!l.length) return toast('Цены уже такие');
  if (!await ask(`Изменить цену у ${l.length} товаров?`, 'Изменить')) return;
  const items = l.map(p => { const o = p.price; p.price = prNew(p); return { pid: p.id, name: p.name, old: o, new: p.price }; });
  S.ops.push({ id: uid(), type: 'price', ts: Date.now(), items });
  save(); toast(`Переоценено: ${items.length}`); render();
}

// ───────────── финансы ─────────────
function finBody() {
  const f = st.fin, [a, b] = range(f.k, f.from, f.to), s = stats(a, b);
  const margin = s.rev ? Math.round(s.gross / s.rev * 100) : 0;
  const top = Object.values(s.byP).sort((x, y) => y.sum - x.sum).slice(0, 8);
  return `<section class="kpis">
      ${kpi('Выручка', money(s.rev), `${s.n} чек. · средний ${money(s.avg)}`)}
      ${kpi('Валовая прибыль', money(s.gross), `маржа ${margin}%`)}
      ${kpi('Расходы', money(s.exp + s.loss), `в т. ч. списания ${money(s.loss)}`)}
      ${kpi('Чистая прибыль', money(s.net), 'выручка − себестоимость − расходы', s.net < 0 ? 'neg' : 'pos-v')}
    </section>
    <div class="grid2">
      <section class="card"><h2><span class="kj">損益</span>Прибыль и убытки</h2>
        <div class="pl">
          <div><span>Выручка</span><b>${money(s.rev)}</b></div>
          <div><span>− Себестоимость проданного</span><span>${money(s.cogs)}</span></div>
          <div class="sum"><span>Валовая прибыль</span><span>${money(s.gross)}</span></div>
          <div><span>− Расходы</span><span>${money(s.exp)}</span></div>
          <div><span>− Списания и недостачи</span><span>${money(s.loss)}</span></div>

          <div class="big"><span>Чистая прибыль</span><span class="${s.net < 0 ? 'neg' : ''}">${money(s.net)}</span></div>
        </div>
        ${s.inc ? `<p class="hint" style="margin-top:8px">Прочие поступления (вложения, возвраты): ${money(s.inc)} — в прибыль не входят.</p>` : ''}
        <h2 style="margin-top:20px"><span class="kj">支払</span>По способу оплаты</h2>
        ${bars(Object.entries(s.byPay).map(([k, v]) => [PAY[k] || k, v]))}
      </section>
      <section class="card"><h2><span class="kj">内訳</span>Расходы по статьям</h2>
        ${bars(Object.entries(s.byCat).sort((x, y) => y[1] - x[1]))}
        <div class="acts"><a class="btn ghost" href="#money">Записать трату в «Кошельке»</a></div>
      </section>
      <section class="card"><h2><span class="kj">人気</span>Товары: выручка и прибыль</h2>
        ${top.length ? `<div class="scroll"><table><thead><tr><th>Товар</th><th class="n">Продано</th><th class="n">Выручка</th><th class="n">Прибыль</th></tr></thead><tbody>
        ${top.map(x => `<tr><td>${esc(x.name)}</td><td class="n">${qtyF(x.qty)}</td><td class="n">${money(x.sum)}</td><td class="n">${money(x.profit)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Продаж нет</p>'}
      </section>
    </div>`;
}


// ───────────── кошелёк: траты и прочие доходы ─────────────
const WAL = { cash: 'Наличные', bank: 'Счёт / карта' };
const PAL = ['#b5352a', '#1d3557', '#9a7631', '#3d6a38', '#6b4c7a', '#2f6f73', '#a0522d', '#4f5d75', '#8c3b5e', '#5b6b2f'];
const colorOf = c => { let h = 0; for (const ch of String(c)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PAL[h % PAL.length]; };
// слова-подсказки: по ним статья выбирается сама
const KW = {
  'Аренда': ['аренд'], 'Зарплата': ['зарплат', 'зп', 'аванс', 'оклад', 'премия'], 'Закуп': ['закуп', 'товар', 'оптом'],
  'Коммунальные': ['свет', 'вода', 'газ', 'электр', 'коммун', 'интернет', 'связь', 'телефон'],
  'Упаковка': ['пакет', 'короб', 'упаков', 'скотч', 'лента', 'бумаг'], 'Транспорт': ['такси', 'бензин', 'доставк', 'курьер', 'парковк', 'автобус'],
  'Реклама': ['реклам', 'таргет', 'инстаграм', 'instagram', 'листовк', 'баннер', 'визитк'], 'Налоги': ['налог', 'ипн', 'опв', 'осмс', 'соцотч'],
  'Хозтовары': ['мыло', 'хоз', 'уборк', 'лампоч', 'тряпк'], 'Еда': ['обед', 'кофе', 'еда', 'чай', 'вода'],
  'Вложение': ['вложил', 'вложение', 'пополн'], 'Возврат': ['возврат', 'вернул']
};
const mst = { kind: 'out', text: '', cat: '', pinned: false, wallet: 'cash', date: '', m: 0, q: '', fc: '' };
const catsOf = k => k === 'in' ? S.cfg.inCats : S.cfg.expCats;
const words = t => t.toLowerCase().split(/[^a-zа-яё0-9]+/i).filter(w => w.length >= 2);

function parseEntry(text) {
  const m = text.match(/(\d+(?:[ \u00a0]\d{3})*(?:[.,]\d+)?)\s*(к|k|тыс\.?)?(?![a-zа-яё])/i);
  if (!m) return { sum: 0, note: text.trim() };
  const sum = num(m[1]) * (m[2] ? 1000 : 1);
  const note = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/₸|тг\.?(?![a-zа-яё])|тенге/gi, '').replace(/\s+/g, ' ').replace(/^(на|за)\s+/i, '').trim();
  return { sum: r2(sum), note };
}
function guessCat(note, kind) {
  const list = catsOf(kind), ws = words(note);
  for (const w of ws) { const c = S.cfg.learn[w]; if (c && list.includes(c)) return c; }
  for (const w of ws) for (const c of list) { const n = c.toLowerCase(); if (w.length >= 4 && (n.startsWith(w.slice(0, 5)) || w.startsWith(n.slice(0, 5)))) return c; }
  for (const w of ws) for (const c of list) if ((KW[c] || []).some(k => w.startsWith(k))) return c;
  return '';
}
function learn(note, cat) {
  for (const w of words(note)) if (w.length >= 3 && !/^\d+$/.test(w)) S.cfg.learn[w] = cat;
  const k = Object.keys(S.cfg.learn); if (k.length > 600) k.slice(0, k.length - 600).forEach(x => delete S.cfg.learn[x]);
}
function entryForm() {
  const m = mst; m.date ||= dkey(Date.now());
  return `<div class="tools" style="margin:0">
      <div class="seg">${[['out', 'Расход'], ['in', 'Доход']].map(([k, l]) => `<button data-act="mKind" data-k="${k}" aria-pressed="${m.kind === k}">${l}</button>`).join('')}</div>
      <span class="sp"></span>
      <div class="seg">${Object.entries(WAL).map(([k, l]) => `<button data-act="mWal" data-k="${k}" aria-pressed="${m.wallet === k}">${l}</button>`).join('')}</div>
      <input type="date" id="mDate" value="${m.date}" style="width:auto" aria-label="Дата">
    </div>
    <div class="big"><input id="mText" autocomplete="off" value="${esc(m.text)}" placeholder="${m.kind === 'in' ? 'Например: 100000 вложил в оборот' : 'Например: 4500 упаковка коробки'}" aria-label="Сумма и на что">
      <button class="btn pri" data-act="mSave">Записать</button></div>
    <p class="hint" id="mPrev">${entryPreview()}</p>
    <div class="chips" id="mChips">${chipsHtml()}</div>`;
}
function chipsHtml() {
  return catsOf(mst.kind).map(c => `<button class="cchip" style="--c:${colorOf(c)}" data-act="mCat" data-k="${esc(c)}" aria-pressed="${mst.cat === c}">${catIco(c)}${esc(c)}</button>`).join('')
    + `<button class="cchip add" data-act="mNewCat">+ статья</button>`;
}
function entryPreview() {
  const { sum, note } = parseEntry(mst.text);
  if (!sum) return 'Сначала сумма, потом на что. «5к такси» = 5 000. Статья подберётся сама, её можно сменить кнопкой ниже.';
  return `${mst.kind === 'in' ? '+' : '−'}${money(sum)} · <b>${esc(mst.cat || 'выберите статью')}</b>${note ? ' · ' + esc(note) : ''} · ${WAL[mst.wallet]}`;
}
function onEntryInput(el) {
  mst.text = el.value;
  if (!mst.pinned) { const g = guessCat(parseEntry(el.value).note, mst.kind); if (g) mst.cat = g; }
  $('#mPrev').innerHTML = entryPreview(); $('#mChips').innerHTML = chipsHtml();
}
const entryTs = d => d === dkey(Date.now()) ? Date.now() : (t => isFinite(t) ? t : Date.now())(new Date(d + 'T12:00').getTime());
function mSave() {
  const m = mst, { sum, note } = parseEntry(m.text);
  if (!(sum > 0)) return toast('Укажите сумму: например «2500 такси»');
  const cat = m.cat || (m.kind === 'in' ? 'Прочий доход' : 'Прочее'), list = catsOf(m.kind);
  if (!list.includes(cat)) list.push(cat);
  const e = { id: uid(), ts: entryTs(m.date), cat, sum, note, wallet: m.wallet, kind: m.kind };
  S.expenses.push(e); learn(note, cat); save();
  m.text = ''; m.pinned = false; m.cat = '';
  toast(`${m.kind === 'in' ? 'Доход' : 'Расход'} ${money(sum)} · ${cat}`, () => { S.expenses = S.expenses.filter(x => x !== e); save(); drawMoney(true); });
  drawMoney(true);
}
function wallets() {
  const w = { cash: num(S.cfg.wallets.cash), bank: num(S.cfg.wallets.bank) };
  for (const o of live()) {
    if (o.type === 'sale') w[o.pay === 'cash' ? 'cash' : 'bank'] += o.total;
    if (o.type === 'in' && w[o.paid] != null) w[o.paid] -= o.total;
  }
  for (const e of S.expenses) { const k = e.wallet === 'bank' ? 'bank' : 'cash'; w[k] += e.kind === 'in' ? e.sum : -e.sum; }
  return w;
}
function walletsHtml() {
  const w = wallets();
  return `<div class="wal">${Object.entries(WAL).map(([k, l]) => `<div><span>${l}</span><b class="${w[k] < 0 ? 'neg' : ''}">${money(w[k])}</b></div>`).join('')}
    <div class="all"><span>Всего</span><span class="${w.cash + w.bank < 0 ? 'neg' : ''}">${money(w.cash + w.bank)}</span></div></div>
    <p class="hint">Считается так: остаток на начало + продажи − траты − оплаченные приходы + прочие доходы.</p>
    <div class="acts"><button class="btn sm ghost" data-act="mStart">Остаток на начало</button></div>`;
}
const monthBounds = off => { const n = new Date(); return [new Date(n.getFullYear(), n.getMonth() + off, 1).getTime(), new Date(n.getFullYear(), n.getMonth() + off + 1, 1).getTime()]; };
function moneyBody() {
  const m = mst, [a, b] = monthBounds(m.m), [pa, pb] = monthBounds(m.m - 1);
  const all = S.expenses.filter(e => e.ts >= a && e.ts < b), out = all.filter(e => e.kind !== 'in');
  const spent = out.reduce((t, e) => t + e.sum, 0), inc = all.filter(e => e.kind === 'in').reduce((t, e) => t + e.sum, 0);
  const prev = S.expenses.filter(e => e.kind !== 'in' && e.ts >= pa && e.ts < pb).reduce((t, e) => t + e.sum, 0);
  const days = m.m === 0 ? new Date().getDate() : new Date(b - 1).getDate();
  const byCat = {}; out.forEach(e => byCat[e.cat] = (byCat[e.cat] || 0) + e.sum);
  const top = Object.entries(byCat).sort((x, y) => y[1] - x[1])[0];
  const diff = prev ? Math.round((spent - prev) / prev * 100) : null;
  const title = new Date(a).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }).replace(' г.', '');
  const nDays = new Date(b - 1).getDate(), perDay = [...Array(nDays)].map((_, i) => out.filter(e => new Date(e.ts).getDate() === i + 1).reduce((t, e) => t + e.sum, 0));
  const mx = Math.max(...perDay, 1);
  const cats = [...new Set([...Object.keys(byCat), ...Object.keys(S.cfg.budgets)])].sort((x, y) => (byCat[y] || 0) - (byCat[x] || 0));
  return `<div class="mhead"><button class="btn ghost" data-act="mMonth" data-d="-1" aria-label="Предыдущий месяц">‹</button>
      <h2>${title[0].toUpperCase() + title.slice(1)}</h2>
      <button class="btn ghost" data-act="mMonth" data-d="1" aria-label="Следующий месяц" ${m.m >= 0 ? 'disabled' : ''}>›</button></div>
    <section class="kpis">
      ${kpi('Потрачено', money(spent), diff == null ? 'в прошлом месяце трат не было' : `${diff > 0 ? '+' : ''}${diff}% к прошлому месяцу (${money(prev)})`, diff > 0 ? 'neg' : '')}
      ${kpi('В среднем в день', money(Math.round(spent / days)), `за ${days} дн.`)}
      ${kpi('Больше всего на', top ? esc(top[0]) : '—', top ? `${money(top[1])} · ${Math.round(top[1] / spent * 100)}% трат` : 'трат нет')}
      ${kpi('Прочие доходы', money(inc), 'вложения, возвраты и т. п.', inc ? 'pos-v' : '')}
    </section>
    <div class="grid2">
      <section class="card"><h2><span class="kj">日々</span>Траты по дням</h2>
        <div class="cols">${perDay.map((v, i) => `<div class="col" title="${i + 1}: ${money(v)}"><b style="height:${v / mx * 100}%"></b><span>${(i + 1) % 5 === 0 || i === 0 ? i + 1 : ''}</span></div>`).join('')}</div>
      </section>
      <section class="card"><h2 style="justify-content:space-between"><span><span class="kj">予算</span> Статьи и лимиты</span><button class="btn sm ghost" data-act="mBudgets">Лимиты</button></h2>
        ${cats.length ? cats.map(c => { const v = byCat[c] || 0, lim = num(S.cfg.budgets[c]); const base = lim || Math.max(...Object.values(byCat), 1);
          return `<div class="lim${lim && v > lim ? ' over' : ''}" style="--c:${colorOf(c)}"><div class="row"><span>${esc(c)}</span><em>${money(v)}${lim ? ' из ' + money(lim) : ''}</em></div><i><b style="width:${Math.min(100, v / base * 100)}%"></b></i></div>`; }).join('') : '<p class="empty">Трат в этом месяце нет</p>'}
      </section>
    </div>
    <section class="card" style="margin-top:20px"><h2><span class="kj">帳面</span>Записи</h2>
      <div class="tools"><input type="search" id="mQ" placeholder="Поиск по комментарию или статье" value="${esc(m.q)}">
        <select id="mFc">${opt('', 'Все статьи', m.fc)}${[...new Set(all.map(e => e.cat))].sort().map(c => opt(c, c, m.fc)).join('')}</select></div>
      <div id="mList">${moneyList()}</div>
    </section>`;
}
function moneyList() {
  const m = mst, [a, b] = monthBounds(m.m), q = m.q.trim().toLowerCase();
  const l = S.expenses.filter(e => e.ts >= a && e.ts < b && (!m.fc || e.cat === m.fc) && (!q || (e.cat + ' ' + e.note).toLowerCase().includes(q))).sort((x, y) => y.ts - x.ts);
  if (!l.length) return '<p class="empty">Записей нет</p>';
  const g = {}; l.forEach(e => (g[dkey(e.ts)] ||= []).push(e));
  return Object.entries(g).map(([d, es]) => {
    const out = es.filter(e => e.kind !== 'in').reduce((t, e) => t + e.sum, 0);
    const dt = new Date(d + 'T12:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', weekday: 'short' });
    return `<div class="day"><span>${dt}</span><span>${out ? '−' + money(out) : ''}</span></div>` + es.map(e => `<button class="rec" style="--c:${colorOf(e.cat)}" data-act="mEdit" data-id="${e.id}">
      <span class="ph xs">${catIco(e.cat)}</span><span>${esc(e.cat)}<small>${esc(e.note || 'без комментария')} · ${WAL[e.wallet] || WAL.cash}</small></span>
      <b class="${e.kind === 'in' ? 'in' : ''}">${e.kind === 'in' ? '+' : '−'}${money(e.sum)}</b></button>`).join('');
  }).join('');
}
function drawMoney(entry) {
  if (cur !== 'money') return;
  if (entry) { $('#entry').innerHTML = entryForm(); if (matchMedia('(pointer:fine)').matches) $('#mText').focus(); }
  $('#wal').innerHTML = walletsHtml(); $('#mBody').innerHTML = moneyBody();
}
function editEntryDlg(id) {
  const e = S.expenses.find(x => x.id === id); if (!e) return;
  const k = e.kind === 'in' ? 'in' : 'out';
  openDlg(`<h3>${k === 'in' ? 'Доход' : 'Расход'}</h3>
    <div class="fg">
      <label>Сумма<input name="sum" inputmode="decimal" required value="${e.sum}"></label>
      <label>Дата<input type="date" name="date" required value="${dkey(e.ts)}"></label>
      <label>Статья<input name="cat" list="eCats" required value="${esc(e.cat)}"></label>
      <label>Откуда<select name="wallet">${Object.entries(WAL).map(([w, l]) => opt(w, l, e.wallet || 'cash')).join('')}</select></label>
      <label class="w">Комментарий<input name="note" value="${esc(e.note)}"></label>
    </div>
    <datalist id="eCats">${catsOf(k).map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    <div class="acts"><button type="button" class="btn ghost danger" data-act="mDel" data-id="${id}">Удалить</button><span class="sp"></span>
      <button type="button" class="btn" data-act="close">Отмена</button><button class="btn pri">Сохранить</button></div>`, fd => {
    const sum = num(fd.get('sum')); if (sum <= 0) return toast('Укажите сумму'), false;
    const cat = String(fd.get('cat')).trim() || e.cat, d = String(fd.get('date'));
    if (d !== dkey(e.ts)) e.ts = new Date(d + 'T12:00').getTime() || e.ts;
    Object.assign(e, { sum, cat, wallet: fd.get('wallet'), note: String(fd.get('note')).trim() });
    if (!catsOf(k).includes(cat)) catsOf(k).push(cat);
    save(); toast('Сохранено'); drawMoney();
  });
}
const mActs = {
  mKind: d => { mst.kind = d.k; mst.cat = ''; mst.pinned = false; $('#entry').innerHTML = entryForm(); $('#mText').focus(); },
  mWal: d => { mst.wallet = d.k; $('#entry').innerHTML = entryForm(); $('#mText').focus(); },
  mCat: d => { mst.cat = mst.cat === d.k && mst.pinned ? '' : d.k; mst.pinned = !!mst.cat; $('#mPrev').innerHTML = entryPreview(); $('#mChips').innerHTML = chipsHtml(); $('#mText').focus(); },
  mSave,
  mNewCat: () => openDlg(`<h3>Новая статья ${mst.kind === 'in' ? 'доходов' : 'расходов'}</h3><label>Название<input name="c" required></label>
    <div class="acts"><span class="sp"></span><button type="button" class="btn" data-act="close">Отмена</button><button class="btn pri">Добавить</button></div>`, fd => {
    const c = String(fd.get('c')).trim(); if (!c) return false;
    if (!catsOf(mst.kind).includes(c)) catsOf(mst.kind).push(c);
    mst.cat = c; mst.pinned = true; save(); $('#mChips').innerHTML = chipsHtml(); $('#mPrev').innerHTML = entryPreview();
  }),
  mMonth: d => { mst.m = Math.min(0, mst.m + +d.d); mst.fc = ''; $('#mBody').innerHTML = moneyBody(); },
  mEdit: d => editEntryDlg(d.id),
  mDel: d => {
    const e = S.expenses.find(x => x.id === d.id); if (!e) return;
    S.expenses = S.expenses.filter(x => x !== e); save(); $('#dlg').close(); drawMoney();
    toast(`Удалено: ${e.cat} ${money(e.sum)}`, () => { S.expenses.push(e); save(); drawMoney(); });
  },
  mStart: () => openDlg(`<h3>Остаток на начало</h3><p class="hint" style="margin:-8px 0 14px">Сколько денег было до начала учёта в программе.</p>
    <div class="fg"><label>Наличные<input name="cash" inputmode="decimal" value="${esc(S.cfg.wallets.cash)}"></label>
      <label>Счёт / карта<input name="bank" inputmode="decimal" value="${esc(S.cfg.wallets.bank)}"></label></div>
    <div class="acts"><span class="sp"></span><button type="button" class="btn" data-act="close">Отмена</button><button class="btn pri">Сохранить</button></div>`, fd => {
    S.cfg.wallets = { cash: num(fd.get('cash')), bank: num(fd.get('bank')) }; save(); drawMoney();
  }),
  mBudgets: () => openDlg(`<h3>Лимиты на месяц</h3><p class="hint" style="margin:-8px 0 14px">Пустое поле — без лимита. При превышении полоса станет красной.</p>
    <div class="fg">${S.cfg.expCats.map(c => `<label>${esc(c)}<input name="${esc(c)}" inputmode="decimal" value="${S.cfg.budgets[c] || ''}" placeholder="без лимита"></label>`).join('')}</div>
    <div class="acts"><span class="sp"></span><button type="button" class="btn" data-act="close">Отмена</button><button class="btn pri">Сохранить</button></div>`, fd => {
    const b = {}; for (const [c, v] of fd) if (num(v) > 0) b[c] = num(v);
    S.cfg.budgets = b; save(); drawMoney();
  })
};

// ───────────── журнал ─────────────
function opRow(o) {
  const [label, k] = OPS[o.type];
  const desc = o.type === 'sale' ? `Чек №${o.no} · ${PAY[o.pay] || ''}${o.disc ? ' · скидка ' + o.disc + '%' : ''}`
    : o.type === 'in' ? (o.supplier || 'Без поставщика') + (o.paid ? ' · ' + WAL[o.paid] : ' · в долг') : o.type === 'adjust' ? o.reason : `${o.items.length} товаров`;
  const lines = o.items.map(i => o.type === 'price'
    ? `<li><span>${esc(i.name)}</span><span>${money(i.old)} → ${money(i.new)}</span></li>`
    : `<li><span>${esc(i.name)}</span><span>${qtyF(i.qty)} × ${money(i.price ?? i.cost)}</span></li>`).join('');
  return `<details class="op${o.void ? ' void' : ''}"><summary><span class="when">${when(o.ts)}</span>
      <span class="tag ${o.type}"><i>${k}</i>${label} · ${esc(desc)}${o.void ? ' · отменена' : ''}</span><b>${o.total != null ? money(o.total) : ''}</b></summary>
    <div class="body"><ul class="list">${lines}</ul>
      ${!o.void && o.type !== 'price' ? `<div class="acts"><button class="btn sm ghost danger" data-act="voidOp" data-id="${o.id}">Отменить операцию</button></div>` : ''}</div></details>`;
}
async function voidOp(id) {
  const o = S.ops.find(x => x.id === id); if (!o || o.void) return;
  const msg = { sale: 'Отменить чек? Товар вернётся на склад.', in: 'Отменить приход? Остатки уменьшатся (себестоимость не откатывается).', adjust: 'Отменить корректировку?' }[o.type];
  if (!await ask(msg, 'Отменить операцию')) return;
  const sign = o.type === 'sale' ? 1 : -1;
  for (const i of o.items) { const p = P(i.pid); if (p) p.qty = r2(p.qty + sign * i.qty); }
  o.void = true; save(); toast('Операция отменена'); render();
}

// ───────────── иконки категорий ─────────────
let iconCat = '';
function iconsDlg() {
  const all = [...new Set([...cats(), ...S.cfg.expCats, ...S.cfg.inCats])];
  openDlg(`<h3>Иконки категорий</h3><p class="hint" style="margin:-8px 0 14px">Иконка подбирается по названию сама. Нажмите на категорию, чтобы выбрать другую.</p>
    <div class="icgrid">${all.map(c => `<button type="button" class="icitem" style="--c:${colorOf(c)}" data-act="pickIcon" data-k="${esc(c)}">${phBox(c, '', 'md')}<span>${esc(c)}</span></button>`).join('')}</div>
    <div class="acts"><span class="sp"></span><button type="button" class="btn" data-act="close">Готово</button></div>`, () => {});
}
function pickIconDlg(cat) {
  iconCat = cat; const curK = iconKey(cat, S.cfg.catIcons), own = S.cfg.catIcons[cat];
  openDlg(`<h3>${esc(cat)}</h3>
    <div class="icgrid" style="--c:${colorOf(cat)}">${Object.entries(ICONS).map(([k, [t]]) => `<button type="button" class="icitem${k === curK ? ' on' : ''}" data-act="setIcon" data-k="${k}" title="${t}">${ico(k)}<span>${t}</span></button>`).join('')}</div>
    <div class="acts">${own ? '<button type="button" class="btn ghost" data-act="setIcon" data-k="">Подбирать автоматически</button>' : ''}<span class="sp"></span><button type="button" class="btn" data-act="icons">Назад</button></div>`, () => {});
}

// ───────────── резервные копии ─────────────
const json = () => JSON.stringify(S, null, 1);
function exportJson() {
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json()], { type: 'application/json' }));
    a.download = `store-${dkey(Date.now())}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Файл копии сохранён');
  } catch (e) { toast('Скачивание недоступно: используйте «Скопировать JSON»'); }
}
async function importJson(file) {
  try {
    const d = JSON.parse(await file.text());
    if (!Array.isArray(d.products) || !Array.isArray(d.ops) || !d.cfg) throw 0;
    if (!await ask(`Заменить текущие данные копией? Товаров в копии: ${d.products.length}.`, 'Заменить')) return;
    S = migrate({ ...blank(), ...d }); save(); toast('Копия загружена'); render();
  } catch (e) { toast('Это не файл резервной копии'); }
}

// ───────────── диалоги и уведомления ─────────────
let onSubmit = null;
function openDlg(html, fn) { $('#dlgF').innerHTML = html; onSubmit = fn; const d = $('#dlg'); if (!d.open) d.showModal(); $('#dlgF input:not([readonly]):not([type=file])')?.focus(); }
$('#dlgF').addEventListener('submit', e => { e.preventDefault(); if (onSubmit && onSubmit(new FormData(e.target)) === false) return; $('#dlg').close(); });
function ask(text, ok = 'Да') {
  return new Promise(res => {
    const d = $('#ask'); $('#askT').textContent = text; $('#askOk').textContent = ok;
    d.returnValue = ''; d.showModal();
    d.addEventListener('close', () => res(d.returnValue === 'ok'), { once: true });
  });
}
function toast(t, undo) {
  const el = document.createElement('div'); el.textContent = t; $('#toast').append(el);
  if (undo) { const b = document.createElement('button'); b.textContent = 'Отменить'; b.onclick = () => { el.remove(); undo(); }; el.append(b); }
  setTimeout(() => el.remove(), undo ? 6000 : 3200);
}

// ───────────── действия по клику ─────────────
const A = {
  ...mActs,
  posCat: d => { st.pos.cat = d.k; $('#posCats').innerHTML = posCatChips(); drawTiles(); },
  phDel: () => { dlgPhoto = null; $('#dlgPh').innerHTML = phBox($('#dlgF').cat.value, '', 'big'); $('[data-act=phDel]').hidden = true; },
  icons: () => iconsDlg(),
  pickIcon: d => pickIconDlg(d.k),
  setIcon: d => { if (d.k) S.cfg.catIcons[iconCat] = d.k; else delete S.cfg.catIcons[iconCat]; save(); render(); iconsDlg(); },
  add: d => addToCart(d.id),
  dec: d => { const c = st.pos.cart.find(c => c.pid === d.id); if (!c) return; c.qty--; if (c.qty <= 0) st.pos.cart = st.pos.cart.filter(x => x !== c); drawCart(); },
  clearCart: () => { st.pos.cart = []; st.pos.disc = 0; drawCart(); },
  pay: d => { st.pos.pay = d.k; drawCart(); },
  checkout,
  newProd: () => productDlg(),
  editProd: d => productDlg(d.id),
  adjust: d => adjustDlg(d.id),
  delProd: async d => {
    const p = P(d.id); $('#dlg').close();
    if (!await ask(`Удалить «${p.name}»? История продаж сохранится.`, 'Удалить')) return;
    S.products = S.products.filter(x => x.id !== d.id); setPhoto(d.id, null); save(); toast('Товар удалён'); render();
  },
  close: () => $('#dlg').close(),
  toReceipt: d => { st.rc = newRc(); const p = P(d.id); st.rc.rows = [{ pid: d.id, qty: Math.max(1, p.min * 2 - p.qty), cost: p.cost }]; location.hash = 'receipt'; },
  rcAdd: () => { st.rc.rows.push({ pid: '', qty: 1, cost: 0 }); drawRc(); },
  rcDel: d => { st.rc.rows.splice(+d.i, 1); if (!st.rc.rows.length) st.rc.rows.push({ pid: '', qty: 1, cost: 0 }); drawRc(); },
  rcReset: () => { st.rc = newRc(); drawRc(); },
  rcPost,
  rcNewProd: () => productDlg(null, p => { const r = st.rc.rows, empty = r.find(x => !x.pid); const row = { pid: p.id, qty: 1, cost: p.cost }; empty ? Object.assign(empty, row) : r.push(row); drawRc(); }),
  applyPrices,
  period: d => { st.fin.k = d.k; render(); },
  jType: d => { st.jr.type = d.k; render(); },
  voidOp: d => voidOp(d.id),
  export: exportJson,
  logout: async () => { if (await ask('Выйти из аккаунта на этом устройстве? Данные останутся в облаке.', 'Выйти')) Store.signOut(); },
  resetPw: async () => { try { await Store.resetPassword(Store.user.email); toast('Письмо для смены пароля отправлено на ' + Store.user.email); } catch (e) { toast('Не удалось отправить письмо'); } },
  copyJson: async () => { try { await navigator.clipboard.writeText(json()); toast('JSON скопирован'); } catch (e) { toast('Не удалось скопировать'); } },
  clearDemo: async () => { if (!await ask('Убрать все демо-товары, продажи и расходы? Настройки останутся.', 'Убрать')) return; const cfg = S.cfg; S = blank(); S.cfg = cfg; save(); render(); },
  wipe: async () => { if (!await ask('Стереть все данные без возможности восстановления? Сначала скачайте копию.', 'Стереть')) return; S = blank(); save(); render(); }
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  if (el.tagName === 'BUTTON' && el.type === 'submit' && !el.closest('#dlgF')) e.preventDefault();
  A[el.dataset.act]?.(el.dataset, el, e);
});

// ───────────── ввод ─────────────
const cfgSet = (k, v) => { S.cfg[k] = v; save(); $('#shopName').textContent = S.cfg.shop; };
const I = {
  posQ: el => { st.pos.q = el.value; drawTiles(); },
  disc: el => { st.pos.disc = Math.min(100, Math.max(0, num(el.value))); $('#cartTotal').textContent = money(cartTotal()); },
  stQ: el => { st.stock.q = el.value; $('#stTable').innerHTML = stockTable(); },
  stCat: el => { st.stock.cat = el.value; $('#stTable').innerHTML = stockTable(); },
  stLow: el => { st.stock.low = el.checked; $('#stTable').innerHTML = stockTable(); },
  rcSup: el => { st.rc.supplier = el.value; },
  rcUpd: el => { st.rc.upd = el.checked; },
  rcPaid: el => { st.rc.paid = el.value; },
  mText: onEntryInput,
  mDate: el => { mst.date = el.value || dkey(Date.now()); $('#mPrev').innerHTML = entryPreview(); },
  mQ: el => { mst.q = el.value; $('#mList').innerHTML = moneyList(); },
  mFc: el => { mst.fc = el.value; $('#mList').innerHTML = moneyList(); },
  rcMk: el => { st.rc.mk = el.value; },
  prCat: el => { st.pr.cat = el.value; $('#prTable').innerHTML = priceTable(); },
  prMode: el => { st.pr.mode = el.value; st.pr.val = el.value === 'markup' ? S.cfg.markup : 0; $('#prVal').value = st.pr.val; $('#prTable').innerHTML = priceTable(); },
  prVal: el => { st.pr.val = el.value; $('#prTable').innerHTML = priceTable(); },
  prRound: el => { cfgSet('round', num(el.value)); $('#prTable').innerHTML = priceTable(); },
  finFrom: el => { st.fin.from = el.value; $('#finBody').innerHTML = finBody(); },
  finTo: el => { st.fin.to = el.value; $('#finBody').innerHTML = finBody(); },
  cfShop: el => cfgSet('shop', el.value.trim() || 'Моя лавка'),
  cfCur: el => cfgSet('currency', el.value.trim() || '₸'),
  cfMk: el => cfgSet('markup', num(el.value)),
  cfRound: el => cfgSet('round', num(el.value)),
  cfNeg: el => cfgSet('neg', el.checked),
  cfExp: el => cfgSet('expCats', el.value.split(',').map(s => s.trim()).filter(Boolean)),
  cfIn: el => cfgSet('inCats', el.value.split(',').map(s => s.trim()).filter(Boolean))
};
// поля, которые перерисовывают экран или сохраняют, слушаем по change; поиск и проценты — по input
const LIVE = new Set(['posQ', 'disc', 'stQ', 'rcSup', 'rcMk', 'prVal', 'mText', 'mQ']);
document.addEventListener('input', e => {
  const el = e.target;
  if (el.closest('#dlgF') && (el.name === 'cost' || el.name === 'price')) return mkHint();
  if (el.dataset.rc && el.dataset.rc !== 'pid') {
    const r = st.rc.rows[+el.dataset.i]; r[el.dataset.rc] = el.value;
    $('#rcS' + el.dataset.i).textContent = money(num(r.qty) * num(r.cost));
    $('#rcT').textContent = money(st.rc.rows.reduce((t, x) => t + num(x.qty) * num(x.cost), 0));
    return;
  }
  if (LIVE.has(el.id)) I[el.id](el);
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'imp' && el.files[0]) return importJson(el.files[0]), el.value = '';
  if (el.id === 'phFile' && el.files[0]) {
    makePhoto(el.files[0]).then(d => { dlgPhoto = d; $('#dlgPh').innerHTML = phBox('', d, 'big'); $('[data-act=phDel]').hidden = false; })
      .catch(() => toast('Не удалось открыть фото. Попробуйте JPG или PNG'));
    return el.value = '';
  }
  if (el.dataset.rc === 'pid') { const r = st.rc.rows[+el.dataset.i], p = P(el.value); r.pid = el.value; if (p) r.cost = p.cost; return drawRc(); }
  if (el.dataset.price) {
    const p = P(el.dataset.price), v = num(el.value); if (!p || v <= 0) return;
    S.ops.push({ id: uid(), type: 'price', ts: Date.now(), items: [{ pid: p.id, name: p.name, old: p.price, new: v }] });
    p.price = v; save(); toast(`Цена «${p.name}»: ${money(v)}`); $('#prTable').innerHTML = priceTable(); return;
  }
  if (I[el.id] && !LIVE.has(el.id)) I[el.id](el);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'mText') { e.preventDefault(); return mSave(); }
  if (e.key === 'Enter' && e.target.id === 'posQ') {
    e.preventDefault();
    const q = e.target.value.trim(); if (!q) return;
    const exact = S.products.find(p => p.barcode === q || String(p.sku).toLowerCase() === q.toLowerCase());
    const l = posList(), p = exact || (l.length === 1 ? l[0] : null);
    if (!p) return toast(l.length ? 'Уточните поиск: найдено ' + l.length : 'Не найдено: ' + q);
    addToCart(p.id); st.pos.q = ''; e.target.value = ''; drawTiles();
  }
  if (e.altKey && /^[1-9]$/.test(e.key)) { e.preventDefault(); location.hash = Object.keys(V)[+e.key - 1]; }
});

// подписи ячеек для мобильных таблиц
new MutationObserver(() => {
  for (const c of document.querySelectorAll('.stack td:not([data-l])')) {
    let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan;
    c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || '';
  }
}).observe(document.body, { childList: true, subtree: true });

// ───────────── маршрутизация ─────────────
let cur = '';
function render() {
  const v = V[cur];
  $('#title').textContent = v.t; $('#sub').textContent = v.sub;
  $('#shopName').textContent = S.cfg.shop;
  $('#view').innerHTML = v.r(); v.after?.();
}
function go() {
  if (!S) return;
  const h = location.hash.slice(1); cur = V[h] ? h : 'dashboard';
  $$('.nav a').forEach(a => a.hash === '#' + cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = V[cur].t + ' — Store';
  render(); scrollTo(0, 0);
}
$('#today').textContent = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
addEventListener('hashchange', go);
addEventListener('storage', e => { // вторая вкладка без облака
  if (S && Store.mode === 'local' && e.key === Store.key) try { const n = JSON.parse(e.newValue); n.photos = S.photos; S = migrate(n); render(); } catch (x) {}
});
// изменения с другого устройства: перерисовать, но не мешать, пока вы что-то вводите
let remoteDirty = false;
const safeRender = () => {
  const a = document.activeElement;
  if ($('#dlg').open || $('#ask').open || (a && a.matches('input,textarea,select') && a.closest('#view'))) return remoteDirty = true;
  remoteDirty = false; render();
};
document.addEventListener('focusout', () => setTimeout(() => remoteDirty && safeRender(), 0));
$('#dlg').addEventListener('close', () => remoteDirty && setTimeout(safeRender, 0));
// store.js вызывает Kura.start(данные), когда данные загружены (из облака после входа или из браузера)
window.Kura = {
  blank, ask, state: () => S,
  start(state) {
    S = migrate(state || seed());
    if (!state) save();
    Store.onRemote = safeRender; Store.onError = t => toast(t);
    go();
  }
};
}
