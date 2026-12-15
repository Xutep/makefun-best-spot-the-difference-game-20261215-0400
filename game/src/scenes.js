// scenes.js — the six levels of Twin Lanterns, easiest first.
// Each level pairs a painter from paint.js (which owns the difference
// positions, so a marker can never drift from the picture) with the
// time limit and flavour text the HUD shows.

import { SCENE_PAINTERS } from "./paint.js";

export const LEVELS = [
  {
    id: "lantern-street",
    name: "Lantern Festival Street",
    tagline: "Warm up under the festival lights.",
    seconds: 120,
    scene: SCENE_PAINTERS.lanternStreet,
  },
  {
    id: "harbor-dawn",
    name: "Harbor at Dawn",
    tagline: "Gulls, sails and a lighthouse to check.",
    seconds: 150,
    scene: SCENE_PAINTERS.harborDawn,
  },
  {
    id: "tea-house",
    name: "Mountain Tea House",
    tagline: "Blossom, mist and a quiet stream.",
    seconds: 180,
    scene: SCENE_PAINTERS.teaHouse,
  },
  {
    id: "desert-camp",
    name: "Desert Caravan Camp",
    tagline: "Tents, a camel and the setting sun.",
    seconds: 210,
    scene: SCENE_PAINTERS.desertCamp,
  },
  {
    id: "snowy-square",
    name: "Snowy Village Square",
    tagline: "Baubles, presents and one proud snowman.",
    seconds: 240,
    scene: SCENE_PAINTERS.snowySquare,
  },
  {
    id: "reef",
    name: "Underwater Reef",
    tagline: "The deep end: ten differences hide here.",
    seconds: 270,
    scene: SCENE_PAINTERS.reef,
  },
];

export function levelDiffCount(level) {
  return level.scene.diffs.length;
}

export function totalDifferences() {
  return LEVELS.reduce((sum, level) => sum + levelDiffCount(level), 0);
}
