import { ragaForMoment } from './ragas.js';
import { skyAt } from './sky.js';

const FROM_DAWN = [6, 9, 12, 15, 18, 21, 0, 3];

export function clockLabel(hour) {
  const suffix = hour % 24 < 12 ? 'am' : 'pm';
  return `${hour % 12 || 12} ${suffix}`;
}

/** The raga that today brings for the watch starting at `from`. */
function suggestedFor(from) {
  const moment = new Date();
  moment.setHours(from);
  return ragaForMoment(moment);
}

/** The strip of eight watches, each painted with its own sky. `onChoose` gets the raga of a pressed one. */
export function createWatchStrip(strip, onChoose) {
  const buttons = new Map(FROM_DAWN.map((from) => [from, createButton(from)]));
  strip.append(...buttons.values());
  for (const from of FROM_DAWN) label(suggestedFor(from));

  function createButton(from) {
    const button = document.createElement('button');
    button.type = 'button';
    const sky = document.createElement('span');
    sky.className = 'sky';
    const colours = [0, 1, 2, 3].map((hour) => skyAt(from + hour).horizon);
    sky.style.background = `linear-gradient(90deg, ${colours.join(', ')})`;
    const time = document.createElement('span');
    time.textContent = clockLabel(from);
    const name = document.createElement('span');
    name.className = 'raga';
    button.append(sky, time, name);
    button.addEventListener('click', () => {
      // Pressing the current watch again keeps its raga, which may be the other of the pair.
      if (button.getAttribute('aria-pressed') !== 'true') onChoose(suggestedFor(from));
    });
    return button;
  }

  function label(raga) {
    const button = buttons.get(raga.from);
    button.setAttribute('aria-label', `${clockLabel(raga.from)} ${raga.name}, until ${clockLabel(raga.to)}`);
    button.querySelector('.raga').textContent = ` ${raga.name}`;
  }

  return {
    show(raga) {
      label(raga);
      for (const [from, button] of buttons) button.setAttribute('aria-pressed', String(from === raga.from));
    },
  };
}
