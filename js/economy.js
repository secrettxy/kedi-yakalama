// Web prototipi dengesi: bir klasik salam her 12 saniyede yenilenir.
export const CLASSIC_STOCK_LIMIT = 6;
export const CLASSIC_REFILL_MS = 12000;
export const MYTHIC_GOLD_DROP_CHANCE = 0.20;
export const PICKUP_RESPAWN_MS = Object.freeze({ baharatli: 60000, altin: 120000 });

export const BASE_CATCH_CHANCES = Object.freeze({
    'Yaygın': 0.70,
    'Sıradışı': 0.40,
    'Nadir': 0.15,
    'Epik': 0.075,
    'Efsanevi': 0.05,
    'Mitik': 0.02
});
export const SALAMI_CATCH_MULTIPLIERS = Object.freeze({
    klasik: 1, baharatli: 2.5, altin: 6
});

// Efsanevi kedilerde istenen %5 / %10 / %20 dengesi.
export const RARITY_CATCH_MULTIPLIERS = Object.freeze({
    'Efsanevi': Object.freeze({ klasik: 1, baharatli: 2, altin: 4 })
});

export function getCatchChance(cfg, salamiType, isShiny = false) {
    const base = Number.isFinite(cfg.baseChance) ? cfg.baseChance : (BASE_CATCH_CHANCES[cfg.rarity] || 0.01);
    const multiplier = RARITY_CATCH_MULTIPLIERS[cfg.rarity]?.[salamiType]
        ?? SALAMI_CATCH_MULTIPLIERS[salamiType] ?? 1;
    // Parlak kediler %25 daha zor; hiçbir salam garantili yakalama sağlamaz.
    return Math.max(0, Math.min(0.95, base * multiplier * (isShiny ? 0.75 : 1)));
}

export function rollSalamiRewards(cfg, random = Math.random) {
    const epicOrAbove = ['Epik', 'Efsanevi', 'Mitik'].includes(cfg.rarity);
    return {
        baharatli: epicOrAbove || cfg.isBoss ? 1 : 0,
        altin: cfg.rarity === 'Mitik' && random() < MYTHIC_GOLD_DROP_CHANCE ? 1 : 0
    };
}

export function refillClassicStock(state, now = Date.now()) {
    if (state.inventory.klasik >= CLASSIC_STOCK_LIMIT) {
        state.classicRefillAt = 0;
        return 0;
    }
    if (!Number.isFinite(state.classicRefillAt) || state.classicRefillAt <= 0) {
        state.classicRefillAt = now + CLASSIC_REFILL_MS;
    }
    if (now < state.classicRefillAt) return 0;
    const gained = Math.min(CLASSIC_STOCK_LIMIT - state.inventory.klasik,
        1 + Math.floor((now - state.classicRefillAt) / CLASSIC_REFILL_MS));
    state.inventory.klasik += gained;
    state.classicRefillAt = state.inventory.klasik === CLASSIC_STOCK_LIMIT
        ? 0 : state.classicRefillAt + gained * CLASSIC_REFILL_MS;
    return gained;
}

export function restoreClassicStock(state, savedStock = {}, now = Date.now()) {
    // Eski kayıtlarda klasik stok yok: ilk geçişte 6 adet verilir.
    const savedCount = savedStock.classic;
    state.inventory.klasik = Number.isFinite(savedCount)
        ? Math.max(0, Math.min(CLASSIC_STOCK_LIMIT, Math.floor(savedCount))) : CLASSIC_STOCK_LIMIT;
    state.classicRefillAt = state.inventory.klasik === CLASSIC_STOCK_LIMIT ? 0
        : (Number.isFinite(savedStock.classicRefillAt) && savedStock.classicRefillAt > 0
            ? Math.min(savedStock.classicRefillAt, now + CLASSIC_REFILL_MS)
            : now + CLASSIC_REFILL_MS);
    // Menü, arka plan ve sayfa yenileme yenilenme süresini sıfırlamasın.
    refillClassicStock(state, now);
}

export function consumeSalami(state, type, now = Date.now()) {
    if (!Object.hasOwn(SALAMI_CATCH_MULTIPLIERS, type)) return false;
    refillClassicStock(state, now);
    if (!(state.inventory[type] >= 1)) return false;
    state.inventory[type]--;
    if (type === 'klasik' && state.classicRefillAt === 0) {
        state.classicRefillAt = now + CLASSIC_REFILL_MS;
    }
    return true;
}

export function classicRefillSeconds(state, now = Date.now()) {
    if (state.inventory.klasik >= CLASSIC_STOCK_LIMIT) return 0;
    return Math.max(0, Math.ceil((state.classicRefillAt - now) / 1000));
}
