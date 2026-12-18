// EMBERWEAVE engine + UI. Classic script, no modules, no network: it runs from
// file:// or any static server. Rules in one breath:
//   * You and a Warden duel with life totals. Ember pays for cards and refills
//     (and grows) each round. Shield absorbs damage and halves at your turn start.
//   * Smolder burns its owner at the start of their turn, then fades by one.
//   * THE WEAVE: play elements in cycle order (Flame>Tide>Stone>Thorn>Flame,
//     Star is wild) to grow a chain; each link adds its length to the card's
//     main number, x3 draws, x4 refunds ember, x5+ bursts as a Grand Weave.
//   * Kindle once per turn: discard a card for +1 ember.
//   * Beat all five Wardens; after each win, draft one card into your deck.
"use strict";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

// Deterministic RNG (mulberry32) so ?seed= and the screenshot states are stable.
function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = makeRng(Number(params.get("seed")) || (Date.now() % 2147483647));
const rand = () => rng();
const randInt = (n) => Math.floor(rand() * n);
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let uidSeq = 1;
const inst = (id) => ({ uid: uidSeq++, id });
const def = (card) => CARD_BY_ID[card.id];

const G = {
  screen: "title",
  stage: 0,
  round: 1,
  turn: "player",
  busy: false,
  over: false,
  chain: 0,
  lastEl: null,
  kindleUsed: false,
  kindleMode: false,
  score: 0,
  runDeck: [...STARTING_DECK],
  stageStartHp: 34,
  stats: { damage: 0, bestChain: 0, cards: 0, turns: 0 },
  log: [],
  player: null,
  foe: null,
};

function newCombatant(hp, deckIds) {
  return {
    hp, maxHp: hp, shield: 0, smolder: 0,
    deck: shuffle(deckIds.map(inst)), hand: [], discard: [],
    ember: 0, emberMax: 3,
  };
}

function logMsg(text) {
  G.log.push(text);
  if (G.log.length > 4) G.log.shift();
  $("log").innerHTML = G.log.map((l) => `<div>${l}</div>`).join("");
}

function drawCards(who, n, silent) {
  for (let i = 0; i < n; i++) {
    if (who.deck.length === 0) {
      if (who.discard.length === 0) return;
      who.deck = shuffle(who.discard.splice(0));
      if (!silent) logMsg("The spent pile is reshuffled into the deck.");
    }
    const card = who.deck.pop();
    if (who.hand.length >= 8) {
      who.discard.push(card);
      if (!silent) logMsg(`Hand full — ${def(card).name} is spent.`);
    } else {
      who.hand.push(card);
      if (who === G.player && !silent) Sound.deal();
    }
  }
}

// ---------- card & portrait art (inline SVG, drawn for this game) ----------
const GLYPHS = {
  flame: '<path d="M50 8 C58 30 78 40 78 62 a28 28 0 1 1 -56 0 C22 44 38 34 42 18 C46 28 52 32 56 34 C52 24 50 16 50 8Z" fill="rgba(255,220,150,.92)"/>',
  tide: '<path d="M50 6 C62 30 80 46 80 66 a30 28 0 1 1 -60 0 C20 46 38 30 50 6Z" fill="rgba(210,242,255,.92)"/><path d="M28 72 q11 -9 22 0 q11 9 22 0" stroke="rgba(8,58,94,.65)" stroke-width="5" fill="none" stroke-linecap="round"/>',
  stone: '<path d="M8 84 L38 30 L54 56 L66 38 L94 84Z" fill="rgba(255,240,205,.92)"/><path d="M38 30 L48 48 L40 52 L32 42Z" fill="rgba(74,58,32,.55)"/>',
  thorn: '<path d="M50 92 C50 60 50 34 50 12" stroke="rgba(230,255,230,.9)" stroke-width="6" stroke-linecap="round"/><path d="M50 44 C32 44 20 32 18 14 C36 16 48 26 50 44Z" fill="rgba(220,255,220,.92)"/><path d="M50 62 C68 62 80 50 82 32 C64 34 52 44 50 62Z" fill="rgba(190,245,195,.9)"/>',
  star: '<path d="M50 4 L60 38 L96 38 L67 59 L78 94 L50 72 L22 94 L33 59 L4 38 L40 38Z" fill="rgba(255,240,200,.95)"/>',
};

function cardArt(el) {
  const rings = [26, 44, 62].map((r) =>
    `<circle cx="50" cy="46" r="${r}" fill="none" stroke="rgba(255,255,255,.20)" stroke-width="1.6"/>`).join("");
  const sparks = Array.from({ length: 9 }, (_, i) => {
    const x = (i * 37) % 96 + 2, y = (i * 53) % 78 + 4;
    return `<circle cx="${x}" cy="${y}" r="${1.4 + (i % 3)}" fill="rgba(255,255,255,.5)"/>`;
  }).join("");
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">${rings}${sparks}` +
    `<g transform="translate(17,9) scale(0.66)">${GLYPHS[el]}</g></svg>`;
}

