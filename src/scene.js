import { createRandom } from './random.js';
import { lightAt, mix, skyAt } from './sky.js';

const HORIZON = 0.68;
const LAMP_LIFE_SECONDS = 34;
const MAX_LAMPS = 70;

/** Paints the river, the sky over it, and one floating lamp for every note played. */
export function createScene(canvas, { still }) {
  const paint = canvas.getContext('2d');
  const random = createRandom(11);
  const stars = Array.from({ length: 170 }, () => ({
    x: random.next(), y: random.next() ** 1.4 * HORIZON, size: random.between(0.4, 1.5), beat: random.between(0, 6),
  }));
  const ripples = Array.from({ length: 110 }, () => ({
    x: random.next(), depth: random.next(), length: random.between(0.02, 0.11), speed: random.between(0.2, 1),
  }));
  const farHills = hillLine(5, 0.075);
  const nearHills = hillLine(9, 0.04);
  let lamps = [];
  let width = 0;
  let height = 0;

  function hillLine(waves, size) {
    const parts = Array.from({ length: 4 }, (_, i) => ({
      rate: waves * (i + 1) * random.between(0.6, 1.2), phase: random.between(0, 6), size: size / (i + 1),
    }));
    return (x) => parts.reduce((sum, p) => sum + p.size * (0.5 + 0.5 * Math.sin(x * p.rate + p.phase)), 0);
  }

  function resize() {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    paint.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function drawSky(sky, darkness, seconds) {
    const gradient = paint.createLinearGradient(0, 0, 0, height * HORIZON);
    gradient.addColorStop(0, sky.zenith);
    gradient.addColorStop(0.6, sky.middle);
    gradient.addColorStop(1, sky.horizon);
    paint.fillStyle = gradient;
    paint.fillRect(0, 0, width, height * HORIZON + 1);
    if (darkness <= 0) return;
    paint.fillStyle = '#fff';
    for (const star of stars) {
      paint.globalAlpha = darkness * (0.5 + 0.35 * Math.sin(seconds * 0.8 + star.beat));
      paint.beginPath();
      paint.arc(star.x * width, star.y * height, star.size, 0, Math.PI * 2);
      paint.fill();
    }
    paint.globalAlpha = 1;
  }

  function glow(x, y, radius, colour, alpha) {
    const gradient = paint.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `${colour}${toHex(alpha)}`);
    gradient.addColorStop(1, `${colour}00`);
    paint.fillStyle = gradient;
    paint.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function drawLight(hour) {
    const light = lightAt(hour);
    // The arc starts far enough right that it never passes behind the title.
    const x = width * (0.4 + 0.52 * light.x);
    const y = height * (HORIZON + 0.02 - 0.5 * light.height);
    const radius = Math.max(14, Math.min(width, height) * (light.isDay ? 0.04 : 0.028));
    const colour = light.isDay ? '#fff3d0' : '#e8ecf7';
    glow(x, y, radius * 7, colour, light.isDay ? 0.5 : 0.22);
    paint.fillStyle = colour;
    paint.beginPath();
    paint.arc(x, y, radius, 0, Math.PI * 2);
    paint.fill();
    return { x, colour, isDay: light.isDay };
  }

  function drawHills(line, colour, lift) {
    const base = height * HORIZON;
    paint.fillStyle = colour;
    paint.beginPath();
    paint.moveTo(0, base + 1);
    for (let x = 0; x <= width; x += 6) {
      paint.lineTo(x, base - (line((x / width) * 2) + lift) * height);
    }
    paint.lineTo(width, base + 1);
    paint.fill();
  }

  /** The far bank: a few stepped platforms and curved temple spires. */
  function drawBank(colour) {
    const base = height * HORIZON + 1;
    const unit = Math.min(height * 0.012, 11);
    const spires = [[0.6, 9], [0.632, 6], [0.71, 12], [0.735, 7], [0.83, 8], [0.93, 10], [0.96, 6]];
    paint.fillStyle = colour;
    paint.fillRect(width * 0.55, base - unit * 1.1, width * 0.45, unit * 1.1);
    paint.fillRect(width * 0.59, base - unit * 2, width * 0.41, unit);
    for (const [place, tall] of spires) {
      const x = place * width;
      const half = unit * tall * 0.2;
      const top = base - unit * (tall + 2);
      paint.beginPath();
      paint.moveTo(x - half, base);
      paint.lineTo(x - half, base - unit * 3);
      paint.bezierCurveTo(x - half, base - unit * tall * 0.75, x - half * 0.35, top + unit, x, top);
      paint.bezierCurveTo(x + half * 0.35, top + unit, x + half, base - unit * tall * 0.75, x + half, base - unit * 3);
      paint.lineTo(x + half, base);
      paint.fill();
      paint.fillRect(x - 0.5, top - unit * 1.4, 1, unit * 1.5);
    }
  }

  function drawWater(sky, light, seconds) {
    const top = height * HORIZON;
    const gradient = paint.createLinearGradient(0, top, 0, height);
    gradient.addColorStop(0, mix(sky.water, sky.horizon, 0.55));
    gradient.addColorStop(0.35, sky.water);
    gradient.addColorStop(1, mix(sky.water, '#05070f', 0.55));
    paint.fillStyle = gradient;
    paint.fillRect(0, top, width, height - top);

    paint.lineCap = 'round';
    for (const ripple of ripples) {
      const depth = ripple.depth ** 1.6;
      const y = top + 3 + depth * (height - top);
      const drift = (ripple.x + seconds * 0.004 * ripple.speed) % 1.1 - 0.05;
      const x = drift * width;
      const length = ripple.length * width * (0.3 + depth);
      const nearLight = Math.exp(-(((x - light.x) / (width * (0.04 + depth * 0.09))) ** 2));
      paint.strokeStyle = nearLight > 0.05 ? light.colour : sky.horizon;
      paint.globalAlpha = 0.1 + nearLight * 0.5 + 0.05 * Math.sin(seconds + ripple.x * 40);
      paint.lineWidth = 0.8 + depth * 1.8;
      paint.beginPath();
      paint.moveTo(x - length / 2, y);
      paint.lineTo(x + length / 2, y);
      paint.stroke();
    }
    paint.globalAlpha = 1;
  }

  function drawLamp(lamp, seconds) {
    const age = (seconds - lamp.born) / LAMP_LIFE_SECONDS;
    const depth = 1 - age * 0.88;
    const top = height * HORIZON;
    const y = top + 6 + depth ** 1.7 * (height - top) * 0.62;
    const x = lamp.x * width + Math.sin(seconds * 0.35 + lamp.phase) * 10 * depth + age * width * 0.05;
    const size = (lamp.held ? 7.5 : 4.5) * (0.25 + depth * 0.95);
    const alpha = Math.min(1, age * 30) * Math.min(1, (1 - age) * 5);
    const flicker = 0.85 + 0.15 * Math.sin(seconds * 9 + lamp.phase * 7) * Math.sin(seconds * 5.3 + lamp.phase);

    paint.globalAlpha = alpha;
    glow(x, y - size, size * (lamp.held ? 7 : 5), '#ffb347', 0.5 * flicker);
    paint.strokeStyle = '#ffc873';
    paint.lineWidth = Math.max(0.7, size * 0.22);
    for (let i = 1; i <= 4; i += 1) {
      const wobble = Math.sin(seconds * 2 + i + lamp.phase) * size * 0.4;
      const half = size * (1 - i * 0.18);
      paint.globalAlpha = alpha * 0.34 * (1 - i * 0.17);
      paint.beginPath();
      paint.moveTo(x - half + wobble, y + size * (0.4 + i * 0.75));
      paint.lineTo(x + half + wobble, y + size * (0.4 + i * 0.75));
      paint.stroke();
    }
    paint.globalAlpha = alpha;
    paint.fillStyle = '#7a3420';
    paint.beginPath();
    paint.ellipse(x, y, size, size * 0.5, 0, 0, Math.PI);
    paint.fill();
    paint.fillStyle = '#fff1c4';
    paint.beginPath();
    paint.moveTo(x, y - size * 1.9 * flicker);
    paint.quadraticCurveTo(x + size * 0.6, y - size * 0.5, x, y);
    paint.quadraticCurveTo(x - size * 0.6, y - size * 0.5, x, y - size * 1.9 * flicker);
    paint.fill();
    paint.globalAlpha = 1;
  }

  return {
    resize,

    /** Low notes are set down on the left of the river and high ones on the right. */
    addLamp(note, seconds) {
      lamps.push({
        x: 0.1 + ((note.step + 5) / 21) * 0.76 + (Math.random() - 0.5) * 0.04,
        born: seconds,
        held: note.held,
        phase: Math.random() * 6,
      });
      if (lamps.length > MAX_LAMPS) lamps.shift();
    },

    draw(hour, realSeconds) {
      const seconds = still ? 0 : realSeconds;
      const sky = skyAt(hour);
      const light = lightAt(hour);
      const darkness = light.isDay ? 0 : Math.min(1, light.height * 2.2);
      drawSky(sky, darkness, seconds);
      const lightOnWater = drawLight(hour);
      drawHills(farHills, mix(sky.hills, sky.horizon, 0.45), 0.02);
      drawHills(nearHills, mix(sky.hills, sky.horizon, 0.15), 0);
      drawBank(mix(sky.hills, '#05070f', 0.25));
      drawWater(sky, lightOnWater, seconds);
      lamps = lamps.filter((lamp) => realSeconds - lamp.born < LAMP_LIFE_SECONDS);
      // Far lamps first, so near ones overlap them.
      for (const lamp of lamps) drawLamp(lamp, realSeconds);
    },
  };
}

function toHex(alpha) {
  return Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, '0');
}
