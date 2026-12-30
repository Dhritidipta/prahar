import { detectPitch, loudnessOf, samplesNeeded } from './pitch.js';

/** A voice has to be this much louder than the room, and the drone in it. */
const ABOVE_THE_ROOM = 1.8;
const QUIETEST_VOICE = 0.006;

/**
 * Opens the microphone, after the browser has asked. Nothing it hears is kept or
 * sent: every look at the sound becomes one number, the pitch.
 */
export async function openEar(context) {
  const stream = await navigator.mediaDevices.getUserMedia({
    // Takes the drone back out for those who sing without headphones. The rest is made for speech.
    audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false },
  });
  const source = new MediaStreamAudioSourceNode(context, { mediaStream: stream });
  const analyser = new AnalyserNode(context, { fftSize: 2 ** Math.ceil(Math.log2(samplesNeeded(context.sampleRate))) });
  source.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  let room = 0;

  function look() {
    analyser.getFloatTimeDomainData(samples);
    return loudnessOf(samples);
  }

  return {
    /** Call while nobody sings, to learn how loud the room is. */
    learnRoom() {
      room = Math.max(room, look());
    },

    /** The pitch being sung right now in hertz, or null. */
    hear() {
      const isVoice = look() > Math.max(QUIETEST_VOICE, room * ABOVE_THE_ROOM);
      return isVoice ? detectPitch(samples, context.sampleRate) : null;
    },

    close() {
      source.disconnect();
      for (const track of stream.getTracks()) track.stop();
    },
  };
}
