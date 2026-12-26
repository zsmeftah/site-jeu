import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, Refus, MS, INTRUS, sizeOf } from '../src/partie.js';
import { THEMES } from '../public/marvel.js';

const WHO = [['Zak', 'ours'], ['Sami', 'grenouille'], ['Inès', 'lapin'], ['Léa', 'chat']];
function seeded(n) { return () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }; }
function setup(n = 4, seed = 1) {
  const c = { t: 1e6 }, r = new Room({ now: () => c.t, random: seeded(seed) }), ids = WHO.slice(0, n).map(([name, animal]) => r.join({ name, animal }));
  // le temps passe ; les joueurs présents donnent signe de vie, sauf ceux de « off »
  const pass = (ms, off = []) => { for (const end = c.t + ms; c.t < end;) { c.t = Math.min(end, c.t + 500); ids.filter(i => !off.includes(i)).forEach(i => r.touch(i)); r.tick(); } };
  const act = (i, a, d) => r.act(ids[i], { a, step: r.step, ...d });
  return { c, r, ids, pass, act };
}
const start = (g, theme = 'mcu') => { g.act(0, 'start'); g.act(0, 'theme', { theme }); g.pass(MS.announce); assert.equal(g.r.phase, 'top'); };
const fill = (g, tops) => tops.forEach((ids, i) => { g.act(i, 'top', { ids }); g.act(i, 'ready'); });
const refused = (f, re) => assert.throws(f, e => e instanceof Refus && re.test(e.message));
const four = (theme, shift = 0) => { const it = THEMES[theme][3]; return [0, 1, 2, 3].map(k => it[(k + shift) % it.length]).slice(0, sizeOf(theme)); };
// vote : dit la bonne personne partout, sauf les tops listés dans « wrong » qui reçoivent un échange
const vote = (g, i, said, sure = null) => { g.act(i, 'guess', { said, sure }); g.act(i, 'ready'); };
const swap = (a, x, y) => { a = [...a]; const i = a.indexOf(x), j = a.indexOf(y); [a[i], a[j]] = [a[j], a[i]]; return a; };

test('entrer dans la room : 4 places, pseudos et animaux uniques', () => {
  const { r } = setup(2);
  refused(() => r.join({ name: '  ', animal: 'chat' }), /pseudo/);
  refused(() => r.join({ name: 'sàmi', animal: 'chat' }), /déjà pris/);
  refused(() => r.join({ name: 'Intrus', animal: 'chat' }), /réservé/);
  refused(() => r.join({ name: 'Bob', animal: 'ours' }), /animal/);
  refused(() => r.join({ name: 'Bob', animal: 'constructor' }), /animal/);
  const id = r.join({ name: ' Un pseudo\n beaucoup trop long ', animal: 'chat' });
  assert.equal(r.find(id).name, 'Un pseudo be');
  r.join({ name: 'Bob', animal: 'panda' });
  refused(() => r.join({ name: 'Cinq', animal: 'renard' }), /pleine/);
});

test('il faut 3 joueurs, et seul l\'hôte lance', () => {
  const a = setup(2); refused(() => a.act(0, 'start'), /au moins 3/);
  const g = setup(3); g.act(1, 'start'); assert.equal(g.r.phase, 'lobby');
  g.act(0, 'start'); assert.equal(g.r.phase, 'theme');
  refused(() => g.r.join({ name: 'Tard', animal: 'panda' }), /déjà commencé/);
});

test('seul celui dont c\'est le tour choisit un thème, jamais deux fois le même', () => {
  const g = setup(); g.act(0, 'start');
  g.act(1, 'theme', { theme: 'mcu' }); assert.equal(g.r.phase, 'theme');
  g.act(0, 'theme', { theme: 'toString' }); assert.equal(g.r.phase, 'theme');
  g.act(0, 'theme', { theme: 'mcu' }); assert.equal(g.r.phase, 'announce');
  g.r.nextRound(); refused(() => g.act(1, 'theme', { theme: 'mcu' }), /déjà été joué/);
});

