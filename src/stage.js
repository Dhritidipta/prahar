import { rainLoop, roomResponse } from './ambience.js';
import { createMelody } from './melody.js';
import { TAALS, fitToTaal, nextLanding, nextSam, tihaiBefore, tihaiSeconds } from './rhythm.js';
import { santoorString, tanpuraString } from './strings.js';
import { PITCHES, USUAL_PITCH, frequencyOf, parseSwaras } from './swara.js';
import { tablaVoice, voicesOf } from './tabla.js';

const LOOK_AHEAD_SECONDS = 3;
const STRING_GAP_SECONDS = 1.35;
const CROSSFADE_SECONDS = 1.6;
const MASTER_LEVEL = 1.4;
/** Notes older than this are of no use to anyone drawing them. */
const REMEMBER_SECONDS = 60;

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
    tabla: new GainNode(context, { gain: 0.5 }),
    rain: new GainNode(context, { gain: 0 }),
  };
  levels.drone.connect(master);
  levels.melody.connect(master);
  levels.melody.connect(room);
  levels.tabla.connect(master);
  levels.tabla.connect(new GainNode(context, { gain: 0.25 })).connect(room);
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

  const sounds = new Map();
  let sitting = null;
  let instrument = 'bansuri';
  let sa = PITCHES[USUAL_PITCH];
  let taal = null;

  function toBuffer(samples) {
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.copyToChannel(samples, 0);
    return buffer;
  }

  /** Instruments are slow to model, so each sound is rendered once and kept. */
  function soundOf(key, model) {
    if (!sounds.has(key)) sounds.set(key, toBuffer(model()));
    return sounds.get(key);
  }

  const stringBuffer = (model, frequency) => soundOf(
    `${model.name}:${frequency.toFixed(2)}`, () => model(frequency, context.sampleRate),
  );
  const tablaBuffer = (voice) => soundOf(voice, () => tablaVoice(voice, sa * 2, context.sampleRate, random));

  function playBuffer(buffer, at, gain, pan, output) {
    const source = new AudioBufferSourceNode(context, { buffer });
    source.connect(new GainNode(context, { gain }))
      .connect(new StereoPannerNode(context, { pan }))
      .connect(output);
    source.start(at);
  }

  function scheduleDrone(target, until) {
    const strings = [`${target.raga.drone}.`, 'S', 'S', 'S.'];
    while (target.droneAt < until) {
      const index = target.stringIndex % strings.length;
      const [note] = parseSwaras(strings[index]);
      const buffer = stringBuffer(tanpuraString, frequencyOf(note, sa));
      playBuffer(buffer, target.droneAt, 0.8, (index - 1.5) * 0.22, target.droneOut);
      target.stringIndex += 1;
      target.droneAt += STRING_GAP_SECONDS;
    }
  }

  function playStroke(target, stroke, at, gain) {
    for (const voice of voicesOf(stroke)) {
      const isBass = voice === 'ge' || voice === 'ke';
      playBuffer(tablaBuffer(voice), at, gain * 0.7, isBass ? -0.12 : 0.12, target.tablaOut);
    }
  }

  /** The tabla repeats its cycle, never quite the same way twice, until the closing tihai. */
  function scheduleTabla(target, until) {
    if (!target.taal) return;
    const { beat, beats, landings } = target.taal;
    while (target.beatAt < Math.min(until, target.tablaStopsAt)) {
      const index = target.beatIndex % beats.length;
      const strokes = beats[index];
      const weight = index === 0 ? 1 : landings.includes(index) ? 0.85 : 0.7;
      strokes.forEach((stroke, i) => {
        const at = target.beatAt + (i / strokes.length) * beat + random.between(0, 0.008);
        playStroke(target, stroke, at, (weight / strokes.length ** 0.3) * random.between(0.85, 1));
      });
      target.beatIndex += 1;
      target.beatAt = target.samAt + target.beatIndex * beat;
    }
  }

  function playPhrase(target, phrase, landOn = (time) => nextLanding(target.taal, target.samAt, time)) {
    let { notes } = phrase;
    if (target.taal) {
      const fitted = fitToTaal(notes, { taal: target.taal, earliest: target.melodyAt, landOn });
      target.melodyAt = fitted.startsAt;
      notes = fitted.notes;
    }
    if (instrument === 'santoor') playSantoor(target, notes);
    else playBansuri(target, notes);
    for (const note of notes) {
      target.events.push({ at: target.melodyAt, note });
      target.melodyAt += note.seconds;
    }
    // The tabla fills the pauses, so they need not be as long.
    target.melodyAt += target.taal ? phrase.silence / 2 : phrase.silence;
  }

  /** Melody and tabla agree on a sam far enough off for a tihai, and both end there. */
  function closeOnSam(target, notes) {
    const room = target.beatAt + tihaiSeconds(target.taal);
    let samOfAll = 0;
    playPhrase(target, { notes, silence: 2 }, (time) => {
      samOfAll = nextSam(target.taal, target.samAt, Math.max(time, room));
      return samOfAll;
    });
    const closing = tihaiBefore(target.taal, samOfAll);
    target.tablaStopsAt = closing[0].at - 0.01;
    for (const { at, stroke } of closing) playStroke(target, stroke, at, at === samOfAll ? 1.1 : 0.9);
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
    const outputs = [old.droneOut, old.melodyOut, old.tablaOut];
    for (const node of outputs) {
      node.gain.cancelScheduledValues(now);
      node.gain.setTargetAtTime(0, now, seconds / 4);
    }
    setTimeout(() => {
      for (const node of outputs) node.disconnect();
    }, seconds * 1000 + 500);
  }

  return {
    context,

    /** Hertz of the lower Sa. */
    get sa() { return sa; },

    /** With `isLesson` only the drone starts, and the melody waits for call(). */
    begin(raga, { isLesson = false } = {}) {
      if (sitting) fadeOut(sitting, CROSSFADE_SECONDS);
      const now = context.currentTime;
      const opening = now + STRING_GAP_SECONDS * 4;
      sitting = {
        raga,
        isLesson,
        taal: isLesson ? null : taal,
        melody: createMelody(raga, random),
        droneOut: new GainNode(context, { gain: 0 }),
        melodyOut: new GainNode(context, { gain: 1 }),
        tablaOut: new GainNode(context, { gain: 1 }),
        droneAt: now + 0.15,
        stringIndex: 0,
        melodyAt: opening,
        samAt: opening,
        beatAt: opening,
        beatIndex: 0,
        tablaStopsAt: Infinity,
        events: [],
        ending: false,
      };
      sitting.droneOut.connect(levels.drone);
      sitting.droneOut.gain.setTargetAtTime(1, now, 0.5);
      sitting.melodyOut.connect(levels.melody);
      sitting.tablaOut.connect(levels.tabla);
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(MASTER_LEVEL, now, 0.3);
      this.tick();
    },

    /** Schedules everything up to `until`, usually a little ahead of now. Safe to call at any time. */
    tick(until = context.currentTime + LOOK_AHEAD_SECONDS) {
      if (!sitting) return;
      scheduleDrone(sitting, until);
      scheduleTabla(sitting, until);
      while (!sitting.isLesson && !sitting.ending && sitting.melodyAt < until) playPhrase(sitting, sitting.melody.nextPhrase());
      const forgotten = context.currentTime - REMEMBER_SECONDS;
      sitting.events = sitting.events.filter((event) => event.at > forgotten);
    },

    /** Plays one phrase of a lesson. Returns the time at which it starts. */
    call(notes) {
      sitting.melodyAt = context.currentTime + 0.3;
      const startsAt = sitting.melodyAt;
      playPhrase(sitting, { notes, silence: 0 });
      return startsAt;
    },

    /** Brings the melody home to Sa. Returns the seconds until the last note has faded. */
    finish() {
      if (!sitting || sitting.ending) return 0;
      sitting.ending = true;
      sitting.melodyAt = Math.max(sitting.melodyAt, context.currentTime + 0.1);
      const notes = sitting.melody.homecoming();
      if (sitting.taal) closeOnSam(sitting, notes);
      else playPhrase(sitting, { notes, silence: 2 });
      return sitting.melodyAt - context.currentTime;
    },

    hush() {
      master.gain.cancelScheduledValues(context.currentTime);
      master.gain.setTargetAtTime(0, context.currentTime, 0.25);
    },

    setLevel(name, value) {
      levels[name].gain.setTargetAtTime(value, context.currentTime, 0.08);
    },

    setInstrument(name) {
      instrument = name;
    },

    /** A key of TAALS, or anything else for a melody without tabla. Heard from the next begin(). */
    setTaal(name) {
      taal = TAALS[name] ?? null;
    },

    /** Sa for the drone, in hertz. The melody sits an octave above. Heard from the next begin(). */
    setSa(frequency) {
      sa = frequency;
      sounds.clear();
    },

    /** Notes whose moment has come since the last call, as { note, ago }, with `ago` in seconds. */
    takeSoundedNotes() {
      if (!sitting) return [];
      const now = context.currentTime;
      const sounded = sitting.events.filter((event) => event.at <= now);
      sitting.events = sitting.events.filter((event) => event.at > now);
      return sounded.map(({ at, note }) => ({ note, ago: now - at }));
    },
  };
}
