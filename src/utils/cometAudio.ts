// Web Audio API Sound Synthesizer Engine for COMET RACE CONTROL

class CometAudioEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;

  private getContext(): AudioContext | null {
    if (this.isMuted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }

  public isSoundEnabled(): boolean {
    return !this.isMuted;
  }

  /**
   * 1. Efeito Sonoro de Largada (Race Start)
   * 3 Beeps graves e encorpados de buzina de circuito (Luzes vermelhas) + 1 Acorde sintetizado brilhante (Luz verde!) + Ronco V8
   */
  public playRaceStart() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 3 Beeps de Semáforo (Red Lights) em 0.0s, 0.5s e 1.0s
    [0, 0.5, 1.0].forEach((delay) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';

      // Tom de buzina mecânica encorpada (220Hz + 224Hz batimento)
      osc1.frequency.setValueAtTime(220, now + delay);
      osc2.frequency.setValueAtTime(224, now + delay);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(600, now + delay);
      filter.Q.setValueAtTime(5, now + delay);

      gain.gain.setValueAtTime(0.18, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.35);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now + delay);
      osc2.start(now + delay);
      osc1.stop(now + delay + 0.4);
      osc2.stop(now + delay + 0.4);
    });

    // Luz Verde (GO! Green Light) em 1.5s - Acorde Synth Triunfante (A5 + C#6 + E6)
    const goDelay = 1.5;
    const frequencies = [880, 1100, 1320];

    frequencies.forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + goDelay);

      gain.gain.setValueAtTime(0.12, now + goDelay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + goDelay + 0.8);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + goDelay);
      osc.stop(now + goDelay + 0.9);
    });

    // Forte aceleração V8 acoplada à largada
    this.playEngineRev(now + goDelay, 1.6);
  }

  /**
   * 2. Efeito Sonoro do Motor (V8/GT3 Engine Roar com simulação de combustão por pistões e troca de marcha)
   */
  public playEngineRev(startTime?: number, duration: number = 1.2) {
    const ctx = this.getContext();
    if (!ctx) return;

    const start = startTime ?? ctx.currentTime;
    const destination = ctx.destination;

    // LFO para simular a explosão e vibração mecânica interna dos pistões (combustão a 18-35Hz)
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(18, start);
    lfo.frequency.exponentialRampToValueAtTime(32, start + duration * 0.7);

    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0.35, start);

    lfo.connect(lfoGain);

    // Controle do Ganho Principal do Motor
    const engineGain = ctx.createGain();
    engineGain.gain.setValueAtTime(0.001, start);
    engineGain.gain.linearRampToValueAtTime(0.38, start + 0.12); // Resposta rápida ao acelerador
    engineGain.gain.exponentialRampToValueAtTime(0.38, start + duration * 0.65);
    engineGain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    // Sub-Oscilador para graves profundos do escapamento (ronco de baixa frequência)
    const oscSub = ctx.createOscillator();
    oscSub.type = 'sawtooth';
    oscSub.frequency.setValueAtTime(55, start); // 55Hz (A1)
    oscSub.frequency.exponentialRampToValueAtTime(170, start + duration * 0.65);
    oscSub.frequency.exponentialRampToValueAtTime(115, start + duration); // Queda na troca de marcha

    // Oscilador Principal (fundamental do cilindro)
    const oscMain = ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscMain.frequency.setValueAtTime(110, start); // 110Hz (A2)
    oscMain.frequency.exponentialRampToValueAtTime(340, start + duration * 0.65);
    oscMain.frequency.exponentialRampToValueAtTime(230, start + duration);

    // Oscilador Secundário com desafinação para efeito estéreo encorpado (Chorus mecânico)
    const oscDetuned = ctx.createOscillator();
    oscDetuned.type = 'sawtooth';
    oscDetuned.frequency.setValueAtTime(111.2, start);
    oscDetuned.frequency.exponentialRampToValueAtTime(343.8, start + duration * 0.65);
    oscDetuned.frequency.exponentialRampToValueAtTime(232.5, start + duration);

    // Whine de aspiração mecânica/compressor do motor GT3
    const oscWhine = ctx.createOscillator();
    oscWhine.type = 'triangle';
    oscWhine.frequency.setValueAtTime(220, start);
    oscWhine.frequency.exponentialRampToValueAtTime(680, start + duration * 0.65);
    oscWhine.frequency.exponentialRampToValueAtTime(460, start + duration);

    const whineGain = ctx.createGain();
    whineGain.gain.setValueAtTime(0.07, start);

    // Modulador de Amplitude (AM) aplicando a vibração de pistões do LFO
    const amNode = ctx.createGain();
    amNode.gain.setValueAtTime(0.65, start);
    lfoGain.connect(amNode.gain);

    // Filtros de modelagem acústica (ressonância do motor)
    const bandpassFilter = ctx.createBiquadFilter();
    bandpassFilter.type = 'bandpass';
    bandpassFilter.frequency.setValueAtTime(240, start);
    bandpassFilter.frequency.exponentialRampToValueAtTime(1100, start + duration * 0.65);
    bandpassFilter.frequency.exponentialRampToValueAtTime(650, start + duration);
    bandpassFilter.Q.setValueAtTime(2.2, start);

    const lowpassFilter = ctx.createBiquadFilter();
    lowpassFilter.type = 'lowpass';
    lowpassFilter.frequency.setValueAtTime(550, start);
    lowpassFilter.frequency.exponentialRampToValueAtTime(3000, start + duration * 0.65);
    lowpassFilter.frequency.exponentialRampToValueAtTime(1500, start + duration);

    // Roteamento
    oscSub.connect(lowpassFilter);
    oscMain.connect(bandpassFilter);
    oscDetuned.connect(bandpassFilter);

    oscWhine.connect(whineGain);
    whineGain.connect(lowpassFilter);

    bandpassFilter.connect(amNode);
    lowpassFilter.connect(amNode);

    amNode.connect(engineGain);
    engineGain.connect(destination);

    // Play
    lfo.start(start);
    oscSub.start(start);
    oscMain.start(start);
    oscDetuned.start(start);
    oscWhine.start(start);

    // Stop
    lfo.stop(start + duration);
    oscSub.stop(start + duration);
    oscMain.stop(start + duration);
    oscDetuned.stop(start + duration);
    oscWhine.stop(start + duration);
  }

  /**
   * 3. Efeito Sonoro de Frenagem (Derrapagem / Tire Screech realista baseado em atrito asfalto-borracha)
   */
  public playBrakingSound() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const duration = 0.65;

    // 1. Componente de ruído branco de fricção áspera
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      channelData[i] = Math.random() * 2 - 1;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = buffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(1400, now);
    noiseFilter.frequency.linearRampToValueAtTime(950, now + duration);
    noiseFilter.Q.setValueAtTime(2.5, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.07, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(ctx.destination);

    // 2. Componente de guincho harmônico (Grito do pneu)
    // Simula o fenômeno físico stick-slip (elasticidade da borracha agarrando no asfalto)
    const squealOsc1 = ctx.createOscillator();
    const squealOsc2 = ctx.createOscillator();

    squealOsc1.type = 'triangle';
    squealOsc2.type = 'sawtooth';

    // Desaceleração reduz o pitch ligeiramente
    squealOsc1.frequency.setValueAtTime(1100, now);
    squealOsc1.frequency.linearRampToValueAtTime(780, now + duration);

    squealOsc2.frequency.setValueAtTime(1108, now); // Desafinado para encorpar
    squealOsc2.frequency.linearRampToValueAtTime(785, now + duration);

    // Vibrato de alta velocidade (48Hz) para emular a aderência intermitente
    const vibrato = ctx.createOscillator();
    vibrato.frequency.setValueAtTime(48, now);
    const vibratoGain = ctx.createGain();
    vibratoGain.gain.setValueAtTime(24, now); // Amplitude de variação

    vibrato.connect(vibratoGain);
    vibratoGain.connect(squealOsc1.frequency);
    vibratoGain.connect(squealOsc2.frequency);

    const squealFilter = ctx.createBiquadFilter();
    squealFilter.type = 'bandpass';
    squealFilter.frequency.setValueAtTime(950, now);
    squealFilter.Q.setValueAtTime(5, now);

    const squealGain = ctx.createGain();
    squealGain.gain.setValueAtTime(0.001, now);
    squealGain.gain.linearRampToValueAtTime(0.13, now + 0.08); // Rápido fade-in
    squealGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    squealOsc1.connect(squealFilter);
    squealOsc2.connect(squealFilter);
    squealFilter.connect(squealGain);
    squealGain.connect(ctx.destination);

    // Iniciar tudo
    vibrato.start(now);
    squealOsc1.start(now);
    squealOsc2.start(now);
    noiseSource.start(now);

    // Parar tudo
    vibrato.stop(now + duration);
    squealOsc1.stop(now + duration);
    squealOsc2.stop(now + duration);
    noiseSource.stop(now + duration);
  }

  /**
   * 4. Efeito Sonoro de Pistola Pneumática de Box (Impact Pit Wrench real com escape de ar comprimido)
   */
  public playPitWrenchSound() {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 4 disparos rápidos e fortes
    for (let i = 0; i < 4; i++) {
      const delay = i * 0.08;
      const burstStart = now + delay;
      const burstDuration = 0.055;

      // Desgaste metálico mecânico (pitch descendente violento)
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1300, burstStart);
      osc.frequency.exponentialRampToValueAtTime(180, burstStart + burstDuration);

      oscGain.gain.setValueAtTime(0.12, burstStart);
      oscGain.gain.exponentialRampToValueAtTime(0.001, burstStart + burstDuration);

      osc.connect(oscGain);
      oscGain.connect(ctx.destination);

      osc.start(burstStart);
      osc.stop(burstStart + burstDuration + 0.01);

      // Sopro de ar pneumático sob alta pressão (Fsssh!)
      const bufferSize = ctx.sampleRate * burstDuration;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let j = 0; j < bufferSize; j++) {
        data[j] = Math.random() * 2 - 1;
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = buffer;

      const hpFilter = ctx.createBiquadFilter();
      hpFilter.type = 'highpass';
      hpFilter.frequency.setValueAtTime(3200, burstStart);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.14, burstStart);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, burstStart + burstDuration);

      noiseSource.connect(hpFilter);
      hpFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);

      noiseSource.start(burstStart);
      noiseSource.stop(burstStart + burstDuration + 0.01);
    }
  }
}

export const cometAudio = new CometAudioEngine();
