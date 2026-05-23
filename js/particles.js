// ========================================
// PARTICLE SYSTEM — Visual Effects
// ========================================

class Particle {
    constructor(x, y, opts = {}) {
        this.x = x;
        this.y = y;
        this.vx = opts.vx || Utils.randomRange(-2, 2);
        this.vy = opts.vy || Utils.randomRange(-3, -1);
        this.life = opts.life || 1;
        this.maxLife = this.life;
        this.size = opts.size || Utils.randomRange(2, 5);
        this.color = opts.color || '#7B2FF7';
        this.gravity = opts.gravity || 0;
        this.friction = opts.friction || 0.98;
        this.shrink = opts.shrink !== undefined ? opts.shrink : true;
        this.glow = opts.glow || false;
        this.shape = opts.shape || 'circle'; // circle, square, star
    }

    update(dt) {
        this.life -= dt;
        this.vx *= this.friction;
        this.vy *= this.friction;
        this.vy += this.gravity * dt;
        this.x += this.vx;
        this.y += this.vy;
    }

    draw(ctx) {
        const alpha = Math.max(0, this.life / this.maxLife);
        const size = this.shrink ? this.size * alpha : this.size;
        
        ctx.save();
        ctx.globalAlpha = alpha;
        
        if (this.glow) {
            ctx.shadowBlur = 15;
            ctx.shadowColor = this.color;
        }
        
        ctx.fillStyle = this.color;
        
        if (this.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(this.x, this.y, size, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.shape === 'square') {
            ctx.fillRect(this.x - size/2, this.y - size/2, size, size);
        }
        
        ctx.restore();
    }

    isDead() {
        return this.life <= 0;
    }
}

const ParticleSystem = {
    particles: [],
    maxParticles: 500,

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update(dt);
            if (this.particles[i].isDead()) {
                this.particles.splice(i, 1);
            }
        }
    },

    draw(ctx) {
        this.particles.forEach(p => p.draw(ctx));
    },

    add(particle) {
        if (this.particles.length < this.maxParticles) {
            this.particles.push(particle);
        }
    },

    // ===== EFFECT PRESETS =====

    // Hit effect — sparks fly from impact
    hit(x, y, color = '#ff4444') {
        for (let i = 0; i < 8; i++) {
            this.add(new Particle(x, y, {
                vx: Utils.randomRange(-5, 5),
                vy: Utils.randomRange(-5, 5),
                life: Utils.randomRange(0.2, 0.5),
                size: Utils.randomRange(2, 4),
                color: color,
                glow: true,
                friction: 0.9
            }));
        }
    },

    // Critical hit — big burst
    critHit(x, y) {
        for (let i = 0; i < 15; i++) {
            const angle = (Math.PI * 2 / 15) * i;
            const speed = Utils.randomRange(3, 8);
            this.add(new Particle(x, y, {
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: Utils.randomRange(0.3, 0.7),
                size: Utils.randomRange(3, 6),
                color: Utils.randomChoice(['#ffaa00', '#ff6600', '#ffcc00']),
                glow: true,
                friction: 0.92
            }));
        }
    },

    // Shadow/ARISE particles — dark purple rising
    shadow(x, y, count = 20) {
        for (let i = 0; i < count; i++) {
            this.add(new Particle(x + Utils.randomRange(-30, 30), y + Utils.randomRange(-10, 10), {
                vx: Utils.randomRange(-1, 1),
                vy: Utils.randomRange(-4, -1),
                life: Utils.randomRange(0.5, 1.5),
                size: Utils.randomRange(3, 8),
                color: Utils.randomChoice(['#7B2FF7', '#9333ea', '#a855f7', '#6d28d9']),
                glow: true,
                gravity: -0.5,
                friction: 0.98
            }));
        }
    },

    // Level up ring burst
    levelUp(x, y) {
        for (let i = 0; i < 30; i++) {
            const angle = (Math.PI * 2 / 30) * i;
            const speed = Utils.randomRange(4, 10);
            this.add(new Particle(x, y, {
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                life: Utils.randomRange(0.5, 1),
                size: Utils.randomRange(3, 6),
                color: Utils.randomChoice(['#00d4ff', '#0099cc', '#33e0ff']),
                glow: true,
                friction: 0.95
            }));
        }
    },

    // Death/disintegration
    death(x, y, color = '#ff2d55') {
        for (let i = 0; i < 25; i++) {
            this.add(new Particle(x + Utils.randomRange(-20, 20), y + Utils.randomRange(-20, 20), {
                vx: Utils.randomRange(-3, 3),
                vy: Utils.randomRange(-5, -1),
                life: Utils.randomRange(0.5, 1.2),
                size: Utils.randomRange(2, 6),
                color: color,
                glow: true,
                gravity: -0.3,
                friction: 0.96
            }));
        }
    },

    // Healing
    heal(x, y) {
        for (let i = 0; i < 10; i++) {
            this.add(new Particle(x + Utils.randomRange(-15, 15), y, {
                vx: Utils.randomRange(-0.5, 0.5),
                vy: Utils.randomRange(-3, -1),
                life: Utils.randomRange(0.5, 1),
                size: Utils.randomRange(2, 4),
                color: '#00ff88',
                glow: true,
                shape: 'circle'
            }));
        }
    },

    // Ambient dungeon particles
    ambient(x, y, w, h) {
        if (Math.random() > 0.95) {
            this.add(new Particle(
                x + Utils.randomRange(0, w),
                y + h,
                {
                    vx: Utils.randomRange(-0.3, 0.3),
                    vy: Utils.randomRange(-1, -0.3),
                    life: Utils.randomRange(2, 4),
                    size: Utils.randomRange(1, 3),
                    color: Utils.randomChoice(['#7B2FF7', '#00d4ff', '#1a1a3a']),
                    glow: true,
                    shrink: false
                }
            ));
        }
    },

    // Dash trail
    dashTrail(x, y) {
        for (let i = 0; i < 3; i++) {
            this.add(new Particle(x + Utils.randomRange(-5, 5), y + Utils.randomRange(-5, 5), {
                vx: 0,
                vy: 0,
                life: 0.3,
                size: Utils.randomRange(8, 15),
                color: 'rgba(0, 212, 255, 0.3)',
                glow: false,
                shrink: true
            }));
        }
    },

    clear() {
        this.particles = [];
    }
};
