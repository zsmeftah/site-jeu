// Les règles du jeu, sans réseau ni écran. Le serveur est seul à connaître les tops et les votes :
// view() ne donne à chaque joueur que ce qu'il a le droit de voir.
import { THEMES, STARS, FLOPS } from '../public/marvel.js';
import { ANIMALS } from '../public/dessins.js';

export const MS = { announce: 7000, top: 75000, guess: 90000, grace: 1000, away: 25000, lost: 300000 };
export const MIN = 3, MAX = 4, INTRUS = 'intrus';
// une action refusée, avec la phrase à montrer au joueur
export class Refus extends Error {}

export const sizeOf = theme => Math.min(4, THEMES[theme][3].length);
const same = (a, b) => a.join() === b.join();
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export class Room {
  constructor({ now = Date.now, random = Math.random } = {}) {
    Object.assign(this, { now, random, players: [], phase: 'lobby', step: 1, round: 0, turns: 0, played: [], seen: [], deadline: null, count: 0, sig: '' });
  }

  // la room entre et sort du rangement sous forme de simples données
  static from(data, clock) { return Object.assign(new Room(clock), data); }
  save() { const { now, random, ...data } = this; return data; }
  // le prochain moment où tick() pourrait changer quelque chose : la fin d'un chrono, ou un joueur qui ne répond plus
  get wake() { return Math.min(this.deadline ? this.deadline + (this.phase === 'announce' ? 0 : MS.grace) : Infinity, ...this.players.filter(p => this.online(p)).map(p => p.seen + MS.away)); }

  /* ---------- joueurs ---------- */
  find(id) { return this.players.find(p => p.id === id); }
  online(p) { return !p.gone && this.now() - p.seen < MS.away; }
  // l'hôte est le premier joueur présent : si son téléphone se coupe, le suivant prend la main
  get host() { return this.players.find(p => this.online(p)) ?? this.players[0]; }
  // dans la room, une place vide depuis 5 minutes peut être reprise
  get lost() { return this.players.filter(p => this.now() - p.seen > MS.lost); }
  get full() { return this.players.length - this.lost.length >= MAX; }

  join({ name, animal } = {}) {
    if (this.phase !== 'lobby') throw new Refus('La partie a déjà commencé.');
    if (this.full) throw new Refus('La room est pleine.');
    name = [...String(name ?? '').replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, 12).join('').trim();
    if (!name) throw new Refus('Il te faut un pseudo.');
    if (['toi', INTRUS].includes(plain(name))) throw new Refus('Ce pseudo est réservé.');
    if (this.players.some(p => plain(p.name) === plain(name))) throw new Refus('Ce pseudo est déjà pris.');
    if (!Object.hasOwn(ANIMALS, String(animal))) throw new Refus('Choisis un animal.');
    if (this.players.some(p => p.animal === animal)) throw new Refus('Cet animal est déjà pris.');
    const p = { id: 'p' + ++this.count, name, animal, seen: this.now(), gone: false, ready: false, total: 0 };
    if (this.players.length >= MAX) this.players.splice(this.players.indexOf(this.lost[0]), 1);
    this.players.push(p);
    return p.id;
  }
  // signe de vie d'un téléphone ; qui revient pendant les tops rejoint la manche
  touch(id) {
    const p = this.find(id); if (!p) return;
    p.seen = this.now(); p.gone = false;
    if (this.phase === 'top' && !this.cast.includes(id)) { this.cast.push(id); this.tops[id] = []; }
  }
  leave(id) {
    const p = this.find(id); if (!p) return;
    if (this.phase === 'lobby') this.players = this.players.filter(x => x !== p); else p.gone = true;
  }

  /* ---------- actions ---------- */
  // une action envoyée depuis un écran déjà dépassé est ignorée
  act(id, { a, step, ...d } = {}) {
    const p = this.find(id); if (!p) throw new Refus('Tu n\'es pas dans cette room.');
    this.touch(id);
    if (a === 'leave') this.leave(id);
    else if (step === this.step && Object.hasOwn(ACTIONS, String(a))) ACTIONS[a].call(this, p, d);
    this.tick();
  }

  /* ---------- déroulé ---------- */
  enter(phase, ms) {
    this.phase = phase; this.step++; this.deadline = ms ? this.now() + ms : null;
    this.players.forEach(p => p.ready = false);
  }
  get extra() { return this.round > this.turns; }
  nextRound() {
    this.round++; this.picker = this.extra ? null : this.order[this.round - 1];
    this.enter('theme');
    if (this.extra) this.choose(this.lucky(), 'extra');
  }
  choose(theme, how) {
    this.theme = theme; this.how = how; this.played.push(theme); this.seen.push(theme);
    this.enter('announce', MS.announce);
  }
  beginTop() {
    this.cast = this.players.filter(p => this.online(p)).map(p => p.id);
    if (this.cast.length < MIN) return this.enter('pause');
    this.tops = Object.fromEntries(this.cast.map(id => [id, []]));
    this.enter('top', MS.top);
  }
  beginGuess() {
    // qui est parti sans rien mettre sort de la manche : un top vide se devinerait trop facilement
    this.cast = this.cast.filter(id => this.tops[id].length || this.online(this.find(id)));
    if (this.cast.length < 2) return this.enter('pause');
    const { items, size } = this.rules(), taken = this.cast.map(id => this.tops[id]);
    let fake; do fake = this.draft(items, size); while (taken.some(t => same(t, fake)));
    this.tops[INTRUS] = fake;
    this.shelf = this.shuffle([...this.cast, INTRUS]);
    this.jokes = this.shelf.map(() => this.pick(4));
    this.votes = Object.fromEntries(this.cast.map(id => [id, { said: this.shelf.map(() => null), sure: null }]));
    this.enter('guess', MS.guess);
  }
  beginResult() { this.at = 0; this.enter('result'); }
  beginScores() {
    this.points = Object.fromEntries(this.players.map(p => [p.id, 0]));
    this.shelf.forEach((_, i) => this.result(i).forEach(v => this.points[v.who] += v.pts));
    this.players.forEach(p => p.total += this.points[p.id]);
    this.enter('scores');
  }
  // égalité en tête après la dernière manche : une seule manche de plus, puis victoire partagée
  get tie() { return this.round === this.turns && this.players.filter(p => p.total === Math.max(...this.players.map(x => x.total))).length > 1; }

  // à appeler souvent : fait avancer les chronos ; renvoie vrai si les écrans doivent être mis à jour
  tick() {
    const { step } = this, here = id => this.online(this.find(id)), late = extra => this.now() >= this.deadline + extra;
    const done = () => late(MS.grace) || this.cast.every(id => this.find(id).ready || !here(id));
    if (this.phase === 'theme' && !here(this.picker)) this.choose(this.lucky(), 'absent');
    else if (this.phase === 'announce' && late(0)) this.beginTop();
    else if (this.phase === 'pause' && this.players.filter(p => this.online(p)).length >= MIN) this.enter('announce', MS.announce);
    else if (this.phase === 'top' && done()) this.beginGuess();
    else if (this.phase === 'guess' && done()) this.beginResult();
    const sig = this.players.map(p => p.id + this.online(p) + p.ready).join() + this.step, moved = sig !== this.sig || step !== this.step;
    this.sig = sig;
    return moved;
  }

  /* ---------- points ---------- */
  // les votes sur le top n° i : +1 trouvé, +2 ou -1 avec « Je suis sûr », +1 à l'auteur s'il a dupé une partie des autres
  result(i) {
    const author = this.shelf[i], voters = this.cast.filter(id => id !== author); let found = 0;
    const out = voters.map(who => {
      const { said, sure } = this.votes[who], name = said[i], bet = sure === i && !!name;
      // deux tops identiques : les deux noms sont acceptés
      const ok = !!name && same(this.tops[name], this.tops[author]);
      if (ok) found++;
      return { who, said: name, bet, twin: ok && name !== author, pts: ok ? (bet ? 2 : 1) : bet ? -1 : 0 };
    }).sort((a, b) => b.pts - a.pts);
    if (author !== INTRUS && found && found < voters.length) out.push({ who: author, author: true, pts: 1 });
    return out;
  }

  /* ---------- hasard ---------- */
  pick(n) { return Math.floor(this.random() * n); }
  shuffle(a) { for (let i = a.length; i > 1;) { const j = this.pick(i--); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  rules() { return { items: THEMES[this.theme][3], size: sizeOf(this.theme) }; }
  draft(items, size) {
    const pool = [...items], out = [], love = this.theme === 'pires' ? FLOPS : STARS;
    while (out.length < size) {
      const w = pool.map(x => love.includes(x) ? 7 : 1); let r = this.random() * w.reduce((a, b) => a + b), i = 0;
      while ((r -= w[i]) > 0) i++;
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }
  // le hasard évite les thèmes déjà joués, et tire plus rarement ceux à moins de 5 choix
  lucky() {
    const all = Object.keys(THEMES), rest = no => all.filter(t => !no.includes(t)), pool = rest(this.seen).length ? rest(this.seen) : rest(this.played);
    const w = pool.map(t => THEMES[t][3].length < 5 ? 1 : 4); let r = this.random() * w.reduce((a, b) => a + b), i = 0;
    while ((r -= w[i]) > 0) i++;
    return pool[i];
  }

  /* ---------- ce que voit un joueur ---------- */
  view(id) {
    const { phase, step, round, turns, extra, theme } = this, me = this.votes?.[id];
    const v = {
      me: id, phase, step, round, turns, extra, host: this.host?.id, left: this.deadline ? Math.max(0, this.deadline - this.now()) : null,
      players: this.players.map(p => ({ id: p.id, name: p.name, animal: p.animal, online: this.online(p), ready: p.ready, total: p.total }))
    };
    if (phase === 'theme') Object.assign(v, { picker: this.picker, played: this.played });
    if (phase === 'announce') Object.assign(v, { theme, picker: this.picker, how: this.how });
    if (phase === 'top') Object.assign(v, { theme, cast: this.cast, top: this.tops[id] ?? [] });
    if (phase === 'guess') Object.assign(v, { theme, cast: this.cast, tops: this.shelf.map(a => this.tops[a]), said: me?.said, sure: me?.sure ?? null, mine: me && this.tops[id] });
    if (phase === 'result') Object.assign(v, { theme, at: this.at, of: this.shelf.length, author: this.shelf[this.at], top: this.tops[this.shelf[this.at]], votes: this.result(this.at), joke: this.jokes[this.at] });
    if (phase === 'scores') Object.assign(v, { points: this.points, tie: this.tie, last: round >= turns && !this.tie, next: this.order[round] ?? null });
    return v;
  }
}

const ACTIONS = {
  start(p) {
    if (this.phase !== 'lobby' || p !== this.host) return;
    const here = this.players.filter(x => this.online(x));
    if (here.length < MIN) throw new Refus(`Il faut être au moins ${MIN}.`);
    this.players = here; here.forEach(x => x.total = 0);
    Object.assign(this, { round: 0, turns: here.length, order: here.map(x => x.id), played: [] });
    this.nextRound();
  },
  theme(p, { theme, lucky }) {
    if (this.phase !== 'theme' || p.id !== this.picker || !Object.hasOwn(THEMES, String(theme))) return;
    if (this.played.includes(theme)) throw new Refus('Ce thème a déjà été joué.');
    this.choose(theme, lucky ? 'hasard' : 'main');
  },
  // le top est envoyé à chaque choix : si le temps s'arrête, il reste avec ses trous
  top(p, { ids }) {
    if (this.phase !== 'top' || !Array.isArray(ids)) return;
    const { items, size } = this.rules();
    if (ids.length > size || new Set(ids).size !== ids.length || ids.some(x => !items.includes(x))) return;
    this.tops[p.id] = [...ids]; p.ready = false;
  },
  guess(p, { said, sure }) {
    if (this.phase !== 'guess' || !this.cast.includes(p.id) || !Array.isArray(said) || said.length !== this.shelf.length) return;
    const names = said.filter(x => x !== null);
    if (new Set(names).size !== names.length || names.some(x => !this.shelf.includes(x))) return;
    this.votes[p.id] = { said: [...said], sure: Number.isInteger(sure) && sure >= 0 && sure < said.length ? sure : null }; p.ready = false;
  },
  ready(p) {
    if (this.phase === 'top') p.ready = this.tops[p.id].length === this.rules().size;
    if (this.phase === 'guess') p.ready = this.cast.includes(p.id) && !this.votes[p.id].said.includes(null);
  },
  next(p) {
    if (p !== this.host) return;
    if (this.phase === 'result') { if (this.at < this.shelf.length - 1) { this.at++; this.step++; } else this.beginScores(); }
    else if (this.phase === 'scores') { if (this.round < this.turns || this.tie) this.nextRound(); else this.enter('final'); }
    else if (this.phase === 'pause') this.enter('final');
    else if (this.phase === 'final') { this.players = this.players.filter(x => !x.gone); this.enter('lobby'); }
  }
};
