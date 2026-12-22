import {
    SAVE_KEY, WORLD_RADIUS, HEAL_RADIUS, CAT_FORBIDDEN_RADIUS, PLAYER_RADIUS,
    EYE_HEIGHT, GRAVITY, SALAMI_GRAVITY, THROW_SPEED, JUMP_VEL, TURN_SPEED,
    ACTIVE_WILD_CAT_TARGET, SHINY_RATE, MAX_ACTIVE_WILD_SHINY, MAX_PITCH,
    RARITY_COLORS, state, clampVal
} from './config.js';
import { safeStorage, encodeSaveCode, decodeSaveCode, copyTextSafe } from './storage.js';
import { SoundEngine } from './audio.js';
import { createGrassTexture, createSalamiTexture } from './textures.js';
import { CAT_SPECIES, SPECIES_KEYS, buildCatMesh } from './cats.js';
import { getElement, getCatElementLabel } from './elements.js';
import { buildLandscape, drawLandscapeRadar } from './landscape.js';
import { createCombat, makeStats } from './combat.js';
import { LION_DEN, LION_RECOVERY_MS, buildLionDen, lionDirection } from './lion.js';
import {
    CLASSIC_STOCK_LIMIT, PICKUP_RESPAWN_MS, getCatchChance, rollSalamiRewards, refillClassicStock,
    restoreClassicStock, consumeSalami, classicRefillSeconds
} from './economy.js';

const THREE = window.THREE;
const sound = new SoundEngine();

function showFatalError(msg) {
    try {
        const ov = document.getElementById('errorOverlay');
        const tx = document.getElementById('errorMessage');
        if (tx) tx.textContent = msg;
        if (ov) { ov.classList.remove('hidden'); ov.style.display = 'flex'; }
    } catch (_) {}
}

window.onerror = (message, source, lineno) => {
    showFatalError('Hata: ' + message + ' (Satır ' + lineno + ')');
    return false;
};

if (typeof THREE === 'undefined') {
    showFatalError('Three.js 3D kütüphanesi yüklenemedi. Lütfen internet bağlantınızı kontrol edip sayfayı yenileyin.');
}

// ============================================================
// MERKEZİ DEĞİŞKENLER
// ============================================================
let scene, camera, yawObject, pitchObject, renderer, safeShieldMat, heldSalamiMesh = null;
const solidColliders = [];
const cats = [];
const projectiles = [];
const particles = [];
const pickups = [];
let companionObj = null;
let shieldPulse = 0;

let gameStarted = false;
let gameOver = false;
let wikiOpen = false;
let crosshairEnabled = true;
let isPointerLocked = false;
let dexFilter = 'all';
let mouseSens = 0.0022;
let throwCooldown = 0;

let keys = Object.create(null);
let isDragging = false;
let mouseDown = false;
let rightMouseDown = false;
let isOverHUD = false;
let dragMoved = 0;
let lastMouseX = 0, lastMouseY = 0;
let pendingMouseDX = 0, pendingMouseDY = 0;
let jumpBufferTimer = 0, coyoteTimer = 0, spaceJustPressed = false;
let lastTime = performance.now();
let elapsedTime = 0, autoSaveTimer = 0;
let yaw = 0, pitch = -0.05;

const salamiTextures = {
    klasik: createSalamiTexture('klasik'),
    baharatli: createSalamiTexture('baharatli'),
    altin: createSalamiTexture('altin')
};

let lionRecoveryAt = 0, lionCaptured = false;
const combat = createCombat({
    sound,
    save: () => saveGame(),
    inventory: () => state.inventory,
    consume: (type) => { const used = consumeSalami(state, type); updateHUD(); if (used) saveGame(); return used; },
    notify: (text) => showToast(text),
    onOpen: () => { resetAllInputs(); safeExitPointerLock(); syncUI(); },
    onClose: () => { resetAllInputs(); lastTime = performance.now(); focusCanvas(); syncUI(); },
    onDefeated: (cat) => {
        if (!cat.cfg.isBoss || cat.defeatAwarded) return;
        cat.defeatAwarded=true;
        lionRecoveryAt=Date.now()+LION_RECOVERY_MS;
        lionCaptured=false;
        state.inventory.altin+=3;
        showToast('🦁 Aslan yenildi! +3 Altın Salam. Bu Aslan’ın ödülü alındı.','bg-amber-600');
        updateHUD();
        saveGame();
    },
    onLost: (cat) => {
        cat.recovery={start:Date.now(),hp:cat.combatStats.hp};
    },
    onCaught: (cat) => { const index = cats.indexOf(cat); if (index >= 0) completeCatch(cat, index); }
});

// G eylemi ve mesafe göstergesi aynı hedef seçimini kullanır.
function findNearbyWildCat(range) {
    let target = null, nearest = range;
    for (const cat of cats) {
        if (cat.catching) continue;
        const distance = Math.hypot(cat.group.position.x-state.player.x, cat.group.position.z-state.player.z);
        if (distance <= nearest) { target = cat; nearest = distance; }
    }
    return target;
}

let interactionRing = null;
function updateCatInteractionHint() {
    const hint = document.getElementById('catInteractionHint');
    if (!hint) return;
    const active = gameStarted && !wikiOpen && !combat.isOpen() && !gameOver && !state.inSafeZone;
    const target = active ? findNearbyWildCat(12) : null;
    hint.hidden = !target;
    if (interactionRing) interactionRing.visible = false;
    if (!target) return;
    const distance = Math.hypot(target.group.position.x-state.player.x,target.group.position.z-state.player.z);
    const inRange = distance <= 8;
    const companionReady = state.companionSpecies && state.dex[state.companionSpecies];
    const stunned = target.combatStats && target.combatStats.hp <= 0;
    const title = target.cfg.name + (stunned ? ' · Sersemlemiş' : '') + ' · ' + distance.toFixed(1) + ' m';
    const actions = !inRange ? 'Biraz yaklaş · Savaş mesafesi: 8 m'
        : !companionReady ? 'F: Nişan alıp salam at · Savaş için Kedideks’ten yoldaş seç'
        : stunned ? 'F: Nişan alıp yakala · G: Yakalama menüsü'
        : 'G: Savaş · F: Nişan alıp salam at / yakala';
    const name = document.getElementById('catInteractionName');
    const help = document.getElementById('catInteractionActions');
    if (name.textContent !== title) name.textContent = title;
    if (help.textContent !== actions) help.textContent = actions;
    hint.dataset.inRange = String(inRange);
    if (inRange && interactionRing) {
        interactionRing.visible = true;
        interactionRing.position.set(target.group.position.x, 0.06, target.group.position.z);
        interactionRing.scale.setScalar(target.cfg.scale);
    }
}

function startCompanionBattle() {
    if (!gameStarted || wikiOpen || combat.isOpen() || gameOver) return;
    if (state.inSafeZone) { showToast('Güvenli alanda dövüş başlatılamaz.'); return; }
    const species = state.companionSpecies;
    if (!species || !CAT_SPECIES[species] || !state.dex[species]) {
        showToast('Önce bir kedi yakala; Kedideks’ten Yoldaş Yap seç.'); return;
    }
    const target = findNearbyWildCat(8);
    if (!target) { showToast('Dövüşmek için bir kediye yaklaş (8 metre).'); return; }
    combat.start(target,species,CAT_SPECIES[species]);
}

// ============================================================
// KAYIT SİSTEMİ
// ============================================================
function buildSavePayload() {
    const caughtCats = {};
    Object.keys(state.dex).forEach((sp) => {
        const e = state.dex[sp];
        if (e && e.count > 0) {
            caughtCats[sp] = { count: Number(e.count) || 0, shinyCount: e.shiny ? Math.max(1, Number(e.shinyCount) || 1) : 0 };
        }
    });
    return {
        v: 8,
        combatHp: combat.getSave(),
        lionRecoveryAt,
        lionCaptured,
        caughtCats,
        score: state.score,
        highScore: Math.max(state.highScore, state.score),
        bestCombo: state.bestCombo,
        companionSpeciesId: state.companionSpecies || null,
        companionShiny: !!state.companionShiny,
        salamiStock: {
            classic: state.inventory.klasik,
            classicRefillAt: state.classicRefillAt,
            spicy: Math.max(0, Number(state.inventory.baharatli) || 0),
            golden: Math.max(0, Number(state.inventory.altin) || 0)
        },
        pickupCooldowns: Object.fromEntries(pickups.map((p) => [p.id, p.respawnAt || 0])),
        mouseSens,
        volume: sound.volume,
        muted: !!sound.muted
    };
}

function saveGame() {
    try {
        state.highScore = Math.max(state.highScore, state.score);
        safeStorage.setItem(SAVE_KEY, JSON.stringify(buildSavePayload()));
    } catch (_) {}
}