function cardEl(cardDef, extraClass) {
  const el = document.createElement("div");
  el.className = `card el-${cardDef.el}${cardDef.rarity === "rare" ? " rarity-rare" : ""} ${extraClass || ""}`;
  el.innerHTML =
    `<div class="art">${cardArt(cardDef.el)}</div><div class="shade"></div>` +
    `<div class="cost">${cardDef.cost}</div>` +
    `<div class="el-badge">${ELEMENTS[cardDef.el].name.toUpperCase()}</div>` +
    `<div class="cname">${cardDef.name}</div>` +
    `<div class="ctext">${cardText(cardDef)}</div>` +
    (cardDef.rarity === "rare" ? `<div class="gem">&#9670;</div>` : "");
  return el;
}

function portraitSvg(warden, stageIdx) {
  const horns = stageIdx >= 2
    ? `<path d="M18 34 C6 22 6 8 14 2 C20 12 26 18 34 22Z" fill="${warden.hue}"/>
       <path d="M82 34 C94 22 94 8 86 2 C80 12 74 18 66 22Z" fill="${warden.hue}"/>` : "";
  const crown = stageIdx === 4
    ? `<path d="M30 20 L38 4 L50 16 L62 4 L70 20Z" fill="#ffd94d"/>` : "";
  return `<svg viewBox="0 0 100 100">
    <rect width="100" height="100" fill="#141f2a"/>
    <circle cx="50" cy="46" r="40" fill="none" stroke="${warden.hue}" stroke-width="2" opacity=".55"/>
    <circle cx="50" cy="46" r="31" fill="none" stroke="${warden.hue}" stroke-width="1.4" opacity=".35"/>
    ${horns}${crown}
    <path d="M50 14 C68 14 76 30 74 50 C72 70 62 86 50 90 C38 86 28 70 26 50 C24 30 32 14 50 14Z" fill="#e8dcc2"/>
    <path d="M50 14 C68 14 76 30 74 50 C72 70 62 86 50 90Z" fill="#cdbb96"/>
    <ellipse cx="39" cy="46" rx="5.5" ry="7" fill="#1a1410"/>
    <ellipse cx="61" cy="46" rx="5.5" ry="7" fill="#1a1410"/>
    <circle cx="39" cy="46" r="2.2" fill="${warden.hue}"/>
    <circle cx="61" cy="46" r="2.2" fill="${warden.hue}"/>
    <path d="M40 72 Q50 66 60 72" stroke="#1a1410" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M50 20 L54 30 L50 38 L46 30Z" fill="${warden.hue}"/>
  </svg>`;
}

// ---------- effects: particles, floating numbers, banners ----------
const fx = $("fx").getContext("2d");
let particles = [];
let fxRunning = false;
function burst(x, y, color, n = 26, speed = 4.2) {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, v = (0.3 + rand()) * speed;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.4,
      life: 1, decay: 0.014 + rand() * 0.02, size: 2 + rand() * 3.4, color, grav: 0.09 });
  }
  runFx();
}
function confetti() {
  const colors = ["#ff8a3c", "#3fb6dd", "#dfba6e", "#63c873", "#b98aff", "#ffd94d"];
  for (let i = 0; i < 190; i++) {
    particles.push({ x: rand() * 1280, y: -20 - rand() * 260, vx: (rand() - 0.5) * 1.6,
      vy: 1.6 + rand() * 2.4, life: 1, decay: 0.0035 + rand() * 0.003,
      size: 3 + rand() * 4, color: colors[randInt(colors.length)], grav: 0.012 });
  }
  runFx();
}
function runFx() {
  if (fxRunning) return;
  fxRunning = true;
  const step = () => {
    fx.clearRect(0, 0, 1280, 720);
    particles = particles.filter((p) => p.life > 0 && p.y < 760);
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.life -= p.decay;
      fx.globalAlpha = Math.max(0, Math.min(1, p.life));
      fx.fillStyle = p.color;
      fx.beginPath(); fx.arc(p.x, p.y, p.size, 0, Math.PI * 2); fx.fill();
    }
    fx.globalAlpha = 1;
    if (particles.length) requestAnimationFrame(step);
    else { fxRunning = false; fx.clearRect(0, 0, 1280, 720); }
  };
  requestAnimationFrame(step);
}

function floater(text, x, y, cls) {
  const el = document.createElement("div");
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  $("floaters").appendChild(el);
  setTimeout(() => el.remove(), 1200);
}

let bannerTimer = null;
function banner(text, ms = 1250) {
  const b = $("banner");
  b.textContent = text;
  b.classList.remove("hidden", "pop");
  void b.offsetWidth; // restart the pop animation
  b.classList.add("pop");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.add("hidden"), ms);
}

