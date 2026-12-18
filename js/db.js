/* Estúdio de Prompts — camada IndexedDB (estudio_prompts_db v2: prompts, drafts, recipes). */
(function (g) {
  'use strict';
  const NAME = 'estudio_prompts_db';
  const VERSION = 2;
  let dbPromise = null;
  const mem = { prompts: new Map(), drafts: new Map(), recipes: new Map() };
  let memoryMode = false;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!g.indexedDB) { reject(new Error('IndexedDB indisponível')); return; }
      const req = g.indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('prompts')) {
          const s = db.createObjectStore('prompts', { keyPath: 'id' });
          s.createIndex('createdAt', 'createdAt');
          s.createIndex('mediaType', 'mediaType');
          // booleanos não são chaves válidas no IndexedDB: o índice usa o campo numérico "fav" (0/1)
          s.createIndex('favorite', 'fav');
        }
        if (!db.objectStoreNames.contains('drafts')) db.createObjectStore('drafts', { keyPath: 'key' });
        if (!db.objectStoreNames.contains('recipes')) {
          const rs = db.createObjectStore('recipes', { keyPath: 'id' });
          rs.createIndex('createdAt', 'createdAt');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Banco bloqueado por outra aba'));
    }).catch((e) => { memoryMode = true; return null; });
    return dbPromise;
  }

  function run(store, mode, fn) {
    return open().then((db) => {
      if (!db) return null;
      return new Promise((resolve, reject) => {
        const tx = db.transaction(store, mode);
        let result;
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('Transação cancelada'));
        result = fn(tx.objectStore(store), tx);
      }).then((r) => (r && typeof r.then === 'function' ? r : r));
    });
  }

  const reqVal = (req) => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error); });

  async function getAll() {
    const db = await open();
    if (!db) return Array.from(mem.prompts.values());
    return new Promise((resolve, reject) => {
      const tx = db.transaction('prompts', 'readonly');
      const req = tx.objectStore('prompts').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function get(id) {
    const db = await open();
    if (!db) return mem.prompts.get(id) || null;
    return new Promise((resolve, reject) => {
      const req = db.transaction('prompts', 'readonly').objectStore('prompts').get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function put(rec) {
    rec.fav = rec.favorite ? 1 : 0;
    const db = await open();
    if (!db) { mem.prompts.set(rec.id, JSON.parse(JSON.stringify(rec))); return rec; }
    await run('prompts', 'readwrite', (s) => { s.put(rec); });
    return rec;
  }

  async function del(id) {
    const db = await open();
    if (!db) { mem.prompts.delete(id); return; }
    await run('prompts', 'readwrite', (s) => { s.delete(id); });
  }

  /* Mescla (mode "merge") ou substitui (mode "replace") em uma única transação. */
  async function importRecords(records, mode) {
    const db = await open();
    if (!db) {
      if (mode === 'replace') mem.prompts.clear();
      records.forEach((r) => mem.prompts.set(r.id, r));
      return;
    }
    await run('prompts', 'readwrite', (s) => {
      if (mode === 'replace') s.clear();
      records.forEach((r) => { r.fav = r.favorite ? 1 : 0; s.put(r); });
    });
  }

  /* Receitas (conjuntos de ajustes salvos, sem o texto do briefing). */
  async function getAllRecipes() {
    const db = await open();
    if (!db) return Array.from(mem.recipes.values());
    return new Promise((resolve, reject) => {
      const req = db.transaction('recipes', 'readonly').objectStore('recipes').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  async function putRecipe(rec) {
    const db = await open();
    if (!db) { mem.recipes.set(rec.id, JSON.parse(JSON.stringify(rec))); return rec; }
    await run('recipes', 'readwrite', (s) => { s.put(rec); });
    return rec;
  }

  async function delRecipe(id) {
    const db = await open();
    if (!db) { mem.recipes.delete(id); return; }
    await run('recipes', 'readwrite', (s) => { s.delete(id); });
  }

  async function importRecipes(list, mode) {
    const db = await open();
    if (!db) {
      if (mode === 'replace') mem.recipes.clear();
      list.forEach((r) => mem.recipes.set(r.id, r));
      return;
    }
    await run('recipes', 'readwrite', (s) => {
      if (mode === 'replace') s.clear();
      list.forEach((r) => { s.put(r); });
    });
  }

  async function getDraft() {
    const db = await open();
    if (!db) return mem.drafts.get('current') || null;
    return new Promise((resolve, reject) => {
      const req = db.transaction('drafts', 'readonly').objectStore('drafts').get('current');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function putDraft(data) {
    const rec = Object.assign({}, data, { key: 'current', updatedAt: new Date().toISOString() });
    const db = await open();
    if (!db) { mem.drafts.set('current', rec); return; }
    await run('drafts', 'readwrite', (s) => { s.put(rec); });
  }

  g.StudioDB = { open, getAll, get, put, del, importRecords, getAllRecipes, putRecipe, delRecipe, importRecipes, getDraft, putDraft, isMemory: () => memoryMode, NAME, VERSION, reqVal };
})(typeof globalThis !== 'undefined' ? globalThis : this);