function applySaveData(data) {
    if (!data || typeof data !== 'object') return false;
    const newDex = {};
    const srcCats = data.caughtCats || data.dex || {};
    if (srcCats && typeof srcCats === 'object') {
        Object.keys(srcCats).forEach((sp) => {
            if (!CAT_SPECIES[sp]) return;
            const e = srcCats[sp];
            const cnt = Number(e && e.count) || 0;
            const shCnt = Number(e && (e.shinyCount || (e.shiny ? 1 : 0))) || 0;
            if (cnt > 0) newDex[sp] = { count: cnt, shiny: shCnt > 0, shinyCount: shCnt };
        });
    }
    state.dex = newDex;
    lionRecoveryAt=Number.isFinite(data.lionRecoveryAt) ? clampVal(data.lionRecoveryAt,0,Date.now()+LION_RECOVERY_MS) : 0;
    lionCaptured=!!data.lionCaptured;
    syncLionBoss();
    combat.restore(data.combatHp);
    state.score = Math.max(0, Number(data.score) || 0);
    state.highScore = Math.max(state.score, Number(data.highScore) || 0);
    state.bestCombo = Math.max(0, Number(data.bestCombo) || 0);

    if (data.salamiStock && typeof data.salamiStock === 'object') {
        state.inventory.baharatli = Math.max(0, Number(data.salamiStock.spicy) || 0);
        state.inventory.altin = Math.max(0, Number(data.salamiStock.golden) || 0);
    }
    restoreClassicStock(state, data.salamiStock && typeof data.salamiStock === 'object' ? data.salamiStock : {});
    const pickupCooldowns = data.pickupCooldowns && typeof data.pickupCooldowns === 'object' ? data.pickupCooldowns : {};
    const pickupNow = Date.now();
    for (const p of pickups) {
        const savedAt = pickupCooldowns[p.id];
        p.respawnAt = Number.isFinite(savedAt) ? clampVal(savedAt, 0, pickupNow + PICKUP_RESPAWN_MS[p.type]) : 0;
        p.active = pickupNow >= p.respawnAt;
        p.mesh.visible = p.active;
    }
    const comp = data.companionSpeciesId || data.companionSpecies || null;
    if (comp && CAT_SPECIES[comp] && state.dex[comp]) {
        state.companionSpecies = comp;
        state.companionShiny = !!(data.companionShiny && state.dex[comp].shiny);
    }
    if (typeof data.mouseSens === 'number' && Number.isFinite(data.mouseSens)) {
        mouseSens = Math.max(0.0010, Math.min(0.0050, data.mouseSens));
        const sl = document.getElementById('mouseSensSlider');
        const sv = document.getElementById('mouseSensVal');
        if (sl) sl.value = mouseSens;
        if (sv) sv.textContent = (mouseSens * 1000).toFixed(1);
    }
    sound.setVolume(typeof data.volume === 'number' && Number.isFinite(data.volume) ? data.volume : 1);
    if (typeof data.muted === 'boolean') sound.muted = data.muted;
    syncSoundControls();
    updateCompanionMesh();
    updateHUD();
    syncStorageUI();
    syncUI();
    return true;
}

function loadGameOnStartup() {
    try {
        const raw = safeStorage.getItem(SAVE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (applySaveData(data)) {
            const cnt = Object.keys(state.dex).length;
            const sum = document.getElementById('startSaveSummary');
            if (sum && (cnt > 0 || state.highScore > 0)) {
                sum.textContent = `💾 Kayıtlı İlerleme Yüklendi: ${cnt}/${SPECIES_KEYS.length} Tür · En Yüksek Skor: ${state.highScore}`;
                sum.classList.remove('hidden');
            }
        }
    } catch (_) {}
}

function syncStorageUI() {
    const isLocal = safeStorage.isLocalActive();
    const badgeText = isLocal ? '🟢 Yerel Kayıt Aktif' : '🟡 Kısıtlı Ortam — Kayıt Kodu ile Yedekle';
    const cls = isLocal ? 'bg-emerald-100 text-emerald-900 border-emerald-300' : 'bg-amber-100 text-amber-900 border-amber-300';
    const b1 = document.getElementById('storageStatusBadge');
    const b2 = document.getElementById('saveStatusBanner');
    if (b1) { b1.textContent = badgeText; b1.className = 'hidden sm:inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ' + cls; }
    if (b2) { b2.textContent = badgeText; b2.className = 'rounded-2xl p-3 text-xs font-bold border ' + cls; }
}

// ============================================================
// GİRİŞ & POINTER LOCK
// ============================================================
function resetAllInputs() {
    keys = Object.create(null);
    isDragging = false; mouseDown = false; rightMouseDown = false;
    dragMoved = 0; pendingMouseDX = 0; pendingMouseDY = 0;
    jumpBufferTimer = 0; spaceJustPressed = false;
    try {
        if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
            const tag = document.activeElement.tagName;
            if (tag !== 'TEXTAREA' && tag !== 'INPUT') document.activeElement.blur();
        }
    } catch (_) {}
}

function applyCameraAngles() {
    if (!yawObject || !pitchObject || !camera) return;
    yawObject.rotation.set(0, yaw, 0);
    pitchObject.rotation.set(pitch, 0, 0);
    camera.rotation.set(0, 0, 0);
    camera.up.set(0, 1, 0);
}

function sanitizePlayerPhysics() {
    if (!Number.isFinite(state.player.x)) state.player.x = 0;
    if (!Number.isFinite(state.player.z)) state.player.z = 16;
    if (!Number.isFinite(state.player.vy)) state.player.vy = 0;
    const gY = getSupportHeight(state.player.x, state.player.z, Math.max(0, state.player.y || 0), PLAYER_RADIUS);
    if (!Number.isFinite(state.player.y) || state.player.y < gY) {
        state.player.y = gY; state.player.vy = 0; state.player.grounded = true;
    }
    pitch = clampVal(Number.isFinite(pitch) ? pitch : -0.05, -MAX_PITCH, MAX_PITCH);
    applyCameraAngles();
}

function safeRequestPointerLock() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas || typeof canvas.requestPointerLock !== 'function') return;
    try {
        const res = canvas.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch (_) {}
}

function safeExitPointerLock() {
    try {
        if (document.pointerLockElement && typeof document.exitPointerLock === 'function') document.exitPointerLock();
    } catch (_) {}
}

function focusCanvas() {
    try {
        const canvas = document.getElementById('game-canvas');
        if (canvas) { canvas.tabIndex = 0; canvas.focus({ preventScroll: true }); }
    } catch (_) {}
}

// ============================================================
// UI SENKRONİZASYONU
// ============================================================
function syncSoundControls() {
    const percent = Math.round(sound.volume * 100);
    const silent = sound.muted || percent === 0;
    const slider = document.getElementById('volumeSlider');
    const value = document.getElementById('volumeValue');
    const button = document.getElementById('muteBtn');
    if (slider) slider.value = percent;
    if (value) value.textContent = percent + '%' + (sound.muted ? ' · Sessiz' : '');
    if (button) {
        button.textContent = silent ? '🔇' : '🔊';
        button.setAttribute('aria-pressed', String(sound.muted));
        button.setAttribute('aria-label', sound.muted ? 'Sesi aç' : 'Sesi kapat');
    }
}

function syncUI() {
    syncSoundControls();
    const startOverlay = document.getElementById('startOverlay');
    const gameOverOverlay = document.getElementById('gameOverOverlay');
    const kedideksModal = document.getElementById('kedideksModal');
    const hud = document.getElementById('hud');
    const reticle = document.getElementById('reticle');
    const safeBadge = document.getElementById('safeZoneBadge');
    const lockDot = document.getElementById('lockDot');
    const lockLabel = document.getElementById('lockStatusLabel');
    const aimHint = document.getElementById('aimHintBadge');

    if (startOverlay) { startOverlay.classList.toggle('hidden', gameStarted); startOverlay.style.display = gameStarted ? 'none' : 'flex'; }
    if (gameOverOverlay) { gameOverOverlay.classList.toggle('hidden', !gameOver); gameOverOverlay.style.display = gameOver ? 'flex' : 'none'; }
    if (kedideksModal) { kedideksModal.classList.toggle('hidden', !wikiOpen); kedideksModal.style.display = wikiOpen ? 'flex' : 'none'; kedideksModal.style.pointerEvents = wikiOpen ? 'auto' : 'none'; }
    if (hud) { hud.classList.toggle('hidden', !gameStarted); hud.style.display = gameStarted ? 'block' : 'none'; }

    const showReticle = (gameStarted && !wikiOpen && !combat.isOpen() && !gameOver && crosshairEnabled);
    if (reticle) {
        reticle.classList.toggle('reticle-hidden', !showReticle);
        reticle.classList.toggle('reticle-safe', state.inSafeZone);
    }
    if (safeBadge) {
        const showSafe = (gameStarted && !wikiOpen && !combat.isOpen() && !gameOver && state.inSafeZone);
        safeBadge.classList.toggle('hidden', !showSafe);
        safeBadge.style.display = showSafe ? 'block' : 'none';
    }
    if (lockDot) lockDot.className = 'w-2 h-2 rounded-full ' + (isPointerLocked ? 'bg-emerald-400' : 'bg-amber-400');
    if (lockLabel) lockLabel.textContent = isPointerLocked ? '🔒 FPS Kilit Aktif' : '🔒 FPS Kilit (Sürükle / Q-E)';
    if (aimHint) {
        aimHint.textContent = isPointerLocked
            ? '🔒 FPS Kilit Aktif: Fare ile 360° bak · Sol tık / F ile merkezden salam fırlat'
            : '🖱️ Sürükle veya Q/E: Dön · Ekrana tıkla / L: FPS Kilit · Sol tık / F: Salam fırlat';
    }
}

function startGame() {
    sound.unlock();
    gameStarted = true; gameOver = false; wikiOpen = false;
    yaw = 0; pitch = -0.05;
    resetAllInputs(); sanitizePlayerPhysics();
    lastTime = performance.now();
    focusCanvas(); syncUI(); safeRequestPointerLock();
}

function openWiki(tab = 'dex') {
    if (!gameStarted || wikiOpen || combat.isOpen() || gameOver) return;
    wikiOpen = true;
    resetAllInputs(); safeExitPointerLock();
    switchWikiTab(tab); renderKedideks(); syncStorageUI(); syncUI();
}

function closeWiki(fromUserClick) {
    wikiOpen = false;
    resetAllInputs(); sanitizePlayerPhysics();
    lastTime = performance.now();
    focusCanvas(); syncUI();
    if (fromUserClick) safeRequestPointerLock();
}

