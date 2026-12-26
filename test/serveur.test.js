import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from '../src/serveur.js';
import { memoryStore, redisStore } from '../src/rangement.js';
import { Robot } from '../outils/robots.js';

// avec KV_REST_API_URL, les mêmes tests passent par une vraie base Redis
const { KV_REST_API_URL: url, KV_REST_API_TOKEN: key } = process.env, newStore = () => url ? redisStore(url, key) : memoryStore();
const speed = url ? 15 : 40, t0 = Date.now(), fast = { speed, now: () => t0 + (Date.now() - t0) * speed }; // le temps passe plus vite
async function boot(opts = fast) {
  const server = createServer({ store: newStore(), ...opts });
  await once(server.listen(0, '127.0.0.1'), 'listening');
  return { server, base: `http://127.0.0.1:${server.address().port}`, stop: () => { server.closeAllConnections(); server.close(); } };
}
const until = async (f, ms = 15000) => { for (const end = Date.now() + ms; !f();) { if (Date.now() > end) throw new Error('trop long : ' + f); await new Promise(r => setTimeout(r, 10)); } };
const slow = {};

for (const n of [3, 4]) test(`une partie entière à ${n}, par le réseau : mêmes scores pour tous`, async () => {
  // deux copies du jeu, comme sur Vercel : elles ne partagent que le rangement
  const store = newStore(), A = await boot({ ...fast, store }), B = await boot({ ...fast, store: url ? newStore() : store }), P = [['Zak', 'ours'], ['Sami', 'grenouille'], ['Inès', 'lapin'], ['Léa', 'chat']].slice(0, n), bots = P.map((_, i) => new Robot([A, B][i % 2].base));
  const alive = setInterval(() => bots.forEach(b => b.act('').catch(() => {})), 200);
  try {
    await bots[0].create(...P[0]); for (let i = 1; i < n; i++) await bots[i].join(bots[0].code, ...P[i]);
    for (const b of bots) await b.listen();
    await until(() => bots.every(b => b.v?.players.length === n)); await bots[0].act('start');
    await until(() => bots.every(b => b.v.phase === 'final'), 30000);
    const totals = bots.map(b => JSON.stringify(b.v.players.map(p => p.total))); assert.equal(new Set(totals).size, 1);
    const seen = bots[0].views.filter(v => v.phase === 'result'), reveals = new Set(seen.map(v => v.round + ':' + v.at)); assert.equal(reveals.size, bots[0].v.round * (n + 1));
    // le total affiché est bien la somme des points révélés
    const sum = {}; new Map(seen.map(v => [v.round + ':' + v.at, v.votes])).forEach(vs => vs.forEach(x => sum[x.who] = (sum[x.who] ?? 0) + x.pts));
    assert.deepEqual(bots[0].v.players.map(p => p.total), bots[0].v.players.map(p => sum[p.id] ?? 0));
    // avant les résultats, aucun message ne dit qui a fait quoi
    bots.forEach(b => b.views.filter(v => v.phase === 'guess').forEach(v => assert.ok(!('author' in v) && !('votes' in v))));
  } finally { clearInterval(alive); bots.forEach(b => b.close()); A.stop(); B.stop(); }
});

test('le cookie rend sa place à un joueur, et protège la room', async () => {
  const { base, stop } = await boot(slow), a = new Robot(base), b = new Robot(base);
  try {
    const r = await a.create('Zak', 'ours'); assert.match(r.code, /^[A-Z2-9]{6}$/);
    assert.equal((await a.join(r.code, 'Autre', 'chat')).status, 200, 'déjà dedans : il garde sa place');
    const info = await b.call(`/api?room=${r.code}`); assert.deepEqual(info, { status: 200, member: false, started: false, full: false, players: [{ name: 'Zak', animal: 'ours' }] });
    b.code = r.code; assert.equal((await b.act('start')).status, 403); assert.equal((await b.call(`/api?room=${r.code}&do=live`)).status, 403);
    assert.equal((await b.join(r.code, 'zak', 'chat')).erreur, 'Ce pseudo est déjà pris.');
    assert.equal((await b.call('/api?room=ZZZZZZ')).status, 404);
  } finally { stop(); }
});

test('demandes bizarres : refusées sans casser le serveur', async () => {
  const { base, stop } = await boot(slow), post = (body, type = 'application/json') => fetch(base + '/api?do=create', { method: 'POST', body, headers: { 'content-type': type } }).then(r => r.status);
  try {
    assert.deepEqual([await post('{'), await post('null'), await post('{}', 'text/plain'), await post(JSON.stringify({ name: 'x'.repeat(5000) }))], [409, 409, 409, 409]);
    assert.equal((await fetch(base + '/api?room=ABC234&do=rien', { method: 'DELETE' })).status, 405);
    for (const p of ['/../package.json', '/%2e%2e/package.json', '/src/partie.js', '/vercel.json', '/api/index.js', '/.env', '/rien.js']) assert.equal((await fetch(base + p)).status, 404, p);
    for (const p of ['/', '/r/ABC234', '/jeu.js', '/style.css', '/marvel.js']) assert.equal((await fetch(base + p)).status, 200, p);
  } finally { stop(); }
});

test('deux actions en même temps : aucune ne se perd', async () => {
  const { base, stop } = await boot(slow), a = new Robot(base, { play: false }), rest = [['Sami', 'grenouille'], ['Inès', 'lapin'], ['Léa', 'chat'], ['Bob', 'panda']];
  try {
    const { code } = await a.create('Zak', 'ours'), got = await Promise.all(rest.map(p => new Robot(base).join(code, ...p)));
    assert.deepEqual(got.map(r => r.status).sort(), [200, 200, 200, 409]); assert.equal((await a.call('/api?room=' + code)).players.length, 4);
  } finally { stop(); }
});

test('l\'écoute coupée reprend, et la réponse à une action donne déjà le nouvel écran', async () => {
  const { base, stop } = await boot({ life: 300 }), a = new Robot(base, { play: false });
  try {
    await a.create('Zak', 'ours'); await a.listen(); await until(() => a.v); const n = a.views.length;
    await new Promise(r => setTimeout(r, 500)); await a.listen(); await until(() => a.views.length > n);
    assert.equal((await a.act('')).phase, 'lobby');
  } finally { a.close(); stop(); }
});

test('un téléphone qui part ne laisse aucune écoute derrière lui', async () => {
  const store = memoryStore(), { watch } = store; let ears = 0; store.watch = (...a) => { const off = watch(...a); ears++; return () => { ears--; off(); }; };
  const { base, stop } = await boot({ store }), a = new Robot(base, { play: false }), b = new Robot(base, { play: false });
  try {
    await a.create('Zak', 'ours'); await b.join(a.code, 'Sami', 'chat'); await a.listen(); await b.listen(); await until(() => a.v && b.v);
    assert.equal(ears, 1, 'une seule écoute par room'); a.close(); await new Promise(r => setTimeout(r, 100)); assert.equal(ears, 1);
    b.close(); await until(() => ears === 0, 2000);
  } finally { stop(); }
});
