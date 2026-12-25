import test from 'node:test';
import assert from 'node:assert/strict';
import { HemodynamicAudioEngine } from './hemodynamicAudio';

interface RecordedParam {
  value: number;
  setTargetCalls: Array<[number, number, number]>;
  setValueCalls: Array<[number, number]>;
  cancelCalls: number[];
  linearRampCalls: Array<[number, number]>;
  expRampCalls: Array<[number, number]>;
}

function createMockParam(initial = 0): RecordedParam {
  return {
    value: initial,
    setTargetCalls: [],
    setValueCalls: [],
    cancelCalls: [],
    linearRampCalls: [],
    expRampCalls: [],
    // @ts-expect-error methods attached dynamically below
    _init: true,
  };
}

function attachParamMethods(p: RecordedParam) {
  return Object.assign(p, {
    setTargetAtTime(v: number, t: number, tc: number) {
      p.value = v;
      p.setTargetCalls.push([v, t, tc]);
    },
    setValueAtTime(v: number, t: number) {
      p.value = v;
      p.setValueCalls.push([v, t]);
    },
    cancelScheduledValues(t: number) {
      p.cancelCalls.push(t);
    },
    linearRampToValueAtTime(v: number, t: number) {
      p.linearRampCalls.push([v, t]);
    },
    exponentialRampToValueAtTime(v: number, t: number) {
      p.expRampCalls.push([v, t]);
    },
  });
}

function installMockAudioContext(options?: {
  initialState?: 'suspended' | 'running';
  resumePromise?: (ctx: { state: string; resumeCalls: number }) => Promise<void>;
}) {
  const createdContexts: Array<{
    state: string;
    currentTime: number;
    suspendCalls: number;
    resumeCalls: number;
    closeCalls: number;
    biquadFilters: Array<{
      type: string;
      frequency: RecordedParam;
      detune: RecordedParam;
      Q: RecordedParam;
      disconnectCount: number;
    }>;
    oscillators: Array<{
      type: string;
      disconnectCount: number;
      onended: (() => void) | null;
    }>;
    gains: Array<{
      gain: RecordedParam;
      disconnectCount: number;
    }>;
  }> = [];

  class MockAudioContext {
    public state: string = options?.initialState ?? 'suspended';
    public currentTime = 1.0;
    public sampleRate = 48000;
    public destination = {};
    public suspendCalls = 0;
    public resumeCalls = 0;
    public closeCalls = 0;
    public biquadFilters: (typeof createdContexts)[number]['biquadFilters'] = [];
    public oscillators: (typeof createdContexts)[number]['oscillators'] = [];
    public gains: (typeof createdContexts)[number]['gains'] = [];

    constructor() {
      createdContexts.push(this);
    }

    createDynamicsCompressor() {
      return {
        threshold: attachParamMethods(createMockParam()),
        knee: attachParamMethods(createMockParam()),
        ratio: attachParamMethods(createMockParam()),
        attack: attachParamMethods(createMockParam()),
        release: attachParamMethods(createMockParam()),
        connect() {},
        disconnect() {},
      };
    }

    createGain() {
      const node = {
        gain: attachParamMethods(createMockParam(1)),
        disconnectCount: 0,
        connect() {},
        disconnect() {
          node.disconnectCount++;
        },
      };
      this.gains.push(node);
      return node;
    }

    createBuffer(_channels: number, length: number) {
      const buf = new Float32Array(length);
      return {
        getChannelData() {
          return buf;
        },
      };
    }

    createBufferSource() {
      return {
        buffer: null,
        loop: false,
        connect() {},
        start() {},
        stop() {},
        disconnect() {},
      };
    }

    createBiquadFilter() {
      const node = {
        type: 'lowpass',
        frequency: attachParamMethods(createMockParam(350)),
        detune: attachParamMethods(createMockParam(0)),
        Q: attachParamMethods(createMockParam(1)),
        disconnectCount: 0,
        connect() {},
        disconnect() {
          node.disconnectCount++;
        },
      };
      this.biquadFilters.push(node);
      return node;
    }

    createOscillator() {
      const osc = {
        type: 'sine',
        frequency: attachParamMethods(createMockParam(440)),
        disconnectCount: 0,
        onended: null as (() => void) | null,
        connect() {},
        start() {},
        stop() {},
        disconnect() {
          osc.disconnectCount++;
        },
      };
      this.oscillators.push(osc);
      return osc;
    }

    async resume() {
      this.resumeCalls++;
      if (options?.resumePromise) {
        await options.resumePromise(this);
      } else {
        this.state = 'running';
      }
    }

    async suspend() {
      this.suspendCalls++;
      this.state = 'suspended';
    }

    async close() {
      this.closeCalls++;
      this.state = 'closed';
    }
  }

  const prevAudioContext = (globalThis as Record<string, unknown>).AudioContext;
  (globalThis as Record<string, unknown>).AudioContext = MockAudioContext;

  return {
    createdContexts,
    restore() {
      if (prevAudioContext === undefined) {
        delete (globalThis as Record<string, unknown>).AudioContext;
      } else {
        (globalThis as Record<string, unknown>).AudioContext = prevAudioContext;
      }
    },
  };
}

