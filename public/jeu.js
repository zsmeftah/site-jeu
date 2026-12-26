// Les écrans du téléphone. Le serveur envoie V, ce que ce joueur a le droit de voir ; L est ce qui reste sur le téléphone.
import { ITEMS, THEMES, TREE, STARS, FLOPS } from './marvel.js';
import { critter, ANIMALS, STAR, CROWN, DICE, LIGHTS } from './dessins.js';

const app = document.getElementById('app'), calm = matchMedia('(prefers-reduced-motion: reduce)');
let V = null;
const L = { name: '', animal: 'ours', info: null, busy: false, path: [], choice: null, top: [], q: '', said: [], sure: null, look: null, known: null, copied: false };
try { Object.assign(L, JSON.parse(localStorage.getItem('joueur') ?? '{}')); } catch { /* premier passage */ }

/* ---------- petits outils ---------- */
const rnd = n => Math.floor(Math.random() * n), any = a => a[rnd(a.length)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const code = () => /^\/r\/(\w+)$/.exec(location.pathname)?.[1].toUpperCase();
const who = id => V.players.find(p => p.id === id);
const me = () => who(V.me), isHost = () => V.host === V.me;
const label = id => id === 'intrus' ? 'Intrus' : id === V.me ? 'Toi' : esc(who(id).name);
const face = id => critter(id === 'intrus' ? id : who(id).animal);
const list = a => a.length > 2 ? a.slice(0, -1).join(', ') + ' et ' + a.at(-1) : a.join(' et ');
const de = n => (/^[aeiouyàâéèêëîïôùûœ]/i.test(n) ? 'd\'' : 'de ') + n;
const roundName = () => V.extra ? 'Manche décisive' : `Manche ${V.round} sur ${V.turns}`;
const T = () => { const [title, short, word, items] = THEMES[V.theme]; return { title, short, word, items, size: Math.min(4, items.length) }; };
const name = id => ITEMS[id][0];

/* ---------- images ---------- */
const src = (id, big) => id[0] === 'h' ? `https://cdn.jsdelivr.net/gh/akabab/superhero-api@0.3.0/api/images/md/${ITEMS[id][1]}.jpg` : `https://image.tmdb.org/t/p/${big ? 'w342' : 'w185'}/${ITEMS[id][1]}.jpg`;
// sans id : une place restée vide quand le temps s'est arrêté
const poster = (id, rank, { attr = '', big = false, cls = '' } = {}) => id
  ? `<span class="poster ${cls}" ${attr}><em>${name(id)}</em><img src="${src(id, big)}" alt="${rank ? rank + '. ' : ''}${ITEMS[id][2] || name(id)}" loading="${big ? 'eager' : 'lazy'}" draggable="false">${rank ? `<b class="badge" aria-hidden="true">${rank}</b>` : ''}</span>`
  : `<span class="poster void ${cls}" ${attr} role="img" aria-label="${rank}. Vide"><b class="badge" aria-hidden="true">${rank}</b></span>`;
addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.hidden = true; }, true);
const slots = top => Array.from({ length: T().size }, (_, k) => top[k]);

/* ---------- thèmes ---------- */
const flat = n => typeof n === 'string' ? [n] : n[1].flatMap(flat);
const cover = id => { const it = THEMES[id][3], love = id === 'pires' ? FLOPS : STARS; return [...love.filter(x => it.includes(x)), ...it.filter(x => !love.includes(x))]; };
const folderCover = node => { const ids = flat(node), out = []; for (let k = 0; out.length < 3 && k < 9; k++) for (const id of ids) { const c = cover(id)[k]; if (c && out.length < 3 && !out.some(o => ITEMS[o][1] === ITEMS[c][1])) out.push(c); } return out; };
const sizeOf = id => `Top ${Math.min(4, THEMES[id][3].length)}, ${THEMES[id][3].length} choix`;
// le hasard évite les thèmes déjà joués, et tire plus rarement ceux à moins de 5 choix
function lucky(not) { let id; do id = any(Object.keys(THEMES)); while (id === not || V.played.includes(id) || THEMES[id][3].length < 5 && Math.random() < .75); return id; }

