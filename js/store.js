/* Хранилище Store. Два режима:
   cloud — есть настройки в firebase-config.js: вход по email, данные в Firestore
           users/{uid} (настройки) и users/{uid}/products|ops|expenses|photos/{id} (photos — фото товаров, id = id товара).
           Работает офлайн, изменения уходят в облако при появлении сети и приходят с других устройств.
   local — настроек нет: всё в localStorage этого браузера.
   app.js о Firebase не знает: он вызывает Store.save(S), а мы сами находим, какие записи изменились. */
import { firebaseConfig } from './firebase-config.js?v=6';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const LKEY = 'kura.v1';
const COLS = ['products', 'ops', 'expenses', 'photos'];
const $ = s => document.querySelector(s);

// строка объекта без зависимости от порядка ключей — чтобы понять, изменилась ли запись
const stable = v => v && typeof v === 'object'
  ? Array.isArray(v) ? '[' + v.map(stable).join(',') + ']'
    : '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}'
  : JSON.stringify(v ?? null);
const clean = v => JSON.parse(JSON.stringify(v)); // без undefined и прочего, что Firestore не принимает
const metaOf = s => ({ v: s.v || 1, seq: s.seq || 0, demo: !!s.demo, cfg: s.cfg });

const local = {
  load() { try { const r = localStorage.getItem(LKEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } },
  save(s) { try { localStorage.setItem(LKEY, JSON.stringify(s)); return true; } catch (e) { return false; } }
};

const Store = window.Store = {
  mode: 'local', key: LKEY, user: null,
  onRemote: null,          // app.js: перерисовать экран после изменений с другого устройства
  onError: null,           // app.js: показать ошибку
  save: s => local.save(s),
  signOut: async () => {},
  resetPassword: async () => {}
};

// ───────── сообщения об ошибках Firebase по-русски ─────────
const ERR = {
  'auth/invalid-credential': 'Неверный email или пароль',
  'auth/wrong-password': 'Неверный email или пароль',
  'auth/user-not-found': 'Такого пользователя нет — зарегистрируйтесь',
  'auth/invalid-login-credentials': 'Неверный email или пароль',
  'auth/email-already-in-use': 'Этот email уже зарегистрирован — войдите',
  'auth/weak-password': 'Пароль слишком короткий: минимум 6 символов',
  'auth/invalid-email': 'Проверьте email',
  'auth/missing-email': 'Введите email',
  'auth/missing-password': 'Введите пароль',
  'auth/too-many-requests': 'Слишком много попыток. Подождите пару минут',
  'auth/network-request-failed': 'Нет связи с интернетом',
  'auth/operation-not-allowed': 'В Firebase не включён вход по email: Authentication → Sign-in method → Email/Password',
  'auth/configuration-not-found': 'В Firebase не включён вход по email: Authentication → Sign-in method → Email/Password',
  'auth/unauthorized-domain': 'Адрес сайта не добавлен в Firebase: Authentication → Settings → Authorized domains',
  'auth/invalid-api-key': 'Неверный apiKey в js/firebase-config.js',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'Неверный apiKey в js/firebase-config.js',
  'permission-denied': 'Firestore запретил доступ: опубликуйте правила из firestore.rules',
  'unavailable': 'Нет связи с Firebase — изменения сохранятся, когда появится сеть'
};
const errText = e => ERR[e?.code] || (e?.code ? `${e.code}: ${e.message}` : String(e?.message || e));

// ───────── статус синхронизации в шапке ─────────
let pending = 0, syncErr = '';
function syncStatus() {
  const el = $('#sync'); if (!el) return;
  el.hidden = Store.mode !== 'cloud';
  el.className = 'chip sync' + (syncErr ? ' bad' : pending ? ' busy' : '');
  el.textContent = syncErr ? 'Ошибка облака' : !navigator.onLine ? 'Офлайн · сохранится позже' : pending ? 'Сохраняется…' : 'Сохранено в облаке';
  el.title = syncErr || '';
}
addEventListener('online', syncStatus); addEventListener('offline', syncStatus);

// ───────── запуск ─────────
const configured = !!firebaseConfig.apiKey;
const emu = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has('emu');
if (configured || emu) cloud().catch(e => fatal('Не удалось подключить Firebase', e));
else window.Kura.start(local.load());

function fatal(title, e) {
  console.error(e);
  $('#auth').hidden = true;
  const v = $('#view');
  v.innerHTML = `<section class="card"><h2>${title}</h2><p class="hint"></p>
    <div class="acts"><button class="btn pri" onclick="location.reload()">Повторить</button></div></section>`;
  v.querySelector('.hint').textContent = errText(e);
}

async function cloud() {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')
  ]);
  const app = initializeApp(emu && !configured ? { apiKey: 'demo-key', projectId: 'demo-kura', authDomain: 'localhost' } : firebaseConfig);
  const auth = A.getAuth(app); auth.languageCode = 'ru';
  let db;
  try {
    db = F.initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch (e) { db = F.getFirestore(app); } // браузер без IndexedDB — без офлайн-кэша
  if (emu) { A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); F.connectFirestoreEmulator(db, '127.0.0.1', 8080); }

  Store.mode = 'cloud';
  Store.signOut = () => A.signOut(auth).then(() => location.reload());
  Store.resetPassword = email => A.sendPasswordResetEmail(auth, email);
  authForm(A, auth);

  let started = false;
  A.onAuthStateChanged(auth, async user => {
    if (!user) { if (started) location.reload(); else { $('#auth').hidden = false; $('#aEmail').focus(); } return; }
    if (started) return;
    started = true;
    Store.user = { uid: user.uid, email: user.email };
    $('#auth').hidden = true;
    $('#view').innerHTML = '<p class="empty">Загружаем данные из облака…</p>';
    try {
      const base = F.doc(db, 'users', user.uid);
      const { state, fresh } = await loadUser(F, base);
      Store.save = s => cloudSave(F, db, base, s);
      window.Kura.start(state);
      if (fresh) Store.save(window.Kura.state());
      listen(F, base);
      syncStatus();
    } catch (e) { fatal('Не удалось загрузить данные из Firebase', e); }
  });
}