test('un top : 4 choix différents pris dans la liste, 3 si le thème a 3 choix', () => {
  const g = setup(); start(g); const [a, b, c, d, e] = THEMES.mcu[3], mine = () => g.r.tops[g.ids[0]];
  g.act(0, 'top', { ids: [a, a] }); g.act(0, 'top', { ids: [a, b, c, d, e] }); g.act(0, 'top', { ids: ['h346'] }); g.act(0, 'top', { ids: 'x' });
  assert.deepEqual(mine(), []);
  g.act(0, 'top', { ids: [a, b] }); g.act(0, 'ready'); assert.equal(g.r.find(g.ids[0]).ready, false, 'incomplet, donc pas validé');
  g.act(0, 'top', { ids: [a, b, c, d] }); g.act(0, 'ready'); assert.equal(g.r.find(g.ids[0]).ready, true);
  g.act(0, 'top', { ids: [b, a, c, d] }); assert.equal(g.r.find(g.ids[0]).ready, false, 'changer son top annule la validation');
  assert.equal(sizeOf('iron'), 3); assert.equal(sizeOf('cap'), 4);
  assert.ok(Object.keys(THEMES).every(t => sizeOf(t) >= 3));
});

test('75 secondes, puis les tops restent avec leurs trous', () => {
  const g = setup(); start(g); const ids = four('mcu').slice(0, 2);
  g.act(0, 'top', { ids }); g.pass(MS.top - 500); assert.equal(g.r.phase, 'top');
  g.pass(1500); assert.equal(g.r.phase, 'guess');
  assert.deepEqual(g.r.tops[g.ids[0]], ids); assert.equal(g.r.shelf.length, 5);
});

test('tout le monde a validé : on n\'attend pas la fin du chrono', () => {
  const g = setup(3); start(g); fill(g, [0, 1, 2].map(k => four('mcu', k))); assert.equal(g.r.phase, 'guess');
  g.ids.forEach((_, i) => vote(g, i, g.r.shelf)); assert.equal(g.r.phase, 'result');
});

test('90 secondes pour deviner', () => {
  const g = setup(3); start(g); fill(g, [0, 1, 2].map(k => four('mcu', k)));
  g.pass(MS.guess - 500); assert.equal(g.r.phase, 'guess'); g.pass(1500); assert.equal(g.r.phase, 'result');
});

test('l\'intrus est complet et toujours différent des tops, même avec 3 choix', () => {
  for (let s = 0; s < 300; s++) {
    const g = setup(4, s), it = THEMES.iron[3]; start(g, 'iron');
    fill(g, [[0, 1, 2], [0, 2, 1], [1, 0, 2], [2, 1, 0]].map(o => o.map(k => it[k])));
    const fake = g.r.tops[INTRUS]; assert.equal(new Set(fake).size, 3);
    assert.ok(g.ids.every(id => g.r.tops[id].join() !== fake.join()));
  }
});

test('les points : +1, +2 ou -1 avec « Je suis sûr », +1 à l\'auteur à moitié démasqué', () => {
  const g = setup(); start(g); fill(g, [0, 1, 2, 3].map(k => four('mcu', k)));
  const [zak, sami, ines, lea] = g.ids, all = g.r.shelf, at = x => all.indexOf(x);
  vote(g, 0, all, at(sami));                          // tout bon, sûr de Sami
  vote(g, 1, swap(all, ines, lea), at(ines));         // se trompe sur Inès et Léa, sûr d'Inès
  vote(g, 2, all);                                    // tout bon
  vote(g, 3, swap(all, zak, sami));                   // se trompe sur Zak et Sami
  const pts = {}; all.forEach((_, i) => g.r.result(i).forEach(v => pts[v.who] = (pts[v.who] ?? 0) + v.pts));
  // Zak : Sami +2, Inès +1, Léa +1, intrus +1, et son top trouvé par Sami et Inès mais pas Léa +1
  assert.deepEqual(pts, { [zak]: 6, [sami]: 1 - 1 + 0 + 1 + 1, [ines]: 4 + 1, [lea]: 0 + 0 + 1 + 1 + 1 });
  while (g.r.phase === 'result') g.act(0, 'next');
  assert.equal(g.r.phase, 'scores'); assert.deepEqual(g.r.points, pts); assert.equal(g.r.find(zak).total, 6);
});