function joke() {
  const [x, y, z] = V.top.map(name), n1 = 'numéro\u00a01', full = V.top.length === T().size;
  if (V.author === 'intrus') return ['Personne n\'a ces goûts-là. C\'était un faux.', `${x} en ${n1} ? Même un robot n'assume pas.`, 'Ce top n\'existe pas. Vos regards, si.', 'Un faux top, et vous avez débattu pour ça.'][V.joke];
  if (!V.top.length) return ['Rien. Le vide. Très personnel.', 'Aucun choix. C\'est un style.', 'Le chrono a tout mangé.', 'Même l\'intrus a fait mieux.'][V.joke];
  if (!full) return ['Il reste des trous. Le chrono a gagné.', `${x}, et puis plus rien.`, 'Un top à trous. À compléter en famille.', 'Pas fini, mais déjà discutable.'][V.joke];
  if (V.theme === 'pires') return [`${x}, pire film. Les fans arrivent.`, `${x} encore pire que ${y}. C'est violent.`, `${x} en ${n1}. Il y en a un qui a pleuré.`, `${z} dans les pires ? On va en reparler.`][V.joke];
  return [`${x} en ${n1}. On t'aime quand même.`, `${x} devant ${y}. C'est courageux.`, `${x} en premier. On note, et on juge.`, T().items.length > T().size ? `${z} sur la liste, et personne ne dit rien ?` : `${name(V.top.at(-1))} en dernier. Ça va se payer.`][V.joke];
}

/* ---------- morceaux d'écran ---------- */
// « data-live » marque ce qui peut changer sans redessiner tout l'écran
const clock = () => Math.ceil(Math.max(0, V.end - performance.now()) / 1000);
const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const menubar = (l, r) => `<header class="menubar glass"><span data-live>${l}</span>${r === true ? `<time class="${clock() <= 10 ? 'hot' : ''}">${mmss(clock())}</time>` : `<span data-live>${r || ''}</span>`}</header>`;
const cta = (text, attr = '', off = false, cls = '') => `<button class="cta ${cls}" data-live ${attr} ${off ? 'disabled' : ''}>${text}</button>`;
// un bouton que seul l'hôte peut toucher ; les autres voient qui on attend
const hostCta = (text, others, attr = 'data-next') => isHost() ? cta(text, attr) : cta(`${esc(who(V.host).name)} ${others}`, '', true);
const late = () => V.players.filter(p => V.cast.includes(p.id) && p.id !== V.me && p.online && !p.ready).map(p => esc(p.name));
const waitText = () => late().length ? `On attend ${list(late())}` : 'C\'est parti';
const ranking = pts => [...V.players].sort((a, b) => pts[b.id] - pts[a.id]).map(p => p.id);
const leaders = pts => { const r = ranking(pts); return r.filter(p => pts[p] === pts[r[0]]); };
const totals = () => Object.fromEntries(V.players.map(p => [p.id, p.total]));
const podium = (pts, crown) => { const max = Math.max(...Object.values(pts), 1), top = pts[ranking(pts)[0]], cols = `style="grid-template-columns:repeat(${V.players.length},minmax(0,1fr))"`; return `<div class="podium" ${cols}>${ranking(pts).map(p => `<div>${crown && pts[p] === top ? CROWN : ''}${face(p)}<b style="height:${54 + Math.max(0, pts[p]) / max * 150}px">${pts[p]}</b><span>${label(p)}</span></div>`).join('')}</div>`; };
const linkBox = () => `<div class="link"><span>${location.host}/r/${V.code}</span><button data-share>${L.copied ? 'Copié' : navigator.share ? 'Envoyer' : 'Copier'}</button></div>`;
function form() {
  const taken = L.info?.players.map(p => p.animal) ?? [];
  if (taken.includes(L.animal)) L.animal = Object.keys(ANIMALS).find(a => !taken.includes(a));
  return `<div class="win glass"><div class="bar">${LIGHTS}Nouveau joueur</div><form class="form" id="who"><label for="pseudo">Ton pseudo</label><input id="pseudo" maxlength="12" autocomplete="off" autocapitalize="words" enterkeyhint="go" placeholder="Écris ton pseudo" value="${esc(L.name)}">
    <p id="an">Ton animal</p><div class="zoo" role="group" aria-labelledby="an">${Object.keys(ANIMALS).map(a => `<button type="button" data-animal="${a}" aria-label="${ANIMALS[a]}${taken.includes(a) ? ', déjà pris' : ''}" aria-pressed="${a === L.animal}" ${taken.includes(a) ? 'disabled' : ''}>${critter(a)}</button>`).join('')}</div></form></div>`;
}
const logo = (crowd, text) => `<div class="logo"><div class="crowd">${crowd.map(critter).join('')}</div><h1>Top 4</h1><p>${text}</p></div>`;