// ───────── чтение, запись, слежение ─────────
const last = new Map(); // 'ops/abc' → строка записи, как она лежит в облаке

async function loadUser(F, base) {
  const [meta, ...parts] = await Promise.all([F.getDoc(base), ...COLS.map(c => F.getDocs(F.collection(base, c)))]);
  if (!meta.exists()) {
    // первый вход этого пользователя: предложить перенести данные из браузера
    const loc = local.load();
    const has = loc && (loc.products?.length || loc.ops?.length || loc.expenses?.length);
    let state;
    if (has && await window.Kura.ask(`В этом браузере уже есть учёт: товаров ${loc.products.length}, операций ${loc.ops.length}, записей в кошельке ${loc.expenses.length}. Перенести их в облако?`, 'Перенести')) state = loc;
    else { state = window.Kura.blank(); if (newShop) state.cfg.shop = newShop; }
    return { state, fresh: true };
  }
  const state = { ...meta.data(), ...Object.fromEntries(COLS.map(c => [c, []])) };
  last.set('meta', stable(meta.data()));
  parts.forEach((snap, i) => snap.forEach(d => { state[COLS[i]].push(d.data()); last.set(COLS[i] + '/' + d.id, stable(d.data())); }));
  state.ops.sort((a, b) => a.ts - b.ts);
  return { state, fresh: false };
}

