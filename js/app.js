/* Кура — учёт лавки. Без сервера: данные в localStorage (см. store.js). */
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
    .map(([cat, sum, d]) => ({ id: uid() + cat, ts: now - d * DAY, cat, sum, note: '' }));
  ops.sort((a, b) => a.ts - b.ts);
  return {
    v: 1, demo: true, seq, products, ops, expenses,
    cfg: { shop: 'Лавка «Сакура»', currency: '₸', markup: 80, round: 10, neg: false, expCats: ['Аренда', 'Зарплата', 'Коммунальные', 'Упаковка', 'Реклама', 'Налоги', 'Прочее'] }
  };
}
const blank = () => { const s = seed(); return { ...s, demo: false, seq: 0, products: [], ops: [], expenses: [] }; };

let S = Store.load();
const save = () => { if (!Store.save(S)) toast('Не удалось сохранить: память браузера недоступна'); };
if (!S) { S = seed(); Store.save(S); }
const money = n => (r2(n) || 0).toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + '\u00a0' + S.cfg.currency;
const qtyF = n => (r2(n) || 0).toLocaleString('ru-RU');
const P = id => S.products.find(p => p.id === id);
const markup = (price, cost) => cost > 0 ? Math.round((price - cost) / cost * 100) : 0;
const roundP = x => { const r = num(S.cfg.round) || 1; return Math.max(r, Math.round(x / r) * r); };
const cats = () => [...new Set(S.products.map(p => p.cat).filter(Boolean))].sort();
const live = () => S.ops.filter(o => !o.void);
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
  const ex = S.expenses.filter(e => e.ts >= a && e.ts < b);
  const exp = ex.reduce((t, e) => t + e.sum, 0);
  ex.forEach(e => byCat[e.cat] = (byCat[e.cat] || 0) + e.sum);
  return { n: sales.length, rev, cogs, gross: rev - cogs, exp, loss, net: rev - cogs - exp - loss, avg: sales.length ? rev / sales.length : 0, byP, byPay, byCat, ex };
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
const newRc = () => ({ supplier: '', rows: [{ pid: '', qty: 1, cost: 0 }], upd: false, mk: S.cfg.markup });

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
          ${low.length ? `<ul class="list">${low.slice(0, 7).map(p => `<li><span>${esc(p.name)}<br><small>осталось ${qtyF(p.qty)} ${esc(p.unit)} · минимум ${qtyF(p.min)}</small></span><button class="btn sm ghost" data-act="toReceipt" data-id="${p.id}">Приход</button></li>`).join('')}</ul>` : '<p class="empty">Всего хватает</p>'}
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
            <select id="posCat">${opt('', 'Все категории', p.cat)}${cats().map(c => opt(c, c, p.cat)).join('')}</select>
          </div>
          <div class="tiles" id="tiles">${posTiles()}</div>
        </section>
        <aside class="card cart" id="cart">${posCart()}</aside>
      </div>`;
    },
    after() { if (matchMedia('(pointer:fine)').matches) $('#posQ')?.focus(); }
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
        <section class="card"><h2><span class="kj">雲</span>Облако Firebase (позже)</h2>
          <p class="hint">Код работает с данными только через <code>js/store.js</code>. Чтобы хранить данные в Firestore и открывать учёт с телефона: создать проект Firebase, подключить SDK в index.html и заменить в store.js функции <code>load</code> и <code>save</code> на чтение и запись документа <code>shops/main</code>. Остальное менять не нужно.</p>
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
function posTiles() {
  const l = posList();
  return l.map(p => `<button class="tile${p.qty <= 0 ? ' out' : ''}" data-act="add" data-id="${p.id}">
      <span>${esc(p.name)}</span><small>${esc(p.sku)} · ост. ${qtyF(p.qty)} ${esc(p.unit)}</small><b>${money(p.price)}</b></button>`).join('')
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
      <td>${esc(p.name)}<small>${esc(p.sku)}${p.barcode ? ' · ' + esc(p.barcode) : ''}</small></td><td>${esc(p.cat)}</td>
      <td class="n q">${qtyF(p.qty)} ${esc(p.unit)}</td><td class="n">${money(p.cost)}</td><td class="n">${money(p.price)}</td>
      <td class="n ${p.price < p.cost ? 'neg' : ''}">${markup(p.price, p.cost)}%</td><td class="n">${money(Math.max(0, p.qty) * p.cost)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Позиций: ${l.length}</td><td></td><td class="n">${qtyF(sumQ)}</td><td></td><td></td><td></td><td class="n">${money(sumC)}</td></tr></tfoot></table></div>`;
}