/* ---------- écrans ---------- */
const VIEWS = {
  load: () => '<section class="screen"></section>',
  home() {
    return `<section class="screen home">${logo(['lapin', 'ours', 'chat', 'grenouille'], 'Devine quel pote a fait quel top.')}${form()}${cta('Créer une room', 'data-enter', !L.name.trim() || L.busy)}</section>`;
  },
  join() {
    const names = L.info.players.map(p => esc(p.name));
    return `<section class="screen home">${logo(L.info.players.map(p => p.animal), names.length ? `${list(names)} t'attend${names.length > 1 ? 'ent' : ''}.` : 'La room t\'attend.')}${form()}${cta('Rejoindre la room', 'data-enter', !L.name.trim() || L.busy)}</section>`;
  },
  closed() {
    const [title, text] = !L.info ? ['Cette room n\'existe plus', 'Demande un nouveau lien, ou crée ta room.'] : L.info.started ? ['Ils ont déjà commencé', 'Garde le lien : tu pourras entrer après cette partie.'] : ['La room est pleine', 'On joue à 4 maximum.'];
    return `<section class="screen"><div class="waiting">${critter('intrus')}<h1>${title}</h1><p>${text}</p></div>${L.info ? cta('Réessayer', 'data-retry') : ''}${cta('Créer une room', 'data-home', false, L.info ? 'white' : '')}</section>`;
  },
  lobby() {
    const n = V.players.filter(p => p.online).length, off = V.players.filter(p => !p.online).map(p => esc(p.name)), first = esc(V.players[0].name), fresh = V.players.filter(p => L.known && !L.known.includes(p.id)).map(p => p.id);
    L.known = V.players.map(p => p.id);
    return menubar('<button data-leave>Quitter</button>', `${V.players.length} sur 4`) + `<section class="screen"><div class="win glass lobby"><div class="bar">${LIGHTS}La room ${de(first)}</div><div class="seats">${Array.from({ length: 4 }, (_, i) => V.players[i]).map(p => p
      ? `<div class="seat ${fresh.includes(p.id) ? 'hop' : ''} ${p.online ? '' : 'free'}">${critter(p.animal)}<b>${esc(p.name)}${p.online ? '' : ', en pause'}</b></div>` : `<div class="seat free">${critter('q')}<b>Place libre</b></div>`).join('')}</div></div>
      <div class="win glass"><div class="bar">${LIGHTS}Invite tes potes</div><div class="invite"><p>Envoie ce lien. Ils choisissent un pseudo, un animal, et ils arrivent ici.</p>${linkBox()}</div></div>
      ${n < 3 ? cta(`Encore ${3 - n} joueur${n < 2 ? 's' : ''} minimum`, '', true) : hostCta(off.length ? `Lancer sans ${list(off)}` : 'Lancer la partie', 'va lancer la partie', 'data-start')}</section>`;
  },
  theme() {
    if (V.picker !== V.me) return menubar(roundName(), '') + `<section class="screen"><div class="waiting">${face(V.picker)}<h1>${label(V.picker)} choisit…</h1></div></section>`;
    const node = L.path.reduce((n, i) => n[1][i], TREE), gone = k => V.played.includes(k);
    const folders = node[1].map((k, i) => typeof k === 'string' ? '' : `<button class="folder" data-folder="${i}"><span class="ico">${folderCover(k).map(x => poster(x)).join('')}</span><b>${k[0]}</b><span>${flat(k).length} thèmes</span></button>`).join('');
    const rows = node[1].map(k => typeof k !== 'string' ? '' : `<button class="row" data-theme="${k}" ${gone(k) ? 'disabled' : ''}><span class="stack">${cover(k).slice(0, 3).reverse().map(x => poster(x)).join('')}</span><span><b>${THEMES[k][1]}</b>${gone(k) ? 'Déjà joué' : sizeOf(k)}</span></button>`).join('');
    const back = '<button class="back" data-back aria-label="Dossier précédent"><svg width="12" height="20" viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2L2 10l8 8" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
    const c = L.choice, sheet = c ? `<div class="veil" data-cancel></div>${themeSheet(c.id, c.lucky ? 'Le hasard a parlé' : 'Ton choix', `<div class="duo">${c.lucky ? '<button class="cta grey" data-lucky>Relancer</button>' : '<button class="cta grey" data-cancel>Retour</button>'}<button class="cta" data-play>On joue ça</button></div>`)}` : '';
    return menubar(roundName(), 'À toi de choisir') + `<section class="screen"><div class="win glass finder"><div class="bar">${L.path.length ? back : LIGHTS}${node[0]}</div><div class="files">${folders ? `<div class="folders">${folders}</div>` : ''}${rows}</div></div><button class="cta white" data-lucky>${DICE}Thème au hasard</button></section>${sheet}`;
  },
  announce() {
    const by = V.how === 'extra' ? 'Égalité ! Le hasard décide' : V.how !== 'main' ? 'Le hasard a parlé' : V.picker === V.me ? 'Tu as choisi' : `${label(V.picker)} a choisi`;
    return menubar(roundName(), '') + `<section class="screen"><div class="waiting">${V.picker ? face(V.picker) : critter('q')}</div></section><div class="veil"></div>${themeSheet(V.theme, by, `<div class="soon"><b>Sois sincère. Ce que tu ne connais pas va en dernier.</b><span>Ça commence dans <time data-s>${clock()}</time></span></div>`)}`;
  },
  top() {
    const { title, short, word, items, size: n } = T(), left = n - L.top.length, ok = me().ready;
    return menubar(roundName(), true) + `<section class="screen">
      <div class="win glass minewin"><div class="bar">${LIGHTS}Mon top</div><div class="mine"><h1>${title}</h1><div class="slots">${
        Array.from({ length: n }, (_, i) => L.top[i]
          ? `<button class="slot" data-drop="${i}" aria-label="Retirer ${name(L.top[i])}">${poster(L.top[i], i + 1, { big: true })}</button>`
          : `<span class="slot"><span class="hole ${i === L.top.length ? 'next' : ''}">${i + 1}</span></span>`).join('')}</div></div></div>
      <div class="win glass pick ${n === 3 ? 'few' : ''}"><div class="bar">${LIGHTS}${short}</div>${items.length > 16 ? `<input class="search" type="search" enterkeyhint="search" aria-label="Rechercher" placeholder="Rechercher parmi ${items.length}" value="${esc(L.q)}">` : ''}<div class="grid ${n === 3 ? 'big' : ''}">${
        items.map(id => { const r = L.top.indexOf(id) + 1; return `<button data-pick="${id}" class="${r ? 'on' : ''}">${poster(id, r || '')}<span class="label">${name(id)}</span></button>`; }).join('')}<p class="none" hidden>Rien trouvé</p></div></div>
      ${cta(left ? `Encore ${left} ${word}${left > 1 && !word.endsWith('s') ? 's' : ''}` : ok ? waitText() : 'Valider mon top', 'data-ready', left || ok)}</section>`;
  },
  guess() {
    if (!V.said) return menubar(roundName(), true) + `<section class="screen"><div class="waiting">${face(V.me)}<h1>Tu reviens au bon moment</h1><p>Les autres devinent. Tu joues à la prochaine manche.</p></div></section>`;
    const W = [68, 59, 52, 46], all = V.tops.length, done = L.said.filter(Boolean).length, ok = me().ready, names = [...V.cast, 'intrus'];
    const shelf = (t, i) => { const g = L.said[i]; return `<button class="shelf" data-shelf="${i}" aria-label="Top ${i + 1}, ${g ? 'attribué à ' + label(g) : 'à attribuer'}">
      <span class="row4">${slots(t).map((id, k) => poster(id, k + 1, { attr: `style="width:calc(${W[k]}px*var(--k,1))"` })).join('')}</span>
      <span class="who ${L.hop === i ? 'hop' : ''}">${g ? face(g) : critter('q')}${L.sure === i ? STAR : ''}<span>${g ? label(g) : 'À qui ?'}</span></span></button>`; };
    let look = '';
    if (L.look !== null) {
      const t = slots(V.tops[L.look]), mine = V.tops.filter(x => x.join() === V.mine.join()).length === 1 && V.tops[L.look].join() === V.mine.join();
      look = `<div class="veil" data-close></div><div class="win glass look" role="dialog" aria-label="Aperçu du top"><div class="bar"><button class="lights" data-close aria-label="Fermer"><i></i><i></i><i></i></button>À qui est ce top ?</div><div class="body">
        <div class="set">${poster(t[0], 1, { big: true })}<ol><li class="first">${t[0] ? name(t[0]) : 'Vide'}</li>${t.slice(1).map((id, k) => `<li>${poster(id, k + 2)}<span>${id ? name(id) : 'Vide'}</span></li>`).join('')}</ol></div>
        ${mine ? '<p class="sure"><span><b>C\'est le tien</b>Fais semblant d\'hésiter. Il ne compte pas pour toi.</span></p>' : `<button class="sure" role="switch" aria-checked="${L.sure === L.look}" data-sure><span><b>Je suis sûr</b>+2 si c'est bon, -1 si c'est faux</span><span class="sw"></span></button>`}</div></div>`;
    }
    return menubar(ok ? waitText() : 'Un intrus s\'est glissé ici', true) + `<section class="screen">
      <div class="head"><h1>Qui a fait quoi ?</h1><button class="pill" data-live data-ready ${done < all || ok ? 'disabled' : ''}>${done < all ? done + ' sur ' + all : ok ? 'Validé' : 'Valider'}</button></div>
      <div class="shelves">${V.tops.map(shelf).join('')}</div>
      <div class="dock glass" style="grid-template-columns:repeat(${all},minmax(0,1fr))" role="group" aria-label="Les joueurs">${names.map(p => `<button data-who="${p}" class="${L.said.includes(p) ? 'used' : ''}">${face(p)}${label(p)}<i></i></button>`).join('')}</div></section>${look}`;
  },
  result() {
    const a = V.author, t = slots(V.top), last = V.at === V.of - 1;
    const line = x => {
      const mine = x.who === V.me, said = x.said && (x.said === V.me ? 'toi' : x.said === 'intrus' ? 'l\'intrus' : x.said === x.who ? 'que c\'était le sien' : esc(who(x.said).name));
      return x.author ? (mine ? 'n\'as' : 'n\'a') + ' pas dupé tout le monde' : !said ? (mine ? 'n\'as' : 'n\'a') + ' rien dit' : `${mine ? 'as' : 'a'} dit ${mine && x.said === V.me ? 'que c\'était le tien' : said}${x.twin ? ', c\'est le même top' : ''}${x.bet ? (mine ? ' et as' : ' et a') + ' misé dessus' : ''}`;
    };
    return menubar(`Résultat ${V.at + 1} sur ${V.of}`, roundName()) + `<section class="screen res"><div class="flow ${t.length > 3 ? 'four' : ''}">${t.map((id, k) => poster(id, k + 1, { big: true, cls: 'f' + k })).join('')}</div>
      <div class="reveal"><div class="c"><span class="q">${critter('q')}</span><span class="a">${face(a)}</span></div><div><p>${a === 'intrus' ? 'C\'était' : 'C\'est'}</p><h1 class="${label(a).length > 7 ? 'long' : ''}">${a === 'intrus' ? 'l\'intrus' : a === V.me ? 'toi' : label(a)} !</h1></div></div>
      <p class="bubble">${joke()}</p>
      <div class="notifs">${V.votes.map((x, i) => `<div class="notif glass ${x.pts > 0 ? 'win1' : x.pts < 0 ? 'lose' : ''}" style="animation-delay:${1.9 + i * .22}s">${face(x.who)}<span><b>${x.who === V.me ? 'Tu' : label(x.who)}</b> ${line(x)}</span><strong>${x.pts > 0 ? '+' : ''}${x.pts}</strong></div>`).join('')}</div>
      ${hostCta(last ? 'Voir les scores' : 'Top suivant', last ? 'va ouvrir les scores' : 'va passer au suivant')}</section>`;
  },
  scores() {
    const t = totals(), next = V.next && (V.next === V.me ? 'À toi de choisir' : `Au tour ${de(label(V.next))}`);
    return menubar('Fin de la manche', roundName()) + `<section class="screen mid"><div class="win glass"><div class="bar">${LIGHTS}Scores de la manche</div><h1 class="mid-t">${list(leaders(V.points).map(label))} en tête</h1>${podium(V.points)}</div>
      <div class="win glass totals"><div class="bar">${LIGHTS}Total</div><ul style="grid-template-columns:repeat(${V.players.length},1fr)">${ranking(t).map(p => `<li>${face(p)}<b>${t[p]}</b></li>`).join('')}</ul></div>
      ${hostCta(V.tie ? 'Égalité : manche décisive' : V.last ? 'Classement final' : next, V.last ? 'va ouvrir le classement' : 'va lancer la suite')}</section>`;
  },
  pause() {
    const off = V.players.filter(p => !p.online).map(p => esc(p.name));
    return menubar('Partie en pause', '') + `<section class="screen"><div class="waiting">${critter('q')}<h1 data-live>Il manque ${list(off) || 'du monde'}</h1><p>Il faut être 3. La partie reprend toute seule au retour.</p></div><div class="win glass"><div class="bar">${LIGHTS}Le lien pour revenir</div><div class="invite">${linkBox()}</div></div>${hostCta('Arrêter la partie', 'peut arrêter la partie')}</section>`;
  },
  final() {
    const pts = totals(), win = leaders(pts), last = ranking(pts).at(-1), bits = Array.from({ length: 22 }, (_, i) => `<i style="left:${rnd(100)}%;background:${['#FFC21A', '#FF5F57', '#28C840', '#58B4F5', '#fff'][i % 5]};animation-delay:${(i % 11) * .13}s;rotate:${rnd(180)}deg"></i>`).join('');
    return menubar('Fin de la partie', '') + `<div class="confetti" aria-hidden="true">${bits}</div><section class="screen mid"><div class="win glass"><div class="bar">${LIGHTS}Classement final</div><h1 class="mid-t huge">${win.length > 1 ? list(win.map(label)) + ' gagnent !' : win[0] === V.me ? 'Tu gagnes !' : label(win[0]) + ' gagne !'}</h1>${podium(pts, true)}</div>
      ${win.length < V.players.length ? `<p class="bubble flat">${last === V.me ? 'Tu fermes la marche. Révise Marvel, et tes potes.' : `${label(last)} ferme la marche. Il faut réviser Marvel, et ses potes.`}</p>` : ''}
      ${hostCta('Revanche', 'peut lancer la revanche')}<button class="cta white" data-leave>Retour à l'accueil</button></section>`;
  }
};
const themeSheet = (id, by, foot) => `<div class="win glass sheet" role="dialog" aria-label="${by}"><div class="bar">${LIGHTS}${by}</div><div class="fan">${cover(id).slice(0, 3).map(x => poster(x, 0, { big: true })).join('')}</div><h1>${THEMES[id][0]}</h1><p>${sizeOf(id)}</p>${foot}</div>`;

