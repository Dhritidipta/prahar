const HEADER_BYTES = 44;
const PCM = 1;

/** A 16-bit WAV file from one array of samples (-1 to 1) for each channel. */
export function encodeWav(channels, sampleRate) {
  const frames = channels[0].length;
  const frameBytes = channels.length * 2;
  const buffer = new ArrayBuffer(HEADER_BYTES + frames * frameBytes);
  const view = new DataView(buffer);
  const word = (offset, text) => [...text].forEach((letter, i) => view.setUint8(offset + i, letter.charCodeAt(0)));

  word(0, 'RIFF');
  view.setUint32(4, buffer.byteLength - 8, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, PCM, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * frameBytes, true);
  view.setUint16(32, frameBytes, true);
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, frames * frameBytes, true);

  let offset = HEADER_BYTES;
  for (let i = 0; i < frames; i += 1) {
    for (const samples of channels) {
      view.setInt16(offset, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
      offset += 2;
    }
  }
  return buffer;
}
