import {
  AcousticInput,
  AcousticParameters,
  computeAcousticParameters,
} from './audioMapping';

/**
 * Procedural Web Audio API Hemodynamic Soundscape Engine.
 * Synthesizes realistic dual-tone phonocardiogram heartbeats ("Lub-Dub" S1/S2)
 * plus continuous pulsatile arterial blood-flow whoosh & stenosis turbulent bruit,
 * with frequency & intensity driven dynamically by blood pressure and hemodynamics.
 */
export class HemodynamicAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  // Continuous blood-flow noise graph
  private noiseSource: AudioBufferSourceNode | null = null;
  private flowFilter: BiquadFilterNode | null = null;
  private flowGainNode: GainNode | null = null;
  private bruitFilter: BiquadFilterNode | null = null;
  private bruitGainNode: GainNode | null = null;

  private enabled = false;
  private paused = false;
  private volume = 0.72;
  private disposed = false;
  private enableRequestSeq = 0;

  private currentParams: AcousticParameters;
  private nextBeatTime = 0;
  private schedulerTimer: ReturnType<typeof setInterval> | null = null;

  constructor(initialInput: AcousticInput) {
    this.currentParams = computeAcousticParameters(initialInput);
  }

  public getParameters(): AcousticParameters {
    return this.currentParams;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed) return null;
    if (this.ctx) return this.ctx;

    const host = (typeof window !== 'undefined' ? window : globalThis) as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const AudioCtxCtor = host.AudioContext || host.webkitAudioContext;
    if (!AudioCtxCtor) return null;

    const ctx = new AudioCtxCtor();
    this.ctx = ctx;

    // Gentle mastering compressor to keep intense hypertension beats clean
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.008, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);
    compressor.connect(ctx.destination);
    this.compressor = compressor;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, ctx.currentTime);
    masterGain.connect(compressor);
    this.masterGain = masterGain;

    // Generate 2.5-second warm pink/brown noise buffer for organic fluid turbulence
    const sampleRate = ctx.sampleRate;
    const bufferLen = Math.floor(sampleRate * 2.5);
    const noiseBuffer = ctx.createBuffer(1, bufferLen, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let lastOut = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      b3 = 0.1848 * white;
      const pink = (b0 + b1 + b2 + b3) * 0.16;
      // Blend pink + soft brownian smoothing for warm biological blood-flow texture
      lastOut = (lastOut + 0.08 * pink) / 1.08;
      data[i] = Math.max(-1, Math.min(1, pink * 0.45 + lastOut * 1.65));
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    // Branch A: Primary pulsatile laminar arterial blood-flow filter
    const flowFilter = ctx.createBiquadFilter();
    flowFilter.type = 'bandpass';
    flowFilter.frequency.setValueAtTime(
      this.currentParams.flowCenterHz,
      ctx.currentTime,
    );
    flowFilter.Q.setValueAtTime(this.currentParams.flowQ, ctx.currentTime);

    const flowGainNode = ctx.createGain();
    flowGainNode.gain.setValueAtTime(
      this.currentParams.flowGain,
      ctx.currentTime,
    );

    noiseSource.connect(flowFilter);
    flowFilter.connect(flowGainNode);
    flowGainNode.connect(masterGain);

    // Branch B: Secondary stenosis turbulent murmur (bruit) filter
    const bruitFilter = ctx.createBiquadFilter();
    bruitFilter.type = 'bandpass';
    bruitFilter.frequency.setValueAtTime(
      this.currentParams.bruitCenterHz,
      ctx.currentTime,
    );
    bruitFilter.Q.setValueAtTime(3.2, ctx.currentTime);

    const bruitGainNode = ctx.createGain();
    bruitGainNode.gain.setValueAtTime(
      this.currentParams.bruitGain,
      ctx.currentTime,
    );

    noiseSource.connect(bruitFilter);
    bruitFilter.connect(bruitGainNode);
    bruitGainNode.connect(masterGain);

    noiseSource.start();

    this.noiseSource = noiseSource;
    this.flowFilter = flowFilter;
    this.flowGainNode = flowGainNode;
    this.bruitFilter = bruitFilter;
    this.bruitGainNode = bruitGainNode;

    return ctx;
  }

  public async setEnabled(enable: boolean): Promise<boolean> {
    const seq = ++this.enableRequestSeq;
    if (!enable) {
      this.enabled = false;
      this.stopScheduler();
      this.applyMasterGain();
      return false;
    }

    if (this.disposed) {
      this.enabled = false;
      return false;
    }

    this.enabled = true;
    const ctx = this.ensureContext();
    if (!ctx) {
      this.enabled = false;
      return false;
    }

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        if (seq === this.enableRequestSeq) {
          this.enabled = false;
          this.stopScheduler();
          this.applyMasterGain();
        }
        return false;
      }
    }

    if (
      this.disposed ||
      seq !== this.enableRequestSeq ||
      !this.enabled ||
      ctx.state !== 'running'
    ) {
      if (seq === this.enableRequestSeq) {
        this.enabled = false;
        this.stopScheduler();
        this.applyMasterGain();
      }
      return false;
    }

    this.nextBeatTime = ctx.currentTime + 0.05;
    if (this.paused) {
      if (ctx.state === 'running') {
        void ctx.suspend().catch(() => {});
      }
    } else {
      this.startScheduler();
    }
    this.applyMasterGain();
    return true;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (this.ctx && this.enabled && !this.disposed) {
      if (paused) {
        this.stopScheduler();
        if (this.ctx.state === 'running') {
          void this.ctx.suspend().catch(() => {});
        }
      } else {
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        this.nextBeatTime = this.ctx.currentTime + 0.05;
        this.startScheduler();
      }
    }
    this.applyMasterGain();
  }

  public setVolume(vol: number): void {
    this.volume = Math.min(1, Math.max(0, vol));
    this.applyMasterGain();
  }

  public updateHemodynamics(input: AcousticInput): AcousticParameters {
    this.currentParams = computeAcousticParameters(input);

    if (
      this.ctx &&
      this.flowFilter &&
      this.flowGainNode &&
      this.bruitFilter &&
      this.bruitGainNode
    ) {
      const now = this.ctx.currentTime;
      const tc = 0.09; // Smooth 90ms exponential ramp without zipper noise
      this.flowFilter.Q.setTargetAtTime(this.currentParams.flowQ, now, tc);
      this.flowGainNode.gain.setTargetAtTime(
        this.currentParams.flowGain,
        now,
        tc,
      );
      this.bruitFilter.frequency.setTargetAtTime(
        this.currentParams.bruitCenterHz,
        now,
        tc,
      );
      this.bruitGainNode.gain.setTargetAtTime(
        this.currentParams.bruitGain,
        now,
        tc,
      );
      // Baseline flow cutoff follows blood pressure immediately between beats too
      this.flowFilter.frequency.setTargetAtTime(
        this.currentParams.flowCenterHz,
        now,
        0.16,
      );
    }

    return this.currentParams;
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.enabled && !this.paused ? this.volume : 0;
    this.masterGain.gain.setTargetAtTime(target, now, 0.06);
  }

  private startScheduler(): void {
    if (this.schedulerTimer !== null) return;
    this.schedulerTimer = globalThis.setInterval(() => {
      this.scheduleAhead();
    }, 35);
  }

  private stopScheduler(): void {
    if (this.schedulerTimer !== null) {
      globalThis.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private scheduleAhead(): void {
    if (!this.ctx || !this.enabled || this.paused) return;
    const lookaheadSec = 0.14;
    const now = this.ctx.currentTime;

    if (this.nextBeatTime < now - 0.1) {
      this.nextBeatTime = now + 0.04;
    }

    while (this.nextBeatTime < now + lookaheadSec) {
      this.triggerCardiacCycle(this.nextBeatTime);
      this.nextBeatTime += this.currentParams.beatIntervalSec;
    }
  }

  /**
   * Synthesizes one realistic phonocardiogram cardiac cycle:
   * - S1 ("Lub"): deep resonant valve closure thump + systolic blood-flow surge
   * - S2 ("Dub"): crisp higher-pitched aortic valve closure delayed by systolic interval
   */
  private triggerCardiacCycle(beatTime: number): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const p = this.currentParams;

    // 1. S1 ("Lub") — Primary ventricular systole closure
    this.playHeartTone(
      beatTime,
      p.s1FreqHz * 1.42,
      p.s1FreqHz * 0.62,
      0.135,
      p.heartbeatGain,
      150,
    );

    // 2. Systolic Pulsatile Blood-Flow Detune Surge (avoids frequency automation conflict with updateHemodynamics)
    if (this.flowFilter && this.flowGainNode) {
      const baseFreq = Math.max(80, p.flowCenterHz);
      const peakFreq = Math.max(
        baseFreq + 1,
        p.flowCenterHz + p.flowPulseBoostHz,
      );
      const boostCents = 1200 * Math.log2(peakFreq / baseFreq);
      this.flowFilter.detune.cancelScheduledValues(beatTime);
      this.flowFilter.detune.setValueAtTime(0, beatTime);
      this.flowFilter.detune.linearRampToValueAtTime(
        boostCents,
        beatTime + 0.09,
      );
      this.flowFilter.detune.linearRampToValueAtTime(
        0,
        beatTime + Math.min(0.42, p.beatIntervalSec * 0.62),
      );
    }

    // 3. S2 ("Dub") — Semilunar valve closure after systolic ejection
    const s2Time = beatTime + p.s1ToS2DelaySec;
    this.playHeartTone(
      s2Time,
      p.s2FreqHz * 1.32,
      p.s2FreqHz * 0.76,
      0.095,
      p.heartbeatGain * 0.72,
      210,
    );
  }

  private playHeartTone(
    startTime: number,
    startHz: number,
    endHz: number,
    durationSec: number,
    peakGain: number,
    lowpassHz: number,
  ): void {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(startHz, startTime);
    subOsc.frequency.exponentialRampToValueAtTime(
      Math.max(24, endHz),
      startTime + durationSec,
    );

    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(startHz * 1.5, startTime);
    bodyOsc.frequency.exponentialRampToValueAtTime(
      Math.max(32, endHz * 1.35),
      startTime + durationSec,
    );

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpassHz, startTime);
    filter.Q.setValueAtTime(1.2, startTime);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.016);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.28, startTime);

    subOsc.connect(filter);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(filter);
    filter.connect(env);
    env.connect(master);

    subOsc.onended = () => {
      subOsc.onended = null;
      try {
        subOsc.disconnect();
        bodyOsc.disconnect();
        bodyGain.disconnect();
        filter.disconnect();
        env.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
    };

    subOsc.start(startTime);
    bodyOsc.start(startTime);
    subOsc.stop(startTime + durationSec + 0.02);
    bodyOsc.stop(startTime + durationSec + 0.02);
  }

  public dispose(): void {
    this.disposed = true;
    this.enabled = false;
    this.enableRequestSeq++;
    this.stopScheduler();
    try {
      this.noiseSource?.stop();
      this.noiseSource?.disconnect();
    } catch {
      // Ignore already stopped source
    }
    this.flowFilter?.disconnect();
    this.flowGainNode?.disconnect();
    this.bruitFilter?.disconnect();
    this.bruitGainNode?.disconnect();
    this.masterGain?.disconnect();
    this.compressor?.disconnect();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