function switchWikiTab(tab) {
    const isDex = (tab === 'dex');
    document.getElementById('dexTabPanel').classList.toggle('hidden', !isDex);
    document.getElementById('dexFilterWrap').classList.toggle('hidden', !isDex);
    document.getElementById('saveTabPanel').classList.toggle('hidden', isDex);
    document.getElementById('tabDexBtn').className = isDex ? 'px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-900 text-white cursor-pointer' : 'px-4 py-1.5 rounded-xl text-xs font-bold bg-white text-slate-800 border border-slate-300 cursor-pointer';
    document.getElementById('tabSaveBtn').className = !isDex ? 'px-4 py-1.5 rounded-xl text-xs font-bold bg-slate-900 text-white cursor-pointer' : 'px-4 py-1.5 rounded-xl text-xs font-bold bg-white text-slate-800 border border-slate-300 cursor-pointer';
    if (!isDex) {
        syncStorageUI();
        document.getElementById('resetSaveBtn').classList.remove('hidden');
        document.getElementById('resetConfirmGroup').classList.add('hidden');
    }
}

// ============================================================
// SAHNE & ÇARPIŞMA
// ============================================================
function handleResize() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas || !renderer || !camera) return;
    const w = canvas.parentElement ? canvas.parentElement.clientWidth : window.innerWidth;
    const h = canvas.parentElement ? canvas.parentElement.clientHeight : window.innerHeight;
    camera.aspect = (w || window.innerWidth) / (h || window.innerHeight);
    camera.updateProjectionMatrix();
    renderer.setSize(w || window.innerWidth, h || window.innerHeight);
}

function addBoxColliderProp(x, z, w, h, d, color) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    mesh.position.set(x, h / 2, z); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
    solidColliders.push({ type: 'box', x, z, halfW: w / 2, halfD: d / 2, topY: h });
}

function addCylinderColliderProp(x, z, r, h, color, isTree) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), new THREE.MeshStandardMaterial({ color, roughness: 0.88 }));
    mesh.position.set(x, h / 2, z); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
    solidColliders.push({ type: 'cyl', x, z, r, topY: isTree ? h + 2 : h });
    if (isTree) {
        const leaves = new THREE.Mesh(new THREE.ConeGeometry(r * 5.2, 4.8, 10), new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.8 }));
        leaves.position.set(x, h + 1.6, z); leaves.castShadow = true; scene.add(leaves);
    }
}

function resolveHorizontal(nx, nz, radius, footY) {
    let x = nx, z = nz;
    // Köşe ve bitişik engellerde sıkışmayı önlemek için 3 tur çöz
    for (let iter = 0; iter < 3; iter++) {
        for (const col of solidColliders) {
            if (footY >= col.topY - 0.12) continue;
            if (col.bottomY > 0 && footY + EYE_HEIGHT <= col.bottomY) continue;
            if (col.type === 'cyl') {
                const dx = x - col.x, dz = z - col.z;
                const dist = Math.hypot(dx, dz), minD = col.r + radius;
                if (dist < minD) {
                    const push = minD - dist;
                    x += (dist > 0.0001 ? dx / dist : 1) * push;
                    z += (dist > 0.0001 ? dz / dist : 0) * push;
                }
            } else {
                const minX = col.x - col.halfW, maxX = col.x + col.halfW;
                const minZ = col.z - col.halfD, maxZ = col.z + col.halfD;
                const cx = clampVal(x, minX, maxX), cz = clampVal(z, minZ, maxZ);
                const dx = x - cx, dz = z - cz, distSq = dx * dx + dz * dz;
                if (distSq < radius * radius) {
                    const dist = Math.sqrt(distSq);
                    if (dist > 0.0001) {
                        const push = radius - dist;
                        x += (dx / dist) * push; z += (dz / dist) * push;
                    } else {
                        const ox = Math.min(Math.abs(x - minX), Math.abs(maxX - x));
                        const oz = Math.min(Math.abs(z - minZ), Math.abs(maxZ - z));
                        if (ox < oz) x = x < col.x ? minX - radius : maxX + radius;
                        else z = z < col.z ? minZ - radius : maxZ + radius;
                    }
                }
            }
        }
    }
    const ad = Math.hypot(x, z);
    if (ad > WORLD_RADIUS - radius) { x = (x / ad) * (WORLD_RADIUS - radius); z = (z / ad) * (WORLD_RADIUS - radius); }
    return { x, z };
}


function getSupportHeight(x, z, footY, radius) {
    let bestY = 0;
    for (const col of solidColliders) {
        if (col.topY > footY + 0.35) continue;
        if (col.type === 'cyl') {
            if (Math.hypot(x - col.x, z - col.z) <= col.r + radius * 0.65 && col.topY > bestY) bestY = col.topY;
        } else if (x >= col.x - col.halfW - radius * 0.55 && x <= col.x + col.halfW + radius * 0.55 &&
                   z >= col.z - col.halfD - radius * 0.55 && z <= col.z + col.halfD + radius * 0.55 && col.topY > bestY) {
            bestY = col.topY;
        }
    }
    return bestY;
}

function initScene() {
    const canvas = document.getElementById('game-canvas');
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.FogExp2(0x9be2ff, 0.011);

    yawObject = new THREE.Object3D(); yawObject.rotation.order = 'YXZ';
    yawObject.position.set(state.player.x, EYE_HEIGHT, state.player.z);
    pitchObject = new THREE.Object3D(); pitchObject.rotation.order = 'YXZ';
    yawObject.add(pitchObject);

    camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 300);
    pitchObject.add(camera);
    scene.add(yawObject);

    heldSalamiMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.03, 14),
        new THREE.MeshStandardMaterial({ map: salamiTextures.klasik, roughness: 0.4 })
    );
    heldSalamiMesh.position.set(0.32, -0.26, -0.52);
    heldSalamiMesh.rotation.set(Math.PI / 2.2, 0.3, -0.2);
    camera.add(heldSalamiMesh);
    applyCameraAngles();

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;

    scene.add(new THREE.HemisphereLight(0xfffbeb, 0x4d7c0f, 0.92));
    const sun = new THREE.DirectionalLight(0xfff7ed, 1.05);
    sun.position.set(28, 42, 22); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5; sun.shadow.camera.far = 110;
    const d = 46;
    sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
    sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
    scene.add(sun);

    const groundMesh = new THREE.Mesh(
        new THREE.CircleGeometry(WORLD_RADIUS + 14, 64),
        new THREE.MeshStandardMaterial({ map: createGrassTexture(), roughness: 0.95 })
    );
    groundMesh.rotation.x = -Math.PI / 2; groundMesh.receiveShadow = true; scene.add(groundMesh);

      const fenceMat = new THREE.MeshStandardMaterial({ color: 0x8d5b34, roughness: 0.9 });
    const postCount = Math.max(48, Math.round(WORLD_RADIUS * 1.6));
    for (let i = 0; i < postCount; i++) {
        const a = (i / postCount) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.9, 0.42), fenceMat);
        post.position.set(Math.cos(a) * WORLD_RADIUS, 0.95, Math.sin(a) * WORLD_RADIUS);
        post.rotation.y = -a; post.castShadow = true; scene.add(post);
    }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(WORLD_RADIUS, 0.14, 6, postCount), fenceMat);
    rail.rotation.x = Math.PI / 2; rail.position.y = 1.35; scene.add(rail);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(HEAL_RADIUS, HEAL_RADIUS + 0.35, 0.18, 40), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 }));
    base.position.y = 0.09; base.receiveShadow = true; scene.add(base);
    const ring = new THREE.Mesh(new THREE.RingGeometry(HEAL_RADIUS - 0.5, HEAL_RADIUS, 48), new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.2; scene.add(ring);

    safeShieldMat = new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(CAT_FORBIDDEN_RADIUS, CAT_FORBIDDEN_RADIUS, 3.4, 40, 1, true), safeShieldMat);
    shield.position.y = 1.7; scene.add(shield);

    const healCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x059669, emissiveIntensity: 0.65 }));
    healCrystal.position.y = 1.55; healCrystal.name = 'healCrystal'; scene.add(healCrystal);

    interactionRing = new THREE.Mesh(
        new THREE.RingGeometry(1.05, 1.18, 40),
        new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    interactionRing.rotation.x = -Math.PI / 2;
    interactionRing.visible = false;
    scene.add(interactionRing);

    buildLionDen(scene, addBoxColliderProp, solidColliders);
    buildLandscape(scene, solidColliders);

    // Platformlar & Ağaçlar
    addBoxColliderProp(13, 8, 3.6, 1.0, 3.6, 0x94a3b8);
    addBoxColliderProp(17, 8, 3.2, 1.9, 3.2, 0x64748b);
    addBoxColliderProp(21, 8, 3.0, 2.8, 3.0, 0x475569);
    addBoxColliderProp(-14, 10, 3.2, 1.2, 2.6, 0x78716c);
    addBoxColliderProp(-17, 12, 2.8, 2.1, 2.8, 0x57534e);
    addBoxColliderProp(0, -16, 4.4, 1.3, 3.4, 0x78716c);
    [[-24, -18], [-28, 6], [-22, 24], [-6, 28], [12, 27], [27, 19], [30, -4], [25, -24], [8, -31], [-14, -30], [-33, -8], [33, 12]].forEach(([x, z]) => {
        addCylinderColliderProp(x, z, 0.55, 3.6, 0x6b4226, true);
    });

    // Toplanabilir salamlar
    [
        { x: 17, z: 8, y: 2.5, type: 'baharatli' },
        { x: 21, z: 8, y: 3.4, type: 'altin' },
        { x: -17, z: 12, y: 2.7, type: 'baharatli' },
        { x: 0, z: -16, y: 1.9, type: 'baharatli' },
        { x: -24, z: -8, y: 0.7, type: 'baharatli' },
        { x: 25, z: -12, y: 0.7, type: 'altin' }
    ].forEach((s) => {
        const m = new THREE.Mesh(
            new THREE.CylinderGeometry(0.38, 0.38, 0.12, 16),
            new THREE.MeshStandardMaterial({ map: salamiTextures[s.type], emissive: s.type === 'altin' ? 0xf59e0b : 0xea580c, emissiveIntensity: 0.35 })
        );
        m.position.set(s.x, s.y, s.z); m.rotation.x = Math.PI / 2; scene.add(m);
        pickups.push({ id: `${s.x},${s.z}`, mesh: m, type: s.type, baseY: s.y, active: true, respawnAt: 0 });
    });

    window.addEventListener('resize', handleResize);
}

