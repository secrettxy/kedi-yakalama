import { getCombatTypeMultiplier, getCatElementLabel } from './elements.js';
import { getCatchChance } from './economy.js';

const RANK = { 'Yaygın': 0, 'Sıradışı': 1, 'Nadir': 2, 'Epik': 3, 'Efsanevi': 4, 'Mitik': 5 };
const MOVES = [
    { name: 'Tırmalama', power: 1, accuracy: 1 },
    { name: 'Isırma', power: 1.45, accuracy: 0.80 },
    { name: 'Element Hamlesi', power: 1.1, accuracy: 0.95, elemental: true }
];

const ROAR = { name:'Kükreme', roar:true, accuracy:1 };
function availableMoves(cfg) { return cfg.signatureMove === 'roar' ? [...MOVES, ROAR] : MOVES; }

export function makeStats(cfg) {
    const rank = RANK[cfg.rarity] || 0;
    const maxHp = 85 + rank * 5;
    return { hp: maxHp, maxHp, atk: cfg.combatAtk || 12 + rank * 2, spd: Number.isFinite(cfg.combatSpeed) ? cfg.combatSpeed : Math.round(cfg.speed * 10) };
}

export function getCombatCatchChance(cat, type) {
    const stats = cat.combatStats;
    const base = getCatchChance(cat.cfg, type, cat.isShiny);
    if (!stats) return base;
    if (stats.hp <= 0) {
        if (type === 'altin') return 1;
        return type === 'baharatli' ? Math.min(0.95, Math.max(0.65, base * 4))
            : Math.min(0.85, Math.max(0.35, base * 4));
    }
    return Math.min(0.95, base * (1 + 2 * (1 - stats.hp / stats.maxHp)));
}

