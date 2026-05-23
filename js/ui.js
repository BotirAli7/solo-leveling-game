// ========================================
// UI MANAGER — System interface, menus
// ========================================

const GameUI = {
    statusOpen: false,
    inventoryOpen: false,

    init() {
        // Close buttons
        document.getElementById('status-close').addEventListener('click', () => this.toggleStatus());
        document.getElementById('inventory-close').addEventListener('click', () => this.toggleInventory());
        document.getElementById('popup-close').addEventListener('click', () => this.closePopup());

        // Stat plus buttons
        document.querySelectorAll('.stat-plus').forEach(btn => {
            btn.addEventListener('click', () => {
                const stat = btn.dataset.stat;
                Player.addStat(stat);
                this.updateStatusScreen();
                this.updateBars();
            });
        });
    },

    update(dt) {
        this.updateBars();
        this.updateSkillCooldowns();
        
        if (this.statusOpen) this.updateStatusScreen();
    },

    updateBars() {
        // HP
        const hpPercent = (Player.hp / Player.maxHp) * 100;
        document.getElementById('hp-bar-fill').style.width = hpPercent + '%';
        document.getElementById('hp-text').textContent = Math.ceil(Player.hp) + '/' + Player.maxHp;

        // MP
        const mpPercent = (Player.mp / Player.maxMp) * 100;
        document.getElementById('mp-bar-fill').style.width = mpPercent + '%';
        document.getElementById('mp-text').textContent = Math.ceil(Player.mp) + '/' + Player.maxMp;

        // EXP
        const expPercent = (Player.exp / Player.expToNext) * 100;
        document.getElementById('exp-bar-fill').style.width = expPercent + '%';
        document.getElementById('exp-text').textContent = Player.exp + '/' + Player.expToNext;

        // Level badge
        document.getElementById('ui-level').textContent = Player.level;

        // Shadow count
        document.getElementById('shadow-count').textContent = Player.shadows.length;
        document.getElementById('shadow-max').textContent = Player.maxShadows;
    },

    updateSkillCooldowns() {
        Player.skills.forEach((skill, i) => {
            const slot = document.getElementById('skill-' + (i + 1));
            if (!slot) return;
            
            if (Player.level < skill.unlockLevel) {
                slot.style.opacity = '0.3';
                return;
            }
            
            slot.style.opacity = '1';
            
            if (skill.cooldown > 0) {
                slot.classList.add('on-cooldown');
                const cdEl = document.getElementById('skill-' + (i + 1) + '-cd');
                if (cdEl) cdEl.textContent = Math.ceil(skill.cooldown);
            } else {
                slot.classList.remove('on-cooldown');
            }
        });

        // ARISE cooldown
        const ariseSlot = document.getElementById('skill-arise');
        if (Player.ariseCooldown > 0) {
            ariseSlot.classList.add('on-cooldown');
            const ariseCd = document.getElementById('skill-arise-cd');
            if (ariseCd) ariseCd.textContent = Math.ceil(Player.ariseCooldown);
        } else {
            ariseSlot.classList.remove('on-cooldown');
        }
    },

    updateCombo(count) {
        const display = document.getElementById('combo-display');
        const countEl = document.getElementById('combo-count');
        const ratingEl = document.getElementById('combo-rating');

        if (count > 1) {
            display.classList.remove('hidden');
            countEl.textContent = count;
            countEl.style.animation = 'none';
            countEl.offsetHeight; // trigger reflow
            countEl.style.animation = 'combo-pop 0.2s ease-out';

            const rating = Combat.getComboRating();
            ratingEl.textContent = rating;

            // Color based on combo
            if (count >= 50) {
                countEl.style.color = '#ff0040';
                ratingEl.style.color = '#ff0040';
            } else if (count >= 25) {
                countEl.style.color = '#ff4400';
                ratingEl.style.color = '#ff4400';
            } else if (count >= 10) {
                countEl.style.color = '#ffaa00';
                ratingEl.style.color = '#ffaa00';
            } else {
                countEl.style.color = '#ffcc00';
                ratingEl.style.color = '#ffcc00';
            }
        }
    },

    hideCombo() {
        document.getElementById('combo-display').classList.add('hidden');
    },

    updateDungeonInfo(name, floor) {
        document.getElementById('dungeon-name').textContent = name;
        document.getElementById('dungeon-floor').textContent = floor;
    },

    showBossHP(boss) {
        const container = document.getElementById('boss-hp-container');
        container.classList.remove('hidden');
        document.getElementById('boss-name').textContent = boss.name;
    },

    updateBossHP(boss) {
        if (!boss || boss.dead) {
            document.getElementById('boss-hp-container').classList.add('hidden');
            return;
        }
        const percent = (boss.hp / boss.maxHp) * 100;
        document.getElementById('boss-hp-fill').style.width = percent + '%';
        document.getElementById('boss-hp-text').textContent = Math.ceil(percent) + '%';
    },

    hideBossHP() {
        document.getElementById('boss-hp-container').classList.add('hidden');
    },

    showNotification(text, type = '') {
        const container = document.getElementById('system-notifications');
        const notif = document.createElement('div');
        notif.className = 'system-notif ' + type;
        notif.textContent = text;
        container.appendChild(notif);
        AudioEngine.playSystemNotif();
        setTimeout(() => notif.remove(), 3000);
    },

    flashScreen(color) {
        const flash = document.createElement('div');
        flash.className = 'flash-overlay ' + color;
        document.body.appendChild(flash);
        setTimeout(() => flash.remove(), 500);
    },

    // ===== STATUS SCREEN =====
    toggleStatus() {
        this.statusOpen = !this.statusOpen;
        document.getElementById('status-screen').classList.toggle('hidden');
        if (this.statusOpen) {
            this.updateStatusScreen();
            this.closeInventory();
        }
    },

    updateStatusScreen() {
        document.getElementById('status-rank').textContent = 'Rank: ' + Player.getRank();
        document.getElementById('status-level').textContent = 'Level: ' + Player.level;
        document.getElementById('status-title').textContent = 'Title: ' + (Player.activeTitle || 'None');

        document.getElementById('stat-str').textContent = Player.stats.str;
        document.getElementById('stat-agi').textContent = Player.stats.agi;
        document.getElementById('stat-vit').textContent = Player.stats.vit;
        document.getElementById('stat-int').textContent = Player.stats.int;
        document.getElementById('stat-per').textContent = Player.stats.per;
        document.getElementById('stat-points').textContent = Player.statPoints;

        // Derived stats
        document.getElementById('derived-atk').textContent = Player.atk;
        document.getElementById('derived-def').textContent = Player.def;
        document.getElementById('derived-crit').textContent = Player.critChance.toFixed(1) + '%';
        document.getElementById('derived-dodge').textContent = Player.dodgeChance.toFixed(1) + '%';
        document.getElementById('derived-spd').textContent = Player.speed.toFixed(1);

        // Enable/disable stat buttons
        document.querySelectorAll('.stat-plus').forEach(btn => {
            btn.disabled = Player.statPoints <= 0;
        });

        // Shadow army list
        const shadowList = document.getElementById('shadow-army-list');
        shadowList.innerHTML = '';
        if (Player.shadows.length === 0) {
            shadowList.innerHTML = '<div style="color: var(--text-dim); font-size: 0.6rem; font-family: var(--font-system); letter-spacing: 1px;">No shadows extracted</div>';
        } else {
            Player.shadows.forEach(shadow => {
                const entry = document.createElement('div');
                entry.className = 'shadow-army-entry';
                entry.innerHTML = `
                    <span class="shadow-entry-icon">${shadow.icon}</span>
                    <span class="shadow-entry-name">${shadow.name}</span>
                    <span class="shadow-entry-rank">${shadow.rank}</span>
                `;
                shadowList.appendChild(entry);
            });
        }
    },

    // ===== INVENTORY =====
    toggleInventory() {
        this.inventoryOpen = !this.inventoryOpen;
        document.getElementById('inventory-screen').classList.toggle('hidden');
        if (this.inventoryOpen) {
            this.updateInventory();
            this.closeStatus();
        }
    },

    closeInventory() {
        this.inventoryOpen = false;
        document.getElementById('inventory-screen').classList.add('hidden');
    },

    closeStatus() {
        this.statusOpen = false;
        document.getElementById('status-screen').classList.add('hidden');
    },

    updateInventory() {
        const grid = document.getElementById('inventory-grid');
        grid.innerHTML = '';
        
        // 25 slots
        for (let i = 0; i < 25; i++) {
            const slot = document.createElement('div');
            slot.className = 'inv-slot';
            
            if (i < Player.inventory.length) {
                const item = Player.inventory[i];
                slot.textContent = item.icon || '?';
                slot.classList.add('rarity-' + (item.rarity || 'common'));
                
                if (item.count > 1) {
                    const countEl = document.createElement('span');
                    countEl.className = 'inv-slot-count';
                    countEl.textContent = item.count;
                    slot.appendChild(countEl);
                }

                slot.addEventListener('click', () => this.showItemDetail(item));
            }
            
            grid.appendChild(slot);
        }

        document.getElementById('gold-amount').textContent = Player.gold;
    },

    showItemDetail(item) {
        const details = document.getElementById('inventory-details');
        const rarityColor = RarityColors[item.rarity] || '#999';
        
        let statsHtml = '';
        if (item.atk) statsHtml += `<div>ATK: +${item.atk}</div>`;
        if (item.def) statsHtml += `<div>DEF: +${item.def}</div>`;
        if (item.stats) {
            Object.entries(item.stats).forEach(([stat, val]) => {
                statsHtml += `<div>${stat.toUpperCase()}: +${val}</div>`;
            });
        }
        if (item.healAmount) statsHtml += `<div>Restores: ${item.healAmount}</div>`;

        details.innerHTML = `
            <div class="item-detail-name" style="color: ${rarityColor}">${item.name}</div>
            <div class="item-detail-type">${item.type.toUpperCase()} | ${item.rarity.toUpperCase()}</div>
            <div class="item-detail-stats">${statsHtml}</div>
            <div style="margin-top: 10px; font-size: 0.75rem; color: var(--text-dim);">${item.description || ''}</div>
            <div style="margin-top: 10px; color: var(--gold-color); font-size: 0.7rem;">Sell: ${item.sellPrice || 0} Gold</div>
            ${item.type === 'weapon' ? '<button onclick="GameUI.equipWeapon(\'' + item.id + '\')" style="margin-top:10px; padding: 6px 20px; border: 1px solid var(--system-blue); background: rgba(0,212,255,0.1); color: var(--system-blue); font-family: var(--font-system); font-size: 0.6rem; cursor: pointer; letter-spacing: 2px;">EQUIP</button>' : ''}
            ${item.type === 'armor' ? '<button onclick="GameUI.equipArmor(\'' + item.id + '\')" style="margin-top:10px; padding: 6px 20px; border: 1px solid var(--system-blue); background: rgba(0,212,255,0.1); color: var(--system-blue); font-family: var(--font-system); font-size: 0.6rem; cursor: pointer; letter-spacing: 2px;">EQUIP</button>' : ''}
        `;
    },

    equipWeapon(itemId) {
        const item = Player.inventory.find(i => i.id === itemId && i.type === 'weapon');
        if (item) {
            if (Player.equippedWeapon) {
                Player.inventory.push({ ...Player.equippedWeapon, count: 1 });
            }
            Player.equippedWeapon = item;
            Player.inventory = Player.inventory.filter(i => i !== item);
            Player.recalcStats();
            this.updateInventory();
            this.showNotification('EQUIPPED: ' + item.name);
        }
    },

    equipArmor(itemId) {
        const item = Player.inventory.find(i => i.id === itemId && i.type === 'armor');
        if (item) {
            if (Player.equippedArmor) {
                Player.inventory.push({ ...Player.equippedArmor, count: 1 });
            }
            Player.equippedArmor = item;
            Player.inventory = Player.inventory.filter(i => i !== item);
            Player.recalcStats();
            this.updateInventory();
            this.showNotification('EQUIPPED: ' + item.name);
        }
    },

    // ===== LEVEL UP POPUP =====
    showLevelUpPopup() {
        const popup = document.getElementById('system-popup');
        popup.classList.remove('hidden');
        
        document.getElementById('popup-header').textContent = 'LEVEL UP!';
        document.getElementById('popup-header').style.color = 'var(--system-blue)';
        
        document.getElementById('popup-body').innerHTML = `
            <div style="font-size: 2rem; color: var(--system-blue); font-family: var(--font-system); margin-bottom: 15px;">Level ${Player.level}</div>
            <div class="popup-stat-line">
                <span class="popup-stat-name">Rank</span>
                <span class="popup-stat-value">${Player.getRank()}</span>
            </div>
            <div class="popup-stat-line">
                <span class="popup-stat-name">HP</span>
                <span class="popup-stat-bonus">+${50 + 20} → ${Player.maxHp}</span>
            </div>
            <div class="popup-stat-line">
                <span class="popup-stat-name">MP</span>
                <span class="popup-stat-bonus">+${30 + 10} → ${Player.maxMp}</span>
            </div>
            <div class="popup-stat-line">
                <span class="popup-stat-name">Stat Points</span>
                <span class="popup-stat-bonus">+5 (${Player.statPoints} available)</span>
            </div>
            ${Player.level % 5 === 0 ? '<div style="margin-top: 15px; color: var(--arise-purple); font-size: 0.8rem;">Shadow Capacity +1!</div>' : ''}
        `;

        // Add level up ring effect
        const ring = document.createElement('div');
        ring.className = 'levelup-ring';
        document.body.appendChild(ring);
        setTimeout(() => ring.remove(), 1000);
    },

    closePopup() {
        document.getElementById('system-popup').classList.add('hidden');
    },

    // ===== CHAPTER SELECT =====
    showChapterSelect() {
        const popup = document.getElementById('system-popup');
        popup.classList.remove('hidden');
        
        document.getElementById('popup-header').textContent = 'SELECT DUNGEON';
        document.getElementById('popup-header').style.color = 'var(--system-blue)';
        
        const chapters = [
            { key: 'chapter1', name: 'Ch.1: Instance Dungeon', desc: 'Giant Spider', diff: '⭐', minLevel: 1 },
            { key: 'chapter2', name: "Ch.2: Yong-ho's Lair", desc: 'Cerberus', diff: '⭐⭐', minLevel: 5 },
            { key: 'chapter3', name: 'Ch.3: Demon Castle', desc: 'Igris', diff: '⭐⭐⭐', minLevel: 10 },
            { key: 'chapter4', name: 'Ch.4: Red Gate', desc: 'Ice Elves', diff: '⭐⭐⭐⭐', minLevel: 15 },
            { key: 'chapter5', name: 'Ch.5: Jeju Island', desc: 'Ant King', diff: '⭐⭐⭐⭐⭐', minLevel: 20 },
        ];

        let html = '<div style="display: flex; flex-direction: column; gap: 8px;">';
        chapters.forEach(ch => {
            const locked = Player.level < ch.minLevel;
            html += `
                <button onclick="Game.startDungeon('${ch.key}')" 
                    style="padding: 10px 20px; border: 1px solid ${locked ? '#333' : 'var(--system-blue)'}; 
                    background: ${locked ? 'rgba(30,30,30,0.5)' : 'rgba(0,212,255,0.05)'}; 
                    color: ${locked ? '#444' : 'var(--text-primary)'}; 
                    font-family: var(--font-system); font-size: 0.6rem; cursor: ${locked ? 'default' : 'pointer'}; 
                    letter-spacing: 1px; text-align: left; ${locked ? 'pointer-events:none;' : ''}"
                    ${locked ? 'disabled' : ''}>
                    <div>${ch.name} ${ch.diff}</div>
                    <div style="font-size: 0.5rem; color: ${locked ? '#333' : 'var(--text-dim)'}; margin-top: 3px;">
                        Boss: ${ch.desc} ${locked ? '(Requires Lv.' + ch.minLevel + ')' : ''}
                    </div>
                </button>
            `;
        });
        html += '</div>';

        document.getElementById('popup-body').innerHTML = html;
        document.getElementById('popup-close').textContent = 'CLOSE';
    }
};