// ============================================================
// SALAM FIRLATMA & YAKALAMA
// ============================================================
function segmentSphereHit(a, b, center, radius) {
    const ab = new THREE.Vector3().subVectors(b, a);
    const abLenSq = ab.lengthSq();
    if (abLenSq < 0.00001) return a.distanceToSquared(center) <= radius * radius;
    const t = clampVal(new THREE.Vector3().subVectors(center, a).dot(ab) / abLenSq, 0, 1);
    const closest = new THREE.Vector3().copy(a).addScaledVector(ab, t);
    return closest.distanceToSquared(center) <= radius * radius;
}

function spawnBurst(pos, color, count = 8, speed = 4.2, life = 0.55) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), mat);
        m.position.copy(pos); scene.add(m);
        particles.push({ mesh: m, vel: new THREE.Vector3((Math.random() - 0.5) * speed * 2, 1.8 + Math.random() * speed, (Math.random() - 0.5) * speed * 2), life, maxLife: life });
    }
}

function throwSalami() {
    if (!gameStarted || wikiOpen || combat.isOpen() || gameOver || throwCooldown > 0) return;
    sound.unlock();
    if (state.inSafeZone) {
        sound.playBlocked();
        showToast('🛡️ Güvenli Bölgeden salam atılamaz!', 'bg-emerald-600');
        return;
    }
    const type = state.selectedSalami;
    if (!consumeSalami(state, type)) {
        if (type === 'klasik') {
            showToast(`🥩 Klasik salam bitti! +1 salam için ${classicRefillSeconds(state)} sn.`, 'bg-slate-700');
        } else {
            selectSalami('klasik');
            showToast('Stok bitti, Klasik Salam seçildi.', 'bg-slate-700');
        }
        updateHUD();
        return;
    }
    updateHUD(); saveGame();
    throwCooldown = 0.24;

    yawObject.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);

    const origin = new THREE.Vector3(), dir = new THREE.Vector3(), camQuat = new THREE.Quaternion();
    camera.getWorldPosition(origin);
    camera.getWorldDirection(dir).normalize();
    camera.getWorldQuaternion(camQuat);
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camQuat).normalize();
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camQuat).normalize();

    const spawnPos = origin.clone().addScaledVector(camRight, 0.22).addScaledVector(camUp, -0.18).addScaledVector(dir, 0.65);
    if (spawnPos.y < 0.35) spawnPos.y = 0.35;

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16), new THREE.MeshStandardMaterial({ map: salamiTextures[type], roughness: 0.45 }));
    disc.position.copy(spawnPos); disc.castShadow = true; scene.add(disc);

    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34, 16), new THREE.MeshBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(spawnPos.x, 0.04, spawnPos.z); scene.add(shadow);

    projectiles.push({ mesh: disc, shadow, type, prevPos: spawnPos.clone(), vel: new THREE.Vector3(dir.x * THROW_SPEED, dir.y * THROW_SPEED + 1.8, dir.z * THROW_SPEED), life: 4.5 });
    const ret = document.getElementById('reticle');
    if (ret) { ret.classList.remove('reticle-pulse'); void ret.offsetWidth; ret.classList.add('reticle-pulse'); }
    sound.playThrow();
}

function startCatchSequence(cat, salamiType) {
    if (cat.catching) return;
    const chance = combat.getCatchChance(cat, salamiType);
    const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 20, 16),
        new THREE.MeshBasicMaterial({ color: salamiType === 'altin' ? 0xfacc15 : (salamiType === 'baharatli' ? 0xf97316 : 0xfb7185), wireframe: true, transparent: true, opacity: 0.85 })
    );
    sphere.position.set(0, 0.78, 0); cat.group.add(sphere);
    cat.catching = { sphere, chance, shakesLeft: Math.random() < 0.4 ? 2 : 3, timer: 0.55 };
    sound.playTick();
}

function cancelCatch(cat, reason) {
    if (!cat.catching) return;
    cat.group.remove(cat.catching.sphere);
    cat.catching = null; cat.dashTimer = 1.6;
    sound.playEscape();
    if (reason) showToast(reason, 'bg-amber-600');
}

function completeCatch(cat, idx) {
    spawnBurst(cat.group.position.clone().add(new THREE.Vector3(0, 0.9, 0)), cat.isShiny ? 0xfde047 : 0x34d399, 18, 6.0, 0.8);
    scene.remove(cat.group); cats.splice(idx, 1);

    const sp = cat.species, isNew = !state.dex[sp];
    if (!state.dex[sp]) state.dex[sp] = { count: 0, shiny: false, shinyCount: 0 };
    state.dex[sp].count++;
    if (cat.isShiny) { state.dex[sp].shiny = true; state.dex[sp].shinyCount = (state.dex[sp].shinyCount || 0) + 1; }

    state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.comboTimer = 8.0;
    const pts = Math.round(cat.cfg.points * (cat.isShiny ? 2.5 : 1) * (1 + (state.combo - 1) * 0.25));
    state.score += pts; state.highScore = Math.max(state.highScore, state.score);

    if (cat.cfg.isBoss) { lionRecoveryAt=Math.max(lionRecoveryAt,Date.now()+LION_RECOVERY_MS);lionCaptured=true; }
    const rewards = cat.cfg.isBoss ? {baharatli:0,altin:cat.defeatAwarded ? 0 : 3} : rollSalamiRewards(cat.cfg);
    state.inventory.baharatli += rewards.baharatli;
    state.inventory.altin += rewards.altin;
    const rewardMessages = [];
    if (rewards.baharatli) rewardMessages.push('+1 Baharatlı Salam');
    if (rewards.altin) rewardMessages.push(`+${rewards.altin} Altın Salam`);
    const bonusMsg = rewardMessages.length ? ' (' + rewardMessages.join(' · ') + '!)' : '';

    saveGame();
    sound.playCatch(cat.isShiny || cat.cfg.rarity === 'Efsanevi' || cat.cfg.rarity === 'Mitik');
    showToast(`${isNew ? '🎉 YENİ! ' : '✅ '}${cat.isShiny ? '✨ PARLAK ' : ''}${cat.cfg.name} yakalandı! +${pts}${bonusMsg}`, cat.isShiny ? 'bg-amber-500' : 'bg-emerald-600');
    updateHUD(); if (!cat.cfg.isBoss) spawnCat();
}

function syncLionBoss() {
    for (let i=cats.length-1;i>=0;i--) if(cats[i].cfg.isBoss) {
        scene.remove(cats[i].group);cats.splice(i,1);
    }
    // Yakalanmış boss, bir sonraki karşılaşmaya kadar haritada görünmez.
    if (lionCaptured && lionRecoveryAt>Date.now()) return;
    const lion=buildCatMesh('aslan',false,false);
    lion.group.position.set(LION_DEN.x,0,LION_DEN.z);
    lion.combatStats=makeStats(lion.cfg);
    if(lionRecoveryAt>Date.now()) {lion.combatStats.hp=0;lion.defeatAwarded=true;}
    scene.add(lion.group);cats.push(lion);
}

function updateWildRecovery() {
    const now=Date.now();
    if(combat.isOpen()) return;
    for(const cat of cats) {
        if(!cat.recovery || cat.catching) continue;
        const fraction=Math.min(1,(now-cat.recovery.start)/10000);
        cat.combatStats.hp=Math.round(cat.recovery.hp+(cat.combatStats.maxHp-cat.recovery.hp)*fraction);
        if(fraction>=1) delete cat.recovery;
    }
    if(lionRecoveryAt>0 && now>=lionRecoveryAt && !cats.some(cat=>cat.cfg.isBoss&&cat.catching)) {
        lionRecoveryAt=0;lionCaptured=false;syncLionBoss();saveGame();
    }
}

function spawnCat() {
    const normalKeys = SPECIES_KEYS.filter(key => !CAT_SPECIES[key].isBoss);
    const sp = normalKeys[Math.floor(Math.random() * normalKeys.length)];
    const activeShinyCount = cats.filter((c) => c.isShiny).length;
    const isShiny = (activeShinyCount < MAX_ACTIVE_WILD_SHINY && Math.random() < SHINY_RATE);
    const cat = buildCatMesh(sp, isShiny, false);
    const angle = Math.random() * Math.PI * 2;
    // Kediler çit boyunca değil, güvenli alan çevresindeki çayırda doğsun.
    const minDist = CAT_FORBIDDEN_RADIUS + 4;
    const maxDist = Math.max(minDist, WORLD_RADIUS * 0.50);
    const dist = minDist + Math.random() * (maxDist - minDist);
    const pos = resolveHorizontal(Math.cos(angle) * dist, Math.sin(angle) * dist, 0.7, 0);
    cat.group.position.set(pos.x, 0, pos.z);
    scene.add(cat.group); cats.push(cat);
    if (isShiny && gameStarted) {
        sound.playShinySpawn();
        showToast(`✨ NADİR! Etrafta PARLAK ${cat.cfg.name} belirdi!`, 'bg-amber-500');
    }
}

// ============================================================
// YOLDAŞ, KEDİDEKS, HUD & RADAR
// ============================================================
function updateCompanionMesh() {
    if (companionObj) { scene.remove(companionObj.group); companionObj = null; }
    const badge = document.getElementById('companionBadge');
    if (!state.companionSpecies || !CAT_SPECIES[state.companionSpecies]) {
        if (badge) badge.classList.add('hidden');
        return;
    }
    const cfg = CAT_SPECIES[state.companionSpecies];
    companionObj = buildCatMesh(state.companionSpecies, state.companionShiny, true);
    companionObj.group.scale.multiplyScalar(0.88);
    companionObj.group.position.set(state.player.x + 2.8, 0, state.player.z);
    companionObj.isCompanion = true;
    scene.add(companionObj.group);
    if (badge) badge.classList.remove('hidden');
    const bt = document.getElementById('companionBadgeText');
    if (bt) bt.textContent = `Yoldaş: ${state.companionShiny ? '✨ ' : ''}${cfg.name}`;
}