// ---------- rendering ----------
function statusChips(who) {
  const chips = [];
  if (who.shield > 0) chips.push(`<span class="chip shield">&#128737; Shield ${who.shield}</span>`);
  if (who.smolder > 0) chips.push(`<span class="chip smolder">&#128293; Smolder ${who.smolder}</span>`);
  return chips.join("");
}

function renderFoe() {
  const w = WARDENS[G.stage], f = G.foe;
  $("foe-name").textContent = w.name;
  $("foe-title").textContent = w.title;
  $("stage-pips").textContent = WARDENS.map((_, i) => (i < G.stage ? "◆" : i === G.stage ? "◆" : "◇")).join("");
  $("stage-pips").title = `Warden ${G.stage + 1} of ${WARDENS.length}`;
  $("foe-hp-fill").style.width = `${Math.max(0, (f.hp / f.maxHp) * 100)}%`;
  $("foe-hp-text").textContent = `${Math.max(0, f.hp)} / ${f.maxHp}`;
  $("foe-status").innerHTML = statusChips(f);
  $("foe-deck-count").textContent = f.deck.length;
  $("foe-hand").innerHTML = f.hand.map(() => `<div class="mini-back"></div>`).join("");
}

function renderPlayer() {
  const p = G.player;
  $("player-hp-fill").style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
  $("player-hp-text").textContent = `${Math.max(0, p.hp)} / ${p.maxHp}`;
  $("player-status").innerHTML = statusChips(p);
  $("player-deck-count").textContent = p.deck.length;
  $("player-discard-count").textContent = p.discard.length;
  $("score-label").textContent = `Score ${G.score}`;
  const orbs = [];
  const total = Math.max(p.emberMax, p.ember);
  for (let i = 0; i < total; i++) orbs.push(`<div class="ember${i < p.ember ? "" : " spent"}"></div>`);
  orbs.push(`<span class="ember-num">${p.ember} ember</span>`);
  $("ember-row").innerHTML = orbs.join("");
  $("btn-end").disabled = G.busy || G.over || G.turn !== "player";
  $("btn-kindle").disabled = G.busy || G.over || G.turn !== "player" || G.kindleUsed;
  $("btn-kindle").textContent = G.kindleUsed ? "Kindled" : "Kindle (K)";
}

function nextWeaveEl() {
  if (!G.lastEl || G.lastEl === "star") return null;
  return ELEMENTS[G.lastEl].next;
}

function renderHand(dealtFrom) {
  const hand = $("hand");
  hand.innerHTML = "";
  hand.classList.toggle("kindle-mode", G.kindleMode);
  const cards = G.player.hand;
  const next = nextWeaveEl();
  cards.forEach((card, i) => {
    const d = def(card);
    const el = cardEl(d);
    const mid = (cards.length - 1) / 2;
    const rot = (i - mid) * 4.2;
    const lift = Math.abs(i - mid) * 7;
    el.style.margin = `0 ${cards.length > 6 ? -26 : -13}px`;
    el.style.transform = `rotate(${rot}deg) translateY(${lift}px)`;
    el.style.zIndex = String(10 + i);
    const playable = G.turn === "player" && !G.busy && !G.over && d.cost <= G.player.ember;
    el.classList.add(playable || G.kindleMode ? "playable" : "unplayable");
    if (next && (d.el === next || d.el === "star") && playable) el.classList.add("weave-next");
    if (dealtFrom !== undefined && i >= dealtFrom) {
      el.classList.add("dealt");
      el.style.animationDelay = `${(i - dealtFrom) * 0.09}s`;
    }
    el.title = `${d.name} — ${ELEMENTS[d.el].name}, cost ${d.cost} (key ${i + 1})`;
    el.addEventListener("mouseenter", () => {
      el.style.transform = `rotate(0deg) translateY(-34px) scale(1.14)`;
    });
    el.addEventListener("mouseleave", () => {
      el.style.transform = `rotate(${rot}deg) translateY(${lift}px)`;
    });
    el.addEventListener("click", () => onHandCard(card));
    hand.appendChild(el);
  });
}

function renderChain() {
  const next = nextWeaveEl();
  $("chain-ring").innerHTML = CYCLE.map((el) =>
    `<div class="dot${el === next ? " on" : ""}" style="background:${ELEMENTS[el].color}" title="${ELEMENTS[el].name}">${ELEMENTS[el].name[0]}</div>`).join("");
  const count = $("chain-count");
  count.textContent = `×${G.chain}`;
  count.classList.toggle("hot", G.chain >= 3);
  $("chain-next").innerHTML = G.chain === 0
    ? "Play any card to start the weave."
    : next
      ? `Next: <b style="color:${ELEMENTS[next].color}">${ELEMENTS[next].name}</b> (or Star)<br>for +${G.chain + 1} power.`
      : "The weave is open — any element continues it.";
}