export function createCombat(hooks) {
    let battle = null, ownedHp = {}, modal = null;
    function saveHp() {
        if (battle) ownedHp[battle.species] = battle.player.hp;
        hooks.save();
    }
    function close() {
        if (!battle) return;
        saveHp(); battle = null;
        if (modal) modal.remove();
        modal = null; hooks.onClose();
    }
    function log(text) {
        battle.log.push(text);
        battle.log = battle.log.slice(-8);
    }
    function attack(attacker, defender, cfg, defenderCfg, move) {
        if (Math.random() >= move.accuracy) { log(cfg.name + ' — ' + move.name + ' ıskaladı!'); return; }
        if (move.roar) {
            defender.weakened=3;
            log(cfg.name+' kükredi! Rakibinin sonraki 3 saldırısı %30 zayıfladı.');
            hooks.sound.playTone(100,0.35,'sawtooth',0.05,60); return;
        }
        const weakened=attacker.weakened>0 ? 0.70 : 1;
        if(attacker.weakened>0) attacker.weakened--;
        const factor = move.elemental ? getCombatTypeMultiplier(cfg, defenderCfg) : 1;
        const damage = Math.max(1, Math.round(attacker.atk * move.power * factor * weakened * (0.9 + Math.random() * 0.2)));
        defender.hp = Math.max(0, defender.hp - damage);
        log(cfg.name + ' — ' + move.name + ': ' + damage + ' hasar.' +
            (factor > 1 ? ' Çok etkili!' : factor < 1 ? ' Az etkili.' : ''));
        hooks.sound.playTick();
    }
    function enemyTurn() {
        if (!battle || battle.enemy.hp <= 0 || battle.player.hp <= 0) return;
        attack(battle.enemy, battle.player, battle.cat.cfg, battle.cfg, availableMoves(battle.cat.cfg)[Math.floor(Math.random() * availableMoves(battle.cat.cfg).length)]);
    }
    function finishTurn() {
        if (battle.enemy.hp <= 0) { hooks.onDefeated?.(battle.cat); }
        if (battle.enemy.hp <= 0) log('Rakip sersemledi! Artık saldırmaz. Altın Salam ile kesin yakalanır.');
        if (battle.player.hp <= 0 && !battle.lossNotified) {
            battle.lossNotified=true; hooks.onLost?.(battle.cat);
        }
        if (battle.player.hp <= 0) log('Yoldaşın yoruldu. Merkezdeki güvenli alanda iyileşebilir.');
        saveHp(); render();
    }
    function act(index) {
        if (!battle || battle.player.hp <= 0 || battle.enemy.hp <= 0) return;
        const playerFirst = battle.player.spd > battle.enemy.spd ||
            (battle.player.spd === battle.enemy.spd && Math.random() < 0.5);
        const playerTurn = () => attack(battle.player, battle.enemy, battle.cfg, battle.cat.cfg, availableMoves(battle.cfg)[index]);
        if (playerFirst) { playerTurn(); enemyTurn(); }
        else { enemyTurn(); if (battle.player.hp > 0) playerTurn(); }
        finishTurn();
    }
    function capture(type) {
        if (!battle || battle.player.hp <= 0) return;
        if (!hooks.consume(type)) { log('Bu salamdan kalmadı. Klasik stok her 12 saniyede yenilenir.'); render(); return; }
        const cat = battle.cat;
        const chance = getCombatCatchChance(cat, type);
        hooks.sound.playThrow();
        if (Math.random() < chance) {
            log(cat.cfg.name + ' yakalandı!');
            close();
            hooks.onCaught(cat);
            return;
        }
        log('Salamdan kurtuldu!'); enemyTurn(); finishTurn();
    }
    function render() {
        if (!battle || !modal) return;
        modal.replaceChildren();
        const panel = document.createElement('section');
        panel.style.cssText = 'width:min(620px,96vw);max-height:92vh;overflow:auto;background:#122033;color:white;border:2px solid #ec4899;border-radius:24px;padding:22px;box-shadow:0 20px 80px #0009;font-family:system-ui';
        modal.append(panel);
        const heading = document.createElement('h2');
        heading.textContent = '🐾 Yoldaş Dövüşü';
        heading.style.cssText = 'font-size:22px;font-weight:bold;margin-bottom:12px';
        panel.append(heading);
        for (const [cfg, stats, label] of [[battle.cfg,battle.player,'Yoldaş'],[battle.cat.cfg,battle.enemy,'Vahşi']]) {
            const card = document.createElement('div');
            card.style.cssText='padding:12px;background:#ffffff0d;border-radius:14px;margin:8px 0';
            const text = document.createElement('div');
            text.textContent = label + ': ' + cfg.name + ' · ' + getCatElementLabel(cfg) +
                ' · HP ' + stats.hp + '/' + stats.maxHp + ' · Saldırı ' + stats.atk + ' · Hız ' + stats.spd;
            const meter = document.createElement('progress'); meter.max=stats.maxHp; meter.value=stats.hp;
            meter.style.cssText='width:100%;accent-color:#34d399';
            card.append(text,meter); panel.append(card);
        }
        const info=document.createElement('p');
        info.textContent='Hızlı kedi önce saldırır. HP azalınca yakalamak kolaylaşır; 0 HP sersemletir.';
        info.style.cssText='font-size:12px;color:#cbd5e1;margin:12px 0'; panel.append(info);
        function button(text, callback, disabled=false) {
            const b=document.createElement('button'); b.type='button'; b.textContent=text; b.disabled=disabled;
            b.style.cssText='padding:10px 12px;margin:4px;border-radius:10px;background:#334155;color:white;border:1px solid #64748b;cursor:pointer;opacity:'+(disabled?'.4':'1');
            b.addEventListener('click',callback);panel.append(b);return b;
        }
        availableMoves(battle.cfg).forEach((move,i)=>button(move.name,()=>act(i),battle.player.hp<=0||battle.enemy.hp<=0));
        const divider=document.createElement('hr');divider.style.margin='12px 0';panel.append(divider);
        const inventory=hooks.inventory();
        for(const [type,name] of [['klasik','Klasik'],['baharatli','Baharatlı'],['altin','Altın']]) {
            const chance=getCombatCatchChance(battle.cat,type);
            button(name+' ×'+inventory[type]+' · %'+Number((chance*100).toFixed(2)),()=>capture(type),battle.player.hp<=0);
        }
        const messages=document.createElement('div');messages.setAttribute('role','log');messages.setAttribute('aria-live','polite');
        messages.style.cssText='background:#0003;padding:12px;margin-top:12px;border-radius:12px;font-size:13px';
        for(const message of battle.log){const p=document.createElement('p');p.textContent=message;messages.append(p);}
        panel.append(messages);
        button(battle.player.hp<=0?'Güvenli alana dönmek için çık':'Dövüşten Ayrıl',close);
    }
    return {
        isOpen: () => !!battle,
        getCatchChance: getCombatCatchChance,
        getSave: () => ({ ...ownedHp }),
        restore(data) {
            ownedHp={};
            if(data && typeof data==='object') for(const [key,value] of Object.entries(data))
                if(Number.isFinite(value)) ownedHp[key]=Math.max(0,Math.floor(value));
        },
        heal() {
            let changed=false;
            for(const key of Object.keys(ownedHp)) if(ownedHp[key]!==null) { delete ownedHp[key];changed=true; }
            if(changed) hooks.save();
        },
        refresh() { render(); },
        start(cat, species, cfg) {
            if(battle || !cat || cat.catching) return false;
            const player=makeStats(cfg);
            if(Number.isFinite(ownedHp[species])) player.hp=Math.min(player.maxHp,ownedHp[species]);
            if(player.hp<=0){hooks.notify('Yoldaşın yorgun. Önce merkezde iyileştir.');return false;}
            if(!cat.combatStats) cat.combatStats=makeStats(cat.cfg);
            delete cat.recovery;
            battle={cat,species,cfg,player,enemy:cat.combatStats,log:['Bir hamle seç veya salam kullan.']};
            modal=document.createElement('div');
            modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Yoldaş Dövüşü');
            modal.style.cssText='position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:#020617cc;padding:10px';
            document.body.append(modal);hooks.onOpen();render();return true;
        },
        close,
        reset() { close();ownedHp={}; }
    };
}
