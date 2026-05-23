// ========================================
// ENEMIES — Dungeon creatures & Bosses
// ========================================

class Enemy {
    constructor(x, y, type) {
        const def = EnemyDB[type] || EnemyDB.goblin;
        this.x = x;
        this.y = y;
        this.w = def.w || 30;
        this.h = def.h || 36;
        this.type = type;
        this.name = def.name;
        this.maxHp = def.hp;
        this.hp = def.hp;
        this.atk = def.atk;
        this.def = def.def || 0;
        this.speed = def.speed || 1.5;
        this.exp = def.exp;
        this.gold = def.gold || 10;
        this.color = def.color || '#ff4444';
        this.eyeColor = def.eyeColor || '#ff0000';
        this.isBoss = def.isBoss || false;
        this.canArise = def.canArise !== false;
        this.ariseUsed = false;
        this.shadowData = def.shadowData || null;

        // AI State
        this.state = 'idle'; // idle, patrol, chase, attack, hurt, dead
        this.dead = false;
        this.deathTimer = 0;
        this.facing = 1;
        this.attackTimer = 0;
        this.attackCooldown = def.attackCooldown || 1.5;
        this.attackCooldownTimer = 0;
        this.attackRange = def.attackRange || 40;
        this.detectRange = def.detectRange || 200;
        this.hurtTimer = 0;
        this.hitFlash = 0;

        // Patrol
        this.patrolTimer = Utils.randomRange(1, 3);
        this.patrolDir = Utils.randomChoice([-1, 1]);
        this.startX = x;
        this.startY = y;
        this.patrolRange = 80;

        // Animation
        this.animFrame = 0;
        this.animTimer = 0;

        // Boss specific
        this.phase = 1;
        this.bossPatterns = def.patterns || [];
        this.patternTimer = 0;
        this.patternIndex = 0;

        // Loot
        this.loot = def.loot || [];
    }

    update(dt, player) {
        if (this.dead) {
            this.deathTimer += dt;
            return;
        }

        this.animTimer += dt;
        if (this.animTimer > 0.15) {
            this.animTimer = 0;
            this.animFrame = (this.animFrame + 1) % 4;
        }

        if (this.hitFlash > 0) this.hitFlash -= dt;
        if (this.hurtTimer > 0) {
            this.hurtTimer -= dt;
            return;
        }
        if (this.attackCooldownTimer > 0) this.attackCooldownTimer -= dt;

        const distToPlayer = Utils.distance(this.x + this.w/2, this.y + this.h/2, player.x + player.w/2, player.y + player.h/2);

        // AI State Machine
        switch (this.state) {
            case 'idle':
                if (distToPlayer < this.detectRange) {
                    this.state = 'chase';
                } else {
                    this.patrol(dt);
                }
                break;

            case 'patrol':
                this.patrol(dt);
                if (distToPlayer < this.detectRange) {
                    this.state = 'chase';
                }
                break;

            case 'chase':
                this.chasePlayer(dt, player);
                if (distToPlayer < this.attackRange && this.attackCooldownTimer <= 0) {
                    this.state = 'attack';
                    this.attackTimer = 0.3;
                }
                if (distToPlayer > this.detectRange * 1.5) {
                    this.state = 'idle';
                }
                break;

            case 'attack':
                this.attackTimer -= dt;
                if (this.attackTimer <= 0) {
                    this.performAttack(player);
                    this.state = 'chase';
                    this.attackCooldownTimer = this.attackCooldown;
                }
                break;

            case 'hurt':
                this.hurtTimer -= dt;
                if (this.hurtTimer <= 0) {
                    this.state = 'chase';
                }
                break;
        }

        // Boss phase transitions
        if (this.isBoss) {
            this.updateBoss(dt, player);
        }
    }

    patrol(dt) {
        this.state = 'patrol';
        this.patrolTimer -= dt;
        if (this.patrolTimer <= 0) {
            this.patrolDir *= -1;
            this.patrolTimer = Utils.randomRange(1, 3);
        }
        this.x += this.patrolDir * this.speed * 0.5 * dt * 60;
        this.facing = this.patrolDir;
        
        // Keep within patrol range
        if (Math.abs(this.x - this.startX) > this.patrolRange) {
            this.patrolDir *= -1;
        }
    }

