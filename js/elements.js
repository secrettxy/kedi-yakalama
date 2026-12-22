// Tek kaynak: 7 Elementin tanımı, güç dengesi ve salam sinerjisi

export const ELEMENTS = {
    normal: { id: 'normal', name: 'Normal', icon: '🐾', color: '#94a3b8', strong: [],               weak: ['golge', 'tas'] },
    ates:   { id: 'ates',   name: 'Ateş',   icon: '🔥', color: '#f97316', strong: ['doga'],         weak: ['su', 'tas'] },
    su:     { id: 'su',     name: 'Su',     icon: '💧', color: '#38bdf8', strong: ['ates', 'tas'],  weak: ['doga'] },
    doga:   { id: 'doga',   name: 'Doğa',   icon: '🌿', color: '#4ade80', strong: ['su', 'tas'],    weak: ['ates'] },
    golge:  { id: 'golge',  name: 'Gölge',  icon: '🌙', color: '#a855f7', strong: ['kozmik', 'normal'], weak: ['ates'] },
    kozmik: { id: 'kozmik', name: 'Kozmik', icon: '🪐', color: '#ec4899', strong: ['golge', 'su'],  weak: ['doga', 'golge'] },
    tas:    { id: 'tas',    name: 'Taş',    icon: '🪨', color: '#a8a29e', strong: ['ates'],         weak: ['su', 'doga'] }
};

// Savaşta hasar çarpanı (1.5x güçlü, 0.75x zayıf, 1.0x normal)
export function getTypeMultiplier(attackerEl, defenderEl) {
    const atk = ELEMENTS[attackerEl];
    if (!atk || !defenderEl) return 1.0;
    if (atk.strong.includes(defenderEl)) return 1.5;
    if (atk.weak.includes(defenderEl)) return 0.75;
    return 1.0;
}

// Salam atarken yakalama şansına ekstra bonus
export function getSalamiElementBonus(salamiType, catEl) {
    if (salamiType === 'baharatli' && (catEl === 'ates' || catEl === 'doga')) return 0.10;
    if (salamiType === 'altin' && catEl === 'kozmik') return 0.12;
    return 0;
}

export function getElement(id) {
    return ELEMENTS[id] || ELEMENTS.normal;
}

export function getCatElementLabel(cfg) {
    return (cfg.elements || [cfg.element]).map(id => getElement(id).name).join(' / ');
}

export function getCombatTypeMultiplier(attacker, defender) {
    const attacks=attacker.elements || [attacker.element];
    const defenses=defender.elements || [defender.element];
    return Math.max(...attacks.map(element => Math.max(0.5, Math.min(2,
        defenses.reduce((value,target) => value * getTypeMultiplier(element,target),1)))));
}
