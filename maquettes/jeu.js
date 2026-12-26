// Maquette jouable : la partie complète, avec trois joueurs simulés. Contenu dans marvel.js.
const NAMES = { toi: 'Toi', ines: 'Inès', sami: 'Sami', lea: 'Léa', intrus: 'Intrus' };
const LABELS = Object.keys(NAMES), PLAYERS = ['toi', 'sami', 'ines', 'lea'], ORDER = ['sami', 'intrus', 'lea', 'toi', 'ines'];
const ANIMALS = { ours: 'Ours', lapin: 'Lapin', grenouille: 'Grenouille', chat: 'Chat', panda: 'Panda', renard: 'Renard', poussin: 'Poussin', pingouin: 'Pingouin' };
// les choix les plus connus : ils servent de couverture et guident les tops simulés
const STARS = 'm299534 m634649 m1726 m284054 m558 m263115 m118340 m533535 m324857 m299536 m24428 m284053 m293660 m127585 m36647 m617126 m335983 m1003596 m271110 m100402 m557 m569094 h346 h655 h620 h717 h414 h303'.split(' ');
const FLOPS = 'm539972 m634492 m526896 m166424 m616037 m640146 m609681 m340102 m9947 m36648 m1250 m71676 m559 m524434'.split(' ');
const S = { step: 'home', me: 'ours', name: '', here: ['toi'], round: 1, path: [], choice: null, wait: false, theme: 'spi', mine: [], q: '', guess: {}, sure: null, look: null, at: 0, total: {}, counted: 0, left: 75 };
const app = document.getElementById('app'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const rnd = n => Math.floor(Math.random() * n), any = a => a[rnd(a.length)];
const T = () => { const [title, short, word, items] = THEMES[S.theme]; return { title, short, word, items, size: Math.min(4, items.length) }; };
const name = id => ITEMS[id][0];

/* ---------- images ---------- */
const src = (id, big) => id[0] === 'h' ? `https://cdn.jsdelivr.net/gh/akabab/superhero-api@0.3.0/api/images/md/${ITEMS[id][1]}.jpg` : `https://image.tmdb.org/t/p/${big ? 'w342' : 'w185'}/${ITEMS[id][1]}.jpg`;
const poster = (id, rank, { attr = '', big = false, cls = '' } = {}) => `<span class="poster ${cls}" ${attr}><em>${name(id)}</em><img src="${src(id, big)}" alt="${rank ? rank + '. ' : ''}${ITEMS[id][2] || name(id)}" loading="${big ? 'eager' : 'lazy'}" draggable="false" onerror="this.hidden=true">${rank ? `<b class="badge" aria-hidden="true">${rank}</b>` : ''}</span>`;
const animal = p => p === 'toi' ? S.me : (a => a === S.me ? 'ours' : a)({ ines: 'lapin', sami: 'grenouille', lea: 'chat' }[p]);
function critter(id) {
  if (id in NAMES && id !== 'intrus') id = animal(id);
  const f = `url(#g-${id})`, eye = (x, y) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#23202F"/><circle cx="${x + 1.2}" cy="${y - 1.3}" r="1.2" fill="#fff"/>`, eyes = eye(29, 44) + eye(51, 44);
  const cheeks = '<ellipse cx="22" cy="52" rx="4.6" ry="3" fill="#FF5C7A" opacity=".45"/><ellipse cx="58" cy="52" rx="4.6" ry="3" fill="#FF5C7A" opacity=".45"/>';
  const head = `<ellipse cx="40" cy="46" rx="28" ry="25" fill="${f}"/>`, paws = (c = f) => `<ellipse cx="25" cy="71" rx="8" ry="6" fill="${c}"/><ellipse cx="55" cy="71" rx="8" ry="6" fill="${c}"/>`;
  const line = d => `<path d="${d}" fill="none" stroke="#23202F" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ears = (c, i) => `<circle cx="19" cy="26" r="10" fill="${c}"/><circle cx="61" cy="26" r="10" fill="${c}"/><circle cx="19" cy="26" r="5" fill="${i}"/><circle cx="61" cy="26" r="5" fill="${i}"/>`;
  const points = i => `<path d="M14 40L15 13q1-3 4-1l17 13z" fill="${f}"/><path d="M66 40L65 13q-1-3-4-1L44 25z" fill="${f}"/><path d="M19 31l1-11 9 7z" fill="${i}"/><path d="M61 31l-1-11-9 7z" fill="${i}"/>`;
  const A = {
    ours: () => `${ears(f, '#FFE0AE')}${head}<ellipse cx="40" cy="54" rx="11" ry="8" fill="#FFE9C9"/><ellipse cx="40" cy="50.5" rx="3.6" ry="2.6" fill="#23202F"/>${line('M36 56q4 4 8 0')}${eyes}${cheeks}${paws()}`,
    lapin: () => `<ellipse cx="29" cy="17" rx="7" ry="17" fill="${f}" transform="rotate(-8 29 17)"/><ellipse cx="51" cy="17" rx="7" ry="17" fill="${f}" transform="rotate(8 51 17)"/><ellipse cx="29" cy="18" rx="3" ry="11" fill="#fff" opacity=".7" transform="rotate(-8 29 17)"/><ellipse cx="51" cy="18" rx="3" ry="11" fill="#fff" opacity=".7" transform="rotate(8 51 17)"/>${head}<ellipse cx="40" cy="50" rx="3" ry="2.2" fill="#C73A6B"/>${line('M34 55q3 3 6 0q3 3 6 0')}${eyes}${cheeks}${paws()}`,
    grenouille: () => `<circle cx="24" cy="25" r="11" fill="${f}"/><circle cx="56" cy="25" r="11" fill="${f}"/>${head}<circle cx="24" cy="25" r="7" fill="#fff"/><circle cx="56" cy="25" r="7" fill="#fff"/>${eye(25, 26)}${eye(55, 26)}${line('M27 49q13 12 26 0')}${cheeks}${paws()}`,
    chat: () => `${points('#FFB3D0')}${head}<path d="M37.5 49h5L40 52z" fill="#C73A6B"/>${line('M34 55q3 3 6 0q3 3 6 0')}${line('M8 46l9 2M8 55l9-2M72 46l-9 2M72 55l-9-2')}${eyes}${paws()}`,
    panda: () => `${ears('#34323F', '#34323F')}${head}<ellipse cx="28" cy="45" rx="8" ry="9.500" fill="#34323F" transform="rotate(18 28 45)"/><ellipse cx="52" cy="45" rx="8" ry="9.500" fill="#34323F" transform="rotate(-18 52 45)"/><circle cx="29" cy="44" r="3.600" fill="#fff"/><circle cx="51" cy="44" r="3.600" fill="#fff"/><circle cx="29.600" cy="44.500" r="2" fill="#23202F"/><circle cx="50.400" cy="44.500" r="2" fill="#23202F"/><ellipse cx="40" cy="53" rx="3.600" ry="2.600" fill="#23202F"/>${line('M36 58q4 4 8 0')}${paws('#34323F')}`,
    renard: () => `${points('#5A2A1B')}${head}<path d="M13 50q12-6 27 6q15-12 27-6q-4 21-27 21T13 50z" fill="#FFF3E6"/><ellipse cx="40" cy="56" rx="4" ry="3" fill="#23202F"/>${line('M35 62q5 4 10 0')}${eyes}${paws()}`,
    poussin: () => `<path d="M34 24q-3-10 4-12q-1 5 3 6q1-6 7-5q-4 4-2 11z" fill="${f}"/>${head}<path d="M33 51q7-6 14 0q-7 9-14 0z" fill="#FF8A1F"/>${line('M34 51.500h12')}${eyes}${cheeks}${paws('#FF9F3A')}`,
    pingouin: () => `${head}<path d="M40 40q-6-13-16-7q-8 7-2 21q6 13 18 13t18-13q6-14-2-21q-10-6-16 7z" fill="#fff"/><path d="M34 51q6-5 12 0q-6 8-12 0z" fill="#FFA62B"/>${eyes}${cheeks}${paws('#FFA62B')}`,
    intrus: () => `<path d="M12 40a28 28 0 0 1 56 0v33l-7-5-7 5-7-5-7 5-7-5-7 5-7-5-7 5z" fill="${f}" stroke="#D5DBEA" stroke-width="2" stroke-linejoin="round"/>${eye(31, 42)}${eye(49, 42)}<ellipse cx="40" cy="53" rx="4" ry="5" fill="#23202F"/>${cheeks}`,
    q: () => `${head}${paws()}<text x="40" y="58" text-anchor="middle" font-size="34" font-weight="800" fill="#fff">?</text>`
  };
  return `<svg viewBox="0 0 80 80" aria-hidden="true">${A[id]()}</svg>`;
}
const STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.800l3 6.500 7.100.8-5.300 4.800 1.500 7L12 17.300l-6.300 3.600 1.500-7L1.900 9.100 9 8.300z" fill="#FFC21A" stroke="#fff" stroke-width="1.800" stroke-linejoin="round"/></svg>';
const CROWN = '<svg class="crown" viewBox="0 0 40 26" aria-hidden="true"><path d="M4 23L2 6l10 7 8-11 8 11 10-7-2 17z" fill="#FFC21A" stroke="#fff" stroke-width="2.400" stroke-linejoin="round"/></svg>';
const DICE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2.200"/><circle cx="8.500" cy="8.500" r="1.700" fill="currentColor"/><circle cx="15.500" cy="15.500" r="1.700" fill="currentColor"/><circle cx="15.500" cy="8.500" r="1.700" fill="currentColor"/><circle cx="8.500" cy="15.500" r="1.700" fill="currentColor"/></svg>';
const LIGHTS = '<span class="lights" aria-hidden="true"><i></i><i></i><i></i></span>';

/* ---------- règles ---------- */
const turn = () => PLAYERS[(S.round - 1) % 4], extra = () => S.round > 4;
const roundName = () => extra() ? 'Manche décisive' : `Manche ${S.round} sur 4`;
const clock = () => Math.floor(S.left / 60) + ':' + String(S.left % 60).padStart(2, '0');
const menubar = (l, r) => `<header class="menubar glass"><span>${l}</span>${r === true ? `<time>${clock()}</time>` : `<span>${r || ''}</span>`}</header>`;
function draft(items, size) {
  const pool = [...items], out = [], love = S.theme === 'pires' ? FLOPS : STARS;
  while (out.length < size) { const w = pool.map(x => love.includes(x) ? 7 : 1); let r = Math.random() * w.reduce((a, b) => a + b), i = 0; while ((r -= w[i]) > 0) i++; out.push(pool.splice(i, 1)[0]); }
  return out;
}
// prépare les tops des joueurs simulés, l'intrus et leurs votes
function deal() {
  const { items, size } = T(), tops = { toi: S.mine.length === size ? [...S.mine] : draft(items, size) };
  ['sami', 'ines', 'lea'].forEach(p => tops[p] = draft(items, size));
  const taken = Object.values(tops).map(String); do tops.intrus = draft(items, size); while (taken.includes(String(tops.intrus)));
  S.tops = tops; S.guess = {}; S.sure = null; S.votes = {}; S.joke = {};
  ['sami', 'ines', 'lea'].forEach(w => {
    const seen = LABELS.filter(l => l !== w), said = [...seen];
    for (let n = Math.random() < .3 ? 0 : Math.random() < .65 ? 1 : 2; n--;) { const i = rnd(4), j = (i + 1 + rnd(3)) % 4; [said[i], said[j]] = [said[j], said[i]]; }
    S.votes[w] = { said: Object.fromEntries(seen.map((a, i) => [a, said[i]])), sure: Math.random() < .5 ? any(seen) : null };
  });
  LABELS.forEach(l => S.joke[l] = rnd(4));
  S.dealt = S.round + S.theme;
}
// deux tops identiques : les deux noms sont acceptés
const right = (said, author) => !!said && String(S.tops[said]) === String(S.tops[author]);
function votes(a) {
  const out = [], voters = PLAYERS.filter(p => p !== a); let found = 0;
  voters.forEach(w => {
    const i = ORDER.indexOf(a), me = w === 'toi', said = me ? S.guess[i] : S.votes[w].said[a], sure = me ? S.sure === i && !!said : S.votes[w].sure === a, ok = right(said, a);
    if (ok) found++;
    out.push({ w, p: ok ? (sure ? 2 : 1) : (sure ? -1 : 0), t: said ? `${me ? 'as' : 'a'} dit ${said === 'toi' ? 'toi' : said === 'intrus' ? 'l\'intrus' : NAMES[said]}${sure ? (me ? ' et as' : ' et a') + ' misé dessus' : ''}` : 'n\'as rien dit' });
  });
  out.sort((x, y) => y.p - x.p);
  if (a !== 'intrus' && found && found < voters.length) out.push({ w: a, p: 1, t: (a === 'toi' ? 'n\'as' : 'n\'a') + ' pas dupé tout le monde' });
  return out;
}
function joke(a) {
  const [x, y, z] = S.tops[a].map(name), n1 = 'numéro\u00a01';
  if (a === 'intrus') return ['Personne n\'a ces goûts-là. C\'était un faux.', `${x} en ${n1} ? Même un robot n'assume pas.`, 'Ce top n\'existe pas. Vos regards, si.', 'Un faux top, et vous avez débattu pour ça.'][S.joke[a]];
  if (S.theme === 'pires') return [`${x}, pire film. Les fans arrivent.`, `${x} encore pire que ${y}. C'est violent.`, `${x} en ${n1}. Il y en a un qui a pleuré.`, `${z} dans les pires ? On va en reparler.`][S.joke[a]];
  return [`${x} en ${n1}. On t'aime quand même.`, `${x} devant ${y}. C'est courageux.`, `${x} en premier. On note, et on juge.`, T().items.length > T().size ? `${z} sur la liste, et personne ne dit rien ?` : `${S.tops[a].map(name).pop()} en dernier. Ça va se payer.`][S.joke[a]];
}
const roundPts = () => { const p = Object.fromEntries(PLAYERS.map(x => [x, 0])); ORDER.forEach(a => votes(a).forEach(v => p[v.w] += v.p)); return p; };
const ranking = pts => [...PLAYERS].sort((a, b) => pts[b] - pts[a]);
const leaders = pts => { const r = ranking(pts); return r.filter(p => pts[p] === pts[r[0]]); };
const list = a => a.map(p => NAMES[p]).join(a.length > 2 ? ', ' : ' et ');

