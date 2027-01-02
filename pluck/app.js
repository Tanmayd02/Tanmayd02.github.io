import { BEATS, LOOPS, SCALES, SONGS, noteName, readNotes } from './music.js';
import { Strings } from './strings.js';
import { Hands } from './hands.js';
import { Sound, VOICES } from './sound.js';
import { Stage } from './draw.js';

// Pinned to 0.10.21 on purpose: 1.5.0 sends usage metrics to Google, this one doesn't.
const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const $ = id => document.getElementById(id);
const canvas = $('stage'), body = document.body;
const strings = new Strings(), hands = new Hands(strings), sound = new Sound(), stage = new Stage(canvas);
let mode = 'start'; // start, touch or camera
let camera = null, finder = null, busy = false, lastFrame = -1, lastHands = 0, adding = false, recorder = null;

/* Words on screen */
let sayTimer;
function say(text, ms = 2600) {
  $('say').textContent = text;
  clearTimeout(sayTimer);
  if (ms) sayTimer = setTimeout(() => ($('say').textContent = hint()), ms);
}
function hint() {
  if (mode === 'start') return '';
  const song = strings.song;
  if (song?.loop) return strings.led ? `${song.name}: strum the lit chord, solo on the right` : `${song.name}: strum the lit chord. Tap Beat for drums`;
  if (song) return song.at === 0 ? `${song.name}: play the string that lights up` : `${song.name}, note ${song.at + 1} of ${song.notes.length}`;
  if (mode === 'camera') return performance.now() - lastHands > 4000 ? 'Hold both hands up where the camera can see them'
    : strings.list.length ? 'Sweep your fingers across the strings. To add one, pinch with both hands, hold, then pull apart'
      : 'Pinch with both hands, hold, then pull apart';
  if (adding) return 'Drag to stretch a string. Shorter is higher';
  return strings.list.length ? 'Swipe across the strings' : 'Tap Add, then drag across the screen';
}

/* Playing */
function play(hit, t) {
  const pan = hit.s.a.u + hit.s.b.u - 1;
  if (hit.s.chord) sound.strum(hit.s.id, hit.s.chord, hit.strength, pan);
  else sound.pluck(hit.s.id, hit.s.midi, hit.strength, pan);
  stage.pluck(hit, t);
  if (hit.finished) say(`That was ${strings.song.name}. Play it again, or pick another song`, 5000);
  else if (strings.song && !strings.song.loop) say(hint(), 0);
}
const warm = () => sound.warm(strings.list.flatMap(s => s.chord ?? s.midi));
const named = s => noteName(s.midi, stage.names);
function changed(s) { sound.pluck(s.id, s.midi, 0.3, s.a.u + s.b.u - 1); stage.pluck({ s, along: 0.5, strength: 0.25 }, performance.now()); }

function heard(events, t) {
  for (const e of events) {
    if (e.type === 'play') play(e, t);
    else if (e.type === 'new') { changed(e.s); say(`New string: ${named(e.s)}`); }
    else if (e.type === 'short') say('Too short. Pull your hands further apart');
    else if (e.type === 'retune') { changed(e.s); say(`Now ${named(e.s)}`); }
    else if (e.type === 'pull') say('Pull apart, then open your fingers', 0);
  }
  refresh();
}

/* Camera */
function seen({ hands: found, t }) {
  busy = false;
  if (!found || mode !== 'camera') return;
  if (found.length) { if (t - lastHands > 4000) { lastHands = t; say(hint(), 0); } lastHands = t; }
  heard(hands.update(found.map(h => h.map(p => stage.fromCamera(p))), t), t);
}
async function look(t) {
  if (!camera || busy || camera.readyState < 2 || camera.currentTime === lastFrame) return;
  busy = true;
  lastFrame = camera.currentTime;
  try { const frame = await createImageBitmap(camera); finder.postMessage({ frame, t }, [frame]); }
  catch { busy = false; }
}
function loadFinder() {
  return new Promise((done, fail) => {
    const w = new Worker(new URL('./hand-worker.js', import.meta.url));
    const late = setTimeout(() => stop('the hand tracker took too long to download'), 90000);
    const stop = why => { clearTimeout(late); w.terminate(); fail(new Error(why)); };
    w.onerror = e => stop(e.message || 'the hand tracker could not start');
    w.onmessage = ({ data }) => {
      if (data.failed) return stop(data.failed);
      clearTimeout(late);
      w.onmessage = e => seen(e.data);
      w.onerror = () => (busy = false);
      done(w);
    };
    w.postMessage({ lib: LIB, model: MODEL });
  });
}
const trouble = e => ({
  NotAllowedError: 'The camera is blocked. Allow it for this page in your browser settings, then try again.',
  NotFoundError: 'No camera found. You can still play by touch.',
  NotReadableError: 'Another app is using the camera. Close it, then try again.',
}[e.name] ?? `The camera could not start: ${e.message}. You can still play by touch.`);

