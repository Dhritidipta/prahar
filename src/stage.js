import { rainLoop, roomResponse } from './ambience.js';
import { createMelody } from './melody.js';
import { santoorString, tanpuraString } from './strings.js';
import { PITCHES, USUAL_PITCH, frequencyOf, parseSwaras } from './swara.js';

const LOOK_AHEAD_SECONDS = 3;
const STRING_GAP_SECONDS = 1.35;
const CROSSFADE_SECONDS = 1.6;
const MASTER_LEVEL = 1.4;

/**
 * Everything that makes sound, wired to any audio context, live or offline.
 * One "sitting" plays one raga; starting another fades the first one out.
 */
export function createStage(context, random) {
  const master = new GainNode(context, { gain: 0 });
  const limiter = new DynamicsCompressorNode(context, { threshold: -14, ratio: 5, release: 0.3 });
  master.connect(limiter).connect(context.destination);

  const room = new ConvolverNode(context, {
    buffer: toBuffer(roomResponse(context.sampleRate, random)),
  });
  room.connect(new GainNode(context, { gain: 0.55 })).connect(master);

  const levels = {
    drone: new GainNode(context, { gain: 0.5 }),
    melody: new GainNode(context, { gain: 0.5 }),
    rain: new GainNode(context, { gain: 0 }),
  };
  levels.drone.connect(master);
  levels.melody.connect(master);
  levels.melody.connect(room);
  levels.rain.connect(master);

  const rain = new AudioBufferSourceNode(context, {
    buffer: toBuffer(rainLoop(context.sampleRate, random)), loop: true,
  });
  rain.connect(levels.rain);
  rain.start();

  const air = new AudioBufferSourceNode(context, {
    buffer: toBuffer(Float32Array.from({ length: context.sampleRate * 2 }, () => random.next() * 2 - 1)),
    loop: true,
  });
  air.start();

  const flute = new PeriodicWave(context, {
    real: new Float32Array([0, 0, 0, 0, 0, 0]),
    imag: new Float32Array([0, 1, 0.34, 0.16, 0.05, 0.02]),
  });

  const plucks = new Map();
  let sitting = null;
  let instrument = 'bansuri';
  let sa = PITCHES[USUAL_PITCH];

  function toBuffer(samples) {
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.copyToChannel(samples, 0);
    return buffer;
  }

  /** Strings are slow to model, so each pitch is rendered once and kept. */
  function stringBuffer(model, frequency) {
    const key = `${model.name}:${frequency.toFixed(2)}`;
    if (!plucks.has(key)) plucks.set(key, toBuffer(model(frequency, context.sampleRate)));
    return plucks.get(key);
  }

  function playBuffer(buffer, at, gain, pan, output) {
    const source = new AudioBufferSourceNode(context, { buffer });
    source.connect(new GainNode(context, { gain }))
      .connect(new StereoPannerNode(context, { pan }))
      .connect(output);
    source.start(at);
  }

  function scheduleDrone(target) {
    const strings = [`${target.raga.drone}.`, 'S', 'S', 'S.'];
    while (target.droneAt < context.currentTime + LOOK_AHEAD_SECONDS) {
      const index = target.stringIndex % strings.length;
      const [note] = parseSwaras(strings[index]);
      const buffer = stringBuffer(tanpuraString, frequencyOf(note, sa));
      playBuffer(buffer, target.droneAt, 0.8, (index - 1.5) * 0.22, target.droneOut);
      target.stringIndex += 1;
      target.droneAt += STRING_GAP_SECONDS;
    }
  }

  function playPhrase(target, phrase) {
    if (instrument === 'santoor') playSantoor(target, phrase.notes);
    else playBansuri(target, phrase.notes);
    for (const note of phrase.notes) {
      target.events.push({ at: target.melodyAt, note });
      target.melodyAt += note.seconds;
    }
    target.melodyAt += phrase.silence;
  }

  function playSantoor(target, notes) {
    let at = target.melodyAt;
    for (const note of notes) {
      const buffer = stringBuffer(santoorString, frequencyOf(note, sa * 2));
      playBuffer(buffer, at, note.held ? 0.95 : 0.7, note.step / 40, target.melodyOut);
      // Long notes are kept alive with a soft roll, since a struck string cannot sustain.
      if (note.held) {
        for (let t = 0.5; t < note.seconds - 0.4; t += 0.13) {
          const level = 0.09 + 0.2 * Math.sin((t / note.seconds) * Math.PI);
          playBuffer(buffer, at + t, level, note.step / 40, target.melodyOut);
        }
      }
      at += note.seconds;
    }
  }

  /** One breath: a single oscillator whose pitch and loudness are drawn over the phrase. */
  function playBansuri(target, notes) {
    const start = target.melodyAt;
    const end = start + notes.reduce((sum, note) => sum + note.seconds, 0);
    const voice = new OscillatorNode(context, { periodicWave: flute });
    const loudness = new GainNode(context, { gain: 0 });
    const breath = new BiquadFilterNode(context, { type: 'bandpass', Q: 3 });
    const breathLevel = new GainNode(context, { gain: 0.09 });
    const vibrato = new OscillatorNode(context, { frequency: 4.7 });
    const vibratoDepth = new GainNode(context, { gain: 0 });
    const sway = new OscillatorNode(context, { frequency: 1.5 });
    const swayDepth = new GainNode(context, { gain: 0 });

    voice.connect(new GainNode(context, { gain: 0.3 })).connect(loudness);
    air.connect(breath).connect(breathLevel).connect(loudness);
    loudness.connect(target.melodyOut);
    vibrato.connect(vibratoDepth).connect(voice.detune);
    sway.connect(swayDepth).connect(voice.detune);

    let at = start;
    notes.forEach((note, i) => {
      const frequency = frequencyOf(note, sa * 2);
      // A meend slides through the start of the note; otherwise the finger just lifts.
      const slide = i === 0 ? 0.001 : note.glide ? Math.min(0.28, note.seconds * 0.45) : 0.03;
      if (i === 0) voice.frequency.setValueAtTime(frequency * 0.97, at);
      voice.frequency.setTargetAtTime(frequency, at, slide / 3 + 0.012);
      breath.frequency.setTargetAtTime(frequency * 2, at, 0.03);

      const level = note.held ? 0.85 : 0.68;
      if (i > 0 && !note.glide) loudness.gain.setTargetAtTime(level * 0.55, at - 0.03, 0.012);
      loudness.gain.setTargetAtTime(level, at + 0.01, i === 0 ? 0.07 : 0.035);
      if (note.held) {
        const settle = at + 0.5;
        vibratoDepth.gain.setTargetAtTime(note.sway ? 3 : 11, settle, 0.4);
        swayDepth.gain.setTargetAtTime(note.sway ? 34 : 0, settle, 0.35);
        loudness.gain.setTargetAtTime(level * 0.6, at + note.seconds * 0.55, note.seconds * 0.3);
      } else {
        vibratoDepth.gain.setTargetAtTime(0, at, 0.05);
        swayDepth.gain.setTargetAtTime(0, at, 0.05);
      }
      at += note.seconds;
    });
    loudness.gain.setTargetAtTime(0, end, 0.12);

    for (const node of [voice, vibrato, sway]) {
      node.start(start);
      node.stop(end + 1);
    }
    voice.onended = () => {
      air.disconnect(breath);
      loudness.disconnect();
    };
  }

  function fadeOut(old, seconds) {
    const now = context.currentTime;
    for (const node of [old.droneOut, old.melodyOut]) {
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(0, now, seconds / 4);
    }
    setTimeout(() => {
      old.droneOut.disconnect();
      old.melodyOut.disconnect();
    }, seconds * 1000 + 500);
  }

  return {
    context,

    begin(raga) {
      if (sitting) fadeOut(sitting, CROSSFADE_SECONDS);
      const now = context.currentTime;
      sitting = {
        raga,
        melody: createMelody(raga, random),
        droneOut: new GainNode(context, { gain: 0 }),
        melodyOut: new GainNode(context, { gain: 1 }),
        droneAt: now + 0.15,
        stringIndex: 0,
        melodyAt: now + STRING_GAP_SECONDS * 4,
        events: [],
        ending: false,
      };
      sitting.droneOut.connect(levels.drone);
      sitting.droneOut.gain.setTargetAtTime(1, now, 0.5);
      sitting.melodyOut.connect(levels.melody);
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(MASTER_LEVEL, now, 0.3);
      this.tick();
    },

    /** Schedules whatever falls inside the look-ahead window. Safe to call at any time. */
    tick() {
      if (!sitting) return;
      scheduleDrone(sitting);
      while (!sitting.ending && sitting.melodyAt < context.currentTime + LOOK_AHEAD_SECONDS) {
        playPhrase(sitting, sitting.melody.nextPhrase());
      }
    },

    /** Brings the melody home to Sa. Returns the seconds until the last note has faded. */
    finish() {
      if (!sitting || sitting.ending) return 0;
      sitting.ending = true;
      playPhrase(sitting, { notes: sitting.melody.homecoming(), silence: 2 });
      return sitting.melodyAt - context.currentTime;
    },

    hush() {
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(0, context.currentTime, 0.25);
    },

    unhush() {
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(MASTER_LEVEL, context.currentTime, 0.2);
    },

    setLevel(name, value) {
      levels[name].gain.setTargetAtTime(value, context.currentTime, 0.08);
    },

    setInstrument(name) {
      instrument = name;
    },

    /** Sa for the drone, in hertz. The melody sits an octave above. Heard from the next begin(). */
    setSa(frequency) {
      sa = frequency;
      plucks.clear();
    },

    /** Notes whose moment has come since the last call. */
    takeSoundedNotes() {
      if (!sitting) return [];
      const now = context.currentTime;
      const sounded = sitting.events.filter((event) => event.at <= now);
      sitting.events = sitting.events.filter((event) => event.at > now);
      return sounded.map((event) => event.note);
    },
  };
}