/* ---------- thèmes ---------- */
const flat = n => typeof n === 'string' ? [n] : n[1].flatMap(flat);
const cover = id => { const it = THEMES[id][3], love = id === 'pires' ? FLOPS : STARS; return [...love.filter(x => it.includes(x)), ...it.filter(x => !love.includes(x))]; };
const folderCover = node => { const ids = flat(node), out = []; for (let k = 0; out.length < 3 && k < 9; k++) for (const id of ids) { const c = cover(id)[k]; if (c && out.length < 3 && !out.some(o => ITEMS[o][1] === ITEMS[c][1])) out.push(c); } return out; };
const here = () => S.path.reduce((n, i) => n[1][i], TREE);
const sizeOf = id => `Top ${Math.min(4, THEMES[id][3].length)}, ${THEMES[id][3].length} choix`;
// le hasard évite de trop tirer les thèmes à moins de 5 choix
function lucky(not) { let id; do id = any(Object.keys(THEMES)); while (id === not || THEMES[id][3].length < 5 && Math.random() < .75); return id; }

/* ---------- écrans ---------- */
const podium = (pts, crown) => { const max = Math.max(...Object.values(pts), 1), top = pts[ranking(pts)[0]]; return `<div class="podium">${ranking(pts).map(p => `<div>${crown && pts[p] === top ? CROWN : ''}${critter(p)}<b style="height:${54 + Math.max(0, pts[p]) / max * 150}px">${pts[p]}</b><span>${NAMES[p]}</span></div>`).join('')}</div>`; };
const VIEWS = {
  home() {
    return `<section class="screen home"><div class="logo"><div class="crowd">${['lapin', 'ours', 'chat', 'grenouille'].map(critter).join('')}</div><h1>Top 4</h1><p>Devine quel pote a fait quel top.</p></div>
      <div class="win glass"><div class="bar">${LIGHTS}Nouveau joueur</div><div class="form"><label for="pseudo">Ton pseudo</label><input id="pseudo" maxlength="12" autocomplete="off" placeholder="Écris ton pseudo" value="${S.name.replace(/[&"<]/g, '')}">
      <p id="an">Ton animal</p><div class="zoo" role="group" aria-labelledby="an">${Object.keys(ANIMALS).map(a => `<button data-animal="${a}" aria-label="${ANIMALS[a]}" aria-pressed="${a === S.me}">${critter(a)}</button>`).join('')}</div></div></div>
      <button class="cta" data-create ${S.name.trim() ? '' : 'disabled'}>Créer une room</button></section>`;
  },
  room() {
    const n = S.here.length, me = S.name.trim().replace(/[&"<]/g, '') || 'Toi';
    return menubar('Room privée', `${n} sur 4`) + `<section class="screen"><div class="win glass lobby"><div class="bar">${LIGHTS}${me === 'Toi' ? 'Ta room' : 'La room de ' + me}</div><div class="seats">${PLAYERS.map((p, i) => S.here[i]
      ? `<div class="seat ${S.hop === p ? 'hop' : ''}">${critter(S.here[i])}<b>${i ? NAMES[S.here[i]] : me}</b></div>` : `<div class="seat free">${critter('q')}<b>Place libre</b></div>`).join('')}</div></div>
      <div class="win glass"><div class="bar">${LIGHTS}Invite tes potes</div><div class="invite"><p>Envoie ce lien. Ils choisissent un pseudo, un animal, et ils arrivent ici.</p><div class="link"><span>.../room/K7M2</span><button data-copy>${S.copied ? 'Copié' : 'Copier'}</button></div></div></div>
      <button class="cta" data-start ${n < 3 ? 'disabled' : ''}>${n < 3 ? `Encore ${3 - n} joueur${n < 2 ? 's' : ''} minimum` : 'Lancer la partie'}</button></section>`;
  },
  theme() {
    const who = turn(), mine = who === 'toi' && !extra(), node = here(), c = S.choice;
    let body = '';
    if (mine) {
      const kids = node[1], cell = (k, i) => typeof k === 'string'
        ? `<button class="row" data-theme="${k}"><span class="stack">${cover(k).slice(0, 3).reverse().map(x => poster(x)).join('')}</span><span><b>${THEMES[k][1]}</b>${sizeOf(k)}</span></button>`
        : `<button class="folder" data-folder="${i}"><span class="ico">${folderCover(k).map(x => poster(x)).join('')}</span><b>${k[0]}</b><span>${flat(k).length} thèmes</span></button>`;
      const folders = kids.map((k, i) => typeof k === 'string' ? '' : cell(k, i)).join(''), rows = kids.map((k, i) => typeof k === 'string' ? cell(k, i) : '').join('');
      body = `<div class="win glass finder"><div class="bar">${S.path.length ? '<button class="back" data-back aria-label="Dossier précédent"><svg width="12" height="20" viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2L2 10l8 8" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : LIGHTS}${node[0]}</div><div class="files">${folders ? `<div class="folders">${folders}</div>` : ''}${rows}</div></div><button class="cta white" data-lucky>${DICE}Thème au hasard</button>`;
    } else body = `<div class="waiting">${critter(extra() ? 'q' : who)}<h1>${extra() ? 'Égalité !' : NAMES[who] + ' choisit…'}</h1></div>`;
    let sheet = '';
    if (c) {
      const by = c.how === 'autre' ? (extra() ? 'Tiré au hasard' : NAMES[who] + ' a choisi') : c.how === 'hasard' ? 'Le hasard a parlé' : 'Tu as choisi';
      sheet = `<div class="veil" ${c.how === 'autre' ? '' : 'data-cancel'}></div><div class="win glass sheet" role="dialog" aria-label="${by}"><div class="bar">${LIGHTS}${by}</div><div class="fan">${cover(c.id).slice(0, 3).map(x => poster(x, 0, { big: true })).join('')}</div><h1>${THEMES[c.id][0]}</h1><p>${sizeOf(c.id)}</p><div class="duo">${c.how === 'hasard' ? '<button class="cta grey" data-lucky>Relancer</button>' : c.how === 'main' ? '<button class="cta grey" data-cancel>Retour</button>' : ''}<button class="cta" data-play>${c.how === 'autre' ? 'C\'est parti' : 'On joue ça'}</button></div></div>`;
    }
    return menubar(roundName(), mine ? 'À toi de choisir' : '') + `<section class="screen">${body}</section>${sheet}`;
  },
  top() {
    const { title, short, word, items, size: n } = T(), left = n - S.mine.length;
    return menubar(roundName(), true) + `<section class="screen">
      <div class="win glass"><div class="bar">${LIGHTS}Mon top</div><div class="mine"><h1>${title}</h1><div class="slots">${
        Array.from({ length: n }, (_, i) => S.mine[i]
          ? `<button class="slot" data-drop="${i}" aria-label="Retirer ${name(S.mine[i])}">${poster(S.mine[i], i + 1, { big: true })}</button>`
          : `<span class="slot"><span class="hole ${i === S.mine.length ? 'next' : ''}">${i + 1}</span></span>`).join('')}</div></div></div>
      <div class="win glass pick ${n === 3 ? 'few' : ''}"><div class="bar">${LIGHTS}${short}</div>${items.length > 16 ? `<input class="search" type="search" aria-label="Rechercher" placeholder="Rechercher parmi ${items.length}" value="${S.q.replace(/[&"<]/g, '')}">` : ''}<div class="grid ${n === 3 ? 'big' : ''}">${
        items.map(id => { const r = S.mine.indexOf(id) + 1; return `<button data-pick="${id}" class="${r ? 'on' : ''}">${poster(id, r || '')}<span class="label">${name(id)}</span></button>`; }).join('')}<p class="none" hidden>Rien trouvé</p></div></div>
      <button class="cta" data-go="guess" ${left ? 'disabled' : ''}>${left ? `Encore ${left} ${word}${left > 1 && !word.endsWith('s') ? 's' : ''}` : 'Valider mon top'}</button></section>`;
  },
  guess() {
    const W = [68, 59, 52, 46], done = Object.keys(S.guess).length;
    const shelf = (a, i) => { const g = S.guess[i]; return `<button class="shelf" data-shelf="${i}" aria-label="Top ${i + 1}, ${g ? 'attribué à ' + NAMES[g] : 'à attribuer'}">
      <span class="row4">${S.tops[a].map((id, k) => poster(id, k + 1, { attr: `style="width:calc(${W[k]}px*var(--k,1))"` })).join('')}</span>
      <span class="who ${S.hop === i ? 'hop' : ''}">${critter(g || 'q')}${S.sure === i ? STAR : ''}<span>${g ? NAMES[g] : 'À qui ?'}</span></span></button>`; };
    let look = '';
    if (S.look !== null) {
      const t = S.tops[ORDER[S.look]];
      look = `<div class="veil" data-close></div><div class="win glass look" role="dialog" aria-label="Aperçu du top"><div class="bar"><button class="lights" data-close aria-label="Fermer"><i></i><i></i><i></i></button>À qui est ce top ?</div><div class="body">
        <div class="set">${poster(t[0], 1, { big: true })}<ol><li class="first">${name(t[0])}</li>${t.slice(1).map((id, k) => `<li>${poster(id, k + 2)}<span>${name(id)}</span></li>`).join('')}</ol></div>
        <button class="sure" role="switch" aria-checked="${S.sure === S.look}" data-sure><span><b>Je suis sûr</b>+2 si c'est bon, -1 si c'est faux</span><span class="sw"></span></button></div></div>`;
    }
    return menubar('Un intrus s\'est glissé ici', true) + `<section class="screen">
      <div class="head"><h1>Qui a fait quoi ?</h1><button class="pill" data-go="result" ${done < 5 ? 'disabled' : ''}>${done < 5 ? done + ' sur 5' : 'Valider'}</button></div>
      <div class="shelves">${ORDER.map(shelf).join('')}</div>
      <div class="dock glass" role="group" aria-label="Les joueurs">${LABELS.map(l => `<button data-who="${l}" class="${Object.values(S.guess).includes(l) ? 'used' : ''}">${critter(l)}${NAMES[l]}<i></i></button>`).join('')}</div></section>${look}`;
  },
  result() {
    if (S.at > 4) return VIEWS.scores();
    const a = ORDER[S.at], t = S.tops[a];
    return menubar(`Résultat ${S.at + 1} sur 5`, roundName()) + `<section class="screen res"><div class="flow ${t.length > 3 ? 'four' : ''}">${t.map((id, k) => poster(id, k + 1, { big: true, cls: 'f' + k })).join('')}</div>
      <div class="reveal"><div class="c"><span class="q">${critter('q')}</span><span class="a">${critter(a)}</span></div><div><p>${a === 'intrus' ? 'C\'était' : 'C\'est'}</p><h1>${a === 'intrus' ? 'l\'intrus !' : a === 'toi' ? 'toi !' : NAMES[a] + ' !'}</h1></div></div>
      <p class="bubble">${joke(a)}</p>
      <div class="notifs">${votes(a).map((x, i) => `<div class="notif glass ${x.p > 0 ? 'win1' : x.p < 0 ? 'lose' : ''}" style="animation-delay:${1.9 + i * .22}s">${critter(x.w)}<span><b>${x.w === 'toi' ? 'Tu' : NAMES[x.w]}</b> ${x.t}</span><strong>${x.p > 0 ? '+' : ''}${x.p}</strong></div>`).join('')}</div>
      <button class="cta" data-next>${S.at < 4 ? 'Top suivant' : 'Voir les scores'}</button></section>`;
  },
  scores() {
    const pts = roundPts();
    if (S.counted < S.round) { PLAYERS.forEach(p => S.total[p] = (S.total[p] || 0) + pts[p]); S.counted = S.round; }
    const over = S.round >= 4, tie = S.round === 4 && leaders(S.total).length > 1, next = PLAYERS[S.round % 4];
    return menubar('Fin de la manche', roundName()) + `<section class="screen mid"><div class="win glass"><div class="bar">${LIGHTS}Scores de la manche</div><h1 class="mid-t">${list(leaders(pts))} en tête</h1>${podium(pts)}</div>
      <div class="win glass totals"><div class="bar">${LIGHTS}Total</div><ul>${ranking(S.total).map(p => `<li>${critter(p)}<b>${S.total[p]}</b></li>`).join('')}</ul></div>
      <button class="cta" ${tie ? 'data-round' : over ? 'data-go="final"' : 'data-round'}>${tie ? 'Égalité : manche décisive' : over ? 'Classement final' : next === 'toi' ? 'À toi de choisir' : `Au tour de ${NAMES[next]}`}</button></section>`;
  },
  final() {
    const pts = S.total, win = leaders(pts), last = ranking(pts)[3], bits = Array.from({ length: 22 }, (_, i) => `<i style="left:${rnd(100)}%;background:${['#FFC21A', '#FF5F57', '#28C840', '#58B4F5', '#fff'][i % 5]};animation-delay:${(i % 11) * .13}s;rotate:${rnd(180)}deg"></i>`).join('');
    return menubar('Fin de la partie', '') + `<div class="confetti" aria-hidden="true">${bits}</div><section class="screen mid"><div class="win glass"><div class="bar">${LIGHTS}Classement final</div><h1 class="mid-t huge">${win[0] === 'toi' && win.length === 1 ? 'Tu gagnes !' : list(win) + (win.length > 1 ? ' gagnent !' : ' gagne !')}</h1>${podium(pts, true)}</div>
      <p class="bubble flat">${last === 'toi' ? 'Tu fermes la marche. Révise Marvel, et tes potes.' : `${NAMES[last]} ferme la marche. Il faut réviser Marvel, et ses potes.`}</p>
      <button class="cta" data-again>Revanche</button><button class="cta white" data-quit>Retour à l'accueil</button></section>`;
  }
};