async function useCamera() {
  let stream;
  const buttons = [$('go-camera'), $('go-touch'), $('camera')];
  buttons.forEach(b => (b.disabled = true));
  const tell = text => { $('note').textContent = text; if (mode !== 'start') say(text, 0); };
  try {
    const ready = sound.start();
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('this browser does not allow it here');
    tell('Waiting for the camera…');
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } } });
    tell('Loading the hand tracker. The first time takes longer…');
    const v = Object.assign(document.createElement('video'), { srcObject: stream, muted: true, playsInline: true });
    [finder] = await Promise.all([finder ?? loadFinder(), v.play(), ready]);
    camera = stage.video = v;
    lastFrame = -1; busy = false; lastHands = performance.now();
    stream.getVideoTracks()[0].onended = () => { stopCamera(); say('The camera stopped. You can still play by touch', 5000); };
    enter('camera');
  } catch (e) {
    console.error(e);
    stream?.getTracks().forEach(k => k.stop());
    tell(trouble(e));
    if (mode !== 'start') say(trouble(e), 7000);
  }
  buttons.forEach(b => (b.disabled = false));
}
function stopCamera() {
  camera?.srcObject.getTracks().forEach(k => k.stop());
  camera = stage.video = null;
  hands.list = [];
  strings.stretching = null;
  mode = 'touch';
  refresh();
}

/* Getting going */
const HARP = { start: () => (innerWidth > innerHeight ? [0.52, 0.12, 0.94, 0.86] : [0.12, 0.08, 0.88, 0.43]), play: () => (innerWidth > innerHeight ? [0.2, 0.17, 0.8, 0.76] : [0.1, 0.18, 0.9, 0.7]) };
function enter(next) {
  const first = mode === 'start';
  mode = next;
  body.className = 'playing';
  if (first) strings.harp(HARP.play());
  warm();
  navigator.wakeLock?.request('screen').catch(() => {});
  refresh();
  say(hint(), 0);
}
async function useTouch() { await sound.start(); enter('touch'); }

function resize() {
  const w = innerWidth, h = innerHeight;
  strings.resize(w, h);
  stage.resize(w, h);
  if (mode === 'start') strings.harp(HARP.start());
}