function renderHint() {
  const hint = $("hint-bar");
  if (G.over) { hint.textContent = ""; return; }
  if (G.turn === "foe") { hint.textContent = `${WARDENS[G.stage].name} is weaving…`; return; }
  if (G.kindleMode) { hint.textContent = "Kindle: click a card to burn it for +1 ember."; return; }
  const next = nextWeaveEl();
  const anyPlayable = G.player.hand.some((c) => def(c).cost <= G.player.ember);
  if (!anyPlayable) {
    hint.textContent = G.kindleUsed
      ? "Nothing affordable — end your turn."
      : "Nothing affordable — Kindle a card (K) or end your turn.";
  } else if (G.chain > 0 && next) {
    hint.textContent = `Weave ×${G.chain}! A ${ELEMENTS[next].name} card next gains +${G.chain + 1} power.`;
  } else if (G.round === 1 && G.stats.cards === 0) {
    hint.textContent = "Click a card to play it. Chain elements in cycle order: Flame → Tide → Stone → Thorn.";
  } else {
    hint.textContent = "Your move — weave elements in cycle order to grow the chain.";
  }
}

function renderAll(dealtFrom) {
  renderFoe();
  renderPlayer();
  renderHand(dealtFrom);
  renderChain();
  renderHint();
}

// ---------- combat resolution ----------
const foePoint = () => ({ x: 640, y: 96 });
const playerPoint = () => ({ x: 300, y: 560 });

function dealDamage(target, amount, { pierce = false, quiet = false } = {}) {
  if (amount <= 0) return 0;
  let remaining = amount;
  if (!pierce && target.shield > 0) {
    const absorbed = Math.min(target.shield, remaining);
    target.shield -= absorbed;
    remaining -= absorbed;
    if (!quiet && absorbed > 0) {
      const pt = target === G.foe ? foePoint() : playerPoint();
      floater(`-${absorbed} shield`, pt.x + 90, pt.y + 26, "shield");
      Sound.shield();
    }
  }
  target.hp -= remaining;
  if (!quiet && remaining > 0) {
    const pt = target === G.foe ? foePoint() : playerPoint();
    floater(`-${remaining}`, pt.x, pt.y, "dmg");
    burst(pt.x, pt.y + 10, target === G.foe ? "#ff8a3c" : "#ff5a4d", remaining >= 10 ? 40 : 22);
    Sound.hit(remaining >= 10);
    if (target === G.foe) {
      const portrait = $("foe-portrait");
      portrait.classList.remove("hit"); void portrait.offsetWidth; portrait.classList.add("hit");
    }
  }
  return remaining;
}

function heal(who, amount) {
  if (amount <= 0) return;
  const healed = Math.min(amount, who.maxHp - who.hp);
  who.hp += healed;
  if (healed > 0) {
    const pt = who === G.foe ? foePoint() : playerPoint();
    floater(`+${healed}`, pt.x - 90, pt.y + 10, "heal");
    burst(pt.x - 60, pt.y + 20, "#7ee08f", 16, 2.6);
    Sound.heal();
  }
}

function gainShield(who, amount) {
  if (amount <= 0) return;
  who.shield = Math.min(30, who.shield + amount);
  const pt = who === G.foe ? foePoint() : playerPoint();
  floater(`+${amount} shield`, pt.x + 96, pt.y + 52, "shield");
  Sound.shield();
}

// Does this element continue the current weave?
function weaves(el) {
  if (G.chain === 0 || !G.lastEl) return false;
  if (el === "star" || G.lastEl === "star") return true;
  return ELEMENTS[G.lastEl].next === el;
}

