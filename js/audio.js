export class SoundEngine {
    constructor() {
        this.ctx = null;
        this._muted = false;
        this.volume = 1;
        this.masterGain = null;
        this.activeMeows = new Map();
        this.lastHealTone = 0;
        // Gerçek kedi sesi dosyaları (varsa otomatik çalar)
        this.meowFiles = {
            normal: new Audio('./sound/meow.mp3'),
            grumpy: new Audio('./sound/meow_grumpy.mp3'),
            shiny:  new Audio('./sound/meow_shiny.mp3')
        };
        Object.values(this.meowFiles).forEach((a) => {
            a.preload = 'auto';
        });
    }

    get muted() { return this._muted; }

    set muted(value) {
        this._muted = !!value;
        this.updateVolume();
    }

    setVolume(value) {
        if (!Number.isFinite(value)) return;
        this.volume = Math.max(0, Math.min(1, value));
        this.updateVolume();
    }

    updateVolume() {
        const level = this.muted ? 0 : this.volume;
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(level, this.ctx.currentTime);
        }
        this.activeMeows.forEach((baseVolume, audio) => {
            audio.volume = baseVolume * level;
        });
    }

    unlock() {
        try {
            if (!this.ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (AC) {
                    this.ctx = new AC();
                    this.masterGain = this.ctx.createGain();
                    this.masterGain.connect(this.ctx.destination);
                    this.updateVolume();
                }
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                const p = this.ctx.resume();
                if (p && typeof p.catch === 'function') p.catch(() => {});
            }
        } catch (_) {}
    }

    playTone(freq, dur, type = 'sine', vol = 0.08, endFreq = null) {
        if (this.muted || this.volume === 0 || !this.ctx) return;
        try {
            const t = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, t);
            if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(vol, t + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(t);
            osc.stop(t + dur + 0.02);
        } catch (_) {}
    }

    playThrow() { this.playTone(320, 0.14, 'triangle', 0.09, 620); }
    playJump() { this.playTone(210, 0.12, 'sine', 0.07, 420); }
    playTick() { this.playTone(540, 0.07, 'square', 0.04, 420); }
    playBlocked() { this.playTone(170, 0.15, 'sawtooth', 0.06, 120); }
    playHurt() { this.playTone(180, 0.22, 'sawtooth', 0.1, 80); }
    playPickup() { this.playTone(620, 0.18, 'triangle', 0.08, 980); }

    playHeal() {
        if (!this.ctx || this.muted) return;
        const now = performance.now();
        if (now - this.lastHealTone < 420) return;
        this.lastHealTone = now;
        this.playTone(523.25, 0.22, 'sine', 0.05, 659.25);
    }

    playCatch(isRare) {
        const notes = isRare ? [523, 659, 784, 1046, 1318] : [523, 659, 784, 1046];
        notes.forEach((f, i) => setTimeout(() => this.playTone(f, 0.26, 'triangle', 0.09), i * 75));
    }

    playEscape() { this.playTone(340, 0.2, 'sawtooth', 0.06, 180); }

    playShinySpawn() {
        [880, 1175, 1568].forEach((f, i) => setTimeout(() => this.playTone(f, 0.35, 'sine', 0.08), i * 95));
    }

    playMeow(variant = 'normal', volumeScale = 1) {
        if (this.muted || this.volume === 0) return;

        // 1) Gerçek MP3 dosyası varsa önce onu çal (en doğal ses)
        const baseAudio = this.meowFiles[variant] || this.meowFiles.normal;
        if (baseAudio && baseAudio.readyState >= 2) {
            try {
                const clone = baseAudio.cloneNode();
                const baseVolume = Math.max(0.03, Math.min(0.20, 0.03 * volumeScale));
                clone.volume = baseVolume * this.volume;
                this.activeMeows.set(clone, baseVolume);
                const cleanup = () => this.activeMeows.delete(clone);
                clone.onended = cleanup;
                clone.onerror = cleanup;
                // Her kedi biraz farklı tonda miyavlasın
                clone.playbackRate = variant === 'grumpy' ? 0.85 + Math.random() * 0.12
                    : (variant === 'shiny' ? 1.15 + Math.random() * 0.15 : 0.92 + Math.random() * 0.18);
                clone.play().catch(cleanup);
                return;
            } catch (_) {}
        }

        // 2) Dosya yoksa yedek sentez ("viov" yerine daha yumuşak formant miyav)
        if (!this.ctx) return;
        try {
            const t = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const sub = this.ctx.createOscillator();
            const filter1 = this.ctx.createBiquadFilter();
            const filter2 = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();

            let base = 440, peak = 620, end = 360, dur = 0.42, vol = 0.055;
            if (variant === 'grumpy') {
                base = 240; peak = 300; end = 170; dur = 0.48; vol = 0.065;
            } else if (variant === 'shiny') {
                base = 560; peak = 790; end = 480; dur = 0.45; vol = 0.06;
            }

            vol = Math.max(0.0048, Math.min(0.066, vol * volumeScale * 0.6));

            osc.type = 'sawtooth';
            sub.type = 'triangle';

            osc.frequency.setValueAtTime(base, t);
            osc.frequency.exponentialRampToValueAtTime(peak, t + dur * 0.28);
            osc.frequency.exponentialRampToValueAtTime(end, t + dur);

            sub.frequency.setValueAtTime(base * 0.5, t);
            sub.frequency.exponentialRampToValueAtTime(peak * 0.5, t + dur * 0.28);
            sub.frequency.exponentialRampToValueAtTime(end * 0.5, t + dur);

            // "m - i - y - a - v" ağız hareketini taklit eden filtre
            filter1.type = 'bandpass';
            filter1.frequency.setValueAtTime(variant === 'grumpy' ? 420 : 620, t);
            filter1.frequency.linearRampToValueAtTime(variant === 'grumpy' ? 900 : 1450, t + dur * 0.3);
            filter1.frequency.linearRampToValueAtTime(variant === 'grumpy' ? 500 : 760, t + dur);
            filter1.Q.setValueAtTime(3.2, t);

            filter2.type = 'lowpass';
            filter2.frequency.setValueAtTime(variant === 'grumpy' ? 1400 : 2400, t);

            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(vol, t + 0.06);
            gain.gain.setValueAtTime(vol * 0.9, t + dur * 0.45);
            gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

            osc.connect(filter1);
            sub.connect(filter1);
            filter1.connect(filter2);
            filter2.connect(gain);
            gain.connect(this.masterGain);

            osc.start(t);
            sub.start(t);
            osc.stop(t + dur + 0.04);
            sub.stop(t + dur + 0.04);
        } catch (_) {}
    }
}