/* ---------- dessin ---------- */
let shown = '', screen = 'load';
const scroller = '.grid,.shelves,.files,.home';
function draw() {
  const g = app.querySelector(scroller), key = screen + (V?.step ?? '') + L.path, y = g && shown === key ? g.scrollTop : 0;
  app.innerHTML = VIEWS[screen](); shown = key;
  const h = app.querySelector(scroller); if (h) h.scrollTop = y;
  L.hop = null; fit(); filter();
}
// même étape, petite nouvelle (quelqu'un a validé) : on ne remplace que les morceaux « data-live »
function patch() {
  const t = document.createElement('template'); t.innerHTML = VIEWS[screen]();
  const old = app.querySelectorAll('[data-live]'), now = t.content.querySelectorAll('[data-live]');
  old.forEach((e, i) => { if (now[i] && e.outerHTML !== now[i].outerHTML) e.replaceWith(now[i]); });
}
// tous les tops doivent tenir sur une même page, même sur un petit téléphone
function fit() { const s = app.querySelector('.shelves'); if (s) s.style.setProperty('--k', Math.min(1, Math.max(.66, (s.clientHeight - 14 - (V.tops.length - 1) * 10) / (V.tops.length * 112))).toFixed(3)); }
addEventListener('resize', fit);
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function filter() {
  const i = app.querySelector('.search'); if (!i) return; const q = plain(L.q.trim()); let n = 0;
  app.querySelectorAll('[data-pick]').forEach(b => { const it = ITEMS[b.dataset.pick], ok = plain(it[0] + ' ' + (it[2] || '') + ' ' + (it[3] || '')).includes(q); b.hidden = !ok; n += ok; });
  app.querySelector('.none').hidden = n > 0;
}
setInterval(() => {
  const t = V && app.querySelector('time'); if (!t) return; const s = clock();
  t.textContent = 's' in t.dataset ? s : mmss(s); t.classList.toggle('hot', s <= 10 && !('s' in t.dataset));
}, 250);
let quiet;
function toast(text) {
  document.querySelector('.toast')?.remove(); clearTimeout(quiet);
  const t = document.createElement('p'); t.className = 'toast glass'; t.setAttribute('role', 'status'); t.textContent = text;
  document.getElementById('phone').append(t); quiet = setTimeout(() => t.remove(), 3500);
}

