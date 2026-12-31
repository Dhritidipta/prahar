# Prahar

Raga music for the current hour of the day, made up as it goes.

**[Open Prahar](https://dhritidipta.github.io/prahar/)** (it plays sound once you press Begin)

![Yaman at dusk: lamps floating on a river below a purple sky](docs/evening.jpg)

Hindustani music divides the day into eight watches of three hours, called
prahars, and gives each its own ragas. Prahar knows what time it is, picks the
raga, and improvises on a bansuri or santoor over a tanpura drone, with a tabla
if you want one. Every note sets a lamp on the river: low notes on the left,
high notes on the right.

## What it is for

Background music for working, that fits the time of day and never repeats. Set a sitting of 25, 50 or 90 minutes, and when the
time is up the melody finds its own way back to Sa instead of ringing an alarm. With the tabla on, it closes with a tihai.

## Learn a raga by singing it

Press **Sing it back**. The instrument plays a short phrase and waits for you to
answer. Allow the microphone, and it shows which notes were right and which were
low or high, in whichever octave suits your voice. A phrase that goes wrong comes
again; as they go right they grow from three notes to eight. Set **Sa on** to your
own pitch first, and use headphones if you can.

What the microphone hears is turned into a pitch inside the page. Nothing is
recorded or sent. Without a microphone, every phrase simply comes twice, with a gap
to sing in.

## Use it

Open [the website](https://dhritidipta.github.io/prahar/). Your browser can install it as an app
("Install" or "Add to Home Screen"), and it then opens without a connection too. Or download `prahar.html`
from the [latest release](https://github.com/Dhritidipta/prahar/releases/latest) and open it in a browser. That
one file is the whole app.

It sends nothing anywhere. Your settings stay in your browser.

| Key | Does |
|---|---|
| Space | Play or pause |
| 1 to 8 | Jump to a watch of the day, starting from 6 am |

- **Tabla** keeps time in Teentaal, Ektaal, Jhaptaal, Keherwa or Rupak. The melody
  then arrives on the strong beats. Without it, the music floats free, as an alap does.
- **Sa on** tunes the music to your own voice or instrument.
- **Save 3 minutes as audio** makes a fresh performance with your settings as a WAV
  file, for an alarm tone or a video. It is yours to use as you like.
- **Hide controls** leaves only the river.

Where the browser allows it, the screen stays on while it plays. Each watch has
two ragas, which take turns by date. The line under the title switches between them.

| Hours | Ragas |
|---|---|
| 6 to 9 am | Bhairav, Ahir Bhairav |
| 9 am to 12 pm | Todi, Jaunpuri |
| 12 to 3 pm | Brindavani Sarang, Shuddh Sarang |
| 3 to 6 pm | Bhimpalasi, Multani |
| 6 to 9 pm | Yaman, Puriya Dhanashree |
| 9 pm to 12 am | Bageshri, Desh |
| 12 to 3 am | Malkauns, Chandrakauns |
| 3 to 6 am | Lalit, Jogiya |

## How it works

There are no recordings. All the sound is computed in the browser.

- **Grammar** (`src/ragas.js`, `src/melody.js`): each raga has its own way up
  the scale, way down, resting notes and signature phrases. The improviser walks
  only along those paths. Over fourteen phrases it widens its range, touches the
  upper octave and returns to Sa.
- **Rhythm** (`src/rhythm.js`): with a tabla, every note becomes a whole number of
  half beats, and each phrase starts late enough for its last note to arrive on
  the first beat of a section, or on sam if that is near.
- **Listening** (`src/pitch.js`, `src/lesson.js`): the YIN method finds the pitch
  25 times a second. Those pitches are shared out over the notes of the phrase in the
  way that suits the singer best, so singing faster or slower is fine. Up to 35
  hundredths of a semitone away counts as right.
- **Drums** (`src/tabla.js`): the small drum rings on Sa with clear overtones, and
  the large one swells in pitch as a pressing palm makes it do.
- **Strings** (`src/strings.js`): the tanpura is built from up to 32 overtones.
  A bright band of them sinks after each pluck, which is what a tanpura's curved
  bridge does to a real string.
- **Flute** (`src/stage.js`): one breath is one oscillator. Slides between
  notes, vibrato and the slow sway on notes such as Bhairav's komal Re are drawn
  as curves on its pitch.
- **Tuning** (`src/swara.js`): just intonation, so intervals ring against the
  drone instead of beating.

Ragas are far richer than sixteen small rule sets. Times and note choices also
differ between schools. Treat this as a sketch made with affection, not a
reference.

## Develop

Needs Node 22 or later. To add a raga or a taal, add an entry to `src/ragas.js` or
`src/rhythm.js`; the tests cover it from there. Each watch needs exactly two ragas.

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