const SAMPLE_INPUT = {
  bloodPressure: 120,
  flowVelocity: 20,
  occlusionPercent: 10,
  effectiveViscosity: 4.3,
};

test('setEnabled(true) aborted mid-resume by setEnabled(false) or dispose() resolves false cleanly', async () => {
  let resolveResume!: () => void;
  const mock = installMockAudioContext({
    initialState: 'suspended',
    resumePromise: () =>
      new Promise<void>((resolve) => {
        resolveResume = () => {
          mock.createdContexts[0].state = 'running';
          resolve();
        };
      }),
  });

  try {
    const engine = new HemodynamicAudioEngine(SAMPLE_INPUT);
    const pendingEnable = engine.setEnabled(true);
    const disableResult = await engine.setEnabled(false);
    assert.equal(disableResult, false);

    resolveResume();
    const enableResult = await pendingEnable;
    assert.equal(enableResult, false);
    assert.equal(engine.isEnabled(), false);

    // Also test dispose() mid-resume
    const engine2 = new HemodynamicAudioEngine(SAMPLE_INPUT);
    let resolveResume2!: () => void;
    mock.createdContexts.length = 0;
    const prev = (globalThis as Record<string, unknown>).AudioContext;
    const mock2 = installMockAudioContext({
      initialState: 'suspended',
      resumePromise: () =>
        new Promise<void>((resolve) => {
          resolveResume2 = () => {
            mock2.createdContexts[0].state = 'running';
            resolve();
          };
        }),
    });
    const pending2 = engine2.setEnabled(true);
    engine2.dispose();
    resolveResume2();
    assert.equal(await pending2, false);
    assert.equal(engine2.isEnabled(), false);
    mock2.restore();
    (globalThis as Record<string, unknown>).AudioContext = prev;
  } finally {
    mock.restore();
  }
});