/* ---------- réseau ---------- */
async function call(query, data) {
  const r = await fetch('/api?' + query, data && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.erreur ?? 'Petit souci. Réessaie.'), { status: r.status });
  return d;
}
// les actions partent dans l'ordre, une par une ; si le réseau coupe, on réessaie
let queue = Promise.resolve(), pending = 0;
function send(a, d) {
  const step = V.step, path = `room=${V.code}&do=act`; pending++;
  return queue = queue.then(async () => {
    for (let n = 0; ; n++) try { const v = await call(path, { a, step, ...d }); pending--; return receive(v); } catch (e) {
      if (e.status && e.status < 500 || n === 4) { pending--; return toast(e.status ? e.message : 'Pas de réseau.'); }
      await new Promise(r => setTimeout(r, 400 * 2 ** n));
    }
  });
}
let live, broken;
function listen() {
  live?.close(); live = new EventSource(`/api?room=${code()}&do=live`);
  live.onmessage = e => { clearTimeout(broken); broken = null; receive(JSON.parse(e.data)); };
  live.onerror = () => {
    if (live.readyState === EventSource.CLOSED) return boot();
    broken ??= setTimeout(() => toast('Reconnexion…'), 2500);
  };
}
// les nouvelles arrivent par l'écoute et par la réponse à chaque action : la plus récente gagne
function receive(v) {
  if (!v.phase || v.code !== code() || V && v.v < V.v) return;
  const moved = !V || v.step !== V.step;
  if (!moved && pending) v.players.find(p => p.id === v.me).ready = me().ready; // une action est encore en route
  V = v; V.end = performance.now() + (v.left ?? 0); screen = v.phase;
  if (moved) {
    Object.assign(L, { path: [], choice: null, q: '', look: null, copied: false });
    // l'annonce sert à charger les premières images : le chrono ne doit pas partir sur des cases vides
    if (v.phase === 'announce') THEMES[v.theme][3].slice(0, 24).forEach(id => { new Image().src = src(id); });
    if (v.phase === 'top') L.top = [...v.top];
    if (v.phase === 'guess') { L.said = [...v.said ?? []]; L.sure = v.sure; }
  }
  if (v.phase !== 'lobby') L.known = null;
  if (moved || v.phase === 'lobby') draw(); else patch();
}
// ouvre la bonne page selon l'adresse : l'accueil, ou la room du lien
async function boot() {
  live?.close(); live = null; V = null; L.known = null;
  if (!code()) { L.info = null; screen = 'home'; return draw(); }
  try { L.info = await call('room=' + code()); } catch (e) {
    if (e.status !== 404) { toast(e.status ? e.message : 'Pas de réseau.'); return setTimeout(boot, 2500); }
    L.info = null; screen = 'closed'; return draw();
  }
  if (L.info.member) return listen();
  screen = L.info.started || L.info.full ? 'closed' : 'join'; draw();
}
addEventListener('popstate', boot);
async function enter() {
  if (!L.name.trim() || L.busy) return;
  L.busy = true; localStorage.setItem('joueur', JSON.stringify({ name: L.name, animal: L.animal }));
  try {
    const at = code(), r = await call(at ? `room=${at}&do=join` : 'do=create', { name: L.name, animal: L.animal });
    L.busy = false; if (!at) history.pushState(null, '', '/r/' + r.code);
    listen(); awake();
  } catch (e) { L.busy = false; if (code()) await boot(); toast(e.message); }
}
// le téléphone donne signe de vie, et se reconnecte tout de suite quand on y revient
setInterval(() => { if (V) call(`room=${V.code}&do=act`, {}).then(receive).catch(() => {}); }, 9000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && V) { listen(); awake(); } });
// l'écran reste allumé pendant qu'on débat
let lock; async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock.request('screen'); } catch { /* téléphone trop ancien */ } }