function renderKedideks() {
    const grid = document.getElementById('dexTabPanel');
    grid.innerHTML = '';
    let discovered = 0, shinyTotal = 0;

    for (const sp of SPECIES_KEYS) {
        const cfg = CAT_SPECIES[sp], entry = state.dex[sp];
        if (entry && entry.count > 0) discovered++;
        if (entry && entry.shiny) shinyTotal++;
        if (dexFilter === 'caught' && !entry) continue;
        if (dexFilter === 'missing' && entry) continue;

        const card = document.createElement('div');
        card.className = 'rounded-2xl p-3 border text-center flex flex-col justify-between transition ' + (entry ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-200/80 border-slate-300 opacity-80');
        const rarCol = RARITY_COLORS[cfg.rarity] || '#cbd5e1';
        const el = getElement(cfg.element);
        const isComp = state.companionSpecies === sp;
        card.innerHTML =
            `<div>
                <div class="text-3xl mb-1">${entry ? cfg.icon : '❓'}</div>
                <div class="text-sm font-bold text-slate-900">${entry ? cfg.name : 'Bilinmiyor'}</div>
                <div class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-1" style="background:${rarCol}44; color:#0f172a">${cfg.rarity}</div>
                <div class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 ml-1" style="background:${el.color}33; color:#0f172a">${el.icon} ${getCatElementLabel(cfg)}</div>
                <div class="text-[11px] text-slate-600 mt-1">${entry ? cfg.desc : 'Bu türü henüz keşfetmedin.'}</div>
                ${entry ? `<div class="text-[11px] font-bold text-slate-800 mt-1">Yakalanan: ${entry.count}</div>` : ''}
                ${entry && entry.shiny ? '<div class="text-[10px] font-bold text-amber-600 mt-0.5">✨ Parlak Yakalandı</div>' : ''}
            </div>`;
        if (entry) {
            const btn = document.createElement('button');
            btn.type = 'button'; btn.tabIndex = -1;
            btn.className = 'mt-2 w-full py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ' + (isComp ? 'bg-pink-600 hover:bg-pink-700 text-white' : 'bg-slate-900 hover:bg-emerald-600 text-white');
            btn.textContent = isComp ? 'Yoldaştan Çıkar' : 'Yoldaş Yap';
            btn.onclick = () => {
                btn.blur();
                if (isComp) {
                    state.companionSpecies = null; state.companionShiny = false;
                    showToast('Yoldaş dinlenmeye çekildi.', 'bg-slate-700');
                } else {
                    state.companionSpecies = sp; state.companionShiny = !!state.dex[sp].shiny;
                    showToast(`♥ ${cfg.name} artık yoldaşın!`, 'bg-pink-600');
                }
                updateCompanionMesh(); saveGame(); renderKedideks();
            };
            card.appendChild(btn);
        }
        grid.appendChild(card);
    }
    document.getElementById('dexProgressText').textContent = `${discovered} / ${SPECIES_KEYS.length} Tür Keşfedildi · ${shinyTotal} ✨ Parlak`;
    updateHUD();
}

function selectSalami(type) {
    if (type !== 'klasik' && (state.inventory[type] || 0) <= 0) return;
    state.selectedSalami = type;
    if (heldSalamiMesh) heldSalamiMesh.material.map = salamiTextures[type];
    document.querySelectorAll('.salami-slot').forEach((b) => b.classList.toggle('slot-active', b.dataset.salami === type));
}

function updateClassicStockHUD() {
    const count = document.getElementById('countKlasik');
    const refill = document.getElementById('classicRefillLabel');
    const countText = `${state.inventory.klasik}/${CLASSIC_STOCK_LIMIT}`;
    const refillText = state.inventory.klasik < CLASSIC_STOCK_LIMIT
        ? `+1: ${classicRefillSeconds(state)} sn` : 'Stok dolu';
    if (count && count.textContent !== countText) count.textContent = countText;
    if (refill && refill.textContent !== refillText) refill.textContent = refillText;
}

function updateHUD() {
    updateClassicStockHUD();
    document.getElementById('hpBar').style.width = clampVal((state.hp / state.maxHp) * 100, 0, 100) + '%';
    document.getElementById('hpText').textContent = `${Math.round(state.hp)} / ${state.maxHp}`;
    document.getElementById('scoreText').textContent = state.score;
    const comboEl = document.getElementById('comboText');
    if (state.combo > 1 && state.comboTimer > 0) { comboEl.classList.remove('hidden'); comboEl.textContent = `x${state.combo} Kombo!`; }
    else comboEl.classList.add('hidden');
    const dexStr = `${Object.keys(state.dex).length}/${SPECIES_KEYS.length}`;
    document.getElementById('dexHudText').textContent = dexStr;
    document.getElementById('dexBadge').textContent = dexStr;
    document.getElementById('countBaharatli').textContent = '×' + (state.inventory.baharatli || 0);
    document.getElementById('countAltin').textContent = '×' + (state.inventory.altin || 0);
}

function showToast(text, bgClass = 'bg-slate-900') {
    const c = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'px-4 py-1.5 rounded-full text-white text-xs font-bold shadow-lg transition-opacity duration-300 text-center border border-white/20 ' + bgClass;
    el.textContent = text; c.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 320); }, 2800);
}

function triggerDamageFlash() {
    const df = document.getElementById('damageFlash');
    if (!df) return;
    df.style.opacity = '1';
    setTimeout(() => { df.style.opacity = '0'; }, 160);
}

const radarCtx = document.getElementById('radarCanvas').getContext('2d');
function drawRadar(elapsed) {
    const w = 128, h = 128, cx = w / 2, cy = h / 2, scale = (w * 0.46) / WORLD_RADIUS;
    radarCtx.clearRect(0, 0, w, h);
    radarCtx.fillStyle = 'rgba(15, 23, 42, 0.80)';
    radarCtx.beginPath(); radarCtx.arc(cx, cy, w / 2 - 1, 0, Math.PI * 2); radarCtx.fill();

    drawLandscapeRadar(radarCtx,cx,cy,scale);

    radarCtx.fillStyle = 'rgba(16, 185, 129, 0.38)'; radarCtx.strokeStyle = '#34d399'; radarCtx.lineWidth = 1.5;
    radarCtx.beginPath(); radarCtx.arc(cx, cy, HEAL_RADIUS * scale, 0, Math.PI * 2); radarCtx.fill(); radarCtx.stroke();

    radarCtx.fillStyle='rgba(217,151,55,0.4)';radarCtx.strokeStyle='#f59e0b';
    radarCtx.beginPath();radarCtx.arc(cx+LION_DEN.x*scale,cy+LION_DEN.z*scale,LION_DEN.radius*scale,0,Math.PI*2);
    radarCtx.fill();radarCtx.stroke();
    radarCtx.fillStyle='#fcd34d';radarCtx.font='bold 10px sans-serif';radarCtx.fillText('A',cx+LION_DEN.x*scale-3,cy+LION_DEN.z*scale+3);
    for (const col of solidColliders) {
        radarCtx.fillStyle = 'rgba(148, 163, 184, 0.45)';
        radarCtx.beginPath(); radarCtx.arc(cx + col.x * scale, cy + col.z * scale, 2, 0, Math.PI * 2); radarCtx.fill();
    }
    for (const c of cats) {
        const px = cx + c.group.position.x * scale, py = cy + c.group.position.z * scale;
        if (c.isShiny) {
            radarCtx.fillStyle = '#fde047';
            radarCtx.beginPath(); radarCtx.arc(px, py, 3.6 + Math.sin(elapsed * 9) * 1.4, 0, Math.PI * 2); radarCtx.fill();
        } else {
            radarCtx.fillStyle = c.cfg.grumpy ? '#ef4444' : (RARITY_COLORS[c.cfg.rarity] || '#ffffff');
            radarCtx.beginPath(); radarCtx.arc(px, py, 2.5, 0, Math.PI * 2); radarCtx.fill();
        }
    }
    if (companionObj) {
        radarCtx.fillStyle = '#f472b6';
        radarCtx.beginPath(); radarCtx.arc(cx + companionObj.group.position.x * scale, cy + companionObj.group.position.z * scale, 3.4, 0, Math.PI * 2); radarCtx.fill();
    }
    radarCtx.save();
    radarCtx.translate(cx + state.player.x * scale, cy + state.player.z * scale);
    radarCtx.rotate(-yaw);
    radarCtx.fillStyle = '#ffffff';
    radarCtx.beginPath(); radarCtx.moveTo(0, -6); radarCtx.lineTo(-4.5, 4.5); radarCtx.lineTo(4.5, 4.5); radarCtx.closePath(); radarCtx.fill();
    radarCtx.restore();
}

