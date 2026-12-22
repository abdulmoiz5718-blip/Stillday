// Firestore only receives sealed binary envelopes. All key material stays in memory.
const StilldayVault = (() => {
  'use strict';
  const encode = value => new TextEncoder().encode(value);
  const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
  const random = size => crypto.getRandomValues(new Uint8Array(size));
  const fail = code => { throw Object.assign(new Error(code), {code}); };

  async function wrappingKey(secret, salt) {
    const input = await crypto.subtle.importKey('raw', encode(secret), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2', hash:'SHA-256', iterations:600000, salt},
      input, {name:'AES-GCM', length:256}, false, ['encrypt', 'decrypt']);
  }

  async function recordKeys(seed, salt) {
    const root = await crypto.subtle.importKey('raw', seed, 'HKDF', false, ['deriveKey']);
    const derive = (purpose, algorithm, usage) => crypto.subtle.deriveKey({
      name:'HKDF', hash:'SHA-256', salt, info:encode('stillday/v1/' + purpose)
    }, root, algorithm, false, usage);
    return Promise.all([
      derive('content', {name:'AES-GCM', length:256}, ['encrypt','decrypt']),
      derive('ids', {name:'HMAC', hash:'SHA-256', length:256}, ['sign'])
    ]);
  }

  // Use the full account and document path as authenticated context.
  const params = (iv, path) => ({name:'AES-GCM', iv, additionalData:encode('stillday/v1/' + path)});
  async function seal(key, path, bytes, Bytes) {
    const iv = random(12);
    const box = await crypto.subtle.encrypt(params(iv, path), key, bytes);
    return {v:1, iv:Bytes.fromUint8Array(iv), box:Bytes.fromUint8Array(new Uint8Array(box))};
  }
  async function open(key, path, data) {
    if (data.v !== 1) fail('vault/format');
    return crypto.subtle.decrypt(params(data.iv.toUint8Array(), path), key, data.box.toUint8Array());
  }

  function checked(item) {
    const day = /^\d{4}-\d{2}-\d{2}$/;
    if (!item || item.sample || !Number.isSafeInteger(item.time)) fail('vault/format');
    switch (item.type) {
      case 'log':
        if (!day.test(item.day) || !Array.isArray(item.tags) ||
            !item.tags.every(t => typeof t === 'string') || typeof item.interest !== 'string' ||
            ![item.anxiety,item.mood].every(n => Number.isInteger(n) && n >= 1 && n <= 5) ||
            !(item.sleep === null || (Number.isFinite(item.sleep) && item.sleep >= 0 && item.sleep <= 24))) break;
        return item;
      case 'note':
        if (day.test(item.day) && typeof item.title === 'string' && typeof item.body === 'string'
            && item.title.length <= 90 && item.body.length <= 5000) return item;
        break;
      case 'breath':
        if (day.test(item.day) && item.seconds === 60) return item;
        break;
      case 'settings':
        if ([7,14].includes(item.period)) return item;
    }
    fail('vault/format');
  }

  // Transport is supplied separately so the same crypto and conflict paths run in tests.
  async function prepare(api, db, uid, active) {
    if (!uid || !crypto.subtle) fail('vault/unavailable');
    const guard = () => { if (!active()) fail('vault/session'); };
    guard();
    const root = api.doc(db, 'vaults', uid);
    const items = api.collection(root, 'items');
    const header = await api.getDocFromServer(root);
    guard();
    const fresh = !header.exists();
    async function unlock(secret) {
      guard();
      if (typeof secret !== 'string' || secret.trim().length < 15) fail('vault/weak');
      const salt = fresh ? random(16) : header.data().salt.toUint8Array();
      const wrap = await wrappingKey(secret, salt);
      let seed;
      if (fresh) {
        seed = random(32);
        const payload = await seal(wrap, root.path, seed, api.Bytes);
        payload.salt = api.Bytes.fromUint8Array(salt);
        await api.runTransaction(db, async tx => {
          const current = await tx.get(root);
          guard();
          if (current.exists()) fail('vault/created');
          tx.set(root, payload);
        });
      } else {
        try { seed = new Uint8Array(await open(wrap, root.path, header.data())); }
        catch { fail('vault/locked'); }
      }
      const [dataKey, idKey] = await recordKeys(seed, salt);
      seed.fill(0);
      guard();
      const versions = new Map();
      const namedId = async label => hex(new Uint8Array(
        await crypto.subtle.sign('HMAC', idKey, encode(label))));
      const loaded = await api.getDocsFromServer(items);
      const records = await Promise.all(loaded.docs.map(async doc => {
        const raw = doc.data();
        const clear = await open(dataKey, doc.ref.path, raw);
        const item = checked(JSON.parse(new TextDecoder().decode(clear)));
        versions.set(doc.id, raw.iv);
        return {...item, id:doc.id};
      }));
      guard();
      async function change(id, value) {
        guard();
        const ref = api.doc(items, id);
        const previous = versions.get(id);
        const payload = value ? await seal(dataKey, ref.path, encode(JSON.stringify(checked(value))), api.Bytes) : null;
        if (payload && payload.box.toUint8Array().length > 65536) fail('vault/size');
        await api.runTransaction(db, async tx => {
          const snap = await tx.get(ref);
          guard();
          // Never overwrite a newer edit or resurrect a deletion from a different tab.
          if (snap.exists() !== Boolean(previous) || (previous && !previous.isEqual(snap.data().iv))) {
            fail('vault/conflict');
          }
          if (payload) tx.set(ref, payload);
          else tx.delete(ref);
        });
        guard();
        if (payload) versions.set(id, payload.iv);
        else versions.delete(id);
      }
      async function save(item) {
        const {id:oldId, ...value} = item;
        const id = value.type === 'log' ? await namedId('log/' + value.day) :
          value.type === 'settings' ? await namedId('settings') : oldId || hex(random(32));
        await change(id, value);
        return {...value, id};
      }
      return {records, save, remove:id => change(id, null)};
    }
    return {fresh, unlock};
  }

  async function connect(app, uid, active) {
    const api = await import('https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js');
    return prepare(api, api.getFirestore(app), uid, active);
  }
  return {connect, prepare};
})();
if (typeof module !== 'undefined') module.exports = StilldayVault;
