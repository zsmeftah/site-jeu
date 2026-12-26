// Les demandes des téléphones : créer, entrer, agir, écouter. Le même code sert sur Vercel et sur un ordinateur.
// Sur Vercel il tourne en plusieurs copies : rien d'important n'est gardé ici, tout est dans le rangement.
import { randomBytes, randomInt } from 'node:crypto';
import { Room, Refus } from './partie.js';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sans 0, O, 1, I ni L
const GONE = 'Cette room n\'existe plus.', OUT = 'Tu n\'es pas dans cette room.';
const fail = (status, text) => Object.assign(new Refus(text), { status });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const json = (status, body, headers) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

// life : Vercel coupe une écoute au bout de 5 minutes, on la ferme proprement juste avant et le téléphone se reconnecte
export function createApi(store, { now = Date.now, random = Math.random, speed = 1, life = 280e3 } = {}) {
  const load = rec => Room.from(rec.room, { now, random });
  const view = (code, v, room, id) => ({ code, v, ...room.view(id) });

  // lit la room, la change, la range ; si un autre téléphone a écrit entre-temps, on recommence sur la nouvelle version
  // « change » renvoie false quand il n'y a rien à ranger
  async function update(code, change) {
    for (let n = 1; n <= 15; n++) {
      const rec = await store.read(code); if (!rec) throw fail(404, GONE);
      const room = load(rec); if (change(room, rec.ids) === false) return { ...rec, room };
      const next = { v: rec.v + 1, ids: rec.ids, room: room.save() };
      if (await store.write(code, next, rec.v)) return { ...next, room };
      await sleep(Math.random() * 30 * n);
    }
    throw new Error('trop de monde sur la room ' + code);
  }

  /* ---------- écoute ---------- */
  // une seule écoute du rangement par room et par copie du jeu ; c'est aussi elle qui fait avancer les chronos
  const hubs = new Map();
  function listen(code, fn) {
    let h = hubs.get(code);
    if (!h) { h = { fns: new Set(), rec: null }; hubs.set(code, h); h.stop = store.watch(code, rec => got(code, h, rec)); }
    else if (h.rec) fn(h.rec);
    h.fns.add(fn);
    return () => { h.fns.delete(fn); if (!h.fns.size && hubs.get(code) === h) { hubs.delete(code); clearTimeout(h.timer); h.stop(); } };
  }
  function got(code, h, rec) {
    if (rec && h.rec && rec.v <= h.rec.v) return;
    h.rec = rec; [...h.fns].forEach(fn => fn(rec)); if (rec) plan(code, h, load(rec));
  }
  function plan(code, h, room) {
    clearTimeout(h.timer); if (hubs.get(code) !== h || room.wake === Infinity) return;
    h.timer = setTimeout(async () => {
      try {
        const r = await update(code, x => x.tick());
        if (r.v === h.rec?.v) plan(code, h, r.room); else got(code, h, { ...r, room: r.room.save() });
      } catch (e) { if (e.status === 404) got(code, h, null); else { console.error(e); plan(code, h, room); } }
    }, Math.max(150, room.wake - now()) / speed + Math.random() * 60);
  }
  function live(signal, code, id) {
    const text = new TextEncoder(); let end;
    return new ReadableStream({
      start(c) {
        let last = '', open = true, off, beat, limit;
        end = () => { if (!open) return; open = false; off?.(); clearInterval(beat); clearTimeout(limit); try { c.close(); } catch { /* déjà fermé par le téléphone */ } };
        const write = s => { try { if (open) c.enqueue(text.encode(s)); } catch { end(); } };
        write('retry: 400\n\n'); beat = setInterval(() => write(': la\n\n'), 15000); limit = setTimeout(end, life);
        signal?.addEventListener('abort', end);
        off = listen(code, rec => {
          // joueur sorti, ou téléphone muet depuis trop longtemps : on ferme ; s'il est encore là, il se reconnecte tout seul
          const room = rec && load(rec), me = room?.find(id); if (!me || !room.online(me)) return end();
          // un simple signe de vie ne change rien à l'écran : on n'envoie que les vraies nouvelles
          const v = view(code, rec.v, room, id), key = JSON.stringify({ ...v, v: 0, left: 0 }); if (key === last) return;
          last = key; write(`data: ${JSON.stringify(v)}\n\n`);
        });
        if (!open) off(); if (signal?.aborted) end();
      },
      cancel() { end(); }
    });
  }

  /* ---------- demandes ---------- */
  // chaque navigateur a un jeton secret dans un cookie : c'est lui qui rend sa place à un joueur qui revient
  const token = q => /(?:^|;\s*)joueur=([\w-]{32})(?:;|$)/.exec(q.headers.get('cookie') ?? '')?.[1];
  const welcome = (q, code, t) => json(200, { code }, { 'set-cookie': `joueur=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${q.headers.get('x-forwarded-proto') === 'https' ? '; Secure' : ''}` });
  async function body(q) {
    if (!/^application\/json\b/.test(q.headers.get('content-type') ?? '')) throw new Refus('Demande illisible.');
    if (+(q.headers.get('content-length') ?? 0) > 4096) throw new Refus('Demande trop longue.');
    try { const d = JSON.parse(await q.text()); if (d && typeof d === 'object') return d; } catch { /* refusé juste après */ }
    throw new Refus('Demande illisible.');
  }
  // /api?do=create, /api?room=CODE, et /api?room=CODE&do=join, act ou live
  async function route(q) {
    const p = new URL(q.url).searchParams, code = p.get('room'), what = p.get('do'), post = q.method === 'POST', t = token(q) ?? randomBytes(24).toString('base64url');
    if (what === 'create' && post) {
      const room = new Room({ now, random }), ids = { [t]: room.join(await body(q)) };
      for (;;) {
        const fresh = Array.from({ length: 6 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
        if (await store.write(fresh, { v: 1, ids, room: room.save() }, 0)) return welcome(q, fresh, t);
      }
    }
    if (!/^[A-Z0-9]{6}$/.test(code ?? '')) throw fail(404, GONE);
    if (!what && !post) {
      const rec = await store.read(code); if (!rec) throw fail(404, GONE); const room = load(rec);
      return json(200, { member: !!room.find(rec.ids[t]), started: room.phase !== 'lobby', full: room.full, players: room.players.map(x => ({ name: x.name, animal: x.animal })) });
    }
    if (what === 'join' && post) {
      const who = await body(q);
      await update(code, (room, ids) => room.find(ids[t]) ? false : void (ids[t] = room.join(who)));
      return welcome(q, code, t);
    }
    const mine = (room, ids) => { if (!room.find(ids[t])) throw fail(403, OUT); return ids[t]; };
    if (what === 'act' && post) {
      const d = await body(q);
      const r = await update(code, (room, ids) => {
        const id = mine(room, ids); if (d.a) return void room.act(id, d);
        const fresh = now() - room.find(id).seen < 5000; room.touch(id); return room.tick() || !fresh; // sans action : simple signe de vie
      });
      // la réponse contient déjà le nouvel écran : on n'attend pas l'écoute, et le jeu marche même si un réseau la bloque
      return json(200, r.room.find(r.ids[t]) ? view(code, r.v, r.room, r.ids[t]) : {});
    }
    if (what === 'live' && !post) {
      const r = await update(code, (room, ids) => { room.touch(mine(room, ids)); room.tick(); });
      return new Response(live(q.signal, code, r.ids[t]), { headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' } });
    }
    throw fail(405, 'Demande impossible.');
  }
  return async q => {
    try { return await route(q); } catch (e) {
      if (e instanceof Refus) return json(e.status ?? 409, { erreur: e.message });
      console.error(e); return json(500, { erreur: 'Petit souci. Réessaie.' });
    }
  };
}