    chasePlayer(dt, player) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 0) {
            this.x += (dx / dist) * this.speed * dt * 60;
            this.y += (dy / dist) * this.speed * dt * 60;
            this.facing = dx > 0 ? 1 : -1;
        }
    }

    performAttack(player) {
        const dist = Utils.distance(this.x, this.y, player.x, player.y);
        if (dist < this.attackRange + 20) {
            player.takeDamage(this.atk);
        }
        ParticleSystem.hit(
            this.x + this.w/2 + this.facing * 20,
            this.y + this.h/2,
            this.color
        );
    }

    takeDamage(amount) {
        const mitigated = Math.max(1, amount - this.def);
        this.hp -= mitigated;
        this.hitFlash = 0.15;
        this.hurtTimer = 0.15;
        this.state = 'hurt';

        if (this.hp <= 0) {
            this.hp = 0;
            this.die();
        }
        return mitigated;
    }

    die() {
        this.dead = true;
        this.state = 'dead';
        Player.killCount++;
        Player.gainExp(this.exp);
        Player.gold += this.gold;
        
        AudioEngine.playEnemyDeath();
        ParticleSystem.death(this.x + this.w/2, this.y + this.h/2, this.color);
        
        GameUI.showNotification('+' + this.exp + ' EXP  +' + this.gold + ' Gold');

        // Drop loot
        if (this.loot.length > 0 && Utils.chance(30)) {
            const drop = Utils.randomChoice(this.loot);
            const item = { ...ItemDB[drop], count: 1 };
            if (item) {
                Player.inventory.push(item);
                GameUI.showNotification('ITEM: ' + item.name, 'quest');
                AudioEngine.playPickup();
            }
        }

        // Boss specific
        if (this.isBoss) {
            Player.bossKills++;
            Game.bossDefeated(this);
        }
    }

    updateBoss(dt, player) {
        // Phase transitions
        const hpPercent = this.hp / this.maxHp;
        if (hpPercent <= 0.5 && this.phase === 1) {
            this.phase = 2;
            this.speed *= 1.3;
            this.atk *= 1.2;
            this.attackCooldown *= 0.8;
            GameUI.showNotification('BOSS PHASE 2!', 'arise-notif');
            document.body.classList.add('shake-heavy');
            setTimeout(() => document.body.classList.remove('shake-heavy'), 600);
            ParticleSystem.shadow(this.x + this.w/2, this.y + this.h/2, 20);
        }
        if (hpPercent <= 0.25 && this.phase === 2) {
            this.phase = 3;
            this.speed *= 1.3;
            this.atk *= 1.3;
            this.attackCooldown *= 0.7;
            GameUI.showNotification('BOSS ENRAGED!', 'arise-notif');
            document.body.classList.add('shake-heavy');
            setTimeout(() => document.body.classList.remove('shake-heavy'), 600);
        }
    }

    draw(ctx, camera) {
        const sx = this.x - camera.x;
        const sy = this.y - camera.y;

        if (this.dead) {
            // Fading death effect
            const alpha = Math.max(0, 1 - this.deathTimer);
            if (alpha <= 0) return;
            ctx.save();
            ctx.globalAlpha = alpha;
            
            // Shadow pool
            ctx.fillStyle = 'rgba(123, 47, 247, 0.3)';
            ctx.beginPath();
            ctx.ellipse(sx + this.w/2, sy + this.h, this.w * 0.8, 8, 0, 0, Math.PI * 2);
            ctx.fill();

            // Dissolving body
            ctx.fillStyle = this.color;
            for (let i = 0; i < 5; i++) {
                const ox = Utils.randomRange(-5, 5);
                const oy = -this.deathTimer * 30 + Utils.randomRange(-10, 0);
                ctx.globalAlpha = alpha * 0.5;
                ctx.fillRect(sx + this.w/4 + ox, sy + this.h/4 + oy, this.w/3, this.h/3);
            }

            // ARISE prompt
            if (this.canArise && !this.ariseUsed && this.deathTimer > 0.5) {
                ctx.globalAlpha = 0.5 + Math.sin(Date.now() / 200) * 0.3;
                ctx.fillStyle = '#7B2FF7';
                ctx.font = '10px Orbitron';
                ctx.textAlign = 'center';
                ctx.fillText('[E] ARISE', sx + this.w/2, sy - 10);
                
                // Glow
                ctx.shadowBlur = 15;
                ctx.shadowColor = '#7B2FF7';
                ctx.fillText('[E] ARISE', sx + this.w/2, sy - 10);
                ctx.shadowBlur = 0;
            }

            ctx.restore();
            return;
        }

        ctx.save();

        // Hit flash
        if (this.hitFlash > 0) {
            ctx.filter = 'brightness(3)';
        }

        // Shadow under enemy
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(sx + this.w/2, sy + this.h, this.w * 0.5, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Draw based on type
        ctx.save();
        if (this.facing < 0) {
            ctx.translate(sx + this.w, sy);
            ctx.scale(-1, 1);
        } else {
            ctx.translate(sx, sy);
        }

        this.drawBody(ctx);
        ctx.restore();

        // Boss aura
        if (this.isBoss) {
            ctx.save();
            ctx.globalAlpha = 0.2 + Math.sin(Date.now() / 200) * 0.1;
            const bossGrad = ctx.createRadialGradient(sx + this.w/2, sy + this.h/2, 5, sx + this.w/2, sy + this.h/2, this.w);
            bossGrad.addColorStop(0, this.color + '80');
            bossGrad.addColorStop(1, 'transparent');
            ctx.fillStyle = bossGrad;
            ctx.fillRect(sx - this.w, sy - this.h/2, this.w * 3, this.h * 2);
            ctx.restore();
        }

        // HP bar above enemy
        if (!this.dead) {
            const barW = this.w + 14;
            const barH = 5;
            const barX = sx + (this.w - barW) / 2;
            const barY = sy - 14;
            const hpRatio = this.hp / this.maxHp;

            // Background
            ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
            // HP fill
            const hpColor = hpRatio > 0.5 ? '#22cc44' : hpRatio > 0.25 ? '#ffaa00' : '#ff2233';
            ctx.fillStyle = hpColor;
            ctx.fillRect(barX, barY, barW * hpRatio, barH);
            // Shine
            ctx.fillStyle = 'rgba(255,255,255,0.15)';
            ctx.fillRect(barX, barY, barW * hpRatio, barH / 2);
            // Border
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.lineWidth = 0.5;
            ctx.strokeRect(barX, barY, barW, barH);

            // Enemy name (for bosses)
            if (this.isBoss) {
                ctx.fillStyle = '#ff4444';
                ctx.font = 'bold 8px Orbitron';
                ctx.textAlign = 'center';
                ctx.shadowBlur = 4;
                ctx.shadowColor = '#ff0000';
                ctx.fillText(this.name, sx + this.w/2, barY - 5);
                ctx.shadowBlur = 0;
            }

            // Detection indicator
            const distToPlayer = Utils.distance(this.x + this.w/2, this.y + this.h/2, Player.x + Player.w/2, Player.y + Player.h/2);
            if (this.state === 'chase' || this.state === 'attack') {
                ctx.fillStyle = '#ff2222';
                ctx.font = 'bold 10px sans-serif';
                ctx.textAlign = 'center';
                ctx.fillText('!', sx + this.w/2, barY - (this.isBoss ? 14 : 5));
            }
        }

        ctx.restore();
    }

    drawBody(ctx) {
        const bounce = this.state === 'chase' ? Math.sin(this.animFrame * Math.PI / 2) * 2 : 0;

        switch(this.type) {
            case 'goblin':
                // Body (green)
                ctx.fillStyle = '#2d5a1e';
                ctx.fillRect(4, 10 - bounce, this.w - 8, this.h - 18);
                // Head
                ctx.fillStyle = '#3a7a28';
                ctx.fillRect(3, 0 - bounce, this.w - 6, 14);
                // Eyes
                ctx.fillStyle = '#ff4444';
                ctx.fillRect(7, 4, 4, 4);
                ctx.fillRect(this.w - 11, 4, 4, 4);
                // Legs
                ctx.fillStyle = '#2d5a1e';
                ctx.fillRect(6, this.h - 10, 6, 10);
                ctx.fillRect(this.w - 12, this.h - 10, 6, 10);
                break;

            case 'skeleton':
                // Body (white bones)
                ctx.fillStyle = '#d4d4d4';
                ctx.fillRect(6, 10 - bounce, this.w - 12, this.h - 18);
                // Ribcage lines
                ctx.fillStyle = '#999';
                for (let i = 0; i < 3; i++) {
                    ctx.fillRect(8, 14 + i * 5 - bounce, this.w - 16, 1);
                }
                // Head (skull)
                ctx.fillStyle = '#e8e8e8';
                ctx.fillRect(5, 0 - bounce, this.w - 10, 13);
                // Eye sockets
                ctx.fillStyle = '#000';
                ctx.fillRect(8, 3, 4, 5);
                ctx.fillRect(this.w - 12, 3, 4, 5);
                // Eyes glow
                ctx.fillStyle = '#00ccff';
                ctx.fillRect(9, 4, 2, 3);
                ctx.fillRect(this.w - 11, 4, 2, 3);
                // Legs
                ctx.fillStyle = '#d4d4d4';
                ctx.fillRect(8, this.h - 10, 4, 10);
                ctx.fillRect(this.w - 12, this.h - 10, 4, 10);
                break;

            case 'shadow_wolf':
                // Body (dark)
                ctx.fillStyle = '#1a1a2e';
                ctx.fillRect(2, 12 - bounce, this.w - 4, this.h - 20);
                // Head
                ctx.fillStyle = '#16213e';
                ctx.fillRect(this.w - 10, 5 - bounce, 14, 12);
                // Eyes
                ctx.fillStyle = '#ff0040';
                ctx.shadowBlur = 8;
                ctx.shadowColor = '#ff0040';
                ctx.fillRect(this.w - 4, 8, 3, 3);
                ctx.fillRect(this.w + 1, 8, 3, 3);
                ctx.shadowBlur = 0;
                // Legs
                ctx.fillStyle = '#1a1a2e';
                ctx.fillRect(4, this.h - 10, 5, 12);
                ctx.fillRect(this.w - 10, this.h - 10, 5, 12);
                // Tail
                ctx.fillStyle = '#16213e';
                ctx.fillRect(-5, 14 - bounce, 8, 4);
                break;

            case 'stone_golem':
                // Large body
                ctx.fillStyle = '#5a5a6a';
                ctx.fillRect(2, 8 - bounce, this.w - 4, this.h - 14);
                // Head
                ctx.fillStyle = '#6a6a7a';
                ctx.fillRect(6, 0 - bounce, this.w - 12, 12);
                // Eyes
                ctx.fillStyle = '#ffaa00';
                ctx.shadowBlur = 6;
                ctx.shadowColor = '#ffaa00';
                ctx.fillRect(10, 4, 4, 3);
                ctx.fillRect(this.w - 14, 4, 4, 3);
                ctx.shadowBlur = 0;
                // Cracks
                ctx.strokeStyle = '#444';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(this.w/2, 10);
                ctx.lineTo(this.w/2 + 5, 20);
                ctx.lineTo(this.w/2 - 3, 30);
                ctx.stroke();
                // Legs
                ctx.fillStyle = '#5a5a6a';
                ctx.fillRect(4, this.h - 8, 10, 8);
                ctx.fillRect(this.w - 14, this.h - 8, 10, 8);
                break;

            case 'demon':
                // Body
                ctx.fillStyle = '#4a0020';
                ctx.fillRect(3, 10 - bounce, this.w - 6, this.h - 18);
                // Head with horns
                ctx.fillStyle = '#6a0030';
                ctx.fillRect(4, 2 - bounce, this.w - 8, 12);
                // Horns
                ctx.fillStyle = '#2a0010';
                ctx.fillRect(2, -4 - bounce, 4, 8);
                ctx.fillRect(this.w - 6, -4 - bounce, 4, 8);
                // Eyes
                ctx.fillStyle = '#ff0040';
                ctx.shadowBlur = 10;
                ctx.shadowColor = '#ff0040';
                ctx.fillRect(8, 6, 4, 3);
                ctx.fillRect(this.w - 12, 6, 4, 3);
                ctx.shadowBlur = 0;
                // Legs
                ctx.fillStyle = '#4a0020';
                ctx.fillRect(6, this.h - 12, 6, 12);
                ctx.fillRect(this.w - 12, this.h - 12, 6, 12);
                break;

            case 'ice_elf':
                // Body
                ctx.fillStyle = '#a0c4e8';
                ctx.fillRect(4, 10 - bounce, this.w - 8, this.h - 18);
                // Armor
                ctx.fillStyle = '#80b0d4';
                ctx.fillRect(6, 12 - bounce, this.w - 12, 8);
                // Head
                ctx.fillStyle = '#c8ddf0';
                ctx.fillRect(6, 0 - bounce, this.w - 12, 13);
                // Ears (pointed)
                ctx.fillStyle = '#c8ddf0';
                ctx.fillRect(2, 2 - bounce, 5, 4);
                ctx.fillRect(this.w - 7, 2 - bounce, 5, 4);
                // Eyes
                ctx.fillStyle = '#00ccff';
                ctx.shadowBlur = 8;
                ctx.shadowColor = '#00ccff';
                ctx.fillRect(9, 5, 3, 3);
                ctx.fillRect(this.w - 12, 5, 3, 3);
                ctx.shadowBlur = 0;
                // Legs
                ctx.fillStyle = '#80b0d4';
                ctx.fillRect(6, this.h - 10, 6, 10);
                ctx.fillRect(this.w - 12, this.h - 10, 6, 10);
                break;

            case 'ant_soldier':
                // Body
                ctx.fillStyle = '#4a2800';
                ctx.fillRect(2, 14 - bounce, this.w - 4, this.h - 20);
                // Thorax
                ctx.fillStyle = '#5a3000';
                ctx.fillRect(4, this.h - 14, this.w - 8, 8);
                // Head
                ctx.fillStyle = '#3a2000';
                ctx.fillRect(4, 2 - bounce, this.w - 8, 14);
                // Mandibles
                ctx.fillStyle = '#6a4000';
                ctx.fillRect(0, 8 - bounce, 5, 3);
                ctx.fillRect(this.w - 5, 8 - bounce, 5, 3);
                // Eyes
                ctx.fillStyle = '#ff6600';
                ctx.fillRect(8, 6, 3, 4);
                ctx.fillRect(this.w - 11, 6, 3, 4);
                // Legs (6)
                ctx.fillStyle = '#3a2000';
                ctx.fillRect(0, this.h - 8, 4, 8);
                ctx.fillRect(this.w - 4, this.h - 8, 4, 8);
                ctx.fillRect(2, this.h - 12, 3, 12);
                ctx.fillRect(this.w - 5, this.h - 12, 3, 12);
                break;

            default: // Generic enemy
                ctx.fillStyle = this.color;
                ctx.fillRect(4, 10 - bounce, this.w - 8, this.h - 18);
                ctx.fillStyle = this.color;
                ctx.fillRect(6, 0 - bounce, this.w - 12, 14);
                ctx.fillStyle = this.eyeColor;
                ctx.fillRect(9, 5, 3, 3);
                ctx.fillRect(this.w - 12, 5, 3, 3);
                ctx.fillStyle = this.color;
                ctx.fillRect(6, this.h - 10, 6, 10);
                ctx.fillRect(this.w - 12, this.h - 10, 6, 10);
        }
    }
}