test('l\'auteur ne gagne rien si tout le monde le trouve, ou personne', () => {
  const g = setup(3); start(g); fill(g, [0, 1, 2].map(k => four('mcu', k))); const [zak, sami, ines] = g.ids, all = g.r.shelf;
  vote(g, 0, all); vote(g, 1, swap(all, ines, INTRUS)); vote(g, 2, swap(all, sami, INTRUS));
  const author = x => g.r.result(all.indexOf(x)).some(v => v.author);
  assert.deepEqual([author(zak), author(sami), author(ines), author(INTRUS)], [false, true, true, false]);
  g.r.votes[zak].said = g.r.votes[ines].said = swap(all, sami, INTRUS); assert.equal(author(sami), false, 'trouvé par personne');
});

test('deux tops identiques : les deux noms sont acceptés', () => {
  const g = setup(); start(g); fill(g, [0, 0, 1, 2].map(k => four('mcu', k))); const [zak, sami, ines] = g.ids;
  vote(g, 2, swap(g.r.shelf, zak, sami)); const v = g.r.result(g.r.shelf.indexOf(zak)).find(x => x.who === ines);
  assert.equal(v.pts, 1); assert.equal(v.twin, true);
});

test('un même nom ne peut pas servir deux fois, et il faut répondre partout pour valider', () => {
  const g = setup(3); start(g); fill(g, [0, 1, 2].map(k => four('mcu', k))); const v = () => g.r.votes[g.ids[0]].said;
  g.act(0, 'guess', { said: [g.ids[1], g.ids[1], null, null] }); assert.deepEqual(v(), [null, null, null, null]);
  g.act(0, 'guess', { said: ['hein', null, null, null] }); assert.deepEqual(v(), [null, null, null, null]);
  g.act(0, 'guess', { said: [g.ids[1], null, null, null] }); g.act(0, 'ready'); assert.equal(g.r.find(g.ids[0]).ready, false);
});

test('personne ne reçoit les secrets des autres', () => {
  const g = setup(); start(g); const tops = [0, 1, 2, 3].map(k => four('mcu', k));
  g.act(1, 'top', { ids: tops[1] }); assert.deepEqual(g.r.view(g.ids[0]).top, []); assert.ok(!JSON.stringify(g.r.view(g.ids[0])).includes(tops[1].join('","')));
  fill(g, tops); g.act(1, 'guess', { said: [...g.r.shelf], sure: 2 });
  const v = g.r.view(g.ids[0]);
  assert.deepEqual(Object.keys(v).sort(), ['cast', 'extra', 'host', 'left', 'me', 'mine', 'phase', 'players', 'round', 'said', 'step', 'sure', 'theme', 'tops', 'turns'].sort());
  assert.deepEqual(v.said, [null, null, null, null, null]); assert.deepEqual(v.mine, tops[0]); assert.equal(v.sure, null);
  g.ids.forEach((_, i) => vote(g, i, g.r.shelf)); const w = g.r.view(g.ids[0]);
  assert.equal(w.at, 0); assert.equal(w.author, g.r.shelf[0]); assert.ok(!('tops' in w) && !('points' in w));
});

// joue une manche entière ; « good » liste ceux qui trouvent tout
function round(g, good) {
  if (g.r.phase === 'theme') g.act(g.ids.indexOf(g.r.picker), 'theme', { theme: g.r.lucky() });
  g.pass(MS.announce); fill(g, g.ids.map((_, k) => [...THEMES[g.r.theme][3]].slice(0, sizeOf(g.r.theme)).map((_, i, a) => a[(i + k) % a.length])));
  g.ids.forEach((id, i) => good.includes(i) ? vote(g, i, g.r.shelf) : g.act(i, 'guess', { said: g.r.shelf.map(() => null) }));
  g.pass(MS.guess + MS.grace); while (g.r.phase === 'result') g.act(0, 'next');
}

test('une manche par joueur, chacun son tour, puis le classement', () => {
  for (const n of [3, 4]) {
    const g = setup(n); g.act(0, 'start'); const turns = [];
    for (let i = 0; i < n; i++) { turns.push(g.r.picker); round(g, [0]); assert.equal(g.r.phase, 'scores'); g.act(0, 'next'); }
    assert.deepEqual(turns, g.ids); assert.equal(g.r.phase, 'final'); assert.equal(new Set(g.r.played).size, n);
    g.act(0, 'next'); assert.equal(g.r.phase, 'lobby'); g.act(0, 'start'); assert.equal(g.r.players[0].total, 0);
  }
});