// Play one card for `who` ("player" | "foe"). Resolves immediately; the caller
// paces the animation. Returns false if the card cannot be played.
function playCard(who, card) {
  const me = who === "player" ? G.player : G.foe;
  const them = who === "player" ? G.foe : G.player;
  const d = def(card);
  if (d.cost > me.ember) return false;
  const idx = me.hand.indexOf(card);
  if (idx === -1) return false;
  me.hand.splice(idx, 1);
  me.ember -= d.cost;
  me.discard.push(card);

  // The weave: continuing the cycle grows the chain and empowers this card.
  const chained = weaves(d.el);
  if (chained) G.chain += 1;
  else if (G.chain > 0 && d.el !== "star") G.chain = 0;
  else if (G.chain === 0) G.chain = 0;
  if (d.el !== "star") G.lastEl = d.el;
  const bonus = chained ? G.chain : 0;
  if (who === "player") {
    G.stats.cards += 1;
    G.stats.bestChain = Math.max(G.stats.bestChain, G.chain);
    if (chained) { G.score += 25 * G.chain; Sound.chain(G.chain); }
  }

  // Show the card on the table (keep the last four).
  const zone = $("played-zone");
  zone.appendChild(cardEl(d));
  while (zone.children.length > 4) zone.removeChild(zone.firstChild);
  Sound.play();
  logMsg(`${who === "player" ? "You play" : `${WARDENS[G.stage].name} plays`} <b>${d.name}</b>${chained ? ` — weave ×${G.chain}!` : ""}`);

  const power = d.power + bonus;
  if (d.kind === "attack") {
    const dealt = dealDamage(them, power, { pierce: d.pierce });
    if (who === "player") { G.stats.damage += dealt; G.score += dealt * 10; }
    if (d.drain) heal(me, Math.floor(dealt / 2));
  }
  if (d.kind === "guard") gainShield(me, power);
  if (d.kind === "heal") heal(me, power);
  if (d.smolder) {
    them.smolder += d.smolder + (d.kind === "hex" ? bonus : 0);
    const pt = them === G.foe ? foePoint() : playerPoint();
    floater(`Smolder ${them.smolder}`, pt.x + 40, pt.y - 34, "info");
    Sound.smolder();
  }
  if (d.shield) gainShield(me, d.shield + bonus);
  if (d.heal && d.kind !== "heal") heal(me, d.heal + bonus);
  if (d.draw) drawCards(me, d.draw);
  if (d.ember) me.ember += d.ember;

  // Chain milestones.
  if (chained && G.chain === 3) {
    logMsg("Weave ×3 — draw a card!");
    drawCards(me, 1);
    if (who === "player") floater("Draw!", 640, 300, "info");
  }
  if (chained && G.chain === 4) {
    me.ember += 1;
    logMsg("Weave ×4 — +1 ember!");
  }
  if (chained && G.chain >= 5) {
    banner("GRAND WEAVE!");
    Sound.grandWeave();
    burst(640, 280, "#ffd94d", 70, 6);
    const dealt = dealDamage(them, 4, { pierce: true });
    if (who === "player") { G.stats.damage += dealt; G.score += 150; }
    logMsg("Grand Weave bursts for 4!");
  }

  renderAll();
  checkEnd();
  return true;
}

function onHandCard(card) {
  if (G.busy || G.over || G.turn !== "player") return;
  Sound.unlock();
  if (G.kindleMode) {
    const idx = G.player.hand.indexOf(card);
    if (idx === -1) return;
    G.player.hand.splice(idx, 1);
    G.player.discard.push(card);
    G.player.ember += 1;
    G.kindleUsed = true;
    G.kindleMode = false;
    logMsg(`You kindle <b>${def(card).name}</b> for +1 ember.`);
    burst(300, 600, "#ff9a3c", 18, 3);
    Sound.smolder();
    renderAll();
    return;
  }
  if (def(card).cost > G.player.ember) {
    Sound.denied();
    floater("Not enough ember", 640, 430, "info");
    return;
  }
  playCard("player", card);
}

// ---------- turn flow ----------
function beginTurn(who) {
  const me = who === "player" ? G.player : G.foe;
  const cap = who === "player" ? 8 : WARDENS[G.stage].emberCap;
  me.shield = Math.floor(me.shield / 2); // shield fades between turns
  me.emberMax = Math.min(cap, 2 + G.round);
  me.ember = me.emberMax;
  G.chain = 0;
  G.lastEl = null;
  $("played-zone").innerHTML = "";
  if (me.smolder > 0) {
    const burn = me.smolder;
    me.smolder -= 1;
    logMsg(`${who === "player" ? "You" : WARDENS[G.stage].name} smolder for ${burn}.`);
    dealDamage(me, burn, { pierce: true });
    Sound.smolder();
  }
}

async function startPlayerTurn(first) {
  G.turn = "player";
  G.kindleUsed = false;
  G.kindleMode = false;
  beginTurn("player");
  if (checkEnd()) return;
  const before = G.player.hand.length;
  if (!first) drawCards(G.player, 2);
  G.stats.turns += 1;
  Sound.turn();
  renderAll(before);
}

async function endPlayerTurn() {
  if (G.busy || G.over || G.turn !== "player") return;
  G.busy = true;
  G.kindleMode = false;
  renderAll();
  await wait(420);
  G.turn = "foe";
  beginTurn("foe");
  renderAll();
  if (checkEnd()) { G.busy = false; return; }
  drawCards(G.foe, 2);
  renderAll();
  await wait(650);
  await foePlay();
  if (G.over) { G.busy = false; return; }
  G.round += 1;
  G.busy = false;
  await startPlayerTurn(false);
}

