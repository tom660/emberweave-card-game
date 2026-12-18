// EMBERWEAVE data: elements, cards and the five Wardens of the Ashen Court.
// Everything here is original: names, numbers and flavour were written for this game.
"use strict";

// The weave cycle: playing the next element in this ring continues your chain.
const ELEMENTS = {
  flame: { name: "Flame", next: "tide",  color: "#ff8a3c", dark: "#7e1d08" },
  tide:  { name: "Tide",  next: "stone", color: "#3fb6dd", dark: "#083a5e" },
  stone: { name: "Stone", next: "thorn", color: "#dfba6e", dark: "#4a3a20" },
  thorn: { name: "Thorn", next: "flame", color: "#63c873", dark: "#14401f" },
  star:  { name: "Star",  next: null,    color: "#b98aff", dark: "#2c1454" }, // wild: always weaves
};
const CYCLE = ["flame", "tide", "stone", "thorn"];

// Card fields: cost (ember), kind, power (main number), plus optional riders:
//   smolder: burn stacks applied to the foe   pierce: ignores shield
//   drain: heal for half the damage dealt     draw / ember: resources gained
//   shield / heal: secondary numbers          rarity: common | rare
const CARDS = [
  // ---- Flame: raw damage and smolder ----
  { id: "cinder-jab",    name: "Cinder Jab",    el: "flame", cost: 1, kind: "attack", power: 4 },
  { id: "flame-lash",    name: "Flame Lash",    el: "flame", cost: 2, kind: "attack", power: 7, smolder: 2 },
  { id: "pyre-herald",   name: "Pyre Herald",   el: "flame", cost: 3, kind: "attack", power: 9, smolder: 3 },
  { id: "ashen-phoenix", name: "Ashen Phoenix", el: "flame", cost: 5, kind: "attack", power: 14, smolder: 4, rarity: "rare" },
  { id: "kindled-heart", name: "Kindled Heart", el: "flame", cost: 0, kind: "surge",  power: 0, ember: 1 },
  { id: "ember-rain",    name: "Ember Rain",    el: "flame", cost: 3, kind: "attack", power: 6, smolder: 5 },
  // ---- Tide: flow, draw and mending ----
  { id: "riptide-cut",   name: "Riptide Cut",   el: "tide", cost: 1, kind: "attack", power: 4 },
  { id: "waveguard",     name: "Waveguard",     el: "tide", cost: 1, kind: "guard",  power: 6 },
  { id: "mending-rain",  name: "Mending Rain",  el: "tide", cost: 2, kind: "heal",   power: 7 },
  { id: "deep-current",  name: "Deep Current",  el: "tide", cost: 1, kind: "surge",  power: 0, draw: 2 },
  { id: "tidal-serpent", name: "Tidal Serpent", el: "tide", cost: 4, kind: "attack", power: 11, drain: true, rarity: "rare" },
  { id: "undertow",      name: "Undertow",      el: "tide", cost: 2, kind: "attack", power: 5, draw: 1 },
  // ---- Stone: shield and piercing weight ----
  { id: "pebble-toss",   name: "Pebble Toss",   el: "stone", cost: 0, kind: "attack", power: 2 },
  { id: "granite-wall",  name: "Granite Wall",  el: "stone", cost: 2, kind: "guard",  power: 10 },
  { id: "quake-slam",    name: "Quake Slam",    el: "stone", cost: 3, kind: "attack", power: 8, pierce: true },
  { id: "mountain-heart",name: "Mountain Heart",el: "stone", cost: 3, kind: "guard",  power: 8, heal: 4 },
  { id: "obsidian-titan",name: "Obsidian Titan",el: "stone", cost: 6, kind: "attack", power: 16, rarity: "rare" },
  { id: "rubble-armor",  name: "Rubble Armor",  el: "stone", cost: 1, kind: "guard",  power: 5, draw: 1 },
  // ---- Thorn: poison-burn, growth, hybrid value ----
  { id: "thorn-dart",    name: "Thorn Dart",    el: "thorn", cost: 1, kind: "attack", power: 3, smolder: 2 },
  { id: "bramble-snare", name: "Bramble Snare", el: "thorn", cost: 2, kind: "attack", power: 5, shield: 4 },
  { id: "verdant-bloom", name: "Verdant Bloom", el: "thorn", cost: 2, kind: "heal",   power: 6, draw: 1 },
  { id: "spore-cloud",   name: "Spore Cloud",   el: "thorn", cost: 2, kind: "hex",    power: 0, smolder: 5, draw: 1 },
  { id: "elder-treant",  name: "Elder Treant",  el: "thorn", cost: 5, kind: "attack", power: 10, shield: 8, rarity: "rare" },
  { id: "wild-renewal",  name: "Wild Renewal",  el: "thorn", cost: 3, kind: "heal",   power: 9, ember: 1 },
  // ---- Star: wild cards that always continue the weave ----
  { id: "starfall",      name: "Starfall",      el: "star", cost: 4, kind: "attack", power: 12, rarity: "rare" },
  { id: "lucky-comet",   name: "Lucky Comet",   el: "star", cost: 1, kind: "surge",  power: 0, draw: 1, ember: 1 },
  { id: "nova-crown",    name: "Nova Crown",    el: "star", cost: 5, kind: "attack", power: 10, draw: 2, rarity: "rare" },
];
const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// The deck you bring to the first duel (30 cards, every element represented).
const STARTING_DECK = [
  "cinder-jab", "cinder-jab", "flame-lash", "flame-lash", "pyre-herald", "kindled-heart",
  "riptide-cut", "riptide-cut", "waveguard", "waveguard", "mending-rain", "deep-current", "undertow",
  "pebble-toss", "pebble-toss", "granite-wall", "granite-wall", "quake-slam", "rubble-armor",
  "thorn-dart", "thorn-dart", "bramble-snare", "bramble-snare", "verdant-bloom", "spore-cloud",
  "ember-rain", "mountain-heart", "wild-renewal", "lucky-comet", "starfall",
];

