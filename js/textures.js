import { RARITY_COLORS } from './config.js';
import { getElement } from './elements.js';

const THREE = window.THREE;

export function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
}

export function createGrassTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5bb04a'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#4c9e3d' : (i % 3 === 1 ? '#6dc25b' : '#7fd16b');
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 4 + Math.random() * 6);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    return tex;
}

export function createSalamiTexture(type) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = type === 'altin' ? '#f59e0b' : (type === 'baharatli' ? '#b91c1c' : '#c0394b');
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = type === 'altin' ? '#fef08a' : (type === 'baharatli' ? '#450a0a' : '#641e27');
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(64, 64, 58, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2, d = Math.random() * 48;
        ctx.fillStyle = type === 'altin' ? '#fef9c3' : (type === 'baharatli' && i % 3 === 0 ? '#fbbf24' : '#ffe4e6');
        ctx.beginPath(); ctx.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 2 + Math.random() * 4.5, 0, Math.PI * 2); ctx.fill();
    }
    return new THREE.CanvasTexture(c);
}

export function createTabbyTexture(base, stripe) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = base; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = stripe;
    for (let y = 8; y < 128; y += 22) ctx.fillRect(0, y, 128, 8);
    return new THREE.CanvasTexture(c);
}

export function createCalicoTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff9f0'; ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#ea580c';
    ctx.beginPath(); ctx.arc(34, 42, 34, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(98, 96, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#27272a';
    ctx.beginPath(); ctx.arc(94, 34, 28, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(30, 102, 24, 0, Math.PI * 2); ctx.fill();
    return new THREE.CanvasTexture(c);
}

export function createBengalTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d99a44'; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 20; i++) {
        const x = Math.random() * 128, y = Math.random() * 128, r = 6 + Math.random() * 6;
        ctx.fillStyle = '#3b210e';
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.72, Math.random() * Math.PI, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#a86320';
        ctx.beginPath(); ctx.ellipse(x, y, r * 0.55, r * 0.4, Math.random() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
    return new THREE.CanvasTexture(c);
}

export function createCosmicTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 128, 128);
    g.addColorStop(0, '#0f172a'); g.addColorStop(0.5, '#3b0764'); g.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 55; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#fde047' : '#ffffff';
        ctx.beginPath(); ctx.arc(Math.random() * 128, Math.random() * 128, 0.8 + Math.random() * 1.4, 0, Math.PI * 2); ctx.fill();
    }
    return new THREE.CanvasTexture(c);
}

export function createNameplateTexture(cfg, isShiny, isCompanion) {
    const w = 512, h = 136;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const rarCol = RARITY_COLORS[cfg.rarity] || '#cbd5e1';
    const el = { ...getElement(cfg.element), icon: (cfg.elements || [cfg.element]).map(id => getElement(id).icon).join('') };
    const borderCol = isShiny ? '#facc15' : (isCompanion ? '#f472b6' : rarCol);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = isShiny ? 10 : 7;
    drawRoundedRect(ctx, 14, 14, w - 28, h - 28, 34);
    ctx.fill(); ctx.stroke();

    const displayName = cfg.isBoss && !isCompanion ? 'BOSS ASLAN' : cfg.name;
    const line1 = isCompanion
        ? (`♥ YOLDAŞ · ${el.icon} ${displayName}`)
        : (isShiny ? (`✨ PARLAK ${el.icon} ${displayName}`) : (`${el.icon} ${displayName} · ${cfg.rarity}`));
    ctx.font = 'bold 36px Fredoka, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = isShiny ? '#fde047' : (isCompanion ? '#fbcfe8' : '#ffffff');
    ctx.fillText(line1, w / 2, isShiny ? 54 : 68);

    if (isShiny) {
        ctx.font = 'bold 26px Fredoka, sans-serif';
        ctx.fillStyle = '#fef08a';
        ctx.fillText('SHINY · ' + cfg.rarity.toUpperCase(), w / 2, 98);
    }
    return new THREE.CanvasTexture(c);
}
