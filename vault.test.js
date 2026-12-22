'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {prepare} = require('./vault.js');

// Minimal in-memory Firestore transport. No network, production credentials or live writes.
function fakeStore() {
  const docs = new Map();
  class Bytes {
    constructor(bytes) { this.bytes = bytes; }
    static fromUint8Array(arr) { return new Bytes([...arr]); }
    toUint8Array() { return new Uint8Array(this.bytes); }
    isEqual(other) { return String(this.bytes) === String(other.bytes); }
  }
  const ref = (base,...parts) => ({path:[base.path,...parts].filter(Boolean).join('/')});
  const snapshot = r => {
    const value = docs.get(r.path);
    return {id:r.path.split('/').at(-1), ref:r, exists:()=>!!value, data:()=>value};
  };
  return {
    docs, Bytes, collection:ref, doc:ref, getDocFromServer:snapshot,
    getDocsFromServer: r => ({docs:[...docs.keys()].filter(p=>p.startsWith(r.path+'/')).map(path=>snapshot({path}))}),
    runTransaction: async (_,fn) => fn({get:snapshot, set:(r,v)=>docs.set(r.path,v), delete:r=>docs.delete(r.path)})
  };
}
const secret = 'fictional river pine morning';
const note = {type:'note', title:'Fictional title', body:'Test 🦋 ریکارڈ', day:'2026-12-22', time:1};
const log = {type:'log', day:note.day, time:2, mood:3, anxiety:5, sleep:7.5, tags:['School'], interest:'About the same'};
const setup = (api,uid='alice',active=()=>true) => prepare(api,{},uid,active);

test('encrypted save, reload, edit, delete and settings persist', async () => {
  const api = fakeStore();
  const start = await setup(api);
  assert.equal(start.fresh,true);
  await assert.rejects(start.unlock('too short'),{code:'vault/weak'});
  assert.equal(api.docs.size,0);
  const session = await start.unlock(secret);
  const n = await session.save(note);
  const l = await session.save(log);
  const b = await session.save({type:'breath', day:note.day, time:3, seconds:60});
  const settings = await session.save({type:'settings', period:14, time:4});
  assert.equal(api.docs.size,5);
  for (const [path,d] of api.docs) {
    assert.equal(d.iv.bytes.length,12);
    if (path==='vaults/alice') {
      assert.equal(d.salt.bytes.length,16);
      assert.equal(d.box.bytes.length,48);
    } else {
      assert.match(path,/^vaults\/alice\/items\/[a-f0-9]{64}$/);
      assert.deepEqual(Object.keys(d).sort(), ['box','iv','v']);
      assert.ok(d.box.bytes.length > 16);
    }
  }
  const raw = JSON.stringify([...api.docs]);
  for (const s of [secret, note.body, note.day, note.title, 'anxiety','School']) assert.ok(!raw.includes(s));
  const reload = await setup(api);
  assert.equal(reload.fresh,false);
  await assert.rejects(reload.unlock('wrong phrase for tests'),{code:'vault/locked'});
  const restored = await reload.unlock(secret);
  assert.deepEqual(restored.records,[n,l,b,settings]);
  const old = api.docs.get('vaults/alice/items/'+n.id);
  const edited = await restored.save({...n,body:'edited'});
  assert.ok(!api.docs.get('vaults/alice/items/'+n.id).iv.isEqual(old.iv));
  assert.equal((await restored.save({...log,mood:5})).id,l.id);
  await assert.rejects(session.save(n),{code:'vault/conflict'});
  await assert.rejects(session.remove(n.id),{code:'vault/conflict'});
  await restored.remove(edited.id);
  await assert.rejects(session.save(n),{code:'vault/conflict'});
  const after = await reload.unlock(secret);
  assert.deepEqual(after.records,[{...l,mood:5},b,settings]);
});

test('sessions cannot overwrite an existing header or save after sign-out',async () => {
  const api = fakeStore();
  let active = true;
  const one = await setup(api,'alice',()=>active);
  const two = await setup(api);
  const vault = await one.unlock(secret);
  await assert.rejects(two.unlock(secret),{code:'vault/created'});
  await assert.rejects(vault.save({...note,sample:true}),{code:'vault/format'});
  active = false;
  await assert.rejects(vault.save(note),{code:'vault/session'});
  await assert.rejects(setup(api,'',()=>false),{code:'vault/unavailable'});
  assert.equal(api.docs.size,1);
});

test('foreign header, swapped documents and changed bytes fail closed', async () => {
  const api = fakeStore();
  const vault = await (await setup(api)).unlock(secret);
  api.docs.set('vaults/bob',api.docs.get('vaults/alice'));
  await assert.rejects((await setup(api,'bob')).unlock(secret),{code:'vault/locked'});
  const {id} = await vault.save(note);
  const path = 'vaults/alice/items/'+id;
  const wrongPath = 'vaults/alice/items/'+'0'.repeat(64);
  api.docs.set(wrongPath,api.docs.get(path));
  const reload = await setup(api);
  await assert.rejects(reload.unlock(secret), {name:'OperationError'});
  api.docs.delete(wrongPath);
  api.docs.get(path).box.bytes[0] ^= 1;
  await assert.rejects(reload.unlock(secret), {name:'OperationError'});
});

test('a failed save leaves the old version readable and can be retried', async () => {
  const api = fakeStore();
  const session = await (await setup(api)).unlock(secret);
  const old = await session.save(note);
  const original = api.runTransaction;
  api.runTransaction = async () => { throw new Error('offline'); };
  const edit = {...old, body:'another edit'};
  await assert.rejects(session.save(edit),/offline/);
  assert.deepEqual((await (await setup(api)).unlock(secret)).records,[old]);
  api.runTransaction = original;
  await session.save(edit);
  assert.deepEqual((await (await setup(api)).unlock(secret)).records,[edit]);
});