test('rapid on -> off -> on where first resume() resolves late as suspended does not stop newer active scheduler', async () => {
  let resolveFirstResume!: () => void;
  const mock = installMockAudioContext({
    initialState: 'suspended',
    resumePromise: async (ctx) => {
      if (ctx.resumeCalls === 1) {
        await new Promise<void>((resolve) => {
          resolveFirstResume = resolve;
        });
        ctx.state = 'suspended';
        return;
      }
      ctx.state = 'running';
    },
  });

  const origSetInterval = globalThis.setInterval;
  const origClearInterval = globalThis.clearInterval;
  let nextTimerId = 1;
  const activeTimers = new Set<number>();
  let clearCalls = 0;

  globalThis.setInterval = ((() => {
    const id = nextTimerId++;
    activeTimers.add(id);
    return id;
  }) as unknown) as typeof setInterval;

  globalThis.clearInterval = (((id?: ReturnType<typeof setInterval>) => {
    clearCalls++;
    if (id !== undefined) {
      activeTimers.delete(id as unknown as number);
    }
  }) as unknown) as typeof clearInterval;

  try {
    const engine = new HemodynamicAudioEngine(SAMPLE_INPUT);

    // 1. Rapid ON (first resume stalls)
    const firstEnable = engine.setEnabled(true);
    const ctx = mock.createdContexts[0];
    assert.equal(ctx.resumeCalls, 1);

    // 2. Rapid OFF
    assert.equal(await engine.setEnabled(false), false);
    assert.equal(engine.isEnabled(), false);

    // 3. Rapid ON (second resume succeeds and activates scheduler)
    assert.equal(await engine.setEnabled(true), true);
    assert.equal(engine.isEnabled(), true);
    assert.equal(ctx.resumeCalls, 2);
    assert.equal(activeTimers.size, 1, 'Second setEnabled(true) must start scheduler');

    const clearCallsAfterSecondEnable = clearCalls;
    const masterGain = ctx.gains[0];
    const gainCallsBeforeStaleResolve = masterGain.gain.setTargetCalls.length;

    // 4. First resume resolves late as 'suspended'
    resolveFirstResume();
    assert.equal(await firstEnable, false);

    assert.equal(engine.isEnabled(), true);
    assert.equal(
      activeTimers.size,
      1,
      'Superseded setEnabled(true) resolving late must NOT stop the newer active scheduler',
    );
    assert.equal(
      clearCalls,
      clearCallsAfterSecondEnable,
      'Superseded setEnabled(true) must NOT clear the active scheduler interval',
    );
    assert.equal(
      masterGain.gain.setTargetCalls.length,
      gainCallsBeforeStaleResolve,
      'Superseded setEnabled(true) must NOT mute masterGain of the newer active session',
    );

    engine.dispose();
    assert.equal(activeTimers.size, 0);
  } finally {
    globalThis.setInterval = origSetInterval;
    globalThis.clearInterval = origClearInterval;
    mock.restore();
  }
});

test('setEnabled(true) handles resume() rejection by returning false and resetting enabled state', async () => {
  const mock = installMockAudioContext({
    initialState: 'suspended',
    resumePromise: async () => {
      throw new Error('Autoplay blocked');
    },
  });

  try {
    const engine = new HemodynamicAudioEngine(SAMPLE_INPUT);
    const ok = await engine.setEnabled(true);
    assert.equal(ok, false);
    assert.equal(engine.isEnabled(), false);
    engine.dispose();
  } finally {
    mock.restore();
  }
});

test('triggerCardiacCycle routes systolic surge via flowFilter.detune without touching frequency, and disconnects tone nodes onended', async () => {
  const mock = installMockAudioContext({ initialState: 'running' });

  try {
    const engine = new HemodynamicAudioEngine(SAMPLE_INPUT);
    const ok = await engine.setEnabled(true);
    assert.equal(ok, true);

    const ctx = mock.createdContexts[0];
    const flowFilter = ctx.biquadFilters[0];

    // Simulate hemodynamic updates & scheduled beat
    engine.updateHemodynamics({ ...SAMPLE_INPUT, bloodPressure: 145 });
    const freqCancelBeforeBeat = flowFilter.frequency.cancelCalls.length;
    assert.equal(freqCancelBeforeBeat, 0);

    // Invoke private triggerCardiacCycle deterministically to verify detune routing & node cleanup
    (engine as unknown as { triggerCardiacCycle: (t: number) => void }).triggerCardiacCycle(1.2);

    assert.equal(
      flowFilter.frequency.cancelCalls.length,
      0,
      'triggerCardiacCycle must not cancel or schedule flowFilter.frequency',
    );
    assert.ok(
      flowFilter.detune.cancelCalls.length >= 1 &&
        flowFilter.detune.linearRampCalls.length >= 2,
      'triggerCardiacCycle must ramp systolic pulse boost via flowFilter.detune',
    );

    // S1 + S2 = 4 oscillators (2 subOsc + 2 bodyOsc)
    assert.equal(ctx.oscillators.length, 4);
    // Fire onended for S1 and S2 subOscs (indices 0 and 2)
    ctx.oscillators[0].onended?.();
    ctx.oscillators[2].onended?.();

    for (const osc of ctx.oscillators) {
      assert.equal(osc.disconnectCount, 1, 'Oscillator must disconnect onended');
    }

    // Verify setPaused suspends and unpauses cleanly
    engine.setPaused(true);
    assert.equal(ctx.suspendCalls, 1);
    engine.setPaused(false);
    assert.ok(ctx.resumeCalls >= 1);

    engine.dispose();
  } finally {
    mock.restore();
  }
});
