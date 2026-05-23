// ========================================
// PLAYER — Sung Jin-Woo
// ========================================

const Player = {
    // Position & movement
    x: 0,
    y: 0,
    w: 28,
    h: 42,
    speed: 3,
    dx: 0,
    dy: 0,
    facing: 1, // 1 = right, -1 = left
    
    // State
    state: 'idle', // idle, run, attack, dodge, hurt, dead, arise
    attackTimer: 0,
    attackDuration: 0.25,
    attackCombo: 0,
    comboTimer: 0,
    comboWindow: 0.6,
    dodgeTimer: 0,
    dodgeDuration: 0.3,
    dodgeCooldown: 0,
    dodgeCooldownMax: 0.8,
    hurtTimer: 0,
    invincible: false,
    invincibleTimer: 0,

    // Stats
    level: 1,
    exp: 0,
    expToNext: 100,
    statPoints: 0,
    gold: 0,

    stats: {
        str: 10,
        agi: 10,
        vit: 10,
        int: 10,
        per: 10
    },

    // Derived
    maxHp: 0,
    hp: 0,
    maxMp: 0,
    mp: 0,
    atk: 0,
    def: 0,
    critChance: 0,
    dodgeChance: 0,

    // Skills
    skills: [
        { name: 'Dagger Rush', key: '1', cooldown: 0, maxCooldown: 3, mpCost: 10, damage: 2.5, unlockLevel: 1 },
        { name: 'Shadow Step', key: '2', cooldown: 0, maxCooldown: 5, mpCost: 15, damage: 3, unlockLevel: 3 },
        { name: 'Mutilate', key: '3', cooldown: 0, maxCooldown: 8, mpCost: 25, damage: 5, unlockLevel: 5 },
        { name: 'Ruler\'s Hand', key: '4', cooldown: 0, maxCooldown: 12, mpCost: 40, damage: 8, unlockLevel: 8 },
    ],

    // Shadow Army
    shadows: [],
    maxShadows: 5,
    ariseCooldown: 0,
    ariseMaxCooldown: 15,
    ariseTarget: null,

    // Inventory
    inventory: [],
    equippedWeapon: null,
    equippedArmor: null,

    // Titles
    titles: [],
    activeTitle: null,
    killCount: 0,
    totalDamage: 0,
    maxCombo: 0,
    dungeonsClear: 0,
    bossKills: 0,

    // Animation
    animFrame: 0,
    animTimer: 0,
    trailPositions: [],

    init() {
        this.recalcStats();
        this.hp = this.maxHp;
        this.mp = this.maxMp;
        this.inventory = [
            { ...ItemDB.hpPotionSmall, count: 3 },
            { ...ItemDB.mpPotionSmall, count: 2 },
        ];
        this.equippedWeapon = { ...ItemDB.rustyDagger };
    },

    recalcStats() {
        this.maxHp = 100 + (this.stats.vit * 50) + (this.level * 20);
        this.maxMp = 50 + (this.stats.int * 30) + (this.level * 10);
        this.atk = this.stats.str * 3 + (this.equippedWeapon ? this.equippedWeapon.atk : 5);
        this.def = this.stats.vit * 2 + (this.equippedArmor ? this.equippedArmor.def : 0);
        this.critChance = this.stats.per * 0.3;
        this.dodgeChance = this.stats.agi * 0.15;
        this.speed = 3 + (this.stats.agi * 0.05);
        this.maxShadows = 5 + Math.floor(this.level / 5);
    },

    getRank() {
        if (this.level >= 96) return 'Shadow Monarch';
        if (this.level >= 86) return 'National Level';
        if (this.level >= 71) return 'S';
        if (this.level >= 56) return 'A';
        if (this.level >= 41) return 'B';
        if (this.level >= 26) return 'C';
        if (this.level >= 11) return 'D';
        return 'E';
    },

    update(dt, dungeon) {
        this.animTimer += dt;
        if (this.animTimer > 0.1) {
            this.animTimer = 0;
            this.animFrame = (this.animFrame + 1) % 4;
        }

        // Cooldowns
        if (this.dodgeCooldown > 0) this.dodgeCooldown -= dt;
        if (this.ariseCooldown > 0) this.ariseCooldown -= dt;
        if (this.invincibleTimer > 0) {
            this.invincibleTimer -= dt;
            if (this.invincibleTimer <= 0) this.invincible = false;
        }
        this.skills.forEach(s => {
            if (s.cooldown > 0) s.cooldown -= dt;
        });
        if (this.comboTimer > 0) {
            this.comboTimer -= dt;
            if (this.comboTimer <= 0) {
                this.attackCombo = 0;
            }
        }

        // HP/MP regen
        if (this.state !== 'dead') {
            this.hp = Math.min(this.maxHp, this.hp + this.stats.vit * 0.05 * dt);
            this.mp = Math.min(this.maxMp, this.mp + this.stats.int * 0.08 * dt);
        }

        // State machine
        switch (this.state) {
            case 'idle':
            case 'run':
                this.handleMovement(dt, dungeon);
                this.handleActions(dt);
                break;
            case 'attack':
                this.attackTimer -= dt;
                if (this.attackTimer <= 0) {
                    this.state = 'idle';
                }
                break;
            case 'dodge':
                this.dodgeTimer -= dt;
                this.x += this.dx * this.speed * 3 * dt * 60;
                this.y += this.dy * this.speed * 3 * dt * 60;
                ParticleSystem.dashTrail(this.x + this.w/2, this.y + this.h/2);
                if (this.dodgeTimer <= 0) {
                    this.state = 'idle';
                    this.invincible = false;
                }
                this.clampPosition(dungeon);
                break;
            case 'hurt':
                this.hurtTimer -= dt;
                if (this.hurtTimer <= 0) {
                    this.state = 'idle';
                }
                break;
            case 'dead':
                break;
        }

        // Trail for visual effect
        if (this.state === 'run' || this.state === 'dodge') {
            this.trailPositions.unshift({ x: this.x, y: this.y, alpha: 1 });
            if (this.trailPositions.length > 6) this.trailPositions.pop();
        }
        this.trailPositions.forEach(t => t.alpha -= dt * 3);
        this.trailPositions = this.trailPositions.filter(t => t.alpha > 0);

        // Update shadows
        this.shadows.forEach(s => s.update(dt, this, dungeon));
    },

    handleMovement(dt, dungeon) {
        const mov = Input.getMovement();
        this.dx = mov.dx;
        this.dy = mov.dy;
        
        const isRunning = Input.isDown('ShiftLeft') || Input.isDown('ShiftRight');
        const speedMult = isRunning ? 1.6 : 1;

        if (mov.dx !== 0 || mov.dy !== 0) {
            this.state = 'run';
            this.x += mov.dx * this.speed * speedMult * dt * 60;
            this.y += mov.dy * this.speed * speedMult * dt * 60;
            if (mov.dx !== 0) this.facing = mov.dx > 0 ? 1 : -1;
        } else {
            this.state = 'idle';
        }

        this.clampPosition(dungeon);
    },

    clampPosition(dungeon) {
        if (dungeon && dungeon.currentRoom) {
            const room = dungeon.currentRoom;
            const midY = room.worldY + room.height / 2;
            const doorHalf = 25;
            const inDoorwayY = (this.y + this.h/2) > midY - doorHalf && (this.y + this.h/2) < midY + doorHalf;

            // Allow passage through doorways when room is cleared
            if (room.cleared && inDoorwayY) {
                // East doorway — let the player walk past the right edge
                const hasEast = room.doorways.some(d => d.dir === 'east');
                const hasWest = room.doorways.some(d => d.dir === 'west');
                const minX = hasWest ? room.worldX - 80 : room.worldX + 20;
                const maxX = hasEast ? room.worldX + room.width + 80 : room.worldX + room.width - this.w - 20;
                this.x = Utils.clamp(this.x, minX, maxX);
            } else {
                this.x = Utils.clamp(this.x, room.worldX + 20, room.worldX + room.width - this.w - 20);
            }
            this.y = Utils.clamp(this.y, room.worldY + 20, room.worldY + room.height - this.h - 20);
        }
    },

    handleActions(dt) {
        // Attack (J key)
        if (Input.wasPressed('KeyJ')) {
            this.performAttack();
        }

        // Dodge (L key)
        if (Input.wasPressed('KeyL') && this.dodgeCooldown <= 0) {
            this.performDodge();
        }

        // Skills (1-4)
        for (let i = 0; i < 4; i++) {
            if (Input.wasPressed('Digit' + (i + 1))) {
                this.useSkill(i);
            }
        }

        // ARISE (E)
        if (Input.wasPressed('KeyE')) {
            this.tryArise();
        }

        // Open Status (C / Tab)
        if (Input.wasPressed('KeyC') || Input.wasPressed('Tab')) {
            GameUI.toggleStatus();
        }

        // Open Inventory (I)
        if (Input.wasPressed('KeyI')) {
            GameUI.toggleInventory();
        }

        // Use potion (Q)
        if (Input.wasPressed('KeyQ')) {
            this.usePotion();
        }
    },

    performAttack() {
        if (this.state === 'attack') return;
        this.state = 'attack';
        this.attackTimer = this.attackDuration;
        this.comboTimer = this.comboWindow;
        this.attackCombo++;
        
        AudioEngine.playSlash();

        // Create attack hitbox
        const range = 50;
        const hitbox = {
            x: this.facing > 0 ? this.x + this.w : this.x - range,
            y: this.y - 5,
            w: range,
            h: this.h + 10
        };

        // Check enemy hits
        if (Game.dungeon) {
            Game.dungeon.getEnemiesInRoom().forEach(enemy => {
                if (!enemy.dead && Utils.rectCollision(hitbox, enemy)) {
                    const isCrit = Utils.chance(this.critChance);
                    let damage = this.atk * (1 + this.attackCombo * 0.1);
                    if (isCrit) damage *= (1.5 + this.stats.str * 0.02);
                    
                    Combat.dealDamage(enemy, damage, isCrit);
                    this.comboTimer = this.comboWindow;
                    
                    if (this.attackCombo > this.maxCombo) {
                        this.maxCombo = this.attackCombo;
                    }
                }
            });
        }

        // Attack particles
        const px = this.x + (this.facing > 0 ? this.w + 20 : -20);
        ParticleSystem.hit(px, this.y + this.h/2, '#aaddff');
    },

    performDodge() {
        this.state = 'dodge';
        this.dodgeTimer = this.dodgeDuration;
        this.dodgeCooldown = this.dodgeCooldownMax;
        this.invincible = true;
        this.invincibleTimer = this.dodgeDuration;
        
        const mov = Input.getMovement();
        if (mov.dx === 0 && mov.dy === 0) {
            this.dx = -this.facing;
            this.dy = 0;
        }
        
        AudioEngine.playDodge();
    },

    useSkill(index) {
        const skill = this.skills[index];
        if (!skill || skill.cooldown > 0 || this.mp < skill.mpCost || this.level < skill.unlockLevel) return;

        skill.cooldown = skill.maxCooldown;
        this.mp -= skill.mpCost;
        this.state = 'attack';
        this.attackTimer = 0.4;
        
        AudioEngine.playSkill();
        GameUI.showNotification(`SKILL: ${skill.name}`);

        // Skill effects
        const range = 80;
        const hitbox = {
            x: this.x - range,
            y: this.y - range/2,
            w: this.w + range * 2,
            h: this.h + range
        };

        if (Game.dungeon) {
            Game.dungeon.getEnemiesInRoom().forEach(enemy => {
                if (!enemy.dead && Utils.rectCollision(hitbox, enemy)) {
                    const damage = this.atk * skill.damage;
                    Combat.dealDamage(enemy, damage, true, 'shadow');
                }
            });
        }

        // Skill particle effects
        const cx = this.x + this.w/2;
        const cy = this.y + this.h/2;
        if (index === 0) { // Dagger Rush
            for (let i = 0; i < 5; i++) {
                setTimeout(() => ParticleSystem.hit(cx + this.facing * (i * 15), cy, '#00d4ff'), i * 50);
            }
        } else if (index === 1) { // Shadow Step
            ParticleSystem.shadow(cx, cy, 15);
            ParticleSystem.dashTrail(cx, cy);
        } else if (index === 2) { // Mutilate
            for (let i = 0; i < 7; i++) {
                setTimeout(() => {
                    ParticleSystem.hit(cx + Utils.randomRange(-30, 30), cy + Utils.randomRange(-20, 20), '#ff4444');
                }, i * 40);
            }
        } else if (index === 3) { // Ruler's Hand
            ParticleSystem.shadow(cx, cy, 30);
            ParticleSystem.levelUp(cx, cy);
        }

        // Screen shake for powerful skills
        if (index >= 2) {
            document.body.classList.add('shake');
            setTimeout(() => document.body.classList.remove('shake'), 400);
        }
    },

    tryArise() {
        if (this.ariseCooldown > 0 || this.shadows.length >= this.maxShadows) return;
        
        // Find a dead enemy nearby that can be extracted
        if (!Game.dungeon) return;
        const deadEnemy = Game.dungeon.getEnemiesInRoom().find(e => 
            e.dead && e.canArise && !e.ariseUsed && 
            Utils.distance(this.x, this.y, e.x, e.y) < 120
        );
        
        if (deadEnemy) {
            this.performArise(deadEnemy);
        }
    },

    performArise(enemy) {
        enemy.ariseUsed = true;
        this.ariseCooldown = this.ariseMaxCooldown;
        
        // Calculate success chance
        const baseChance = enemy.isBoss ? 40 : 75;
        const intBonus = this.stats.int * 0.5;
        const successChance = Math.min(95, baseChance + intBonus);
        
        // Show ARISE animation
        Game.showAriseAnimation(() => {
            if (Utils.chance(successChance)) {
                // Success!
                const shadow = ShadowFactory.createFromEnemy(enemy);
                this.shadows.push(shadow);
                AudioEngine.playArise();
                GameUI.showNotification('SHADOW EXTRACTED: ' + shadow.name, 'arise-notif');
                ParticleSystem.shadow(enemy.x + enemy.w/2, enemy.y + enemy.h/2, 30);
            } else {
                // Failed
                GameUI.showNotification('EXTRACTION FAILED', 'quest');
                ParticleSystem.death(enemy.x + enemy.w/2, enemy.y + enemy.h/2, '#444');
            }
        });
    },

    takeDamage(amount) {
        if (this.invincible || this.state === 'dead') return;
        
        const mitigated = Math.max(1, amount - this.def * 0.5);
        this.hp -= mitigated;
        this.state = 'hurt';
        this.hurtTimer = 0.2;
        this.invincible = true;
        this.invincibleTimer = 0.5;
        this.attackCombo = 0;
        
        AudioEngine.playPlayerHurt();
        ParticleSystem.hit(this.x + this.w/2, this.y + this.h/2, '#ff2d55');
        
        // Red flash
        GameUI.flashScreen('red');

        if (this.hp <= 0) {
            this.hp = 0;
            this.die();
        }
    },

    die() {
        this.state = 'dead';
        Game.gameOver();
    },

    gainExp(amount) {
        this.exp += amount;
        while (this.exp >= this.expToNext) {
            this.exp -= this.expToNext;
            this.levelUp();
        }
    },

    levelUp() {
        this.level++;
        this.statPoints += 5;
        this.expToNext = Math.floor(100 * Math.pow(1.15, this.level - 1));
        this.recalcStats();
        this.hp = this.maxHp;
        this.mp = this.maxMp;

        AudioEngine.playLevelUp();
        ParticleSystem.levelUp(this.x + this.w/2, this.y + this.h/2);
        GameUI.flashScreen('white');
        GameUI.showLevelUpPopup();
    },

    addStat(statName) {
        if (this.statPoints <= 0) return;
        this.stats[statName]++;
        this.statPoints--;
        this.recalcStats();
    },

    usePotion() {
        const potion = this.inventory.find(i => i.type === 'potion' && i.subtype === 'hp' && i.count > 0);
        if (potion && this.hp < this.maxHp) {
            this.hp = Math.min(this.maxHp, this.hp + potion.healAmount);
            potion.count--;
            if (potion.count <= 0) {
                this.inventory = this.inventory.filter(i => i !== potion);
            }
            AudioEngine.playPickup();
            ParticleSystem.heal(this.x + this.w/2, this.y + this.h/2);
            GameUI.showNotification('+' + potion.healAmount + ' HP');
        }
    },

    draw(ctx, camera) {
        const sx = this.x - camera.x;
        const sy = this.y - camera.y;

        // Draw trail
        this.trailPositions.forEach(t => {
            ctx.save();
            ctx.globalAlpha = t.alpha * 0.3;
            ctx.fillStyle = '#00d4ff';
            ctx.fillRect(t.x - camera.x + 4, t.y - camera.y + 4, this.w - 8, this.h - 8);
            ctx.restore();
        });

        // Draw shadows first (behind player)
        this.shadows.forEach(s => s.draw(ctx, camera));

        // Invincibility flicker
        if (this.invincible && Math.floor(Date.now() / 80) % 2 === 0) {
            ctx.globalAlpha = 0.4;
        }

        ctx.save();

        // Shadow glow under player
        const gradient = ctx.createRadialGradient(sx + this.w/2, sy + this.h + 2, 0, sx + this.w/2, sy + this.h + 2, 25);
        gradient.addColorStop(0, 'rgba(123, 47, 247, 0.3)');
        gradient.addColorStop(1, 'transparent');
        ctx.fillStyle = gradient;
        ctx.fillRect(sx - 10, sy + this.h - 5, this.w + 20, 15);

        // Body
        ctx.save();
        if (this.facing < 0) {
            ctx.translate(sx + this.w, sy);
            ctx.scale(-1, 1);
            ctx.translate(0, 0);
        } else {
            ctx.translate(sx, sy);
        }

        // Legs
        const legOffset = this.state === 'run' ? Math.sin(this.animFrame * Math.PI / 2) * 4 : 0;
        ctx.fillStyle = '#1a1a2e';
        ctx.fillRect(4, this.h - 14 + legOffset, 8, 14);
        ctx.fillRect(this.w - 12, this.h - 14 - legOffset, 8, 14);

        // Body
        ctx.fillStyle = this.state === 'hurt' ? '#ff4444' : '#16213e';
        ctx.fillRect(2, 10, this.w - 4, this.h - 22);

        // Coat/cloak
        ctx.fillStyle = '#0f0f23';
        ctx.fillRect(0, 12, 4, this.h - 26);
        ctx.fillRect(this.w - 4, 12, 4, this.h - 26);

        // Head
        ctx.fillStyle = '#d4a574';
        ctx.fillRect(6, 0, this.w - 12, 14);

        // Hair (dark)
        ctx.fillStyle = '#0a0a1a';
        ctx.fillRect(4, 0, this.w - 8, 6);

        // Eyes (glow purple when powerful)
        const eyeColor = this.level >= 10 ? '#7B2FF7' : '#00d4ff';
        ctx.fillStyle = eyeColor;
        ctx.fillRect(9, 6, 3, 3);
        ctx.fillRect(this.w - 12, 6, 3, 3);

        // Eye glow
        ctx.shadowBlur = 8;
        ctx.shadowColor = eyeColor;
        ctx.fillRect(9, 6, 3, 3);
        ctx.fillRect(this.w - 12, 6, 3, 3);
        ctx.shadowBlur = 0;

        // Weapon (dagger)
        if (this.state === 'attack') {
            ctx.fillStyle = '#c0c0c0';
            ctx.save();
            ctx.translate(this.w, this.h/2 - 5);
            ctx.rotate(-0.5 + (this.attackTimer / this.attackDuration) * 1.5);
            ctx.fillRect(0, -2, 22, 3);
            ctx.fillStyle = '#888';
            ctx.fillRect(-3, -3, 6, 5);
            ctx.restore();
        } else {
            ctx.fillStyle = '#aaa';
            ctx.fillRect(this.w - 2, 15, 2, 15);
        }

        ctx.restore();

        // Aura effect for high levels
        if (this.level >= 10) {
            ctx.save();
            ctx.globalAlpha = 0.15 + Math.sin(Date.now() / 300) * 0.1;
            const auraGrad = ctx.createRadialGradient(sx + this.w/2, sy + this.h/2, 5, sx + this.w/2, sy + this.h/2, 40);
            auraGrad.addColorStop(0, 'rgba(123, 47, 247, 0.4)');
            auraGrad.addColorStop(1, 'transparent');
            ctx.fillStyle = auraGrad;
            ctx.fillRect(sx - 30, sy - 20, this.w + 60, this.h + 40);
            ctx.restore();
        }

        ctx.restore();
        ctx.globalAlpha = 1;
    },

    // Save/Load
    getSaveData() {
        return {
            level: this.level,
            exp: this.exp,
            stats: { ...this.stats },
            statPoints: this.statPoints,
            gold: this.gold,
            hp: this.hp,
            mp: this.mp,
            killCount: this.killCount,
            maxCombo: this.maxCombo,
            bossKills: this.bossKills,
            dungeonsClear: this.dungeonsClear,
            inventory: this.inventory,
            shadows: this.shadows.map(s => s.getSaveData()),
        };
    },

    loadSaveData(data) {
        Object.assign(this, data);
        this.recalcStats();
    }
};
