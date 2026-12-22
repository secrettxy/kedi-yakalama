import { BASE_CATCH_CHANCES } from './economy.js';
import { createTabbyTexture, createCalicoTexture, createBengalTexture, createCosmicTexture, createNameplateTexture } from './textures.js';

const THREE = window.THREE;

export const CAT_SPECIES = {
    tekir:    { id: 'tekir',    name: 'Tekir',         rarity: 'Yaygın',   element: 'normal', points: 10,  speed: 4.1, combatSpeed: 41, baseChance: BASE_CATCH_CHANCES['Yaygın'], scale: 1.00, icon: '🐯', desc: 'Klasik çizgili mahalle kedisi.', headColor: 0xf2913d, earInner: 0xffb3c1, bodyMat: () => new THREE.MeshStandardMaterial({ map: createTabbyTexture('#f2913d', '#b85716') }) },
    pamuk:    { id: 'pamuk',    name: 'Pamuk',         rarity: 'Yaygın', element: 'normal',points: 10,  speed: 3.8, combatSpeed: 38, baseChance: BASE_CATCH_CHANCES['Yaygın'], scale: 0.96, icon: '🤍', desc: 'Yumuşacık bembeyaz pofuduk kedi.', fluffy: true, headColor: 0xfffaf2, earInner: 0xffb6c8, bodyMat: () => new THREE.MeshStandardMaterial({ color: 0xfffaf2 }) },
    komur:    { id: 'komur',    name: 'Kömür',         rarity: 'Yaygın', element: 'golge',  points: 14,  speed: 4.9, combatSpeed: 49, baseChance: BASE_CATCH_CHANCES['Yaygın'], scale: 0.96, icon: '🐈‍⬛', desc: 'Çevik siyah kedi, kehribar gözlü.', glowEyes: 0xfacc15, headColor: 0x0d0e12, earInner: 0xb87687, bodyMat: () => new THREE.MeshStandardMaterial({ color:0x0d0e12 }) },
    sarman:   { id: 'sarman',   name: 'Sarman',        rarity: 'Yaygın',  element: 'normal', points: 12,  speed: 4.2, combatSpeed: 42, baseChance: BASE_CATCH_CHANCES['Yaygın'], scale: 1.02, icon: '🧡', desc: 'Sıcak turuncu çizgili sevecen kedi.', headColor: 0xffa630, earInner: 0xffc2d1, bodyMat: () => new THREE.MeshStandardMaterial({ map: createTabbyTexture('#ffa630', '#d97706') }) },
    van:      { id: 'van',      name: 'Van Kedisi',    rarity: 'Sıradışı', element: 'su', points: 28,  speed: 4.7, combatSpeed: 47, baseChance: BASE_CATCH_CHANCES['Sıradışı'], scale: 1.00, icon: '💎', desc: 'Bir gözü mavi, bir gözü kehribar!', oddEyes: true, fluffy: true, headColor: 0xffffff, earInner: 0xb45309, bodyMat: () => new THREE.MeshStandardMaterial({ color: 0xffffff }) },
    ankara:   { id: 'ankara',   name: 'Ankara Kedisi', rarity: 'Sıradışı', element: 'su', points: 30,  speed: 4.4, combatSpeed: 44, baseChance: BASE_CATCH_CHANCES['Sıradışı'], scale: 1.04, icon: '❄️', desc: 'İpeksi beyaz ve çok kabarık kuyruklu.', fluffy: true, headColor: 0xfefce8, earInner: 0xffccd5, bodyMat: () => new THREE.MeshStandardMaterial({ color: 0xfefce8 }) },
    ucrenkli: { id: 'ucrenkli', name: 'Üçrenkli',      rarity: 'Sıradışı', element: 'normal', points: 32,  speed: 4.5, combatSpeed: 45, baseChance: BASE_CATCH_CHANCES['Sıradışı'], scale: 0.98, icon: '🎨', desc: 'Şans getirdiğine inanılan alacalı kedi.', headColor: 0xfff9f0, earInner: 0xff9eb5, bodyMat: () => new THREE.MeshStandardMaterial({ map: createCalicoTexture() }) },
    huysuz:   { id: 'huysuz',   name: 'Huysuz Kedi',   rarity: 'Sıradışı', element: 'ates', points: 45,  speed: 5.2, combatSpeed: 52, baseChance: BASE_CATCH_CHANCES['Sıradışı'], scale: 1.12, icon: '😾', desc: 'Güvenli alan dışında seni kovalayabilir!', grumpy: true, headColor: 0x7f1d1d, earInner: 0xf87171, bodyMat: () => new THREE.MeshStandardMaterial({ color: 0x7f1d1d }) },
    altin:    { id: 'altin',    name: 'Altın Kedi',    rarity: 'Nadir', element: 'ates',    points: 90,  speed: 5.6, combatSpeed: 56, baseChance: BASE_CATCH_CHANCES['Nadir'], scale: 1.06, icon: '🌟', desc: 'Parlak altın tüylü hızlı kedi.', skittish: true, headColor: 0xffcc33, earInner: 0xffe49e, bodyMat: () => new THREE.MeshStandardMaterial({ color: 0xffcc33, emissive: 0xd98a00, emissiveIntensity: 0.3, roughness: 0.25, metalness: 0.45 }) },
    gece:     { id: 'gece',     name: 'Gece Gölgesi',  rarity: 'Nadir',  element: 'golge',  points: 95,  speed: 5.8, combatSpeed: 58, baseChance: BASE_CATCH_CHANCES['Nadir'], scale: 1.05, icon: '🌌', desc: 'Gece mavisi tüylü, parlayan camgöbeği gözlü.', skittish: true, glowEyes: 0x22d3ee, headColor: 0x1e1b4b, earInner: 0x8b5cf6, bodyMat: () => new THREE.MeshStandardMaterial({ color: 0x1e1b4b, emissive: 0x4c1d95, emissiveIntensity: 0.35 }) },
    siyam:    { id: 'siyam',    name: 'Siyam',         rarity: 'Nadir', element: 'golge',   points: 55,  speed: 4.8, combatSpeed: 48, baseChance: BASE_CATCH_CHANCES['Nadir'], scale: 0.98, icon: '🤎', desc: 'Krem gövdeli, safir gözlü zarif kedi.', siamese: true, glowEyes: 0x38bdf8, headColor: 0x4a2f1d, earInner: 0x2b1a0e, bodyMat: () => new THREE.MeshStandardMaterial({ color: 0xf5e6c8 }) },
    iskoc:    { id: 'iskoc',    name: 'İskoç Kıvrık',  rarity: 'Nadir', element: 'tas',   points: 58,  speed: 3.7, combatSpeed: 37, baseChance: BASE_CATCH_CHANCES['Nadir'], scale: 1.06, icon: '🩶', desc: 'Tombul ve öne kıvrık kulaklı.', foldedEars: true, fluffy: true, glowEyes: 0xf59e0b, headColor: 0x7a8a99, earInner: 0x5c6873, bodyMat: () => new THREE.MeshStandardMaterial({ color: 0x7a8a99 }) },
    sultan:   { id: 'sultan',   name: 'Sultan Kedi',   rarity: 'Epik',  element: 'kozmik',   points: 180, speed: 6.0, combatSpeed: 60, baseChance: BASE_CATCH_CHANCES['Epik'], scale: 1.12, icon: '👑', desc: 'Altın taçlı asil çayır sultanı.', crown: true, skittish: true, headColor: 0xfff8dc, earInner: 0xfde047, bodyMat: () => new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xeab308, emissiveIntensity: 0.26, roughness: 0.25, metalness: 0.3 }) },
    bengal:   { id: 'bengal',   name: 'Bengal',        rarity: 'Epik', element: 'doga',    points: 110, speed: 6.2, combatSpeed: 62, baseChance: BASE_CATCH_CHANCES['Epik'], scale: 1.04, icon: '🐆', desc: 'Leopar benekli, zıplayarak koşar.', hoppy: true, glowEyes: 0x10b981, headColor: 0xd99a44, earInner: 0x8c5522, bodyMat: () => new THREE.MeshStandardMaterial({ map: createBengalTexture() }) },
    sfenks:   { id: 'sfenks',   name: 'Sfenks',        rarity: 'Epik',  element: 'tas',   points: 105, speed: 5.7, combatSpeed: 57, baseChance: BASE_CATCH_CHANCES['Epik'], scale: 0.94, icon: '👽', desc: 'Büyük kulaklı zarif tüysüz kedi.', bigEars: true, hoppy: true, headColor: 0xf0c2b0, earInner: 0xd98f7c, bodyMat: () => new THREE.MeshStandardMaterial({ color: 0xf0c2b0, roughness: 0.85 }) },
    karakulak:{ id: 'karakulak',name: 'Karakulak',     rarity: 'Efsanevi', element: 'doga', points: 210, speed: 6.4, combatSpeed: 64, baseChance: BASE_CATCH_CHANCES['Efsanevi'], scale: 1.14, icon: '🦊', desc: 'Püsküllü sivri kulaklı vaşak.', lynxEars: true, shortTail: true, headColor: 0xc88a55, earInner: 0x1a1a1a, bodyMat: () => new THREE.MeshStandardMaterial({ color: 0xc88a55, roughness: 0.78 }) },
    kozmik:   { id: 'kozmik',   name: 'Kozmik Kedi',   rarity: 'Mitik', element: 'kozmik',   points: 280, speed: 6.6, combatSpeed: 76, baseChance: BASE_CATCH_CHANCES['Mitik'], scale: 1.10, icon: '🪐', desc: 'Yıldızların arasından gelen efsane.', cosmicHalo: true, skittish: true, glowEyes: 0x22d3ee, headColor: 0x3b0764, earInner: 0xf472b6, bodyMat: () => new THREE.MeshStandardMaterial({ map: createCosmicTexture(), emissive: 0x4c1d95, emissiveIntensity: 0.45 }) },
    aslan: { id:'aslan', name:'Aslan', rarity:'Mitik', element:'ates', elements:['ates','tas'],
        points:500, speed:4.5, combatSpeed:68, combatAtk:24, baseChance:BASE_CATCH_CHANCES['Mitik'],
        scale:2.1, icon:'🦁', desc:'Savan ininin Ateş/Taş koruyucusu. İmza hamlesi: Kükreme.',
        isBoss:true, mane:true, signatureMove:'roar', headColor:0xdca84c, earInner:0x6c3922,
        bodyMat:()=>new THREE.MeshStandardMaterial({color:0xc99342,roughness:0.85}) }
};

