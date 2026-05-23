// ========================================
// SHADOW ARMY — Extracted shadow soldiers
// ========================================

class Shadow {
    constructor(data) {
        this.name = data.name || 'Shadow';
        this.icon = data.icon || '👻';
        this.rank = data.rank || 'Common';
        this.level = 1;
        this.maxHp = data.hp || 50;
        this.hp = this.maxHp;
        this.atk = data.atk || 10;
        this.x = 0;
        this.y = 0;
        this.w = 24;
        this.h = 34;
        this.speed = 2.5;
        this.facing = 1;
        
        // AI
        this.state = 'follow'; // follow, attack, idle
        this.target = null;
        this.attackTimer = 0;
        this.attackCooldown = 1.5;
        this.followOffset = { x: Utils.randomRange(-50, 50), y: Utils.randomRange(-40, 40) };
        
        // Animation
        this.animFrame = 0;
        this.animTimer = 0;
        this.materializing = true;
        this.materializeTimer = 1;
    }

    update(dt, player, dungeon) {
        // Materialize animation
        if (this.materializing) {
            this.materializeTimer -= dt;
            if (this.materializeTimer <= 0) this.materializing = false;
            return;
        }

        this.animTimer += dt;
        if (this.animTimer > 0.12) {
            this.animTimer = 0;
            this.animFrame = (this.animFrame + 1) % 4;
        }

        if (this.attackTimer > 0) this.attackTimer -= dt;

        // Find nearest enemy
        let nearestEnemy = null;
        let nearestDist = Infinity;
        
        if (dungeon) {
            dungeon.getEnemiesInRoom().forEach(enemy => {
                if (!enemy.dead) {
                    const dist = Utils.distance(this.x, this.y, enemy.x, enemy.y);
                    if (dist < nearestDist) {
                        nearestDist = dist;
                        nearestEnemy = enemy;
                    }
                }
            });
        }

        if (nearestEnemy && nearestDist < 200) {
            // Attack mode
            this.state = 'attack';
            this.target = nearestEnemy;
            
            const dx = nearestEnemy.x - this.x;
            const dy = nearestEnemy.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist > 35) {
                this.x += (dx / dist) * this.speed * dt * 60;
                this.y += (dy / dist) * this.speed * dt * 60;
            } else if (this.attackTimer <= 0) {
                // Attack!
                this.attackTimer = this.attackCooldown;
                const damage = this.atk * Utils.randomRange(0.8, 1.2);
                Combat.dealDamage(nearestEnemy, damage, false, 'shadow');
                ParticleSystem.hit(nearestEnemy.x + nearestEnemy.w/2, nearestEnemy.y + nearestEnemy.h/2, '#7B2FF7');
            }
            
            this.facing = dx > 0 ? 1 : -1;
        } else {
            // Follow player
            this.state = 'follow';
            const targetX = player.x + this.followOffset.x;
            const targetY = player.y + this.followOffset.y;
            const dx = targetX - this.x;
            const dy = targetY - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist > 30) {
                this.x += (dx / dist) * this.speed * 1.2 * dt * 60;
                this.y += (dy / dist) * this.speed * 1.2 * dt * 60;
                this.facing = dx > 0 ? 1 : -1;
            }
        }
    }

    draw(ctx, camera) {
        const sx = this.x - camera.x;
        const sy = this.y - camera.y;

        ctx.save();

        // Materializing effect
        if (this.materializing) {
            ctx.globalAlpha = 1 - this.materializeTimer;
            ctx.filter = `blur(${this.materializeTimer * 5}px)`;
        }

        // Shadow aura
        ctx.globalAlpha = (this.materializing ? 1 - this.materializeTimer : 1) * 0.8;
        const aura = ctx.createRadialGradient(sx + this.w/2, sy + this.h/2, 3, sx + this.w/2, sy + this.h/2, 25);
        aura.addColorStop(0, 'rgba(123, 47, 247, 0.25)');
        aura.addColorStop(1, 'transparent');
        ctx.fillStyle = aura;
        ctx.fillRect(sx - 15, sy - 10, this.w + 30, this.h + 20);

        ctx.globalAlpha = this.materializing ? 1 - this.materializeTimer : 0.85;
        ctx.filter = 'none';

        // Body — dark shadow figure
        ctx.save();
        if (this.facing < 0) {
            ctx.translate(sx + this.w, sy);
            ctx.scale(-1, 1);
        } else {
            ctx.translate(sx, sy);
        }

        const bounce = this.state === 'attack' ? Math.sin(this.animFrame * Math.PI) * 2 : 0;

        // Shadowy body
        ctx.fillStyle = '#0a0a1a';
        ctx.fillRect(4, 8 - bounce, this.w - 8, this.h - 14);

        // Head
        ctx.fillStyle = '#0f0f20';
        ctx.fillRect(4, 0 - bounce, this.w - 8, 10);

        // Eyes — glowing purple
        ctx.fillStyle = '#7B2FF7';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#7B2FF7';
        ctx.fillRect(7, 3, 3, 3);
        ctx.fillRect(this.w - 10, 3, 3, 3);
        ctx.shadowBlur = 0;

        // Legs
        ctx.fillStyle = '#0a0a1a';
        const legOff = this.state !== 'follow' ? 0 : Math.sin(this.animFrame * Math.PI/2) * 3;
        ctx.fillRect(5, this.h - 8 + legOff, 5, 8);
        ctx.fillRect(this.w - 10, this.h - 8 - legOff, 5, 8);

        // Wispy shadow trail at bottom
        ctx.fillStyle = 'rgba(123, 47, 247, 0.15)';
        for (let i = 0; i < 3; i++) {
            const wispY = this.h - 4 + i * 3;
            const wispW = this.w - 4 - i * 4;
            ctx.fillRect((this.w - wispW) / 2, wispY, wispW, 3);
        }

        ctx.restore();
        ctx.restore();
    }

    getSaveData() {
        return {
            name: this.name,
            icon: this.icon,
            rank: this.rank,
            level: this.level,
            atk: this.atk,
            hp: this.maxHp,
        };
    }
}

const ShadowFactory = {
    createFromEnemy(enemy) {
        const data = enemy.shadowData || {
            name: enemy.name + ' Shadow',
            icon: '👻',
            rank: 'Common',
            atk: Math.floor(enemy.atk * 0.7),
            hp: Math.floor(enemy.maxHp * 0.5),
        };
        const shadow = new Shadow(data);
        shadow.x = enemy.x;
        shadow.y = enemy.y;
        return shadow;
    }
};