// Enemy Database
const EnemyDB = {
    goblin: {
        name: 'Goblin',
        hp: 30,
        atk: 8,
        def: 2,
        speed: 1.5,
        exp: 15,
        gold: 8,
        color: '#3a7a28',
        eyeColor: '#ff4444',
        w: 26,
        h: 32,
        attackCooldown: 1.5,
        attackRange: 35,
        detectRange: 180,
        loot: ['hpPotionSmall']
    },
    skeleton: {
        name: 'Skeleton Warrior',
        hp: 50,
        atk: 12,
        def: 5,
        speed: 1.2,
        exp: 25,
        gold: 15,
        color: '#d4d4d4',
        eyeColor: '#00ccff',
        w: 28,
        h: 38,
        attackCooldown: 1.8,
        attackRange: 40,
        detectRange: 200,
        loot: ['hpPotionSmall', 'mpPotionSmall']
    },
    shadow_wolf: {
        name: 'Shadow Wolf',
        hp: 40,
        atk: 15,
        def: 3,
        speed: 2.5,
        exp: 30,
        gold: 12,
        color: '#1a1a2e',
        eyeColor: '#ff0040',
        w: 34,
        h: 28,
        attackCooldown: 1,
        attackRange: 35,
        detectRange: 250,
        loot: ['hpPotionSmall'],
        shadowData: { name: 'Shadow Wolf', icon: '🐺', rank: 'Common', atk: 12, hp: 35 }
    },
    stone_golem: {
        name: 'Stone Golem',
        hp: 120,
        atk: 20,
        def: 15,
        speed: 0.8,
        exp: 50,
        gold: 30,
        color: '#5a5a6a',
        eyeColor: '#ffaa00',
        w: 40,
        h: 48,
        attackCooldown: 2.5,
        attackRange: 45,
        detectRange: 150,
        loot: ['ironSword', 'hpPotionMed'],
        shadowData: { name: 'Iron', icon: '🐻', rank: 'Rare', atk: 15, hp: 100 }
    },
    demon: {
        name: 'Lesser Demon',
        hp: 80,
        atk: 22,
        def: 8,
        speed: 1.8,
        exp: 45,
        gold: 25,
        color: '#6a0030',
        eyeColor: '#ff0040',
        w: 32,
        h: 40,
        attackCooldown: 1.3,
        attackRange: 40,
        detectRange: 220,
        loot: ['mpPotionMed', 'shadowCrystal']
    },
    ice_elf: {
        name: 'Ice Elf Warrior',
        hp: 70,
        atk: 18,
        def: 10,
        speed: 2,
        exp: 40,
        gold: 20,
        color: '#a0c4e8',
        eyeColor: '#00ccff',
        w: 28,
        h: 38,
        attackCooldown: 1.2,
        attackRange: 50,
        detectRange: 230,
        loot: ['hpPotionMed'],
        shadowData: { name: 'Tusk', icon: '❄️', rank: 'Epic', atk: 20, hp: 65 }
    },
    ant_soldier: {
        name: 'Ant Soldier',
        hp: 60,
        atk: 25,
        def: 12,
        speed: 2.2,
        exp: 55,
        gold: 22,
        color: '#5a3000',
        eyeColor: '#ff6600',
        w: 32,
        h: 36,
        attackCooldown: 0.8,
        attackRange: 38,
        detectRange: 200,
        loot: ['hpPotionMed', 'shadowCrystal']
    },

    // ===== BOSSES =====
    giant_spider: {
        name: 'GIANT SPIDER',
        hp: 300,
        atk: 15,
        def: 5,
        speed: 1.8,
        exp: 200,
        gold: 100,
        color: '#3a3a3a',
        eyeColor: '#ff0000',
        w: 56,
        h: 48,
        isBoss: true,
        attackCooldown: 1.5,
        attackRange: 50,
        detectRange: 400,
        loot: ['steelDagger'],
        shadowData: { name: 'Spider Shadow', icon: '🕷️', rank: 'Uncommon', atk: 14, hp: 50 }
    },
    cerberus: {
        name: 'CERBERUS — THREE-HEADED BEAST',
        hp: 600,
        atk: 25,
        def: 10,
        speed: 2,
        exp: 500,
        gold: 250,
        color: '#4a0020',
        eyeColor: '#ff0040',
        w: 64,
        h: 56,
        isBoss: true,
        attackCooldown: 1.2,
        attackRange: 55,
        detectRange: 400,
        loot: ['shadowBlade'],
        shadowData: { name: 'Cerberus Shadow', icon: '🐕', rank: 'Rare', atk: 22, hp: 80 }
    },
    igris: {
        name: 'IGRIS — THE BLOOD-RED KNIGHT',
        hp: 800,
        atk: 35,
        def: 15,
        speed: 2.5,
        exp: 800,
        gold: 400,
        color: '#8b0000',
        eyeColor: '#ff4444',
        w: 40,
        h: 52,
        isBoss: true,
        attackCooldown: 0.8,
        attackRange: 55,
        detectRange: 400,
        loot: ['igrisSword'],
        shadowData: { name: 'Igris', icon: '🐺', rank: 'Legendary', atk: 40, hp: 120 }
    },
    ant_king: {
        name: 'BERU — THE ANT KING',
        hp: 1500,
        atk: 50,
        def: 25,
        speed: 3,
        exp: 2000,
        gold: 1000,
        color: '#4a2000',
        eyeColor: '#ff4400',
        w: 52,
        h: 60,
        isBoss: true,
        attackCooldown: 0.6,
        attackRange: 60,
        detectRange: 500,
        loot: ['monarchBlade'],
        shadowData: { name: 'Beru', icon: '🐜', rank: 'Legendary', atk: 55, hp: 200 }
    }
};
