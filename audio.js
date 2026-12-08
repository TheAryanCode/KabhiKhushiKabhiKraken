const music = document.getElementById('music');
const voice = document.getElementById('boss-voice');
const finale = document.getElementById('finale');
const toggle = document.getElementById('sound');
const pack = document.getElementById('sound-pack');
const level = .3;
let enabled = true, runStarted = false, synth, synthLoad, score = music, voiceActive = false;

const arcade = {
  jump: [.65, 0, 320, .01, .05, .13, 0, 1, 7],
  splash: [.64, .1, 190, .01, .06, .16, 4, 1, -3],
  shot: [.32, .04, 680, 0, .018, .06, 0, 1, -8],
  pop: [.65, .05, 490, 0, .025, .09, 1, 1, 6],
  hurt: [.6, 0, 130, .01, .07, .14, 3, 1, -1],
  boss: [.65, 0, 107, .03, .15, .3, 1, 1, -1],
  lose: [.6, 0, 248, .02, .13, .26, 1, 1, -1],
  snatch: [.6, .05, 205, .02, .07, .2, 2, 1, -4],
  pot: [.6, .03, 140, 0, .015, .09, 1, 1, -3],
  seal: [.5, 0, 680, 0, .01, .09, 0, 1, -6],
  power: [.7, 0, 440, .01, .1, .34, 1, 1, 1, 0, 220, .09],
  kiss: [.55, 0, 780, .01, .06, .22, 0, 1, 0, 0, 220, .09],
};
const packs = {
  arcade,
  filmi: { ...arcade,
    shot: [.34, .03, 430, 0, .018, .065, 1, 1, -9],
    pop: [.48, .04, 190, 0, .03, .12, 0, 1, -4],
    boss: [.7, 0, 134, .03, .18, .27, 2, 1, -1, 0, -42, .12],
    power: [.64, 0, 392, .01, .15, .35, 1, 1, 1, 0, 196, .12],
  },
  sonar: { ...arcade,
    shot: [.42, 0, 960, .005, .02, .085, 0, 1, -4],
    pop: [.5, .02, 640, .005, .03, .12, 0, 1, 2],
    boss: [.65, 0, 220, .04, .13, .35, 0, 1, -2, 0, 110, .1],
    power: [.65, 0, 660, .02, .12, .3, 0, 1, 0, 0, 330, .12],
  },
};

function warn(message, error) {
  console.warn(message, error);
  const status = document.getElementById('audio-status');
  status.hidden = false;
  status.textContent = message;
}

music.volume = level;
voice.volume = .95;
voice.defaultPlaybackRate = .25;
voice.playbackRate = voice.defaultPlaybackRate;
finale.volume = .48;
function restoreMix() { voiceActive = false; music.volume = level; }
voice.addEventListener('ended', () => {
  if (!voiceActive) return;
  startFinale();
  restoreMix();
});
music.addEventListener('error', () => warn('The background track could not be loaded.', music.error));
finale.addEventListener('error', () => warn('The ending song could not be loaded.', finale.error));
voice.addEventListener('error', () => {
  restoreMix();
  warn('The boss defeat recording could not be loaded.', voice.error);
});

function playMedia(clip) {
  clip.play().catch((error) => {
    if (clip === voice) restoreMix();
    if (error.name === 'AbortError' && clip.paused) return;
    if (error.name === 'NotAllowedError' && clip === music) return; // Retry on a user gesture.
    const name = clip === voice ? 'The boss defeat recording' : clip === finale ? 'The ending song' : 'Background music';
    warn(`${name} could not play.`, error);
  });
}

function stopBossLine() {
  voice.pause();
  if (voice.readyState > 0) voice.currentTime = 0;
  restoreMix();
}

export function bossLineProgress() {
  if (!voiceActive) return 1;
  return voice.duration > 0 ? voice.currentTime / voice.duration : 0;
}

export function bossLineFinished() { return !voiceActive; }

export function startRunAudio() {
  runStarted = true;
  stopBossLine();
  if (score === finale) {
    finale.pause();
    if (finale.readyState > 0) finale.currentTime = 0;
  }
  score = music;
  unlock();
}

export function startFinale() {
  if (score === finale) return;
  music.pause();
  score = finale;
  if (enabled && !finale.error) playMedia(finale);
}

export function sound(name) {
  if (!runStarted || !enabled) return;
  if (name === 'win') {
    if (!voice.error) {
      voiceActive = true;
      music.volume = .09;
      playMedia(voice);
    }
    return;
  }
  if (synth?.audioContext.state === 'running') synth.play(...packs[pack.value][name]);
}

function unlock() {
  if (!runStarted || !enabled) return;
  if (score.paused && !score.ended && !score.error) playMedia(score);
  if (!synthLoad) {
    synthLoad = import('zzfx').then(({ ZZFX }) => {
      synth = ZZFX;
      synth.volume = .19;
      if (synth.audioContext.state === 'suspended') return synth.audioContext.resume();
    }).catch((error) => warn('Synth effects are unavailable. The recordings use a separate audio channel.', error));
  } else if (synth?.audioContext.state === 'suspended') {
    synth.audioContext.resume().catch((error) => warn('Synth effects could not resume.', error));
  }
}

toggle.addEventListener('click', () => {
  enabled = !enabled;
  toggle.setAttribute('aria-pressed', String(enabled));
  toggle.setAttribute('aria-label', enabled ? 'Mute sound' : 'Enable sound');
  document.getElementById('sound-text').textContent = enabled ? 'Sound on' : 'Sound off';
  voice.muted = !enabled;
  if (enabled) unlock();
  else score.pause();
});
pack.addEventListener('change', () => { unlock(); sound('power'); });
const gesture = (event) => {
  if (event.target.closest?.('#sound') || event.repeat) return;
  unlock();
};
document.addEventListener('pointerdown', gesture, true);
document.addEventListener('keydown', gesture, true);
