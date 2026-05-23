// ========================================
// AUDIO ENGINE — Procedural Sound Effects
// No external files needed
// ========================================

const AudioEngine = {
    ctx: null,
    masterVolume: 0.3,
    musicVolume: 0.15,
    sfxVolume: 0.4,
    currentMusic: null,

    init() {
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch(e) {
            console.warn('Audio not available');
        }
    },

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    },

    // Procedural sound generation
    playTone(freq, duration, type = 'sine', volume = 0.3) {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(volume * this.sfxVolume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    },

    playNoise(duration, volume = 0.1) {
        if (!this.ctx) return;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(volume * this.sfxVolume, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 2000;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        source.start();
    },

    // Game Sounds
    playHit() {
        this.playNoise(0.1, 0.2);
        this.playTone(200, 0.1, 'square', 0.15);
    },

    playCritHit() {
        this.playNoise(0.15, 0.3);
        this.playTone(400, 0.05, 'square', 0.2);
        this.playTone(600, 0.1, 'sawtooth', 0.15);
    },

    playSlash() {
        this.playNoise(0.08, 0.15);
        this.playTone(800, 0.05, 'sawtooth', 0.1);
        this.playTone(400, 0.08, 'square', 0.08);
    },

    playDodge() {
        this.playTone(600, 0.1, 'sine', 0.1);
        this.playTone(900, 0.08, 'sine', 0.08);
    },

    playPlayerHurt() {
        this.playTone(150, 0.2, 'sawtooth', 0.2);
        this.playNoise(0.1, 0.15);
    },

    playEnemyDeath() {
        this.playTone(400, 0.1, 'square', 0.15);
        this.playTone(300, 0.15, 'square', 0.12);
        this.playTone(200, 0.2, 'square', 0.1);
        this.playNoise(0.2, 0.1);
    },

    playLevelUp() {
        const t = this.ctx ? this.ctx.currentTime : 0;
        [523, 659, 784, 1047].forEach((f, i) => {
            setTimeout(() => this.playTone(f, 0.3, 'sine', 0.2), i * 100);
        });
    },

    playArise() {
        if (!this.ctx) return;
        // Deep bass drop
        this.playTone(60, 1.5, 'sine', 0.4);
        this.playTone(40, 2, 'sine', 0.3);
        // Ghost whisper noise
        setTimeout(() => this.playNoise(0.8, 0.15), 300);
        // Rising tone
        setTimeout(() => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(100, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(800, this.ctx.currentTime + 1);
            gain.gain.setValueAtTime(0.15 * this.sfxVolume, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.5);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start();
            osc.stop(this.ctx.currentTime + 1.5);
        }, 500);
    },

    playSystemNotif() {
        this.playTone(880, 0.08, 'sine', 0.15);
        setTimeout(() => this.playTone(1100, 0.12, 'sine', 0.12), 80);
    },

    playPickup() {
        this.playTone(600, 0.05, 'sine', 0.15);
        this.playTone(800, 0.08, 'sine', 0.12);
    },

    playSkill() {
        this.playNoise(0.05, 0.2);
        this.playTone(300, 0.15, 'sawtooth', 0.15);
        this.playTone(500, 0.1, 'square', 0.1);
    },

    playBossAppear() {
        if (!this.ctx) return;
        this.playTone(80, 2, 'sine', 0.3);
        this.playTone(60, 2, 'sawtooth', 0.15);
        setTimeout(() => {
            this.playTone(120, 0.5, 'square', 0.2);
            this.playNoise(0.3, 0.2);
        }, 800);
    },

    // Background music using oscillators
    playMenuMusic() {
        this.stopMusic();
        if (!this.ctx) return;
        
        const playNote = (freq, time, dur) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0, time);
            gain.gain.linearRampToValueAtTime(this.musicVolume * 0.5, time + 0.1);
            gain.gain.linearRampToValueAtTime(0, time + dur);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(time);
            osc.stop(time + dur);
            return osc;
        };

        const melody = [
            [220, 1.5], [261, 1.5], [293, 1.5], [349, 1.5],
            [330, 1.5], [293, 1.5], [261, 1.5], [220, 3],
            [196, 1.5], [220, 1.5], [261, 1.5], [293, 1.5],
            [261, 1.5], [220, 1.5], [196, 1.5], [174, 3],
        ];

        let t = this.ctx.currentTime + 0.5;
        const loop = () => {
            melody.forEach(([freq, dur]) => {
                playNote(freq, t, dur);
                t += dur * 0.5;
            });
        };
        loop();
        this._musicInterval = setInterval(() => {
            t = this.ctx.currentTime + 0.1;
            loop();
        }, melody.reduce((a, [_, d]) => a + d * 500, 0));
    },

    playDungeonMusic() {
        this.stopMusic();
        if (!this.ctx) return;

        const playDrone = () => {
            if (!this.ctx) return;
            const osc1 = this.ctx.createOscillator();
            const osc2 = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc1.type = 'sine';
            osc1.frequency.value = 55;
            osc2.type = 'sine';
            osc2.frequency.value = 82;
            gain.gain.value = this.musicVolume * 0.3;
            osc1.connect(gain);
            osc2.connect(gain);
            gain.connect(this.ctx.destination);
            osc1.start();
            osc2.start();
            this._musicOscs = [osc1, osc2, gain];
        };
        playDrone();
    },

    stopMusic() {
        if (this._musicInterval) {
            clearInterval(this._musicInterval);
            this._musicInterval = null;
        }
        if (this._musicOscs) {
            this._musicOscs.forEach(n => {
                try { n.disconnect(); } catch(e) {}
            });
            this._musicOscs = null;
        }
    }
};