// The Warden's brain: greedy value with weave awareness and a little spite.
function foeCardValue(card) {
  const d = def(card), f = G.foe, p = G.player;
  let v = 0;
  if (d.kind === "attack") {
    v += d.power * 1.15 + (d.pierce && p.shield > 0 ? 4 : 0);
    if (d.power >= p.hp + (d.pierce ? 0 : p.shield)) v += 100; // lethal
  }
  if (d.kind === "guard") v += d.power * (f.shield > 8 ? 0.35 : 0.8);
  if (d.kind === "heal") v += f.hp < f.maxHp * 0.62 ? d.power * 1.05 : d.power * 0.15;
  if (d.smolder) v += d.smolder * 1.5;
  if (d.shield) v += d.shield * 0.7;
  if (d.heal && d.kind !== "heal") v += d.heal * 0.7;
  if (d.draw) v += d.draw * 2.6;
  if (d.ember) v += d.ember * 2.2;
  if (d.drain) v += 3;
  if (weaves(d.el)) v += 5 + G.chain * 1.6;
  v -= d.cost * 0.55;
  v += rand() * 1.6; // a human wobble, so no two duels play alike
  return v;
}

async function foePlay() {
  for (let plays = 0; plays < 7; plays++) {
    if (G.over) return;
    const affordable = G.foe.hand.filter((c) => def(c).cost <= G.foe.ember);
    if (!affordable.length) break;
    affordable.sort((a, b) => foeCardValue(b) - foeCardValue(a));
    const best = affordable[0];
    if (foeCardValue(best) < 1.2 && plays > 0) break;
    playCard("foe", best);
    await wait(880);
  }
}

// ---------- run / stage flow ----------
function startRun() {
  G.runDeck = [...STARTING_DECK];
  G.score = 0;
  G.stats = { damage: 0, bestChain: 0, cards: 0, turns: 0 };
  startStage(0, 34);
}

function startStage(stageIdx, playerHp) {
  G.stage = stageIdx;
  G.round = 1;
  G.over = false;
  G.busy = false;
  G.chain = 0;
  G.lastEl = null;
  G.log = [];
  G.stageStartHp = playerHp;
  G.player = newCombatant(34, G.runDeck);
  G.player.hp = playerHp;
  G.foe = newCombatant(WARDENS[stageIdx].hp, WARDENS[stageIdx].deck);
  drawCards(G.player, 5, true);
  drawCards(G.foe, 5, true);
  $("foe-portrait").innerHTML = portraitSvg(WARDENS[stageIdx], stageIdx);
  $("played-zone").innerHTML = "";
  showScreen("battle");
  hideOverlay();
  logMsg(`<b>${WARDENS[stageIdx].name}</b>, ${WARDENS[stageIdx].title}, takes the table.`);
  banner(stageIdx === 4 ? "THE FINAL DUEL" : `WARDEN ${stageIdx + 1}`, 1100);
  startPlayerTurn(true);
  renderAll(0);
}

function checkEnd() {
  if (G.over) return true;
  if (G.foe.hp <= 0) {
    G.over = true;
    G.score += 500 + G.player.hp * 15;
    setTimeout(onStageWon, 950);
    renderAll();
    return true;
  }
  if (G.player.hp <= 0) {
    G.over = true;
    setTimeout(onDefeat, 950);
    renderAll();
    return true;
  }
  return false;
}

function statsHtml() {
  return `<div class="stats">
    <div class="stat"><b>${G.score}</b><span>Score</span></div>
    <div class="stat"><b>${G.stats.damage}</b><span>Damage dealt</span></div>
    <div class="stat"><b>×${G.stats.bestChain}</b><span>Best weave</span></div>
    <div class="stat"><b>${G.stats.turns}</b><span>Turns</span></div>
  </div>`;
}

function onStageWon() {
  Sound.victory();
  confetti();
  const last = G.stage === WARDENS.length - 1;
  if (last) {
    showOverlay(`
      <h2>THE COURT IS YOURS</h2>
      <p>The Ashen Sovereign bows. Five Wardens, one unbroken weave —
      the ember crown passes to you.</p>
      ${statsHtml()}
      <div class="row"><button class="btn btn-primary" id="ov-again">Weave Again</button>
      <button class="btn" id="ov-title">Title Screen</button></div>`);
    $("ov-again").onclick = () => { Sound.unlock(); startRun(); };
    $("ov-title").onclick = () => { hideOverlay(); showScreen("title"); };
    return;
  }
  // Draft a reward card, mend a little, then face the next Warden.
  const pool = shuffle([...REWARD_POOL]);
  const choices = [...new Set(pool)].slice(0, 3).map((id) => CARD_BY_ID[id]);
  showOverlay(`
    <h2>WARDEN FELLED</h2>
    <p>${WARDENS[G.stage].name} yields the table. You mend <b>10 life</b>.
    Choose one card to weave into your deck:</p>
    <div class="reward-row" id="reward-row"></div>
    <div class="row"><button class="btn" id="ov-skip">Take none — mend 6 more</button></div>`);
  const row = $("reward-row");
  choices.forEach((d) => {
    const el = cardEl(d);
    el.onclick = () => {
      G.runDeck.push(d.id);
      logMsg(`<b>${d.name}</b> joins your deck.`);
      nextStage(10);
    };
    row.appendChild(el);
  });
  $("ov-skip").onclick = () => nextStage(16);
}