// Cards offered after each victory: pick one, it joins your deck for the rest of the run.
const REWARD_POOL = [
  "ashen-phoenix", "tidal-serpent", "obsidian-titan", "elder-treant", "nova-crown",
  "pyre-herald", "quake-slam", "starfall", "wild-renewal", "ember-rain",
];

// The five Wardens. Later Wardens have more life, a richer deck and a faster ember ramp.
const WARDENS = [
  { name: "Pell",    title: "Keeper of Cinders",   hp: 26, emberCap: 6, hue: "#e87a1e",
    deck: ["cinder-jab", "cinder-jab", "riptide-cut", "waveguard", "pebble-toss", "thorn-dart",
           "flame-lash", "bramble-snare", "granite-wall", "mending-rain", "undertow", "kindled-heart",
           "cinder-jab", "riptide-cut", "waveguard", "thorn-dart", "flame-lash", "pebble-toss"] },
  { name: "Mira",    title: "Voice of the Deep",   hp: 34, emberCap: 7, hue: "#25a7c9",
    deck: ["riptide-cut", "riptide-cut", "undertow", "undertow", "waveguard", "deep-current",
           "mending-rain", "tidal-serpent", "flame-lash", "bramble-snare", "granite-wall", "thorn-dart",
           "riptide-cut", "waveguard", "undertow", "cinder-jab", "verdant-bloom", "quake-slam"] },
  { name: "Bram",    title: "the Unmoved",         hp: 42, emberCap: 7, hue: "#c09a4e",
    deck: ["granite-wall", "granite-wall", "mountain-heart", "quake-slam", "rubble-armor", "pebble-toss",
           "obsidian-titan", "flame-lash", "bramble-snare", "waveguard", "mending-rain", "thorn-dart",
           "granite-wall", "quake-slam", "cinder-jab", "undertow", "mountain-heart", "pyre-herald"] },
  { name: "Sylva",   title: "Mother of Thorns",    hp: 50, emberCap: 8, hue: "#4cb35c",
    deck: ["thorn-dart", "thorn-dart", "spore-cloud", "bramble-snare", "elder-treant", "verdant-bloom",
           "wild-renewal", "flame-lash", "ember-rain", "granite-wall", "undertow", "mending-rain",
           "thorn-dart", "spore-cloud", "bramble-snare", "pyre-herald", "waveguard", "quake-slam"] },
  { name: "The Ashen Sovereign", title: "Last Light of the Court", hp: 62, emberCap: 9, hue: "#9a5ce0",
    deck: ["ashen-phoenix", "tidal-serpent", "obsidian-titan", "elder-treant", "nova-crown", "starfall",
           "pyre-herald", "quake-slam", "ember-rain", "spore-cloud", "mountain-heart", "wild-renewal",
           "flame-lash", "undertow", "bramble-snare", "lucky-comet", "deep-current", "kindled-heart"] },
];

// Human-readable card text, generated from the numbers so it can never drift from the rules.
function cardText(c) {
  const parts = [];
  if (c.kind === "attack") parts.push(`Deal <b>${c.power}</b> damage${c.pierce ? " through shield" : ""}.`);
  if (c.kind === "guard") parts.push(`Gain <b>${c.power}</b> shield.`);
  if (c.kind === "heal") parts.push(`Restore <b>${c.power}</b> life.`);
  if (c.smolder) parts.push(`Apply <b>${c.smolder} Smolder</b>.`);
  if (c.shield) parts.push(`Gain <b>${c.shield}</b> shield.`);
  if (c.heal && c.kind !== "heal") parts.push(`Restore <b>${c.heal}</b> life.`);
  if (c.drain) parts.push(`Heal for half the damage dealt.`);
  if (c.draw) parts.push(`Draw <b>${c.draw}</b> card${c.draw > 1 ? "s" : ""}.`);
  if (c.ember) parts.push(`Gain <b>${c.ember}</b> ember.`);
  if (c.el === "star") parts.push(`<i>Wild: always weaves.</i>`);
  return parts.join(" ");
}