test('égalité : une seule manche de plus au hasard, puis victoire partagée', () => {
  const g = setup(3); g.act(0, 'start');
  for (let i = 0; i < 3; i++) { round(g, [0, 1]); if (i < 2) g.act(0, 'next'); }
  // Zak et Sami ont marqué pareil à chaque manche
  assert.equal(g.r.find(g.ids[0]).total, g.r.find(g.ids[1]).total); assert.equal(g.r.view(g.ids[0]).tie, true);
  g.act(0, 'next'); assert.equal(g.r.phase, 'announce'); assert.equal(g.r.how, 'extra'); assert.equal(g.r.extra, true);
  round(g, [0, 1]); assert.equal(g.r.view(g.ids[0]).tie, false); g.act(0, 'next'); assert.equal(g.r.phase, 'final');
});

test('l\'hôte s\'absente : le suivant prend la main, puis la rend', () => {
  const g = setup(); g.pass(MS.away + 1000, [g.ids[0]]); assert.equal(g.r.host.id, g.ids[1]);
  g.act(1, 'start'); assert.equal(g.r.players.length, 3, 'les absents ne partent pas avec la partie');
  const h = setup(); h.pass(MS.away + 1000, [h.ids[0]]); h.r.touch(h.ids[0]); assert.equal(h.r.host.id, h.ids[0]);
});

test('un joueur parti pour de bon laisse sa place dans la room', () => {
  const g = setup(), late = { name: 'Bob', animal: 'panda' }; g.pass(MS.lost - 1000, [g.ids[3]]); refused(() => g.r.join(late), /pleine/);
  g.pass(2000, [g.ids[3]]); g.r.join(late); assert.deepEqual(g.r.players.map(p => p.name), ['Zak', 'Sami', 'Inès', 'Bob']);
});

test('celui qui devait choisir est parti : le hasard choisit', () => {
  const g = setup(); g.act(0, 'start'); g.pass(MS.away + 1000, [g.ids[0]]);
  assert.equal(g.r.how, 'absent'); assert.notEqual(g.r.phase, 'theme');
});

test('un joueur parti ne bloque pas les autres, et son top vide sort de la manche', () => {
  const g = setup(); start(g); g.act(3, 'leave');
  fill(g, [0, 1, 2].map(k => four('mcu', k))); assert.equal(g.r.phase, 'guess'); assert.equal(g.r.shelf.length, 4);
  g.r.touch(g.ids[3]); const v = g.r.view(g.ids[3]); assert.equal(v.said, undefined, 'il regarde seulement'); g.act(3, 'guess', { said: [null, null, null, null] });
});

test('moins de 3 joueurs : pause, et reprise toute seule au retour', () => {
  const g = setup(3); g.act(0, 'start'); g.act(0, 'theme', { theme: 'mcu' }); g.act(2, 'leave'); g.pass(MS.announce, [g.ids[2]]);
  assert.equal(g.r.phase, 'pause'); g.pass(1000); assert.equal(g.r.phase, 'announce'); assert.equal(g.r.theme, 'mcu');
  g.act(2, 'leave'); g.pass(MS.announce, [g.ids[2]]); g.act(0, 'next'); assert.equal(g.r.phase, 'final');
});

test('un double appui ne saute pas un résultat', () => {
  const g = setup(3); start(g); fill(g, [0, 1, 2].map(k => four('mcu', k))); g.pass(MS.guess + MS.grace); const step = g.r.step;
  g.r.act(g.ids[0], { a: 'next', step }); g.r.act(g.ids[0], { a: 'next', step }); assert.equal(g.r.at, 1);
});

test('le hasard préfère les thèmes à 5 choix ou plus', () => {
  const g = setup(); let small = 0; for (let i = 0; i < 4000; i++) if (THEMES[g.r.lucky()][3].length < 5) small++;
  const share = Object.values(THEMES).filter(t => t[3].length < 5).length / 42; assert.ok(small / 4000 < share * .6, `${small / 4000} contre ${share}`);
});