/* ---------- déroulé ---------- */
let shown = '', timer;
function draw() {
  const sel = '.grid,.shelves,.files', g = app.querySelector(sel), key = S.step + S.path + S.theme, y = g && shown === key ? g.scrollTop : 0;
  app.innerHTML = VIEWS[S.step](); shown = key;
  const h = app.querySelector(sel); if (h) h.scrollTop = y;
  S.hop = null; fit(); filter();
  document.querySelectorAll('[data-step]').forEach(b => b.setAttribute('aria-pressed', b.dataset.step === S.step));
}
// les 5 tops doivent tenir sur une même page, même sur un petit téléphone
function fit() { const s = app.querySelector('.shelves'); if (s) s.style.setProperty('--k', Math.min(1, Math.max(.66, (s.clientHeight - 54) / 560)).toFixed(3)); }
addEventListener('resize', fit);
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function filter() {
  const i = app.querySelector('.search'); if (!i) return; const q = plain(S.q.trim()); let n = 0;
  app.querySelectorAll('[data-pick]').forEach(b => { const it = ITEMS[b.dataset.pick], ok = plain(it[0] + ' ' + (it[2] || '') + ' ' + (it[3] || '')).includes(q); b.hidden = !ok; n += ok; });
  app.querySelector('.none').hidden = n > 0;
}
function go(step) {
  clearTimeout(timer); Object.assign(S, { step, look: null, copied: false });
  if (step === 'room') { S.here = ['toi']; S.round = 1; S.total = {}; S.counted = 0; const come = () => { const p = PLAYERS[S.here.length]; if (!p || S.step !== 'room') return; S.here.push(p); S.hop = p; draw(); timer = setTimeout(come, 1300); }; timer = setTimeout(come, 1200); }
  if (step === 'theme') { S.path = []; S.choice = null; if (turn() !== 'toi' || extra()) timer = setTimeout(() => { S.choice = { id: lucky(S.theme), how: 'autre' }; draw(); }, 1500); }
  if (step === 'top') { S.mine = []; S.q = ''; S.left = 75; }
  if (step === 'guess') { deal(); S.left = 90; }
  if (step === 'result') { if (S.dealt !== S.round + S.theme) deal(); S.at = 0; }
  if (step === 'final' && !S.counted) S.total = { toi: 14, sami: 11, ines: 9, lea: 6 };
  draw();
}
function assign(i, who) {
  for (const k in S.guess) if (S.guess[k] === who) delete S.guess[k];
  S.guess[i] = who; S.look = null; S.hop = i; draw();
}
function pick(id, el) {
  const at = S.mine.indexOf(id), { size } = T();
  if (at >= 0) { S.mine.splice(at, 1); return draw(); }
  if (S.mine.length >= size) return;
  const from = el.querySelector('.poster').getBoundingClientRect(); S.mine.push(id); S.q = ''; draw();
  const to = app.querySelectorAll('.slot')[S.mine.length - 1].querySelector('.poster'), r = to.getBoundingClientRect();
  if (calm.matches) return;
  // une copie vole de la liste jusqu'à la place : la fenêtre couperait l'image d'origine
  const fly = to.cloneNode(true); fly.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;z-index:40;transform-origin:0 0;pointer-events:none`; document.body.append(fly);
  to.style.visibility = 'hidden';
  fly.animate([{ transform: `translate(${from.left - r.left}px,${from.top - r.top}px) scale(${from.width / r.width})` }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.2,.9,.3,1)' });
  setTimeout(() => { fly.remove(); to.style.visibility = ''; }, 360);
}
let dragged = false;
document.addEventListener('input', e => {
  if (e.target.id === 'pseudo') { S.name = e.target.value; app.querySelector('[data-create]').disabled = !S.name.trim(); }
  if (e.target.matches('.search')) { S.q = e.target.value; filter(); }
});
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-close],[data-cancel]'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.step) go(d.step);
  else if (d.go) go(d.go);
  else if (d.animal) { S.me = d.animal; draw(); }
  else if ('create' in d) go('room');
  else if ('copy' in d) { S.copied = true; b.textContent = 'Copié'; }
  else if ('start' in d) go('theme');
  else if (d.folder) { S.path.push(+d.folder); draw(); }
  else if ('back' in d) { S.path.pop(); draw(); }
  else if (d.theme) { S.choice = { id: d.theme, how: 'main' }; draw(); }
  else if ('lucky' in d) { S.choice = { id: lucky(S.choice?.id), how: 'hasard' }; draw(); }
  else if ('cancel' in d) { S.choice = null; draw(); }
  else if ('play' in d) { S.theme = S.choice.id; go('top'); }
  else if (d.pick) pick(d.pick, b);
  else if (d.drop) { S.mine.splice(+d.drop, 1); draw(); }
  else if (d.shelf) { S.look = +d.shelf; draw(); }
  else if ('close' in d) { S.look = null; draw(); }
  else if ('sure' in d) { S.sure = S.sure === S.look ? null : S.look; draw(); app.querySelector('.look').style.animation = 'none'; }
  else if (d.who) { if (dragged) return; if (S.look !== null) assign(S.look, d.who); else { const h = app.querySelector('.shelves'); h.classList.remove('nudge'); void h.offsetWidth; h.classList.add('nudge'); } }
  else if ('next' in d) { S.at++; draw(); }
  else if ('round' in d) { S.round++; go('theme'); }
  else if ('again' in d) { S.round = 1; S.total = {}; S.counted = 0; go('theme'); }
  else if ('quit' in d) go('home');
});
// glisser un joueur du Dock jusqu'à un top
document.addEventListener('pointerdown', e => {
  dragged = false; const b = e.target.closest('[data-who]'); if (!b || S.look !== null) return;
  let ghost; const x0 = e.clientX, y0 = e.clientY, under = ev => document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.shelf');
  const move = ev => {
    if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
    if (!ghost) { ghost = document.createElement('div'); ghost.className = 'drag'; ghost.innerHTML = critter(b.dataset.who); document.body.append(ghost); dragged = true; }
    ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
    const s = under(ev); app.querySelectorAll('.shelf').forEach(x => x.classList.toggle('over', x === s));
  };
  const end = ev => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    if (!ghost) return; ghost.remove(); const s = ev.type === 'pointerup' && under(ev);
    if (s) assign(+s.dataset.shelf, b.dataset.who); else draw();
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
});
setInterval(() => { if (S.left > 0) S.left--; const t = app.querySelector('time'); if (t) t.textContent = clock(); }, 1000);
const url = new URLSearchParams(location.search);
if (url.get('theme') in THEMES) S.theme = url.get('theme');
go(url.get('step') in VIEWS ? url.get('step') : 'home');