/* Fingers and mouse on the screen */
const touches = new Map();
canvas.addEventListener('pointerdown', e => {
  close();
  const p = { x: e.clientX, y: e.clientY };
  if (e.isPrimary && sound.ctx?.state === 'suspended') sound.start();
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  const near = mode !== 'start' && strings.endNear(p, 0.05);
  const job = { p, t: performance.now() };
  if (near) job.held = strings.grab(near);
  else if (adding && !strings.song && ![...touches.values()].some(o => o.from)) { job.from = p; strings.stretching = { a: p, b: p }; }
  touches.set(e.pointerId, job);
});
canvas.addEventListener('pointermove', e => {
  const t = performance.now(), job = touches.get(e.pointerId);
  // Browsers bundle fast moves together; unpack them so no string is missed.
  const steps = e.getCoalescedEvents?.() ?? [];
  const to = (steps.length ? steps : [e]).map(s => ({ x: s.clientX, y: s.clientY }));
  if (!job) { touches.set(e.pointerId, { p: to.at(-1), t, hover: true }); return; }
  const dt = Math.max(1, t - job.t);
  for (const q of to) {
    if (job.held) { if (strings.move(job.held, q)) heard([{ type: 'retune', s: job.held.s }], t); }
    else if (job.from) strings.stretching = { a: job.from, b: q };
    else for (const hit of strings.sweep({ finger: `p${e.pointerId}`, p: job.p, q, dt: dt / to.length, t })) play(hit, t);
    job.p = q;
  }
  job.t = t;
});
function lift(e) {
  const job = touches.get(e.pointerId), t = performance.now();
  touches.delete(e.pointerId);
  if (!job?.from) return;
  const s = strings.stretch(job.from, job.p);
  heard([s ? { type: 'new', s } : { type: 'short' }], t);
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('pointerleave', e => { if (touches.get(e.pointerId)?.hover) touches.delete(e.pointerId); });

/* Buttons */
function refresh() {
  const set = (id, on) => $(id).setAttribute('aria-pressed', on);
  set('add', adding); set('beat', sound.playing); set('camera', !!camera); set('picture', stage.showVideo);
  $('add').hidden = mode === 'camera';
  $('add').disabled = !!strings.song;
  $('undo').disabled = !strings.list.length || !!strings.song;
  $('picture').hidden = !camera;
  const now = { song: strings.song?.id, scale: strings.scale, voice: sound.voice, names: stage.names, groove: sound.groove };
  for (const [key, value] of Object.entries(now)) for (const b of document.querySelectorAll(`[data-${key}]`)) b.setAttribute('aria-pressed', b.dataset[key] === value);
  $('leave').hidden = !strings.song;
  $('forget').hidden = !strings.song?.id.startsWith('my-');
}
function close() { for (const [b, p] of [['songs', 'songs-panel'], ['tune', 'tune-panel']]) { $(p).hidden = true; $(b).setAttribute('aria-expanded', false); } }
function toggle(b, p) { const open = $(p).hidden; close(); $(p).hidden = !open; $(b).setAttribute('aria-expanded', open); }

const fill = (id, list, key) => $(id).append(...list.map(o => {
  const b = document.createElement('button');
  b.dataset[key] = o.id;
  b.append(o.name);
  if (o.hint) b.append(Object.assign(document.createElement('small'), { textContent: o.hint }));
  return b;
}));
fill('loop-list', LOOPS, 'song'); fill('song-list', SONGS, 'song'); fill('scale-list', SCALES, 'scale'); fill('voice-list', VOICES, 'voice'); fill('beat-list', BEATS, 'groove');
fill('name-list', [{ id: 'letters', name: 'C D E' }, { id: 'solfege', name: 'Do Re Mi' }, { id: 'sargam', name: 'Sa Re Ga' }], 'names');

/* Drums */
function beat(on) { sound.beat(on); strings.led = on; }
sound.onbar = bar => { const { song } = strings; if (song?.loop) song.at = bar % song.chords.length; };
function plain() { if (sound.roots) { beat(false); sound.roots = null; } } // leaving a jam takes its band along

/* Songs people type in, kept in this browser only */
let mine = [];
try { mine = JSON.parse(localStorage.getItem('pluck-songs')) ?? []; } catch {}
const keep = () => { try { localStorage.setItem('pluck-songs', JSON.stringify(mine)); } catch {} };
function listMine() {
  $('my-list').replaceChildren();
  fill('my-list', mine, 'song');
  $('my-list').hidden = !mine.length;
}
function typed() {
  const { notes, bad } = readNotes($('my-notes').value), kinds = new Set(notes).size;
  const wrong = bad ? `“${bad}” isn’t a note. Write notes like C4, F#4 or Bb3` : !notes.length ? 'Type a few notes first' : kinds > strings.max ? `That uses ${kinds} different notes. ${strings.max} is the most that fits` : '';
  $('my-error').textContent = wrong;
  return wrong ? null : notes;
}
let preview = [];
function hear() {
  preview.forEach(clearTimeout);
  preview = (typed() ?? []).slice(0, 64).map((m, i) => setTimeout(() => sound.pluck('preview', m, 0.6), i * 330));
}
$('my-form').addEventListener('submit', e => {
  e.preventDefault();
  const notes = typed();
  if (!notes) return;
  preview.forEach(clearTimeout);
  const song = { id: `my-${Date.now()}`, name: $('my-name').value.trim() || 'My song', notes };
  mine.push(song); keep(); listMine();
  e.target.reset();
  $('my-new').open = false;
  start(song);
});
listMine();

function start(song) {
  plain();
  beat(false);
  strings.load(song);
  adding = false;
  if (song.chords) { sound.voice = song.voice; sound.groove = song.beat; sound.bpm = song.bpm; sound.roots = song.chords.map(c => c.root); beat(true); }
  close(); warm(); say(hint(), 0); refresh();
}

const freshHarp = () => { plain(); strings.harp(HARP.play()); warm(); };
const act = {
  add() { adding = !adding; say(hint(), 0); },
  undo() { const s = strings.undo(); if (s) say(`Removed ${named(s)}`); },
  beat() { beat(!sound.playing); if (strings.song?.loop) say(hint(), 0); },
  camera() { if (camera) { stopCamera(); say(hint(), 0); } else useCamera(); },
  songs() { toggle('songs', 'songs-panel'); },
  tune() { toggle('tune', 'tune-panel'); },
  leave() { freshHarp(); close(); say(hint(), 0); },
  harp() { freshHarp(); close(); say(hint(), 0); },
  clear() { plain(); strings.clear(); adding = mode === 'touch'; close(); say(hint(), 0); },
  hear,
  forget() { const id = strings.song?.id; mine = mine.filter(s => s.id !== id); keep(); listMine(); freshHarp(); close(); say('Song deleted'); },
  picture() { stage.showVideo = !stage.showVideo; },
  record,
};
for (const [id, fn] of Object.entries(act)) $(id).addEventListener('click', () => { fn(); refresh(); });
$('go-camera').addEventListener('click', useCamera);
$('go-touch').addEventListener('click', useTouch);
document.addEventListener('click', e => {
  const { song, scale, voice, names, groove } = e.target.closest('button')?.dataset ?? {};
  if (song) start([...LOOPS, ...SONGS, ...mine].find(s => s.id === song));
  if (names) stage.names = names;
  if (groove) { sound.groove = groove; if (!strings.song?.loop) sound.bpm = BEATS.find(b => b.id === groove).bpm; beat(true); }
  if (scale) { strings.setScale(scale); if (strings.song) freshHarp(); warm(); say(SCALES.find(s => s.id === scale).name); }
  if (voice) { sound.voice = voice; warm(); const s = strings.next ?? strings.list[0]; if (s) sound.pluck('try', s.midi, 0.6); }
  refresh();
});
addEventListener('keydown', e => {
  if (mode === 'start' || e.target.matches('input, textarea') || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.key === 'Escape') return close();
  const s = strings.list[+e.key - 1];
  if (/^[1-9]$/.test(e.key) && s) { const hit = strings.strike(s, 0.3, 0.7); if (hit) play(hit, performance.now()); }
});

/* Recording a clip: what you see and what you hear */
const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const type = self.MediaRecorder && canvas.captureStream && TYPES.find(k => MediaRecorder.isTypeSupported(k));
$('record').hidden = !type;
function record() {
  if (recorder) return recorder.stop();
  const tap = sound.tap(), parts = [], started = performance.now();
  const picture = canvas.captureStream(30);
  const rec = (recorder = new MediaRecorder(new MediaStream([...picture.getVideoTracks(), ...tap.stream.getAudioTracks()]), { mimeType: type, videoBitsPerSecond: 8e6 }));
  const clock = setInterval(() => { const s = Math.floor((performance.now() - started) / 1000); $('record').lastElementChild.textContent = `Stop ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 250);
  rec.ondataavailable = e => e.data.size && parts.push(e.data);
  rec.onstop = () => {
    clearInterval(clock); tap.end(); picture.getTracks().forEach(k => k.stop());
    recorder = null;
    $('record').lastElementChild.textContent = 'Record';
    $('record').classList.remove('live');
    const url = URL.createObjectURL(new Blob(parts, { type })), a = Object.assign(document.createElement('a'), { href: url, download: `pluck-clip.${type.includes('mp4') ? 'mp4' : 'webm'}` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    say('Clip saved to your downloads');
  };
  rec.start(500);
  $('record').classList.add('live');
}

document.addEventListener('visibilitychange', () => {
  if (!sound.ctx) return;
  if (document.hidden) { if (recorder) recorder.stop(); sound.ctx.suspend(); }
  else { sound.ctx.resume().catch(() => {}); navigator.wakeLock?.request('screen').catch(() => {}); }
});
addEventListener('resize', resize);

function loop(t) {
  requestAnimationFrame(loop); // first, so one bad frame can't stop the show
  look(t);
  if (mode === 'camera' && t - lastHands > 4000 && t - lastHands < 4050) say(hint(), 0);
  stage.draw({ strings, hands: hands.list, t });
}
resize();
refresh();
document.fonts?.load('600 15px "Instrument Sans"').catch(() => {});
requestAnimationFrame(loop);

// For the tests, and for anyone curious in the console.
window.pluck = { strings, hands, sound, stage, seen, get mode() { return mode; } };
