// Où vivent les rooms. Même contrat pour les deux rangements :
//   read(code)               la fiche { v, ids, room }, ou null
//   write(code, fiche, avant) écrit seulement si la version rangée est encore « avant » (0 : la room n'existe pas) ; dit si c'est fait
//   watch(code, fn)          appelle fn(fiche) tout de suite, puis à chaque changement ; renvoie de quoi arrêter
const HOURS = 2; // une room sans activité disparaît

// en mémoire, pour jouer et tester sur son ordinateur
export function memoryStore() {
  const rooms = new Map(), ears = new Map(), copy = r => r ? JSON.parse(r.text) : null;
  return {
    read: async code => copy(rooms.get(code)),
    async write(code, rec, before) {
      if ((copy(rooms.get(code))?.v ?? 0) !== before) return false;
      const old = Date.now() - HOURS * 3600e3; rooms.forEach((r, c) => { if (r.at < old) rooms.delete(c); });
      rooms.set(code, { at: Date.now(), text: JSON.stringify(rec) });
      ears.get(code)?.forEach(fn => fn(copy(rooms.get(code))));
      return true;
    },
    watch(code, fn) {
      if (!ears.has(code)) ears.set(code, new Set());
      const all = ears.get(code); all.add(fn); queueMicrotask(() => { if (all.has(fn)) fn(copy(rooms.get(code))); });
      return () => { all.delete(fn); if (!all.size) ears.delete(code); };
    }
  };
}

// lire, comparer, écrire et prévenir en un seul geste : deux téléphones ne peuvent pas s'écraser
const SCRIPT = `
if (redis.call('HGET', KEYS[1], 'v') or '0') ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'v', ARGV[2], 'd', ARGV[3])
redis.call('EXPIRE', KEYS[1], ARGV[4])
redis.call('PUBLISH', KEYS[1], ARGV[3])
return 1`;

// Redis, par l'interface web d'Upstash : partagé entre toutes les copies du jeu sur Vercel
export function redisStore(url, token) {
  const headers = { authorization: `Bearer ${token}` }, key = code => 'room-' + code;
  async function run(...command) {
    const d = await (await fetch(url, { method: 'POST', headers, body: JSON.stringify(command) })).json();
    if (d.error) throw new Error('Redis : ' + d.error);
    return d.result;
  }
  const read = async code => JSON.parse(await run('HGET', key(code), 'd') ?? 'null');
  return {
    read,
    write: async (code, rec, before) => await run('EVAL', SCRIPT, '1', key(code), String(before), String(rec.v), JSON.stringify(rec), String(HOURS * 3600)) === 1,
    watch(code, fn) {
      const stop = new AbortController(), { signal } = stop;
      (async () => {
        while (!signal.aborted) {
          try {
            const r = await fetch(`${url}/subscribe/${key(code)}`, { method: 'POST', headers: { ...headers, accept: 'text/event-stream' }, signal });
            if (!r.ok) throw new Error('Redis : écoute refusée, ' + r.status);
            let text = '';
            for await (const part of r.body.pipeThrough(new TextDecoderStream())) {
              const lines = (text + part).split('\n'); text = lines.pop();
              for (const line of lines) {
                // « data: subscribe,room-X,1 » quand l'écoute commence, puis « data: message,room-X,{fiche} »
                const [, kind, data] = /^data: ?(subscribe|message),[^,]+,(.*)$/.exec(line) ?? []; if (!kind) continue;
                let rec; try { rec = kind === 'message' ? JSON.parse(data) : null; } catch { /* message abîmé : on relit la fiche */ }
                rec ??= await read(code); if (!signal.aborted) fn(rec);
              }
            }
          } catch (e) { if (!signal.aborted) console.error(e); }
          if (!signal.aborted) await new Promise(r => setTimeout(r, 1000)); // coupure : on se remet à l'écoute
        }
      })();
      return () => stop.abort();
    }
  };
}
