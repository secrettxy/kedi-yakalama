import { CLASSIC_STOCK_LIMIT } from './economy.js';

export const SAVE_KEY = 'kedi_yakalama_save_v6';
export const WORLD_RADIUS = 75;
export const HEAL_RADIUS = 5.2;
export const CAT_FORBIDDEN_RADIUS = 6.5;
export const PLAYER_RADIUS = 0.55;
export const EYE_HEIGHT = 1.72;
export const GRAVITY = 24.0;
export const SALAMI_GRAVITY = 16.0;
export const THROW_SPEED = 24.0;
export const JUMP_VEL = 10.6;
export const TURN_SPEED = 2.25;
export const ACTIVE_WILD_CAT_TARGET = 13;
export const SHINY_RATE = 0.04;
export const MAX_ACTIVE_WILD_SHINY = 1;
export const MAX_PITCH = 1.22; // ±70 derece

export const RARITY_COLORS = {
    'Yaygın': '#cbd5e1',
    'Sıradışı': '#4ade80',
    'Nadir': '#38bdf8',
    'Epik': '#c084fc',
    'Efsanevi': '#fbbf24',
    'Mitik': '#f472b6'
};

export const state = {
    hp: 100,
    maxHp: 100,
    score: 0,
    highScore: 0,
    combo: 0,
    bestCombo: 0,
    comboTimer: 0,
    selectedSalami: 'klasik',
    inventory: { klasik: CLASSIC_STOCK_LIMIT, baharatli: 12, altin: 0 },
    classicRefillAt: 0,
    dex: {},
    companionSpecies: null,
    companionShiny: false,
    player: { x: 0, y: 0, z: 16, vy: 0, grounded: true },
    inSafeZone: false,
    headBobPhase: 0
};

export function clampVal(v, min, max) {
    return Math.max(min, Math.min(max, v));
}