function cloudSave(F, db, base, s) {
  const w = [], seen = new Set();
  for (const c of COLS) for (const it of s[c]) {
    const k = c + '/' + it.id, j = stable(it); seen.add(k);
    if (last.get(k) !== j) { w.push([F.doc(base, c, String(it.id)), clean(it)]); last.set(k, j); }
  }
  for (const k of [...last.keys()]) if (k !== 'meta' && !seen.has(k)) { const [c, id] = k.split('/'); w.push([F.doc(base, c, id), null]); last.delete(k); }
  const m = metaOf(s), mj = stable(m);
  if (last.get('meta') !== mj) { w.push([base, clean(m)]); last.set('meta', mj); }
  for (let i = 0; i < w.length; i += 400) { // в одной пачке Firestore не больше 500 записей
    const b = F.writeBatch(db);
    w.slice(i, i + 400).forEach(([ref, data]) => data ? b.set(ref, data) : b.delete(ref));
    pending++; syncStatus();
    b.commit().then(() => { syncErr = ''; }, e => { syncErr = errText(e); Store.onError?.(syncErr); })
      .finally(() => { pending--; syncStatus(); });
  }
  return true; // в локальный кэш Firestore записано сразу, в облако — когда будет сеть
}

function listen(F, base) {
  const S = () => window.Kura.state();
  for (const c of COLS) F.onSnapshot(F.collection(base, c), snap => {
    let changed = false;
    for (const ch of snap.docChanges()) {
      if (ch.doc.metadata.hasPendingWrites) continue; // это наши же изменения
      const k = c + '/' + ch.doc.id, list = S()[c];
      if (ch.type === 'removed') {
        if (!last.has(k)) continue;
        last.delete(k); S()[c] = list.filter(x => String(x.id) !== ch.doc.id); changed = true; continue;
      }
      const d = ch.doc.data(), j = stable(d);
      if (last.get(k) === j) continue;
      last.set(k, j); changed = true;
      const i = list.findIndex(x => String(x.id) === ch.doc.id);
      i >= 0 ? list[i] = d : list.push(d);
      if (c === 'ops') list.sort((a, b) => a.ts - b.ts);
    }
    if (changed) Store.onRemote?.();
  }, e => { syncErr = errText(e); syncStatus(); Store.onError?.(syncErr); });
  F.onSnapshot(base, d => {
    if (!d.exists() || d.metadata.hasPendingWrites) return;
    const m = d.data(), j = stable(m);
    if (last.get('meta') === j) return;
    last.set('meta', j); Object.assign(S(), m); Store.onRemote?.();
  });
}

// ───────── форма входа и регистрации ─────────
let newShop = '';
function authForm(A, auth) {
  let mode = 'in';
  const f = $('#authF'), err = $('#aErr'), go = $('#aGo');
  const setMode = m => {
    mode = m; err.textContent = '';
    $$('#authTabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
    $('#shopL').hidden = $('#pass2L').hidden = m !== 'up';
    $('#aPass').autocomplete = m === 'up' ? 'new-password' : 'current-password';
    go.textContent = m === 'up' ? 'Создать аккаунт' : 'Войти';
  };
  const $$ = s => [...document.querySelectorAll(s)];
  $$('#authTabs button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
  $('#aReset').onclick = async () => {
    const email = $('#aEmail').value.trim();
    if (!email) { err.textContent = 'Введите email — пришлём ссылку для нового пароля'; return $('#aEmail').focus(); }
    try { await A.sendPasswordResetEmail(auth, email); err.textContent = 'Письмо отправлено на ' + email + '. Проверьте и папку «Спам».'; }
    catch (e) { err.textContent = errText(e); }
  };
  f.onsubmit = async e => {
    e.preventDefault(); err.textContent = '';
    const email = $('#aEmail').value.trim(), pass = $('#aPass').value;
    if (mode === 'up') {
      if (pass.length < 6) { err.textContent = ERR['auth/weak-password']; return; }
      if (pass !== $('#aPass2').value) { err.textContent = 'Пароли не совпадают'; return; }
      newShop = $('#aShop').value.trim();
    }
    go.disabled = true; go.textContent = 'Подождите…';
    try {
      await A.setPersistence(auth, A.browserLocalPersistence); // помнить вход на этом устройстве
      mode === 'up' ? await A.createUserWithEmailAndPassword(auth, email, pass) : await A.signInWithEmailAndPassword(auth, email, pass);
    } catch (e2) { go.disabled = false; setMode(mode); err.textContent = errText(e2); }
  };
}
