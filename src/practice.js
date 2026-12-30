import { openEar } from './ear.js';
import { createLesson, markSinging } from './lesson.js';
import { devanagariOf } from './swara.js';

const LOOK_EVERY_MS = 40;
const SETTLE_SECONDS = 3;
/** The end of the phrase rings on in the room, which is not the singer. */
const ECHO_SECONDS = 0.4;
const SECONDS_TO_START = 3;
const SILENCE_MEANS_DONE = 1;
const FEEDBACK_SECONDS = 2.2;
const MARK_WORDS = { good: 'right', low: 'low', high: 'high', missed: 'off' };

const secondsOf = (notes) => notes.reduce((sum, note) => sum + note.seconds, 0);

/**
 * Call and response: the instrument plays a phrase, the singer answers, and the
 * phrase shows which notes were right. `list` and `message` are the elements it
 * draws in. Without a microphone it still leaves the gaps to sing in.
 */
export function createPractice({ list, message }) {
  let session = null;

  /** Each step of the round returns the next one when its time has come. */
  function look() {
    const { stage } = session;
    if (stage.context.state !== 'running') return;
    const now = stage.context.currentTime;
    session.step = session.step(now) ?? session.step;
  }

  function settle(now) {
    // The browser is still asking whether it may listen.
    if (session.ear === undefined) return null;
    session.settledAt ??= now + SETTLE_SECONDS;
    session.ear?.learnRoom();
    return now >= session.settledAt ? call : null;
  }

  function call() {
    const { phrase } = session.lesson;
    const startsAt = session.stage.call(phrase);
    drawPhrase(phrase);
    message.textContent = 'Listen';
    return listenTo(phrase, startsAt);
  }

  function listenTo(phrase, startsAt) {
    const endsAt = startsAt + secondsOf(phrase);
    return (now) => {
      lightUp(phrase, now - startsAt);
      return now >= endsAt + ECHO_SECONDS ? answer(phrase, now) : null;
    };
  }

  function answer(phrase, startedAt) {
    const heard = [];
    let lastHeardAt = null;
    message.textContent = 'Your turn';
    // Someone who can't be heard gets time for the phrase and a breath; anyone else can take longer.
    const latest = startedAt + (session.ear ? SECONDS_TO_START + secondsOf(phrase) * 1.6 : 1 + secondsOf(phrase) * 1.2);
    const enough = secondsOf(phrase) * 0.5;

    return (now) => {
      const pitch = session.ear?.hear();
      if (pitch) {
        heard.push(pitch);
        lastHeardAt = now;
      }
      const sung = heard.length * (LOOK_EVERY_MS / 1000);
      const isDone = lastHeardAt !== null && sung >= enough && now - lastHeardAt > SILENCE_MEANS_DONE;
      const isSilent = session.ear && lastHeardAt === null && now > startedAt + SECONDS_TO_START + 2;
      return isDone || isSilent || now >= latest ? judge(phrase, heard, now) : null;
    };
  }

  function judge(phrase, heard, judgedAt) {
    const { ear, lesson, stage } = session;
    if (ear && !heard.length) {
      message.textContent = 'I could not hear you. Once more.';
    } else {
      const marks = ear ? markSinging(phrase, heard, stage.sa) : null;
      if (marks) drawMarks(phrase, marks);
      message.textContent = lesson.judge(marks);
    }
    return (now) => (now >= judgedAt + (ear ? FEEDBACK_SECONDS : 0.5) ? call : null);
  }

  function drawPhrase(phrase) {
    list.replaceChildren(...phrase.map(({ name, step }) => {
      const item = document.createElement('li');
      const swara = document.createElement('span');
      swara.lang = 'hi';
      swara.textContent = devanagariOf(name);
      item.dataset.step = step;
      swara.style.setProperty('--step', step);
      item.append(swara, document.createElement('small'));
      return item;
    }));
  }

  function lightUp(phrase, elapsed) {
    let startsAt = 0;
    phrase.forEach(({ seconds }, i) => {
      list.children[i].classList.toggle('sounding', elapsed >= startsAt && elapsed < startsAt + seconds);
      startsAt += seconds;
    });
  }

  function drawMarks(phrase, marks) {
    marks.forEach((mark, i) => {
      list.children[i].classList.add(mark);
      list.children[i].querySelector('small').textContent = MARK_WORDS[mark];
    });
  }

  return {
    get isOn() { return session !== null; },

    /** The stage must already be playing the raga, without a melody of its own. */
    start(stage, raga, random) {
      this.stop();
      const mine = { stage, lesson: createLesson(raga, random), step: settle, ear: undefined };
      session = mine;
      list.replaceChildren();
      list.hidden = false;
      message.textContent = 'To hear you, this page needs the microphone.';
      mine.interval = setInterval(look, LOOK_EVERY_MS);
      openEar(stage.context).then((ear) => {
        // It can have been stopped while the browser was still asking.
        if (session !== mine) {
          ear.close();
          return;
        }
        mine.ear = ear;
        message.textContent = 'Find your Sa in the drone';
      }).catch(() => {
        mine.ear = null;
        if (session === mine) message.textContent = 'Without a microphone, let your own ear be the judge.';
      });
    },

    /** Returns { phrases, right } of the round that ends, or null. */
    stop() {
      if (!session) return null;
      const { lesson, ear, interval } = session;
      clearInterval(interval);
      ear?.close();
      session = null;
      list.hidden = true;
      message.textContent = '';
      return lesson.tally;
    },
  };
}