// ============================================================
// OLAYLAR
// ============================================================
function bindEvents() {
    const canvas = document.getElementById('game-canvas');
    document.getElementById('startBtn').addEventListener('click', (e) => { e.currentTarget.blur(); startGame(); });
    document.getElementById('restartBtn').addEventListener('click', (e) => {
        e.currentTarget.blur();
        gameOver = false; state.hp = state.maxHp;
        state.player.x = 0; state.player.z = 0; state.player.y = 0; state.player.vy = 0;
        resetAllInputs(); sanitizePlayerPhysics(); updateHUD(); focusCanvas(); syncUI();
    });
    document.getElementById('kedideksBtn').addEventListener('click', (e) => { e.currentTarget.blur(); openWiki('dex'); });
    document.getElementById('dexCloseBtn').addEventListener('click', (e) => { e.currentTarget.blur(); closeWiki(true); });
    document.getElementById('dexBackBtn').addEventListener('click', (e) => { e.currentTarget.blur(); closeWiki(true); });
    document.getElementById('tabDexBtn').addEventListener('click', (e) => { e.currentTarget.blur(); switchWikiTab('dex'); });
    document.getElementById('tabSaveBtn').addEventListener('click', (e) => { e.currentTarget.blur(); switchWikiTab('save'); });
    document.getElementById('lockStatusBtn').addEventListener('click', (e) => { e.currentTarget.blur(); focusCanvas(); safeRequestPointerLock(); });
    document.getElementById('fullscreenBtn').addEventListener('click', (e) => {
        e.currentTarget.blur();
        try {
            if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
            else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
        } catch (_) {}
        focusCanvas();
    });
    document.getElementById('combatBtn').addEventListener('click', (e) => { e.currentTarget.blur(); startCompanionBattle(); });
    document.getElementById('muteBtn').addEventListener('click', (e) => {
        e.currentTarget.blur(); sound.muted = !sound.muted;
        syncSoundControls();
        saveGame(); focusCanvas();
    });

    document.querySelectorAll('.salami-slot').forEach((btn) => {
        btn.addEventListener('click', () => { btn.blur(); selectSalami(btn.dataset.salami); focusCanvas(); });
    });
    document.querySelectorAll('.dex-filter-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            btn.blur(); dexFilter = btn.dataset.filter;
            document.querySelectorAll('.dex-filter-btn').forEach((b) => {
                const active = b.dataset.filter === dexFilter;
                b.className = 'dex-filter-btn px-3 py-1 rounded-full text-xs font-bold cursor-pointer ' + (active ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-800');
            });
            renderKedideks();
        });
    });

    document.querySelectorAll('.hud-interactive').forEach((el) => {
        el.addEventListener('mouseenter', () => { isOverHUD = true; });
        el.addEventListener('mouseleave', () => { isOverHUD = false; });
    });

    document.getElementById('exportCodeBtn').addEventListener('click', (e) => {
        e.currentTarget.blur();
        try {
            const code = encodeSaveCode(buildSavePayload());
            document.getElementById('exportCodeBox').value = code;
            const copied = copyTextSafe(code);
            showToast(copied ? '✅ Kayıt kodu kopyalandı!' : '📋 Kodu kutudan kopyalayabilirsin.', 'bg-sky-600');
        } catch (_) { showToast('Kayıt kodu oluşturulamadı.', 'bg-rose-600'); }
    });
    document.getElementById('downloadJsonBtn').addEventListener('click', (e) => {
        e.currentTarget.blur();
        try {
            const blob = new Blob([JSON.stringify(buildSavePayload(), null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = 'kedi_yakalama_kayit.json';
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            showToast('⬇️ kedi_yakalama_kayit.json indirildi!', 'bg-indigo-600');
        } catch (_) { showToast('Dosya indirilemedi.', 'bg-amber-600'); }
    });
    document.getElementById('importCodeBtn').addEventListener('click', (e) => {
        e.currentTarget.blur();
        try {
            applySaveData(decodeSaveCode(document.getElementById('importCodeBox').value));
            saveGame(); renderKedideks();
            showToast('✅ Kayıt başarıyla yüklendi!', 'bg-emerald-600');
        } catch (_) { showToast('⚠️ Geçersiz kayıt kodu!', 'bg-rose-600'); }
    });
    document.getElementById('uploadJsonBtn').addEventListener('click', (e) => { e.currentTarget.blur(); document.getElementById('importFileInput').click(); });
    document.getElementById('importFileInput').addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try { applySaveData(decodeSaveCode(String(reader.result || ''))); saveGame(); renderKedideks(); showToast('✅ Dosyadan kayıt yüklendi!', 'bg-emerald-600'); }
            catch (_) { showToast('⚠️ Geçersiz kayıt dosyası!', 'bg-rose-600'); }
        };
        reader.readAsText(file);
    });
    document.getElementById('resetSaveBtn').addEventListener('click', (e) => {
        e.currentTarget.classList.add('hidden');
        document.getElementById('resetConfirmGroup').classList.remove('hidden');
    });
    document.getElementById('resetCancelBtn').addEventListener('click', () => {
        document.getElementById('resetConfirmGroup').classList.add('hidden');
        document.getElementById('resetSaveBtn').classList.remove('hidden');
    });
    document.getElementById('resetYesBtn').addEventListener('click', (e) => {
        e.currentTarget.blur();
        combat.reset();
        lionRecoveryAt=0;syncLionBoss();
        state.dex = {}; state.score = 0; state.highScore = 0; state.combo = 0; state.bestCombo = 0;
        state.inventory = { klasik: CLASSIC_STOCK_LIMIT, baharatli: 12, altin: 0 };
        state.classicRefillAt = 0;
        for (const p of pickups) { p.respawnAt = 0; p.active = true; p.mesh.visible = true; }
        selectSalami('klasik');
        state.companionSpecies = null; state.companionShiny = false;
        safeStorage.removeItem(SAVE_KEY);
        updateCompanionMesh(); updateHUD(); syncStorageUI(); renderKedideks();
        document.getElementById('resetConfirmGroup').classList.add('hidden');
        document.getElementById('resetSaveBtn').classList.remove('hidden');
        showToast('🗑️ Tüm kayıt sıfırlandı.', 'bg-slate-700');
    });

    const volumeSlider = document.getElementById('volumeSlider');
    if (volumeSlider) {
        volumeSlider.addEventListener('input', () => {
            sound.unlock();
            sound.setVolume(Number(volumeSlider.value) / 100);
            syncSoundControls();
            saveGame();
        });
    }

    const sensSlider = document.getElementById('mouseSensSlider');
    const sensVal = document.getElementById('mouseSensVal');
    if (sensSlider) {
        sensSlider.addEventListener('input', () => {
            mouseSens = parseFloat(sensSlider.value) || 0.0022;
            if (sensVal) sensVal.textContent = (mouseSens * 1000).toFixed(1);
            saveGame();
        });
    }

    document.addEventListener('pointerlockchange', () => { isPointerLocked = (document.pointerLockElement === canvas); resetAllInputs(); syncUI(); });
    document.addEventListener('pointerlockerror', () => { isPointerLocked = false; syncUI(); });
    window.addEventListener('blur', resetAllInputs);
    document.addEventListener('visibilitychange', resetAllInputs);

    window.addEventListener('keydown', (e) => {
        const code = e.code;
        const activeTag = document.activeElement ? document.activeElement.tagName : '';
        const typingInBox = (activeTag === 'TEXTAREA' || activeTag === 'INPUT');
        if (code === 'Tab' && !typingInBox) e.preventDefault();
        if ((code === 'KeyK' || code === 'Tab') && !typingInBox) {
            e.preventDefault();
            if (!e.repeat && gameStarted && !gameOver && !combat.isOpen()) wikiOpen ? closeWiki(false) : openWiki('dex');
            return;
        }
        if (code === 'Escape' && wikiOpen) { e.preventDefault(); if (!e.repeat) closeWiki(false); return; }
        if (!gameStarted || wikiOpen || combat.isOpen() || gameOver || typingInBox) return;
        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault();
        keys[code] = true;
        if (code === 'KeyL' && !e.repeat) { safeRequestPointerLock(); return; }
        if (code === 'KeyV' && !e.repeat) { sound.muted = !sound.muted; syncSoundControls(); saveGame(); return; }
        if (code === 'KeyC' && !e.repeat) { crosshairEnabled = !crosshairEnabled; syncUI(); return; }
        if (code === 'Digit1') selectSalami('klasik');
        if (code === 'Digit2') selectSalami('baharatli');
        if (code === 'Digit3') selectSalami('altin');
        if (code === 'KeyG' && !e.repeat) startCompanionBattle();
        if (code === 'KeyF' && !e.repeat) throwSalami();
        if (code === 'Space' && !e.repeat) { spaceJustPressed = true; jumpBufferTimer = 0.14; }
    }, { capture: true, passive: false });

    window.addEventListener('keyup', (e) => { keys[e.code] = false; }, { capture: true, passive: false });
    window.addEventListener('wheel', (e) => {
        if (!gameStarted || wikiOpen || combat.isOpen() || gameOver) return;
        const order = ['klasik', 'baharatli', 'altin'];
        const idx = (order.indexOf(state.selectedSalami) + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length;
        if (order[idx] === 'klasik' || (state.inventory[order[idx]] || 0) > 0) selectSalami(order[idx]);
    }, { passive: true });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
        if (!gameStarted || wikiOpen || combat.isOpen() || gameOver || isOverHUD) return;
        sound.unlock(); focusCanvas();
        if (!isPointerLocked) safeRequestPointerLock();
        if (e.button === 0) mouseDown = true;
        if (e.button === 1 || e.button === 2) rightMouseDown = true;
        isDragging = false; dragMoved = 0; lastMouseX = e.clientX; lastMouseY = e.clientY;
    });
    window.addEventListener('mousemove', (e) => {
        if (!gameStarted || wikiOpen || combat.isOpen() || gameOver) return;
        if (isPointerLocked) {
            pendingMouseDX += clampVal(e.movementX || 0, -60, 60);
            pendingMouseDY += clampVal(e.movementY || 0, -60, 60);
        } else if ((mouseDown || rightMouseDown) && !isOverHUD) {
            const mx = e.clientX - lastMouseX, my = e.clientY - lastMouseY;
            dragMoved += Math.abs(mx) + Math.abs(my);
            if (dragMoved > 6 || rightMouseDown) {
                isDragging = true;
                pendingMouseDX += mx * 1.45; pendingMouseDY += my * 1.45;
            }
            lastMouseX = e.clientX; lastMouseY = e.clientY;
        }
    });
    window.addEventListener('mouseup', (e) => {
        if (!gameStarted || wikiOpen || combat.isOpen() || gameOver) return;
        if (e.button === 0 && mouseDown && !isDragging && e.target === canvas) throwSalami();
        if (e.button === 0) mouseDown = false;
        if (e.button === 1 || e.button === 2) rightMouseDown = false;
        isDragging = false; dragMoved = 0;
    });
}

