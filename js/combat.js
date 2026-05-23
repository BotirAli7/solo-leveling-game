// ========================================
// COMBAT SYSTEM — Damage, combos, effects
// ========================================

const Combat = {
    comboCount: 0,
    comboTimer: 0,
    comboMaxTime: 2,

    update(dt) {
        if (this.comboTimer > 0) {
            this.comboTimer -= dt;
            if (this.comboTimer <= 0) {
                this.resetCombo();
            }
        }
    },

    dealDamage(enemy, baseDamage, isCrit = false, type = 'normal') {
        const damage = Math.max(1, Math.floor(baseDamage));
        const actualDamage = enemy.takeDamage(damage);

        // Combo
        this.comboCount++;
        this.comboTimer = this.comboMaxTime;
        Player.totalDamage += actualDamage;

        // Display damage number
        this.showDamageNumber(
            enemy.x + enemy.w / 2,
            enemy.y - 10,
            actualDamage,
            isCrit,
            type
        );

        // Sound
        if (isCrit) {
            AudioEngine.playCritHit();
            ParticleSystem.critHit(enemy.x + enemy.w/2, enemy.y + enemy.h/2);
            document.body.classList.add('shake');
            setTimeout(() => document.body.classList.remove('shake'), 200);
        } else {
            AudioEngine.playHit();
        }

        // Update combo UI
        GameUI.updateCombo(this.comboCount);
    },

    showDamageNumber(x, y, damage, isCrit, type) {
        const el = document.createElement('div');
        el.className = 'damage-number';
        
        if (type === 'shadow') {
            el.classList.add('shadow');
            el.textContent = damage;
        } else if (isCrit) {
            el.classList.add('crit');
            el.textContent = damage + '!';
        } else {
            el.classList.add('normal');
            el.textContent = damage;
        }

        // Convert world position to screen position
        const camera = Game.camera;
        const screenX = x - camera.x + Utils.randomRange(-10, 10);
        const screenY = y - camera.y;

        el.style.left = screenX + 'px';
        el.style.top = screenY + 'px';

        document.getElementById('damage-numbers').appendChild(el);
        
        setTimeout(() => el.remove(), 1000);
    },

    getComboRating() {
        if (this.comboCount >= 100) return 'UNSTOPPABLE!';
        if (this.comboCount >= 50) return 'DEVASTATING!';
        if (this.comboCount >= 25) return 'INCREDIBLE!';
        if (this.comboCount >= 15) return 'EXCELLENT!';
        if (this.comboCount >= 10) return 'GREAT!';
        if (this.comboCount >= 5) return 'GOOD!';
        return '';
    },

    getComboMultiplier() {
        if (this.comboCount >= 100) return 5;
        if (this.comboCount >= 50) return 3;
        if (this.comboCount >= 25) return 2;
        if (this.comboCount >= 10) return 1.5;
        return 1;
    },

    resetCombo() {
        this.comboCount = 0;
        this.comboTimer = 0;
        GameUI.hideCombo();
    }
};