/* ---------- gestes ---------- */
const sendTop = () => { me().ready = false; send('top', { ids: L.top }); };
const sendGuess = () => { me().ready = false; send('guess', { said: L.said, sure: L.sure }); };
function assign(i, p) {
  L.said = L.said.map(x => x === p ? null : x); L.said[i] = p;
  L.look = null; L.hop = i; sendGuess(); draw();
}
function pick(id, el) {
  const at = L.top.indexOf(id), { size } = T();
  if (at >= 0) { L.top.splice(at, 1); sendTop(); return draw(); }
  if (L.top.length >= size) return;
  const from = el.querySelector('.poster').getBoundingClientRect(); L.top.push(id); L.q = ''; sendTop(); draw();
  const to = app.querySelectorAll('.slot')[L.top.length - 1].querySelector('.poster'), r = to.getBoundingClientRect();
  if (calm.matches) return;
  // une copie vole de la liste jusqu'à la place : la fenêtre couperait l'image d'origine
  const fly = to.cloneNode(true); fly.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;z-index:40;transform-origin:0 0;pointer-events:none`; document.body.append(fly);
  to.style.visibility = 'hidden';
  fly.animate([{ transform: `translate(${from.left - r.left}px,${from.top - r.top}px) scale(${from.width / r.width})` }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.2,.9,.3,1)' });
  setTimeout(() => { fly.remove(); to.style.visibility = ''; }, 360);
}
async function share() {
  const url = `${location.origin}/r/${V.code}`;
  if (navigator.share) return navigator.share({ title: 'Top 4', text: 'Rejoins ma room', url }).catch(() => {});
  try { await navigator.clipboard.writeText(url); L.copied = true; draw(); } catch { prompt('Copie ce lien :', url); }
}
let dragged = false;
document.addEventListener('input', e => {
  if (e.target.id === 'pseudo') { L.name = e.target.value; app.querySelector('[data-enter]').disabled = !L.name.trim(); }
  if (e.target.matches('.search')) { L.q = e.target.value; filter(); }
});
document.addEventListener('submit', e => { e.preventDefault(); enter(); });
// pendant une recherche au doigt, « Mon top » se replie : le clavier cacherait les réponses
document.addEventListener('focusin', e => { if (e.target.matches('.search') && matchMedia('(pointer:coarse)').matches) { e.target.closest('.screen').classList.add('searching'); scrollTo(0, 0); } });
document.addEventListener('focusout', e => { if (e.target.matches('.search')) { const s = e.target.closest('.screen'); setTimeout(() => { if (!s.contains(document.activeElement) || !document.activeElement.matches('.search')) s.classList.remove('searching'); }, 250); } });
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-close],[data-cancel]'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.animal) { L.animal = d.animal; draw(); }
  else if ('enter' in d) enter();
  else if ('retry' in d) boot();
  else if ('home' in d) { history.pushState(null, '', '/'); boot(); }
  else if ('leave' in d) { live?.close(); send('leave'); history.pushState(null, '', '/'); boot(); }
  else if ('share' in d) share();
  else if ('start' in d) send('start');
  else if ('next' in d) { b.disabled = true; send('next'); }
  else if (d.folder) { L.path.push(+d.folder); draw(); }
  else if ('back' in d) { L.path.pop(); draw(); }
  else if (d.theme) { L.choice = { id: d.theme }; draw(); }
  else if ('lucky' in d) { L.choice = { id: lucky(L.choice?.id), lucky: true }; draw(); }
  else if ('cancel' in d) { L.choice = null; draw(); }
  else if ('play' in d) { b.disabled = true; send('theme', { theme: L.choice.id, lucky: !!L.choice.lucky }); }
  else if (d.pick) pick(d.pick, b);
  else if (d.drop) { L.top.splice(+d.drop, 1); sendTop(); draw(); }
  else if ('ready' in d) { me().ready = true; patch(); send('ready'); }
  else if (d.shelf) { L.look = +d.shelf; draw(); }
  else if ('close' in d) { L.look = null; draw(); }
  else if ('sure' in d) { L.sure = L.sure === L.look ? null : L.look; sendGuess(); draw(); app.querySelector('.look').style.animation = 'none'; }
  else if (d.who) { if (dragged) return; if (L.look !== null) assign(L.look, d.who); else { const h = app.querySelector('.shelves'); h.classList.remove('nudge'); void h.offsetWidth; h.classList.add('nudge'); } }
});
// glisser un joueur du Dock jusqu'à un top
document.addEventListener('pointerdown', e => {
  dragged = false; const b = e.target.closest('[data-who]'); if (!b || L.look !== null) return;
  let ghost; const x0 = e.clientX, y0 = e.clientY, step = V.step, under = ev => document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.shelf');
  const move = ev => {
    if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
    if (!ghost) { ghost = document.createElement('div'); ghost.className = 'drag'; ghost.innerHTML = face(b.dataset.who); document.body.append(ghost); dragged = true; }
    ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
    const s = under(ev); app.querySelectorAll('.shelf').forEach(x => x.classList.toggle('over', x === s));
  };
  const end = ev => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
    if (!ghost) return; ghost.remove(); setTimeout(() => dragged = false); if (V?.step !== step) return;
    const s = ev.type === 'pointerup' && under(ev);
    if (s) assign(+s.dataset.shelf, b.dataset.who); else app.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
});
boot();