// ============================================================
// ANA OYUN DÖNGÜSÜ
// ============================================================
function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now; elapsedTime += dt;

    const healCrystal = scene.getObjectByName('healCrystal');
    if (healCrystal) { healCrystal.rotation.y += dt * 1.6; healCrystal.position.y = 1.55 + Math.sin(elapsedTime * 2.5) * 0.14; }
    if (safeShieldMat) { shieldPulse = Math.max(0, shieldPulse - dt * 1.8); safeShieldMat.opacity = 0.10 + shieldPulse * 0.25 + Math.sin(elapsedTime * 2.2) * 0.03; }

    if (gameStarted && !gameOver) {
        if (refillClassicStock(state) > 0) { updateHUD(); combat.refresh(); saveGame(); }
        updateClassicStockHUD();
        updateWildRecovery();
    }

    if (gameStarted && !wikiOpen && !combat.isOpen() && !gameOver) {
        if (throwCooldown > 0) throwCooldown = Math.max(0, throwCooldown - dt);
        if (state.comboTimer > 0) { state.comboTimer -= dt; if (state.comboTimer <= 0) state.combo = 0; }

        if (pendingMouseDX !== 0 || pendingMouseDY !== 0) {
            yaw -= pendingMouseDX * mouseSens;
            pitch = clampVal(pitch - pendingMouseDY * mouseSens, -MAX_PITCH, MAX_PITCH);
            pendingMouseDX = 0; pendingMouseDY = 0;
        }
        if (keys['KeyQ']) yaw += TURN_SPEED * dt;
        if (keys['KeyE']) yaw -= TURN_SPEED * dt;
        applyCameraAngles();

        const moveF = (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) - (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0);
        const moveR = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
        const moving = (moveF !== 0 || moveR !== 0);
        const spd = (keys['ShiftLeft'] || keys['ShiftRight'] ? 10.5 : 6.6);
        if (moving) {
            let vx = (-Math.sin(yaw)) * moveF + (Math.cos(yaw)) * moveR;
            let vz = (-Math.cos(yaw)) * moveF + (-Math.sin(yaw)) * moveR;
            const len = Math.hypot(vx, vz) || 1;
            const res = resolveHorizontal(state.player.x + (vx / len) * spd * dt, state.player.z + (vz / len) * spd * dt, PLAYER_RADIUS, state.player.y);
            state.player.x = res.x; state.player.z = res.z;
            if (state.player.grounded) state.headBobPhase += dt * (spd > 8 ? 14 : 9.5);
        }

        coyoteTimer = state.player.grounded ? 0.12 : Math.max(0, coyoteTimer - dt);
        if (jumpBufferTimer > 0) jumpBufferTimer = Math.max(0, jumpBufferTimer - dt);
        if ((spaceJustPressed || jumpBufferTimer > 0) && coyoteTimer > 0) {
            state.player.vy = JUMP_VEL; state.player.grounded = false; coyoteTimer = 0; jumpBufferTimer = 0; sound.playJump();
        }
        spaceJustPressed = false;

        const previousFootY = state.player.y;
        state.player.vy -= GRAVITY * dt; state.player.y += state.player.vy * dt;
        // İnin tavanı yukarı zıplayınca da katı olsun; giriş altı açık kalır.
        if (state.player.vy > 0) for (const col of solidColliders) {
            if (!(col.bottomY > 0) || col.type !== 'box') continue;
            const under = Math.abs(state.player.x-col.x) < col.halfW+PLAYER_RADIUS &&
                Math.abs(state.player.z-col.z) < col.halfD+PLAYER_RADIUS;
            if (under && previousFootY+EYE_HEIGHT <= col.bottomY &&
                state.player.y+EYE_HEIGHT >= col.bottomY) {
                state.player.y=Math.max(0,col.bottomY-EYE_HEIGHT);state.player.vy=0;
            }
        }
        const supportY = getSupportHeight(state.player.x, state.player.z, state.player.y, PLAYER_RADIUS);
        if (state.player.y <= supportY) { state.player.y = supportY; state.player.vy = 0; state.player.grounded = true; }
        else state.player.grounded = false;

        const bob = (moving && state.player.grounded) ? Math.sin(state.headBobPhase) * 0.055 : 0;
        yawObject.position.set(state.player.x, state.player.y + EYE_HEIGHT + bob, state.player.z);

        const nowSafe = (Math.hypot(state.player.x, state.player.z) <= HEAL_RADIUS);
        if (nowSafe) combat.heal();
        if (nowSafe !== state.inSafeZone) { state.inSafeZone = nowSafe; syncUI(); }
        if (state.inSafeZone && state.hp < state.maxHp) { state.hp = Math.min(state.maxHp, state.hp + 18 * dt); sound.playHeal(); updateHUD(); }

        for (let pk = 0; pk < pickups.length; pk++) {
            const p = pickups[pk];
            if (!p.active) { if (Date.now() >= p.respawnAt) { p.active = true; p.mesh.visible = true; p.respawnAt = 0; } continue; }
            p.mesh.rotation.z += dt * 2.2; p.mesh.position.y = p.baseY + Math.sin(elapsedTime * 3 + pk) * 0.12;
            if (Math.hypot(state.player.x - p.mesh.position.x, state.player.z - p.mesh.position.z) < 1.35 && Math.abs(state.player.y - p.baseY) < 1.8) {
                p.active = false; p.mesh.visible = false; p.respawnAt = Date.now() + PICKUP_RESPAWN_MS[p.type];
                const gain = p.type === 'altin' ? 1 : 3;
                state.inventory[p.type] = (state.inventory[p.type] || 0) + gain;
                sound.playPickup(); showToast(`🥩 +${gain} ${p.type === 'altin' ? 'Altın' : 'Baharatlı'} Salam buldun!`, 'bg-amber-600');
                updateHUD(); saveGame();
            }
        }

        for (let pi = projectiles.length - 1; pi >= 0; pi--) {
            const proj = projectiles[pi];
            proj.life -= dt; proj.prevPos.copy(proj.mesh.position);
            proj.vel.y -= SALAMI_GRAVITY * dt; proj.mesh.position.addScaledVector(proj.vel, dt);
            proj.mesh.rotation.y += dt * 14; proj.mesh.rotation.x += dt * 6;
            if (proj.shadow) {
                proj.shadow.position.set(proj.mesh.position.x, 0.04, proj.mesh.position.z);
                proj.shadow.scale.setScalar(clampVal(1 - proj.mesh.position.y * 0.06, 0.35, 1.0));
            }
            let hit = false;
            for (const cat of cats) {
                if (cat.catching) continue;
                const center = cat.group.position.clone().add(new THREE.Vector3(0, 0.72 * cat.cfg.scale, 0));
                if (segmentSphereHit(proj.prevPos, proj.mesh.position, center, cat.hitRadius + 0.45)) {
                    startCatchSequence(cat, proj.type); spawnBurst(proj.mesh.position, 0xfb7185, 8, 3.5, 0.4); hit = true; break;
                }
            }
            if (hit || proj.mesh.position.y <= 0.08 || proj.life <= 0) {
                if (!hit && proj.mesh.position.y <= 0.08) spawnBurst(proj.mesh.position, 0xfda4af, 5, 2.5, 0.35);
                scene.remove(proj.mesh); if (proj.shadow) scene.remove(proj.shadow); projectiles.splice(pi, 1);
            }
        }

        for (let ki = cats.length - 1; ki >= 0; ki--) {
            const kc = cats[ki];
            if (kc.isCompanion) continue;
            if (kc.haloGroup) kc.haloGroup.rotation.y += dt * 2.5;
            if (kc.auraRing) kc.auraRing.rotation.z += dt * 1.8;
            if (kc.catching) {
                if (state.inSafeZone) { cancelCatch(kc, '🛡️ Güvenli Bölgeye girdiğin için yakalama iptal oldu!'); continue; }
                kc.catching.timer -= dt; kc.catching.sphere.rotation.y += dt * 5;
                kc.catching.sphere.rotation.z = Math.sin(elapsedTime * 22) * 0.28;
                if (kc.catching.timer <= 0) {
                    kc.catching.shakesLeft--;
                    if (kc.catching.shakesLeft <= 0) {
                        if (Math.random() < kc.catching.chance) completeCatch(kc, ki);
                        else cancelCatch(kc, `😿 ${kc.cfg.name} kurtuldu!`);
                    } else { kc.catching.timer = 0.55; sound.playTick(); }
                }
                continue;
            }

            if (kc.combatStats && kc.combatStats.hp <= 0) continue;
            const dxP = state.player.x - kc.group.position.x, dzP = state.player.z - kc.group.position.z;
            const distP = Math.hypot(dxP, dzP);
            // Aynı mesafe eşiğinde kaçış/dolaşma arasında titreşmesin.
            if (kc.cfg.skittish) {
                if (distP < 10) kc.fleeing = true;
                else if (distP > 14) kc.fleeing = false;
            }
            if (kc.attackCd > 0) kc.attackCd -= dt;
            if (kc.dashTimer > 0) kc.dashTimer -= dt;

            let moveSpeed = kc.cfg.speed * (kc.dashTimer > 0 ? 1.55 : 0.72);
            let dirX = 0, dirZ = 0;
            if (kc.cfg.isBoss) {
                const direction=lionDirection(kc,state.player,elapsedTime);
                dirX=direction.x;dirZ=direction.z;
                moveSpeed=kc.cfg.speed*(direction.aggressive?1.05:0.45);
                if(!kc.isCompanion && direction.aggressive && distP<2 && kc.attackCd<=0) {
                    kc.attackCd=1.5;state.hp=Math.max(0,state.hp-12);sound.playHurt();triggerDamageFlash();updateHUD();
                    if(state.hp<=0) {gameOver=true;safeExitPointerLock();document.getElementById('gameOverStats').textContent='Aslan bölgesinde yenildin.';syncUI();}
                }
            } else if (kc.cfg.grumpy && !state.inSafeZone && distP < 12) {
                dirX = dxP / (distP || 1); dirZ = dzP / (distP || 1); moveSpeed = kc.cfg.speed * 1.05;
                if (distP < 1.35 && kc.attackCd <= 0) {
                    kc.attackCd = 1.1; state.hp = Math.max(0, state.hp - 12);
                    sound.playHurt(); triggerDamageFlash(); updateHUD();
                    if (state.hp <= 0) {
                        gameOver = true; safeExitPointerLock();
                        document.getElementById('gameOverStats').textContent = `Skor: ${state.score} · Kedideks: ${Object.keys(state.dex).length}/${SPECIES_KEYS.length}`;
                        syncUI();
                    }
                }
            } else if (kc.cfg.skittish && kc.fleeing) {
                dirX = -dxP / (distP || 1); dirZ = -dzP / (distP || 1); moveSpeed = kc.cfg.speed * 1.2;
                kc.wanderAngle = Math.atan2(dirX, dirZ); kc.wanderTimer = 2;
            } else {
                const radius = Math.hypot(kc.group.position.x, kc.group.position.z);
                // İki eşik, dönüş ile dolaşma arasında her karede gidip gelmeyi önler.
                if (radius > WORLD_RADIUS * 0.55) kc.returningToMeadow = true;
                if (radius < WORLD_RADIUS * 0.40) kc.returningToMeadow = false;
                kc.wanderTimer -= dt;
                if (kc.returningToMeadow) {
                    kc.wanderAngle = Math.atan2(-kc.group.position.x, -kc.group.position.z);
                } else if (kc.wanderTimer <= 0) {
                    kc.wanderTimer = 1.8 + Math.random() * 2.5;
                    kc.wanderAngle += (Math.random() - 0.5) * 2.2;
                }
                dirX = Math.sin(kc.wanderAngle); dirZ = Math.cos(kc.wanderAngle);
            }

            // Sınır yönlendirmesi gerçek hareket vektörüne uygulanır:
            // kaçan/kovalayan kediler de çite doğru koşup sıkışmasın.
            const radius = Math.hypot(kc.group.position.x, kc.group.position.z);
            if (!kc.cfg.isBoss) {
                // Dış sınırdan dönüş tamamlanmadan kaçış yönüne geri geçme.
                if (radius > WORLD_RADIUS - 6 && !kc.avoidingFence) {
                    kc.avoidingFence = true;
                    const tangentX = -kc.group.position.z / radius;
                    const tangentZ = kc.group.position.x / radius;
                    kc.fenceTurnSide = dirX*tangentX + dirZ*tangentZ >= 0 ? 1 : -1;
                }
                if (radius < WORLD_RADIUS - 14) kc.avoidingFence = false;
                if (kc.avoidingFence && radius > 0.001) {
                    const radialX = kc.group.position.x / radius, radialZ = kc.group.position.z / radius;
                    const side = kc.fenceTurnSide || 1;
                    dirX = -radialX * 0.8 - radialZ * 0.6 * side;
                    dirZ = -radialZ * 0.8 + radialX * 0.6 * side;
                    kc.wanderAngle = Math.atan2(dirX,dirZ);
                    kc.wanderTimer = 2;
                }
            }
            let nx = kc.group.position.x + dirX * moveSpeed * dt, nz = kc.group.position.z + dirZ * moveSpeed * dt;
            if (Math.hypot(nx, nz) < CAT_FORBIDDEN_RADIUS) {
                shieldPulse = 0.8;
                const pa = Math.atan2(nz, nx);
                nx = Math.cos(pa) * CAT_FORBIDDEN_RADIUS; nz = Math.sin(pa) * CAT_FORBIDDEN_RADIUS;
                kc.wanderAngle = Math.atan2(nx, nz) + (Math.random() < 0.5 ? 0.9 : -0.9);
            }
            const res = resolveHorizontal(nx, nz, 0.55 * kc.cfg.scale, 0);
            kc.group.position.x = res.x; kc.group.position.z = res.z;
            kc.group.position.y = kc.cfg.hoppy ? Math.abs(Math.sin(elapsedTime * 7 + kc.animPhase)) * 0.28 : 0;
            if (Math.hypot(dirX, dirZ) > 0.01) {
                const targetYaw = Math.atan2(dirX, dirZ);
                const difference = Math.atan2(Math.sin(targetYaw-kc.group.rotation.y), Math.cos(targetYaw-kc.group.rotation.y));
                kc.group.rotation.y += difference * (1-Math.exp(-12*dt));
            }

            kc.animPhase += dt * moveSpeed * 2.2;
            const swing = Math.sin(kc.animPhase) * 0.45;
            if (kc.legs.length === 4) { kc.legs[0].rotation.x = swing; kc.legs[1].rotation.x = -swing; kc.legs[2].rotation.x = -swing; kc.legs[3].rotation.x = swing; }
            if (kc.tailPivot) kc.tailPivot.rotation.z = Math.sin(elapsedTime * 4.5 + ki) * 0.25;
            // Yakındaki vahşi kediler ara sıra miyavlasın
            if (kc.meowTimer === undefined) kc.meowTimer = 3.5 + Math.random() * 8;
            kc.meowTimer -= dt;
            if (kc.meowTimer <= 0) {
                kc.meowTimer = 7 + Math.random() * 11;
                if (distP < 18) {
                    const att = Math.max(0.2, 1 - distP / 18);
                    const v = kc.cfg.grumpy ? 'grumpy' : (kc.isShiny ? 'shiny' : 'normal');
                    sound.playMeow(v, att);
                }
            }
        }

       if (companionObj) {
                const tx = state.player.x + Math.cos(yaw) * 6.0, tz = state.player.z + Math.sin(yaw) * 6.0;
                const cdx = tx - companionObj.group.position.x, cdz = tz - companionObj.group.position.z, cdist = Math.hypot(cdx, cdz);
                if (cdist > 4.8) {
                    const nextCompX = companionObj.group.position.x + (cdx / cdist) * Math.min(cdist - 3.6, 7.5 * dt);
                    const nextCompZ = companionObj.group.position.z + (cdz / cdist) * Math.min(cdist - 3.6, 7.5 * dt);
                    const resolvedComp = resolveHorizontal(nextCompX, nextCompZ, 0.55, companionObj.group.position.y);
                    companionObj.group.position.x = resolvedComp.x;
                    companionObj.group.position.z = resolvedComp.z;
                    companionObj.group.rotation.y = Math.atan2(cdx, cdz);
                    companionObj.animPhase += dt * 11;
                    const cs = Math.sin(companionObj.animPhase) * 0.42;
                    if (companionObj.legs.length === 4) { companionObj.legs[0].rotation.x = cs; companionObj.legs[1].rotation.x = -cs; companionObj.legs[2].rotation.x = -cs; companionObj.legs[3].rotation.x = cs; }
                }
                const pdx = companionObj.group.position.x - state.player.x, pdz = companionObj.group.position.z - state.player.z, pdist = Math.hypot(pdx, pdz) || 0.001;
                if (pdist < 3.6) {
                    const pushComp = resolveHorizontal(state.player.x + (pdx / pdist) * 3.6, state.player.z + (pdz / pdist) * 3.6, 0.55, companionObj.group.position.y);
                    companionObj.group.position.x = pushComp.x;
                    companionObj.group.position.z = pushComp.z;
                }
                const compGroundY = getSupportHeight(companionObj.group.position.x, companionObj.group.position.z, companionObj.group.position.y, 0.55);
                companionObj.group.position.y += (compGroundY - companionObj.group.position.y) * Math.min(1, dt * 14);
                if (companionObj.haloGroup) companionObj.haloGroup.rotation.y += dt * 2.5;
                if (companionObj.tailPivot) companionObj.tailPivot.rotation.z = Math.sin(elapsedTime * 5) * 0.3;
           // Yoldaş kedi ara sıra tatlıca miyavlasın
                if (companionObj.meowTimer === undefined) companionObj.meowTimer = 6 + Math.random() * 8;
                companionObj.meowTimer -= dt;
                if (companionObj.meowTimer <= 0) {
                    companionObj.meowTimer = 10 + Math.random() * 14;
                    sound.playMeow(companionObj.isShiny ? 'shiny' : 'normal', 0.85);
                }
            }

        autoSaveTimer += dt;
        if (autoSaveTimer >= 12) { autoSaveTimer = 0; saveGame(); }
        drawRadar(elapsedTime);
    }

    for (let qi = particles.length - 1; qi >= 0; qi--) {
        const pt = particles[qi];
        pt.life -= dt;
        if (pt.life <= 0) { scene.remove(pt.mesh); particles.splice(qi, 1); continue; }
        pt.vel.y -= 10 * dt; pt.mesh.position.addScaledVector(pt.vel, dt);
        pt.mesh.scale.setScalar(Math.max(0.05, pt.life / pt.maxLife));
    }

    updateCatInteractionHint();
    renderer.render(scene, camera);
}

// ============================================================
// BAŞLAT
// ============================================================
try {
        initScene();
        bindEvents();
        loadGameOnStartup();
        syncLionBoss();
        while (cats.length < ACTIVE_WILD_CAT_TARGET) spawnCat();
        updateHUD();
        syncStorageUI();
        syncUI();
        lastTime = performance.now();
        requestAnimationFrame(animate);
    } catch (err) {
        const detail = err && (err.stack || err.message) ? (err.stack || err.message) : String(err);
        console.error('Başlatma hatası:', err);
        showFatalError('Başlatma hatası (1162 civarı): ' + detail);
    }