export const SPECIES_KEYS = Object.keys(CAT_SPECIES);

export function buildCatMesh(speciesKey, isShiny, isCompanion) {
    const cfg = CAT_SPECIES[speciesKey];
    const group = new THREE.Group();
    const bodyMat = cfg.bodyMat();
    if (isShiny) {
        bodyMat.emissive = new THREE.Color(0xfacc15);
        bodyMat.emissiveIntensity = 0.28;
    }
    const headMat = new THREE.MeshStandardMaterial({ color: cfg.headColor, roughness: 0.75 });
    if (isShiny) { headMat.emissive = new THREE.Color(0xfacc15); headMat.emissiveIntensity = 0.22; }
    const earInnerMat = new THREE.MeshStandardMaterial({ color: cfg.earInner, roughness: 0.85 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.50, 1.05), bodyMat);
    body.position.set(0, 0.58, 0); body.castShadow = true; group.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.52), headMat);
    head.position.set(0, 0.94, 0.56); head.castShadow = true; group.add(head);

    const earGeo = cfg.lynxEars ? new THREE.ConeGeometry(0.11, 0.34, 4) : (cfg.bigEars ? new THREE.ConeGeometry(0.14, 0.32, 4) : new THREE.ConeGeometry(0.10, 0.22, 4));
    const earL = new THREE.Mesh(earGeo, headMat);
    const earR = new THREE.Mesh(earGeo, headMat);
    earL.position.set(-0.19, 1.24, 0.54); earR.position.set(0.19, 1.24, 0.54);
    if (cfg.foldedEars) { earL.rotation.x = 0.75; earR.rotation.x = 0.75; earL.position.y = 1.18; earR.position.y = 1.18; }
    group.add(earL, earR);

    const innerL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), earInnerMat);
    const innerR = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), earInnerMat);
    innerL.position.set(-0.19, 1.22, 0.57); innerR.position.set(0.19, 1.22, 0.57);
    group.add(innerL, innerR);

    const eyeColorL = cfg.oddEyes ? 0x38bdf8 : (cfg.glowEyes || 0x111827);
    const eyeColorR = cfg.oddEyes ? 0xf59e0b : (cfg.glowEyes || 0x111827);
    const eyeGeo = new THREE.BoxGeometry(0.09, 0.09, 0.04);
    const eyeL = new THREE.Mesh(eyeGeo, new THREE.MeshBasicMaterial({ color: eyeColorL }));
    const eyeR = new THREE.Mesh(eyeGeo, new THREE.MeshBasicMaterial({ color: eyeColorR }));
    eyeL.position.set(-0.14, 0.98, 0.82); eyeR.position.set(0.14, 0.98, 0.82);
    group.add(eyeL, eyeR);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: 0xf472b6 }));
    nose.position.set(0, 0.88, 0.83); group.add(nose);

    const legGeo = new THREE.BoxGeometry(0.16, 0.38, 0.16);
    const legMat = cfg.siamese ? new THREE.MeshStandardMaterial({ color: 0x4a2f1d }) : bodyMat;
    const legPos = [[-0.20, 0.19, 0.36], [0.20, 0.19, 0.36], [-0.20, 0.19, -0.36], [0.20, 0.19, -0.36]];
    const legs = [];
    for (let li = 0; li < 4; li++) {
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(legPos[li][0], legPos[li][1], legPos[li][2]);
        leg.castShadow = true; group.add(leg); legs.push(leg);
    }

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.72, -0.52);
    const tailLen = cfg.shortTail ? 0.32 : (cfg.fluffy ? 0.72 : 0.62);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(cfg.fluffy ? 0.18 : 0.11, tailLen, cfg.fluffy ? 0.18 : 0.11), legMat);
    tail.position.set(0, tailLen / 2, -0.08);
    tail.rotation.x = -0.38;
    tailPivot.add(tail); group.add(tailPivot);

    if (cfg.crown) {
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.16, 6), new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.4, metalness: 0.7 }));
        crown.position.set(0, 1.26, 0.56); group.add(crown);
    }

    let haloGroup = null;
    if (cfg.cosmicHalo) {
        haloGroup = new THREE.Group();
        haloGroup.position.set(0, 1.48, 0.45);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 24), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        halo.rotation.x = Math.PI / 2;
        haloGroup.add(halo); group.add(haloGroup);
    }

    let auraRing = null;
    if (isShiny) {
        auraRing = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.86, 28), new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide }));
        auraRing.rotation.x = -Math.PI / 2;
        auraRing.position.y = 0.05;
        group.add(auraRing);
    }

    if (cfg.mane) {
        const mane = new THREE.Mesh(new THREE.SphereGeometry(0.63, 12, 10),
            new THREE.MeshStandardMaterial({color:0x75401f,roughness:1}));
        mane.scale.set(1,1,0.60);mane.position.set(0,0.94,0.32);
        mane.castShadow=true;group.add(mane);
    }
    if (isCompanion && cfg.isBoss) {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36,0.07,8,20),
            new THREE.MeshStandardMaterial({color:0x38bdf8,emissive:0x0369a1,emissiveIntensity:0.5}));
        collar.position.set(0,0.76,0.43);group.add(collar);
    }
    const npTex = createNameplateTexture(cfg, isShiny, isCompanion);
    const np = new THREE.Sprite(new THREE.SpriteMaterial({ map: npTex, transparent: true, depthTest: false }));
    np.position.set(0, 1.92, 0);
    np.scale.set(2.35, 0.62, 1);
    group.add(np);

    group.scale.setScalar(cfg.scale);
    return {
        group, species: speciesKey, cfg, isShiny: !!isShiny,
        isCompanion: !!isCompanion, legs, tailPivot,
        haloGroup, auraRing, hitRadius: 0.78 * cfg.scale,
        wanderAngle: Math.random() * Math.PI * 2, wanderTimer: 1 + Math.random() * 2,
        animPhase: Math.random() * 6, dashTimer: 0, attackCd: 0, catching: null
    };
}
