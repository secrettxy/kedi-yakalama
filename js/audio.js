export class SoundEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.lastHealTone = 0;
    }

    unlock() {
        try {
            if (!this.ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (AC) this.ctx = new AC();
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                const p = this.ctx.resume();
                if (p && typeof p.catch === 'function') p.catch(() => {});
            }
        } catch (_) {}
    }

    playTone(freq, dur, type = 'sine', vol = 0.08, endFreq = null) {
        if (this.muted || !this.ctx) return;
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
            gain.connect(this.ctx.destination);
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
        if (this.muted || !this.ctx) return;
        try {
            const t = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const filter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();

            let startFreq = 660, peakFreq = 920, endFreq = 520, dur = 0.34, vol = 0.065;
            if (variant === 'grumpy') {
                startFreq = 360; peakFreq = 440; endFreq = 240; dur = 0.38; vol = 0.075;
            } else if (variant === 'shiny') {
                startFreq = 840; peakFreq = 1280; endFreq = 780; dur = 0.42; vol = 0.07;
            }

            vol = Math.max(0.01, Math.min(0.14, vol * volumeScale));

            osc.type = variant === 'grumpy' ? 'sawtooth' : 'triangle';
            osc.frequency.setValueAtTime(startFreq, t);
            osc.frequency.exponentialRampToValueAtTime(peakFreq, t + dur * 0.35);
            osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);

            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(variant === 'grumpy' ? 750 : 1450, t);
            filter.Q.setValueAtTime(2.2, t);

            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(vol, t + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(t);
            osc.stop(t + dur + 0.03);
        } catch (_) {}
    }
}
