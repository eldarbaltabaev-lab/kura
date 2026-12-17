/* Хранилище данных.
   Сейчас всё лежит в localStorage этого браузера (сервер не нужен).
   Чтобы перейти на Firebase, достаточно заменить load/save:
     load  -> getDoc(doc(db,'shops','main'))
     save  -> setDoc(doc(db,'shops','main'), state)
   Остальной код работает только через Store и об устройстве хранения не знает. */
const Store = {
  key: 'kura.v1',
  load() {
    try {
      const raw = localStorage.getItem(this.key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  },
  save(state) {
    try { localStorage.setItem(this.key, JSON.stringify(state)); return true; }
    catch (e) { console.warn('Не удалось сохранить', e); return false; }
  }
};