function nextStage(mend) {
  const hp = Math.min(34, G.player.hp + mend);
  startStage(G.stage + 1, hp);
}

function onDefeat() {
  Sound.defeat();
  showOverlay(`
    <h2 class="lose">THE EMBER DIES</h2>
    <p>${WARDENS[G.stage].name} keeps the table… this time.
    Your deck remembers every card you drafted.</p>
    ${statsHtml()}
    <div class="row"><button class="btn btn-primary" id="ov-retry">Retry this Warden</button>
    <button class="btn" id="ov-newrun">New Run</button>
    <button class="btn" id="ov-title">Title</button></div>`);
  $("ov-retry").onclick = () => startStage(G.stage, Math.max(G.stageStartHp, 24));
  $("ov-newrun").onclick = () => startRun();
  $("ov-title").onclick = () => { hideOverlay(); showScreen("title"); };
}

// ---------- overlays & screens ----------
function showOverlay(html) {
  $("overlay-card").innerHTML = html;
  $("overlay").classList.remove("hidden");
}
function hideOverlay() { $("overlay").classList.add("hidden"); }
function showScreen(name) {
  G.screen = name;
  $("title-screen").classList.toggle("hidden", name !== "title");
  $("battle-screen").classList.toggle("hidden", name !== "battle");
}

function showHelp() {
  showOverlay(`
    <h2 style="font-size:40px">HOW TO WEAVE</h2>
    <ul class="help-grid">
      <li><b>Goal.</b> Reduce each Warden's life to zero. Beat all five to take the court.
      After every win you draft one card into your deck and mend 10 life.</li>
      <li><b>Ember.</b> Cards cost ember (the orange orb). Your ember refills and grows
      by one each round, up to 8. You draw 2 cards a turn; a hand holds at most 8.</li>
      <li><b>The Weave.</b> Play elements in cycle order —
      <span class="el-flame-t">Flame</span> → <span class="el-tide-t">Tide</span> →
      <span class="el-stone-t">Stone</span> → <span class="el-thorn-t">Thorn</span> →
      <span class="el-flame-t">Flame</span>… (<span class="el-star-t">Star</span> is wild).
      Each link adds its chain length to the card's main number: a Flame Lash woven
      at ×2 deals 9 instead of 7. At <b>×3</b> you draw, at <b>×4</b> you gain ember,
      at <b>×5</b> a Grand Weave bursts for 4. Playing out of order breaks the chain,
      so the order you play your hand <i>is</i> the puzzle.</li>
      <li><b>Shield &amp; Smolder.</b> Shield absorbs damage, then halves at the start of
      its owner's turn — time it for the big hit. Smolder burns its owner at turn
      start, then fades by one.</li>
      <li><b>Kindle (K).</b> Once a turn, burn a card from your hand for +1 ember —
      perfect for a card that would break your weave.</li>
      <li><b>Keys.</b> 1–8 play a card, K kindle, Enter end turn, H help, M mute.</li>
    </ul>
    <div class="row"><button class="btn btn-primary" id="ov-close">Back to the Duel</button></div>`);
  $("ov-close").onclick = hideOverlay;
}

// ---------- title screen ----------
function buildTitle() {
  const fanIds = ["ashen-phoenix", "tidal-serpent", "starfall", "elder-treant", "obsidian-titan"];
  const fan = $("title-fan");
  fan.innerHTML = "";
  fanIds.forEach((id, i) => {
    const el = cardEl(CARD_BY_ID[id]);
    const mid = (fanIds.length - 1) / 2;
    el.style.transform = `translateX(${(i - mid) * 112}px) rotate(${(i - mid) * 9}deg) translateY(${Math.abs(i - mid) * 13}px) scale(0.84)`;
    el.style.zIndex = String(10 - Math.abs(i - mid));
    fan.appendChild(el);
  });
  $("title-ladder").innerHTML = WARDENS.map((w, i) =>
    `<div class="rung"><b>${i + 1}. ${w.name}</b>${w.title}<br><span class="hp">${w.hp} life</span></div>`).join("");
}

