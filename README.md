# Prahar

Raga music for the current hour of the day, made up as it goes.

**[Open Prahar](https://dhritidipta.github.io/prahar/)** (it plays sound once you press Begin)

![Yaman at dusk: lamps floating on a river below a purple sky](docs/evening.jpg)

Hindustani music divides the day into eight watches of three hours, called
prahars, and gives each its own ragas. Prahar knows what time it is, picks the
raga, and improvises on a bansuri or santoor over a tanpura drone. Every note
sets a lamp on the river: low notes on the left, high notes on the right.

## What it is for

Background music for working, that fits the time of day and never repeats. Set a sitting of 25, 50 or 90 minutes, and when the
time is up the melody finds its own way back to Sa instead of ringing an alarm.

## Use it

Open [the website](https://dhritidipta.github.io/prahar/). To keep a copy that works offline, download
`prahar.html` from the [latest release](https://github.com/Dhritidipta/prahar/releases/latest) and open it in a
browser. That one file is the whole app.

It sends nothing anywhere. Your settings stay in your browser.

| Key | Does |
|---|---|
| Space | Play or pause |
| 1 to 8 | Jump to a watch of the day, starting from 6 am |

Tune Sa to your own voice or instrument with **Sa on**. **Hide controls** leaves
only the river. Where the browser allows it, the screen stays on while it plays.

| Hours | Raga | Hours | Raga |
|---|---|---|---|
| 6 to 9 am | Bhairav | 6 to 9 pm | Yaman |
| 9 am to 12 pm | Todi | 9 pm to 12 am | Bageshri |
| 12 to 3 pm | Brindavani Sarang | 12 to 3 am | Malkauns |
| 3 to 6 pm | Bhimpalasi | 3 to 6 am | Lalit |

## How it works

There are no recordings. All the sound is computed in the browser.

- **Grammar** (`src/ragas.js`, `src/melody.js`): each raga has its own way up
  the scale, way down, resting notes and signature phrases. The improviser walks
  only along those paths. Over fourteen phrases it widens its range, touches the
  upper octave and returns to Sa.
- **Strings** (`src/strings.js`): the tanpura is built from up to 32 overtones.
  A bright band of them sinks after each pluck, which is what a tanpura's curved
  bridge does to a real string.
- **Flute** (`src/stage.js`): one breath is one oscillator. Slides between
  notes, vibrato and the slow sway on notes such as Bhairav's komal Re are drawn
  as curves on its pitch.
- **Tuning** (`src/swara.js`): just intonation, so intervals ring against the
  drone instead of beating.

Ragas are far richer than eight small rule sets. Times and note choices also
differ between schools. Treat this as a sketch made with affection, not a
reference.

## Develop

Needs Node 22 or later.

```
npm install
npm test
npm run build    # writes dist/index.html
```

## Releases

Every push to `main` runs the tests and updates the website. To release, raise the version in
`package.json` in your change. When that reaches `main`, GitHub makes the release with
its notes and download. A version that is already out is never replaced.

## Licence

MIT. The Rozha One and Mukta fonts are under the SIL Open Font License; their
licences are in `src/fonts/`.
