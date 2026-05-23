// ========================================
// GAME ENGINE — Main loop, state management
// ========================================

const Game = {
    canvas: null,
    ctx: null,
    state: 'loading', // loading, menu, playing, paused, gameover, victory, arise
    lastTime: 0,
    dungeon: null,
    camera: { x: 0, y: 0 },
    currentChapter: 'chapter1',
    ariseCallback: null,
    bossFight: false,
    currentBoss: null,

    init() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.resize();
        window.addEventListener('resize', () => this.resize());

        Input.init();
        AudioEngine.init();
        GameUI.init();

        // Create menu particles
        this.createMenuParticles();

        // Simulate loading
        this.simulateLoading();
    },

    resize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    },

    simulateLoading() {
        const loadingBar = document.getElementById('loading-bar');
        const loadingText = document.getElementById('loading-text');
        const messages = [
            'Initializing System...',
            'Loading Shadow Database...',
            'Generating Dungeons...',
            'Preparing ARISE Protocol...',
            'Connecting to System...',
            'Ready.'
        ];

        let progress = 0;
        const interval = setInterval(() => {
            progress += Utils.randomRange(8, 20);
            if (progress > 100) progress = 100;
            
            loadingBar.style.width = progress + '%';
            loadingText.textContent = messages[Math.min(Math.floor(progress / 20), messages.length - 1)];

            if (progress >= 100) {
                clearInterval(interval);
                setTimeout(() => {
                    document.getElementById('loading-screen').classList.add('hidden');
                    document.getElementById('main-menu').classList.remove('hidden');
                    this.state = 'menu';
                    this.setupMenuButtons();
                }, 500);
            }
        }, 200);
    },

    createMenuParticles() {
        const container = document.getElementById('menu-particles');
        for (let i = 0; i < 50; i++) {
            const particle = document.createElement('div');
            particle.className = 'menu-particle';
            particle.style.left = Math.random() * 100 + '%';
            particle.style.bottom = '-10px';
            particle.style.animationDuration = (3 + Math.random() * 6) + 's';
            particle.style.animationDelay = Math.random() * 5 + 's';
            particle.style.width = (1 + Math.random() * 3) + 'px';
            particle.style.height = particle.style.width;
            if (Math.random() > 0.5) {
                particle.style.background = '#00d4ff';
                particle.style.boxShadow = '0 0 6px rgba(0, 212, 255, 0.5), 0 0 12px rgba(0, 212, 255, 0.3)';
            }
            container.appendChild(particle);
        }
    },

    setupMenuButtons() {
        document.getElementById('btn-new-game').addEventListener('click', () => {
            AudioEngine.resume();
            this.newGame();
        });

        document.getElementById('btn-continue').addEventListener('click', () => {
            AudioEngine.resume();
            const save = localStorage.getItem('soloLevelingSave');
            if (save) {
                const data = JSON.parse(save);
                Player.loadSaveData(data);
                this.showChapterSelect();
            } else {
                GameUI.showNotification('No save data found');
            }
        });

        document.getElementById('btn-settings').addEventListener('click', () => {
            GameUI.showNotification('Settings coming soon...');
        });

        document.getElementById('btn-retry').addEventListener('click', () => {
            document.getElementById('game-over').classList.add('hidden');
            Player.hp = Player.maxHp;
            Player.mp = Player.maxMp;
            Player.state = 'idle';
            this.startDungeon(this.currentChapter);
        });

        document.getElementById('btn-menu').addEventListener('click', () => {
            document.getElementById('game-over').classList.add('hidden');
            document.getElementById('game-ui').classList.add('hidden');
            document.getElementById('main-menu').classList.remove('hidden');
            this.state = 'menu';
        });

        document.getElementById('btn-next').addEventListener('click', () => {
            document.getElementById('victory-screen').classList.add('hidden');
            this.showChapterSelect();
        });
    },

    newGame() {
        Player.init();
        QuestSystem.initDaily();
        this.showChapterSelect();
    },

    showChapterSelect() {
        document.getElementById('main-menu').classList.add('hidden');
        document.getElementById('game-ui').classList.remove('hidden');
        GameUI.showChapterSelect();
    },

    startDungeon(chapterKey) {
        this.currentChapter = chapterKey;
        const config = DungeonConfigs[chapterKey] || DungeonConfigs.chapter1;
        this.dungeon = new Dungeon(config);
        this.state = 'playing';
        this.bossFight = false;
        this.currentBoss = null;
        
        GameUI.closePopup();
        GameUI.hideBossHP();
        GameUI.updateDungeonInfo(config.name, 'Room 1/' + config.rooms);
        
        AudioEngine.playDungeonMusic();
        Combat.resetCombo();
        ParticleSystem.clear();

        // Start game loop if not already running
        if (!this._loopRunning) {
            this._loopRunning = true;
            this.lastTime = performance.now();
            requestAnimationFrame((t) => this.gameLoop(t));
        }

        // Save
        this.saveGame();
    },

    gameLoop(timestamp) {
        const dt = Math.min((timestamp - this.lastTime) / 1000, 0.05); // cap at 50ms
        this.lastTime = timestamp;

        if (this.state === 'playing') {
            this.updateGame(dt);
        }

        this.render();
        Input.clearFrame();
        requestAnimationFrame((t) => this.gameLoop(t));
    },

    updateGame(dt) {
        // Update player
        Player.update(dt, this.dungeon);

        // Update dungeon
        if (this.dungeon) {
            this.dungeon.update(dt);
        }

        // Update combat
        Combat.update(dt);

        // Update particles
        ParticleSystem.update(dt);

        // Update quests
        QuestSystem.update(dt);

        // Update camera (follow player smoothly)
        const targetCamX = Player.x - this.canvas.width / 2 + Player.w / 2;
        const targetCamY = Player.y - this.canvas.height / 2 + Player.h / 2;
        this.camera.x = Utils.lerp(this.camera.x, targetCamX, 0.1);
        this.camera.y = Utils.lerp(this.camera.y, targetCamY, 0.1);

        // Screen shake
        if (Player.screenShakeAmount > 0) {
            this.camera.x += (Math.random() - 0.5) * Player.screenShakeAmount * 2;
            this.camera.y += (Math.random() - 0.5) * Player.screenShakeAmount * 2;
        }

        // Update boss HP if fighting
        if (this.bossFight && this.currentBoss) {
            GameUI.updateBossHP(this.currentBoss);
            if (this.currentBoss.dead) {
                this.bossFight = false;
                this.currentBoss = null;
            }
        }

        // Update UI
        GameUI.update(dt);

        // Update minimap
        if (this.dungeon) {
            const minimapCtx = document.getElementById('minimap-canvas').getContext('2d');
            this.dungeon.drawMinimap(minimapCtx);
        }

        // ESC to pause/close
        if (Input.wasPressed('Escape')) {
            if (GameUI.statusOpen) GameUI.toggleStatus();
            else if (GameUI.inventoryOpen) GameUI.toggleInventory();
        }
    },

    render() {
        const ctx = this.ctx;
        
        // Clear
        ctx.fillStyle = '#05050a';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        if (this.state !== 'playing' && this.state !== 'arise') return;

        // Draw dungeon
        if (this.dungeon) {
            this.dungeon.draw(ctx, this.camera);
        }

        // Draw player
        Player.draw(ctx, this.camera);

        // Draw particles
        ParticleSystem.draw(ctx);

        // Vignette effect
        this.drawVignette(ctx);
    },

    drawVignette(ctx) {
        const w = this.canvas.width;
        const h = this.canvas.height;
        const gradient = ctx.createRadialGradient(w/2, h/2, w * 0.3, w/2, h/2, w * 0.7);
        gradient.addColorStop(0, 'transparent');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);
    },

    showBossEntrance(boss) {
        this.bossFight = true;
        this.currentBoss = boss;

        // Flash and shake
        GameUI.flashScreen('purple');
        document.body.classList.add('shake-heavy');
        setTimeout(() => document.body.classList.remove('shake-heavy'), 600);
        
        AudioEngine.playBossAppear();

        // Show boss name notification
        setTimeout(() => {
            GameUI.showNotification('⚠️ ' + boss.name + ' ⚠️', 'arise-notif');
            GameUI.showBossHP(boss);
        }, 500);
    },

    showAriseAnimation(callback) {
        this.state = 'arise';
        const overlay = document.getElementById('arise-overlay');
        overlay.classList.remove('hidden');
        
        AudioEngine.playArise();
        
        // Shake
        document.body.classList.add('shake-heavy');

        setTimeout(() => {
            document.body.classList.remove('shake-heavy');
        }, 1000);

        setTimeout(() => {
            overlay.classList.add('hidden');
            this.state = 'playing';
            if (callback) callback();
        }, 2500);
    },

    bossDefeated(boss) {
        GameUI.hideBossHP();

        // Check if dungeon is fully cleared
        setTimeout(() => {
            this.dungeonCleared();
        }, 1500);
    },

    dungeonCleared() {
        this.state = 'victory';
        Player.dungeonsClear++;
        
        AudioEngine.stopMusic();
        
        // Calculate rewards
        const baseGold = 100 * this.dungeon.difficulty;
        const baseExp = 200 * this.dungeon.difficulty;
        Player.gold += baseGold;
        Player.gainExp(baseExp);

        // Show victory screen
        const victoryScreen = document.getElementById('victory-screen');
        victoryScreen.classList.remove('hidden');
        
        document.getElementById('victory-rewards').innerHTML = `
            <div class="reward-line reward-exp">+${baseExp} EXP</div>
            <div class="reward-line reward-gold">+${baseGold} Gold</div>
            <div class="reward-line" style="color: var(--system-blue);">Enemies Defeated: ${Player.killCount}</div>
            <div class="reward-line" style="color: var(--arise-purple);">Shadows: ${Player.shadows.length}/${Player.maxShadows}</div>
        `;

        this.saveGame();
    },

    gameOver() {
        this.state = 'gameover';
        AudioEngine.stopMusic();
        
        document.getElementById('game-over').classList.remove('hidden');
    },

    saveGame() {
        try {
            const data = Player.getSaveData();
            data.chapter = this.currentChapter;
            localStorage.setItem('soloLevelingSave', JSON.stringify(data));
        } catch(e) {
            console.warn('Save failed:', e);
        }
    },

    loadGame() {
        try {
            const data = localStorage.getItem('soloLevelingSave');
            if (data) {
                return JSON.parse(data);
            }
        } catch(e) {
            console.warn('Load failed:', e);
        }
        return null;
    }
};

// Start the game when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    Game.init();
});
