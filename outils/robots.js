// Des joueurs automatiques, qui passent par le même chemin que les vrais téléphones.
// Usage : npm run robots -- CODE [nombre] [adresse]
import { THEMES } from '../public/marvel.js';
import { sizeOf, INTRUS } from '../src/partie.js';

const NAMES = [['Inès', 'lapin'], ['Sami', 'grenouille'], ['Léa', 'chat']], any = a => a[Math.floor(Math.random() * a.length)];
const mix = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);

export class Robot {
  constructor(base, { slow = 0, play = true } = {}) { Object.assign(this, { base, slow, play, cookie: '', views: [], done: 0 }); }
  async call(path, body, method = body ? 'POST' : 'GET') {
    const r = await fetch(this.base + path, { method, headers: { cookie: this.cookie, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
    const set = r.headers.get('set-cookie'); if (set) this.cookie = set.split(';')[0];
    return { status: r.status, ...(await r.json()) };
  }
  async create(name, animal) { const r = await this.call('/api?do=create', { name, animal }); this.code = r.code; return r; }
  async join(code, name, animal) { this.code = code; return this.call(`/api?room=${code}&do=join`, { name, animal }); }
  act(a, d) { return this.call(`/api?room=${this.code}&do=act`, { a, step: this.v?.step, ...d }); }
  // écoute la partie en direct
  async listen() {
    this.close();
    this.stop = new AbortController();
    const r = await fetch(`${this.base}/api?room=${this.code}&do=live`, { headers: { cookie: this.cookie }, signal: this.stop.signal });
    this.beat = setInterval(() => this.act('').catch(() => {}), 8000);
    (async () => {
      let text = '';
      for await (const part of r.body.pipeThrough(new TextDecoderStream())) {
        text += part; let i;
        while ((i = text.indexOf('\n\n')) >= 0) {
          const line = text.slice(0, i).split('\n').find(l => l.startsWith('data: ')); text = text.slice(i + 2);
          if (line) { this.v = JSON.parse(line.slice(6)); this.views.push(this.v); if (this.play) this.think().catch(() => {}); }
        }
      }
    })().catch(() => {});
  }
  close() { clearInterval(this.beat); this.stop?.abort(); }
  async think() {
    const v = this.v; if (this.done === v.step) return;
    const wait = (n = 1) => new Promise(r => setTimeout(r, this.slow * n * (.6 + Math.random())));
    if (v.phase === 'theme' && v.picker === v.me) {
      this.done = v.step; await wait(2);
      await this.act('theme', { step: v.step, lucky: true, theme: any(Object.keys(THEMES).filter(t => !v.played.includes(t))) });
    } else if (v.phase === 'top') {
      this.done = v.step; const ids = mix(THEMES[v.theme][3]).slice(0, sizeOf(v.theme));
      for (let i = 1; i <= ids.length; i++) { await wait(); await this.act('top', { step: v.step, ids: ids.slice(0, i) }); }
      await this.act('ready', { step: v.step });
    } else if (v.phase === 'guess' && v.said) {
      this.done = v.step; await wait(5);
      await this.act('guess', { step: v.step, said: mix([...v.cast, INTRUS]), sure: any([null, 0, 1, 2]) });
      await this.act('ready', { step: v.step });
    } else if (['result', 'scores'].includes(v.phase) && v.host === v.me) {
      this.done = v.step; await wait(3); await this.act('next', { step: v.step });
    }
  }
}

if (import.meta.main) {
  const [code, n = 2, base = 'http://localhost:4180'] = process.argv.slice(2);
  if (!code) { console.log('Donne le code de la room : npm run robots -- ABC234 2'); process.exit(1); }
  for (const [name, animal] of NAMES.slice(0, +n)) {
    const r = new Robot(base, { slow: 900 }), res = await r.join(code, name, animal);
    if (res.erreur) console.log(`${name} : ${res.erreur}`); else { await r.listen(); console.log(`${name} est dans la room ${code}`); }
  }
}
