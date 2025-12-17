class SoundManager {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.3; // Default volume
        this.masterGain.connect(this.ctx.destination);
        
        this.musicOscillators = [];
        this.isMuted = false;
        this.initialized = false;
    }

    init() {
        if (this.initialized) return;
        this.ctx.resume();
        this.initialized = true;
        this.startAmbientMusic();
    }

    playTone(freq, type, duration, release = 0.1) {
        if (this.isMuted) return;
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        
        gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration + release);
        
        osc.connect(gain);
        gain.connect(this.masterGain);
        
        osc.start();
        osc.stop(this.ctx.currentTime + duration + release);
    }

    playSound(name) {
        if (this.isMuted) return;

        switch (name) {
            case 'FLAP':
                // Quick low sine blip
                this.playTone(150, 'sine', 0.1);
                break;
            case 'SHOOT':
                // Laser pew (ramp down)
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(800, this.ctx.currentTime);
                osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.2);
                gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
                gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.2);
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.start();
                osc.stop(this.ctx.currentTime + 0.2);
                break;
            case 'HIT':
                // Noise burst approximation (using high freq randomized saw)
                this.playTone(100, 'sawtooth', 0.1, 0.2);
                break;
            case 'COLLECT':
                // High chime
                this.playTone(600, 'sine', 0.1);
                setTimeout(() => this.playTone(900, 'sine', 0.2), 50);
                break;
            case 'EVOLVE':
                // Power up chord
                this.playTone(200, 'square', 0.5);
                setTimeout(() => this.playTone(300, 'square', 0.5), 100);
                setTimeout(() => this.playTone(500, 'square', 0.8), 200);
                break;
            case 'GAMEOVER':
                // Sad slide
                const gOsc = this.ctx.createOscillator();
                const gGain = this.ctx.createGain();
                gOsc.type = 'triangle';
                gOsc.frequency.setValueAtTime(300, this.ctx.currentTime);
                gOsc.frequency.linearRampToValueAtTime(50, this.ctx.currentTime + 1.0);
                gGain.gain.setValueAtTime(0.2, this.ctx.currentTime);
                gGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 1.0);
                gOsc.connect(gGain);
                gGain.connect(this.masterGain);
                gOsc.start();
                gOsc.stop(this.ctx.currentTime + 1.0);
                break;
        }
    }

    startAmbientMusic() {
        // Deep drone
        const frequencies = [55, 110]; // Low A notes
        frequencies.forEach(f => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = f;
            gain.gain.value = 0.05;
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start();
            this.musicOscillators.push(osc);
        });
    }
}

const soundManager = new SoundManager();