function productDlg(id, onSaved) {
  const p = id ? P(id) : { name: '', sku: '', barcode: '', cat: '', unit: 'шт', cost: '', price: '', qty: 0, min: 0 };
  openDlg(`<h3>${id ? 'Карточка товара' : 'Новый товар'}</h3>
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
  S.ops.push({ id: uid(), type: 'in', ts: Date.now(), supplier: r.supplier.trim(), items, total: r2(items.reduce((t, i) => t + i.qty * i.cost, 0)) });
  save(); toast(`Приход проведён: ${items.length} поз.`); st.rc = newRc(); render();
}

// ───────────── цены ─────────────
const prList = () => S.products.filter(p => !st.pr.cat || p.cat === st.pr.cat).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
const prNew = p => { const v = num(st.pr.val); return st.pr.mode === 'markup' ? roundP(p.cost * (1 + v / 100)) : roundP(p.price * (1 + v / 100)); };
function priceTable() {
  const l = prList();
  if (!l.length) return '<p class="empty">Нет товаров</p>';
  return `<div class="scroll"><table class="stack"><thead><tr><th>Товар</th><th class="n">Себест.</th><th class="n">Цена сейчас</th><th class="n">Наценка</th><th class="n">Новая цена</th><th class="n">Новая наценка</th></tr></thead><tbody>
    ${l.map(p => { const n = prNew(p); return `<tr><td>${esc(p.name)}<small>${esc(p.cat)}</small></td><td class="n">${money(p.cost)}</td>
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
        <h2 style="margin-top:20px"><span class="kj">支払</span>По способу оплаты</h2>
        ${bars(Object.entries(s.byPay).map(([k, v]) => [PAY[k] || k, v]))}
      </section>
      <section class="card"><h2><span class="kj">経費</span>Добавить расход</h2>
        <form id="expF" class="fg">
          <label>Дата<input type="date" name="date" value="${dkey(Date.now())}" required></label>
          <label>Статья<input name="cat" list="expList" required placeholder="Аренда"></label>
          <label>Сумма<input name="sum" inputmode="decimal" required placeholder="0"></label>
          <label>Комментарий<input name="note"></label>
          <div class="w"><button class="btn pri">Записать расход</button></div>
        </form>
        <datalist id="expList">${S.cfg.expCats.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
        <h2 style="margin-top:20px"><span class="kj">内訳</span>Расходы по статьям</h2>
        ${bars(Object.entries(s.byCat).sort((x, y) => y[1] - x[1]))}
      </section>
      <section class="card"><h2><span class="kj">人気</span>Товары: выручка и прибыль</h2>
        ${top.length ? `<div class="scroll"><table><thead><tr><th>Товар</th><th class="n">Продано</th><th class="n">Выручка</th><th class="n">Прибыль</th></tr></thead><tbody>
        ${top.map(x => `<tr><td>${esc(x.name)}</td><td class="n">${qtyF(x.qty)}</td><td class="n">${money(x.sum)}</td><td class="n">${money(x.profit)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Продаж нет</p>'}
      </section>
      <section class="card"><h2><span class="kj">記録</span>Расходы за период</h2>
        <ul class="list">${s.ex.sort((x, y) => y.ts - x.ts).map(e => `<li><span>${esc(e.cat)}${e.note ? ' · ' + esc(e.note) : ''}<br><small>${new Date(e.ts).toLocaleDateString('ru-RU')}</small></span>
          <span><b>${money(e.sum)}</b> <button class="btn sm ghost danger" data-act="delExp" data-id="${e.id}" aria-label="Удалить">✕</button></span></li>`).join('') || '<li class="empty">Расходов нет</li>'}</ul>
      </section>
    </div>`;
}

// ───────────── журнал ─────────────
function opRow(o) {
  const [label, k] = OPS[o.type];
  const desc = o.type === 'sale' ? `Чек №${o.no} · ${PAY[o.pay] || ''}${o.disc ? ' · скидка ' + o.disc + '%' : ''}`
    : o.type === 'in' ? (o.supplier || 'Без поставщика') : o.type === 'adjust' ? o.reason : `${o.items.length} товаров`;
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

// ───────────── резервные копии ─────────────
const json = () => JSON.stringify(S, null, 1);
function exportJson() {
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json()], { type: 'application/json' }));
    a.download = `kura-${dkey(Date.now())}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Файл копии сохранён');
  } catch (e) { toast('Скачивание недоступно: используйте «Скопировать JSON»'); }
}
async function importJson(file) {
  try {
    const d = JSON.parse(await file.text());
    if (!Array.isArray(d.products) || !Array.isArray(d.ops) || !d.cfg) throw 0;
    if (!await ask(`Заменить текущие данные копией? Товаров в копии: ${d.products.length}.`, 'Заменить')) return;
    S = { ...blank(), ...d, cfg: { ...blank().cfg, ...d.cfg } }; save(); toast('Копия загружена'); render();
  } catch (e) { toast('Это не файл копии Куры'); }
}

// ───────────── диалоги и уведомления ─────────────
let onSubmit = null;
function openDlg(html, fn) { $('#dlgF').innerHTML = html; onSubmit = fn; const d = $('#dlg'); if (!d.open) d.showModal(); $('#dlgF input:not([readonly])')?.focus(); }
$('#dlgF').addEventListener('submit', e => { e.preventDefault(); if (onSubmit && onSubmit(new FormData(e.target)) === false) return; $('#dlg').close(); });
function ask(text, ok = 'Да') {
  return new Promise(res => {
    const d = $('#ask'); $('#askT').textContent = text; $('#askOk').textContent = ok;
    d.returnValue = ''; d.showModal();
    d.addEventListener('close', () => res(d.returnValue === 'ok'), { once: true });
  });
}
function toast(t) {
  const el = document.createElement('div'); el.textContent = t; $('#toast').append(el);
  setTimeout(() => el.remove(), 3200);
}

// ───────────── действия по клику ─────────────
const A = {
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
    S.products = S.products.filter(x => x.id !== d.id); save(); toast('Товар удалён'); render();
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
  delExp: async d => { if (!await ask('Удалить расход?', 'Удалить')) return; S.expenses = S.expenses.filter(e => e.id !== d.id); save(); render(); },
  export: exportJson,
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
  posCat: el => { st.pos.cat = el.value; drawTiles(); },
  disc: el => { st.pos.disc = Math.min(100, Math.max(0, num(el.value))); $('#cartTotal').textContent = money(cartTotal()); },
  stQ: el => { st.stock.q = el.value; $('#stTable').innerHTML = stockTable(); },
  stCat: el => { st.stock.cat = el.value; $('#stTable').innerHTML = stockTable(); },
  stLow: el => { st.stock.low = el.checked; $('#stTable').innerHTML = stockTable(); },
  rcSup: el => { st.rc.supplier = el.value; },
  rcUpd: el => { st.rc.upd = el.checked; },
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
  cfExp: el => cfgSet('expCats', el.value.split(',').map(s => s.trim()).filter(Boolean))
};
// поля, которые перерисовывают экран или сохраняют, слушаем по change; поиск и проценты — по input
const LIVE = new Set(['posQ', 'disc', 'stQ', 'rcSup', 'rcMk', 'prVal']);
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
  if (el.dataset.rc === 'pid') { const r = st.rc.rows[+el.dataset.i], p = P(el.value); r.pid = el.value; if (p) r.cost = p.cost; return drawRc(); }
  if (el.dataset.price) {
    const p = P(el.dataset.price), v = num(el.value); if (!p || v <= 0) return;
    S.ops.push({ id: uid(), type: 'price', ts: Date.now(), items: [{ pid: p.id, name: p.name, old: p.price, new: v }] });
    p.price = v; save(); toast(`Цена «${p.name}»: ${money(v)}`); $('#prTable').innerHTML = priceTable(); return;
  }
  if (I[el.id] && !LIVE.has(el.id)) I[el.id](el);
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'expF') return;
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target)), sum = num(d.sum);
  if (sum <= 0) return toast('Укажите сумму');
  const ts = new Date(d.date + 'T12:00').getTime();
  S.expenses.push({ id: uid(), ts: isFinite(ts) ? ts : Date.now(), cat: d.cat.trim(), sum, note: d.note.trim() });
  if (d.cat.trim() && !S.cfg.expCats.includes(d.cat.trim())) S.cfg.expCats.push(d.cat.trim());
  save(); toast(`Расход ${money(sum)} записан`); render();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'posQ') {
    e.preventDefault();
    const q = e.target.value.trim(); if (!q) return;
    const exact = S.products.find(p => p.barcode === q || String(p.sku).toLowerCase() === q.toLowerCase());
    const l = posList(), p = exact || (l.length === 1 ? l[0] : null);
    if (!p) return toast(l.length ? 'Уточните поиск: найдено ' + l.length : 'Не найдено: ' + q);
    addToCart(p.id); st.pos.q = ''; e.target.value = ''; drawTiles();
  }
  if (e.altKey && /^[1-8]$/.test(e.key)) { e.preventDefault(); location.hash = Object.keys(V)[+e.key - 1]; }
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
  $('#demo').hidden = !S.demo; $('#shopName').textContent = S.cfg.shop;
  $('#view').innerHTML = v.r(); v.after?.();
}
function go() {
  const h = location.hash.slice(1); cur = V[h] ? h : 'dashboard';
  $$('.nav a').forEach(a => a.hash === '#' + cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = V[cur].t + ' — Кура';
  render(); scrollTo(0, 0);
}
$('#today').textContent = new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
addEventListener('hashchange', go);
addEventListener('storage', e => { if (e.key === Store.key) { S = Store.load() || S; render(); } }); // вторая вкладка
go();
}
