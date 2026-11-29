import test from 'node:test';
import assert from 'node:assert/strict';
import {
  type DatapadToneKind,
  getLastSoundTimestamp,
  isSoundMuted,
  playDatapadTone,
  resetAudioContextForTests,
  setSoundMuted,
  subscribeSoundMute,
} from './sound';

const ALL_TONES: DatapadToneKind[] = [
  'tap',
  'nav',
  'confirm',
  'credits',
  'hyperspace',
  'force',
  'train',
  'crime',
  'forge',
  'duel',
  'heal',
  'hazard',
  'age',
  'promote',
  'alert',
  'defect',
  'laser',
  'hit',
  'sabacc',
  'victory',
];

function createMockAudioContext() {
  const oscillators: Array<{
    type: OscillatorType;
    startedAt: number | null;
    stoppedAt: number | null;
    freqEvents: Array<{ kind: 'set' | 'ramp'; value: number; time: number }>;
  }> = [];
  const gains: Array<{
    gainEvents: Array<{ kind: 'set' | 'ramp'; value: number; time: number }>;
  }> = [];

  class MockAudioContext {
    currentTime = 1.5;
    state: AudioContextState = 'running';
    destination = {} as AudioDestinationNode;

    resume() {
      return Promise.resolve();
    }

    createOscillator() {
      const rec = {
        type: 'sine' as OscillatorType,
        startedAt: null as number | null,
        stoppedAt: null as number | null,
        freqEvents: [] as Array<{ kind: 'set' | 'ramp'; value: number; time: number }>,
      };
      oscillators.push(rec);
      return {
        get type() {
          return rec.type;
        },
        set type(v: OscillatorType) {
          rec.type = v;
        },
        frequency: {
          setValueAtTime(value: number, time: number) {
            rec.freqEvents.push({ kind: 'set', value, time });
          },
          exponentialRampToValueAtTime(value: number, time: number) {
            rec.freqEvents.push({ kind: 'ramp', value, time });
          },
        },
        connect() {},
        start(t: number) {
          rec.startedAt = t;
        },
        stop(t: number) {
          rec.stoppedAt = t;
        },
      };
    }

    createGain() {
      const rec = {
        gainEvents: [] as Array<{ kind: 'set' | 'ramp'; value: number; time: number }>,
      };
      gains.push(rec);
      return {
        gain: {
          setValueAtTime(value: number, time: number) {
            rec.gainEvents.push({ kind: 'set', value, time });
          },
          exponentialRampToValueAtTime(value: number, time: number) {
            rec.gainEvents.push({ kind: 'ramp', value, time });
          },
        },
        connect() {},
      };
    }
  }

  return { MockAudioContext, oscillators, gains };
}

test('playDatapadTone runs safely in headless Node without AudioContext', () => {
  resetAudioContextForTests();
  setSoundMuted(false);
  for (const tone of ALL_TONES) {
    assert.doesNotThrow(() => playDatapadTone(tone));
  }
  assert.ok(getLastSoundTimestamp() > 0);
});

test('all 20 DatapadToneKind sounds schedule valid Web Audio oscillators and comfortable gains', () => {
  const g = globalThis as unknown as { AudioContext?: unknown };
  const prevAudioContext = g.AudioContext;
  const mock = createMockAudioContext();
  g.AudioContext = mock.MockAudioContext;

  try {
    resetAudioContextForTests();
    setSoundMuted(false);

    for (const tone of ALL_TONES) {
      const beforeCount = mock.oscillators.length;
      playDatapadTone(tone);
      const afterCount = mock.oscillators.length;
      assert.ok(afterCount > beforeCount, `Expected oscillator creation for tone "${tone}"`);

      for (let i = beforeCount; i < afterCount; i++) {
        const osc = mock.oscillators[i];
        const gain = mock.gains[i];
        assert.ok(osc.startedAt !== null && osc.stoppedAt !== null);
        assert.ok(osc.stoppedAt > osc.startedAt, `Stop time should follow start time for "${tone}"`);
        assert.ok(
          osc.freqEvents.every((ev) => ev.value >= 20),
          `Frequencies must stay >= 20Hz for "${tone}"`
        );
        assert.ok(
          gain.gainEvents.every((ev) => ev.value > 0 && ev.value <= 0.08),
          `Gain must stay safe (<= 0.08) for "${tone}"`
        );
      }
    }
  } finally {
    g.AudioContext = prevAudioContext;
    resetAudioContextForTests();
  }
});

test('setSoundMuted suppresses audio synthesis and timestamp updates cleanly', () => {
  const g = globalThis as unknown as { AudioContext?: unknown };
  const prevAudioContext = g.AudioContext;
  const mock = createMockAudioContext();
  g.AudioContext = mock.MockAudioContext;

  try {
    resetAudioContextForTests();
    setSoundMuted(false);
    playDatapadTone('tap');
    const tsBeforeMute = getLastSoundTimestamp();
    const countBeforeMute = mock.oscillators.length;
    assert.equal(isSoundMuted(), false);
    assert.equal(countBeforeMute, 1);

    setSoundMuted(true);
    assert.equal(isSoundMuted(), true);
    for (const tone of ALL_TONES) {
      playDatapadTone(tone);
    }
    assert.equal(mock.oscillators.length, countBeforeMute);
    assert.equal(getLastSoundTimestamp(), tsBeforeMute);

    setSoundMuted(false);
    playDatapadTone('nav');
    assert.ok(mock.oscillators.length > countBeforeMute);
  } finally {
    setSoundMuted(false);
    g.AudioContext = prevAudioContext;
    resetAudioContextForTests();
  }
});

test('subscribeSoundMute notifies subscribers on mute toggle and unsubscribes cleanly', () => {
  const seen: boolean[] = [];
  const unsubscribe = subscribeSoundMute((next) => {
    seen.push(next);
  });

  try {
    setSoundMuted(true);
    setSoundMuted(false);
    unsubscribe();
    setSoundMuted(true);
    assert.deepEqual(seen, [true, false]);
  } finally {
    unsubscribe();
    setSoundMuted(false);
    resetAudioContextForTests();
  }
});