// ---------- input ----------
function bindInput() {
  $("btn-start").onclick = () => { Sound.unlock(); startRun(); };
  $("btn-how").onclick = () => { Sound.unlock(); showHelp(); };
  $("btn-help").onclick = showHelp;
  $("btn-end").onclick = endPlayerTurn;
  $("btn-quit").onclick = () => { hideOverlay(); showScreen("title"); };
  $("btn-kindle").onclick = toggleKindle;
  const soundBtns = [$("btn-sound"), $("btn-sound-title")];
  const syncSound = () => soundBtns.forEach((b) => { if (b) b.textContent = Sound.muted ? "Sound: Off" : "Sound: On"; });
  soundBtns.forEach((b) => { if (b) b.onclick = () => { Sound.toggle(); syncSound(); }; });
  syncSound();
  document.addEventListener("keydown", (e) => {
    if (!$("overlay").classList.contains("hidden")) {
      if (e.key === "Escape") hideOverlay();
      return;
    }
    if (G.screen === "title") {
      if (e.key === "Enter" || e.key === " ") { Sound.unlock(); startRun(); }
      return;
    }
    const n = Number(e.key);
    if (n >= 1 && n <= 8 && G.player.hand[n - 1]) onHandCard(G.player.hand[n - 1]);
    else if (e.key === "Enter") endPlayerTurn();
    else if (e.key.toLowerCase() === "k") toggleKindle();
    else if (e.key.toLowerCase() === "h") showHelp();
    else if (e.key.toLowerCase() === "m") { Sound.toggle(); syncSound(); }
  });
  document.addEventListener("pointerdown", () => Sound.unlock(), { once: true });
}

function toggleKindle() {
  if (G.busy || G.over || G.turn !== "player" || G.kindleUsed) return;
  G.kindleMode = !G.kindleMode;
  renderAll();
}

// Scale the fixed 1280x720 stage to fit any desktop window.
function fitStage() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  $("stage").style.transform = `scale(${s})`;
}
addEventListener("resize", fitStage);

// ---------- screenshot states (?shot=title|battle|chain|victory) ----------
// These stage real game states through the normal render path so the entry's
// screenshots are honest renders. Without the parameter the game opens on the
// title screen as usual.
function stageScene({ stage, playerHp, playerShield, foeHp, foeSmolder, round, ember,
                      hand, foeHandCount, chain, lastEl, played, log }) {
  startStage(stage, playerHp);
  G.round = round;
  G.player.hp = playerHp;
  G.player.shield = playerShield;
  G.player.emberMax = Math.min(8, 2 + round);
  G.player.ember = ember;
  G.player.hand = hand.map(inst);
  G.foe.hp = foeHp;
  G.foe.smolder = foeSmolder;
  G.foe.hand = Array.from({ length: foeHandCount }, () => inst("cinder-jab"));
  G.chain = chain;
  G.lastEl = lastEl;
  G.log = [];
  log.forEach(logMsg);
  const zone = $("played-zone");
  zone.innerHTML = "";
  played.forEach((id) => zone.appendChild(cardEl(CARD_BY_ID[id])));
  $("banner").classList.add("hidden");
  renderAll();
}

function setupShot(kind) {
  if (kind === "battle") {
    stageScene({
      stage: 1, playerHp: 26, playerShield: 6, foeHp: 21, foeSmolder: 3,
      round: 4, ember: 5, foeHandCount: 4, chain: 2, lastEl: "flame",
      hand: ["undertow", "quake-slam", "verdant-bloom", "cinder-jab", "starfall", "waveguard"],
      played: ["thorn-dart", "flame-lash"],
      log: ["Mira plays <b>Undertow</b> — weave ×2!", "You play <b>Thorn Dart</b>.",
            "You play <b>Flame Lash</b> — weave ×2!"],
    });
  } else if (kind === "chain") {
    stageScene({
      stage: 3, playerHp: 19, playerShield: 4, foeHp: 17, foeSmolder: 5,
      round: 6, ember: 6, foeHandCount: 3, chain: 5, lastEl: "stone",
      hand: ["elder-treant", "cinder-jab", "mending-rain", "lucky-comet"],
      played: ["flame-lash", "undertow", "quake-slam", "starfall"],
      log: ["You play <b>Quake Slam</b> — weave ×3!", "Weave ×3 — draw a card!",
            "You play <b>Starfall</b> — weave ×5!", "Grand Weave bursts for 4!"],
    });
    banner("GRAND WEAVE!", 60000);
    floater("-16", 640, 96, "dmg");
    floater("Smolder 5", 700, 62, "info");
    burst(640, 280, "#ffd94d", 80, 6);
    burst(640, 110, "#ff8a3c", 44, 5);
  } else if (kind === "victory") {
    stageScene({
      stage: 4, playerHp: 23, playerShield: 8, foeHp: 0, foeSmolder: 2,
      round: 9, ember: 4, foeHandCount: 2, chain: 5, lastEl: "thorn",
      hand: ["ashen-phoenix", "waveguard", "lucky-comet"],
      played: ["pyre-herald", "tidal-serpent", "obsidian-titan", "elder-treant"],
      log: ["You play <b>Elder Treant</b> — weave ×5!", "Grand Weave bursts for 4!"],
    });
    G.over = true;
    G.score = 4285;
    G.stats = { damage: 214, bestChain: 6, cards: 47, turns: 31 };
    onStageWon();
  }
}

// ---------- boot ----------
buildTitle();
bindInput();
fitStage();
const shot = params.get("shot");
if (shot && shot !== "title") setupShot(shot);
else showScreen("title");
