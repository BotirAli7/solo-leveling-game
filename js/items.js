// ========================================
// ITEMS — Weapons, Armor, Potions, etc.
// ========================================

const ItemDB = {
    // === POTIONS ===
    hpPotionSmall: {
        id: 'hpPotionSmall',
        name: 'HP Potion (S)',
        type: 'potion',
        subtype: 'hp',
        rarity: 'common',
        icon: '🧪',
        healAmount: 50,
        description: 'Restores 50 HP',
        sellPrice: 10
    },
    hpPotionMed: {
        id: 'hpPotionMed',
        name: 'HP Potion (M)',
        type: 'potion',
        subtype: 'hp',
        rarity: 'uncommon',
        icon: '🧪',
        healAmount: 150,
        description: 'Restores 150 HP',
        sellPrice: 30
    },
    mpPotionSmall: {
        id: 'mpPotionSmall',
        name: 'MP Potion (S)',
        type: 'potion',
        subtype: 'mp',
        rarity: 'common',
        icon: '🔮',
        healAmount: 30,
        description: 'Restores 30 MP',
        sellPrice: 10
    },
    mpPotionMed: {
        id: 'mpPotionMed',
        name: 'MP Potion (M)',
        type: 'potion',
        subtype: 'mp',
        rarity: 'uncommon',
        icon: '🔮',
        healAmount: 80,
        description: 'Restores 80 MP',
        sellPrice: 25
    },

    // === MATERIALS ===
    shadowCrystal: {
        id: 'shadowCrystal',
        name: 'Shadow Crystal',
        type: 'material',
        rarity: 'rare',
        icon: '💎',
        description: 'A crystal infused with shadow energy',
        sellPrice: 50
    },

    // === WEAPONS ===
    rustyDagger: {
        id: 'rustyDagger',
        name: 'Rusty Dagger',
        type: 'weapon',
        rarity: 'common',
        icon: '🗡️',
        atk: 5,
        description: 'A worn-out dagger. Better than nothing.',
        sellPrice: 5
    },
    steelDagger: {
        id: 'steelDagger',
        name: 'Steel Dagger',
        type: 'weapon',
        rarity: 'uncommon',
        icon: '🗡️',
        atk: 15,
        stats: { agi: 3 },
        description: 'A reliable steel dagger.',
        sellPrice: 50
    },
    ironSword: {
        id: 'ironSword',
        name: 'Iron Sword',
        type: 'weapon',
        rarity: 'uncommon',
        icon: '⚔️',
        atk: 20,
        stats: { str: 5 },
        description: 'A sturdy iron sword.',
        sellPrice: 80
    },
    shadowBlade: {
        id: 'shadowBlade',
        name: 'Shadow Blade',
        type: 'weapon',
        rarity: 'rare',
        icon: '⚔️',
        atk: 35,
        stats: { str: 8, agi: 5 },
        description: 'A blade forged in darkness. Emanates shadow energy.',
        sellPrice: 200
    },
    igrisSword: {
        id: 'igrisSword',
        name: "Knight's Crimson Sword",
        type: 'weapon',
        rarity: 'epic',
        icon: '⚔️',
        atk: 55,
        stats: { str: 15, agi: 10, per: 5 },
        description: "Igris's legendary crimson blade. Glows with blood-red aura.",
        sellPrice: 500
    },
    monarchBlade: {
        id: 'monarchBlade',
        name: "Shadow Monarch's Blade",
        type: 'weapon',
        rarity: 'legendary',
        icon: '⚔️',
        atk: 100,
        stats: { str: 25, agi: 15, int: 10, per: 10 },
        description: 'The ultimate weapon. Darkness incarnate.',
        sellPrice: 2000
    },

    // === ARMOR ===
    leatherArmor: {
        id: 'leatherArmor',
        name: 'Leather Armor',
        type: 'armor',
        rarity: 'common',
        icon: '🛡️',
        def: 5,
        description: 'Basic leather protection.',
        sellPrice: 15
    },
    chainMail: {
        id: 'chainMail',
        name: 'Chain Mail',
        type: 'armor',
        rarity: 'uncommon',
        icon: '🛡️',
        def: 15,
        stats: { vit: 5 },
        description: 'Linked metal chain armor.',
        sellPrice: 80
    },
    shadowArmor: {
        id: 'shadowArmor',
        name: 'Shadow Monarch Armor',
        type: 'armor',
        rarity: 'legendary',
        icon: '🛡️',
        def: 50,
        stats: { vit: 20, str: 10, agi: 10 },
        description: 'Armor woven from pure shadow energy.',
        sellPrice: 1500
    }
};

// Rarity colors
const RarityColors = {
    common: '#999',
    uncommon: '#00cc55',
    rare: '#0088ff',
    epic: '#aa44ff',
    legendary: '#ffcc00',
    mythic: '#ff4444'
};
