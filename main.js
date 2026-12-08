import Phaser from 'phaser';
import { createDive, MAX_HP, POWER_KILLS } from './dive.js';
import { bossLineFinished, bossLineProgress, sound, startFinale, startRunAudio } from './audio.js';
import { drawReef, drawShore } from './scenery.js';
import { drawBaby, drawBoss, drawFish, drawFlower, drawHeart, drawInk, drawKiss, drawSeed } from './sprites.js';

const W = 480, H = 270;
const SUIT_TIME = 1.2, DEFEAT_TIME = 3.8, KISS_AT = 1.15, KISS_LENGTH = 7, KISS_HOLD = KISS_AT + KISS_LENGTH;
const $ = (id) => document.getElementById(id);
const screen = $('screen');
const held = new Set();
const pointers = new Map();
const aliases = { KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight' };
const keyButtons = [...document.querySelectorAll('[data-key]')];
const route = [...document.querySelectorAll('#route li')];
const isPlaying = (mode) => mode === 'reef' || mode === 'boss';
let voyage;

const stories = {
  shore: [$('kicker').textContent, $('title-top').textContent, $('title-bottom').textContent, $('copy').innerText, $('action-text').textContent],
  won: ['Voyage complete', 'Love in', 'bloom', 'One little kiss. A whole ocean of khushi.', 'Play again'],
  lost: ['Swept ashore', 'Wiped', 'out!', 'The current brought you back.\nYour little kraken is still waiting.', 'Try again'],
  paused: ['Taking a breather', 'Dive', 'paused', 'The reef can wait a moment.', 'Resume'],
};

function showStory(mode) {
  const entry = stories[mode];
  $('story').hidden = !entry;
  if (!entry) return;
  const [kicker, top, bottom, copy, button] = entry;
  $('kicker').textContent = kicker;
  $('title-top').textContent = top;
  $('title-bottom').textContent = bottom;
  $('copy').textContent = copy;
  $('action-text').textContent = button;
  $('action').disabled = false;
}

function setArea(index, name) {
  $('area').textContent = `Area 0${index + 1}`;
  $('place').textContent = name;
  route.forEach((point, i) => {
    point.classList.toggle('current', i === index);
    point.classList.toggle('past', i < index);
    if (i === index) point.setAttribute('aria-current', 'step');
    else point.removeAttribute('aria-current');
  });
}

$('power').title = `Defeat ${POWER_KILLS} fish to unlock double-strength seeds`;
for (let i = 0; i < MAX_HP; i++) {
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(icon.namespaceURI, 'use');
  use.setAttribute('href', '#i-heart');
  icon.setAttribute('viewBox', '0 0 12 10');
  icon.setAttribute('aria-hidden', 'true');
  icon.append(use);
  $('life').append(icon);
}

function pressed(code) {
  if (held.has(code)) return true;
  for (const [alias, key] of Object.entries(aliases)) if (key === code && held.has(alias)) return true;
  for (const key of pointers.values()) if (key === code) return true;
  return false;
}
function syncKeys() {
  keyButtons.forEach((button) => button.classList.toggle('pressed', pressed(button.dataset.key)));
}
function clearInput() {
  held.clear();
  pointers.clear();
  syncKeys();
}
function controls() {
  return {
    x: Number(pressed('ArrowRight')) - Number(pressed('ArrowLeft')),
    y: Number(pressed('ArrowDown')) - Number(pressed('ArrowUp')),
    fire: pressed('Space'),
  };
}

if (!document.fullscreenEnabled) $('expand').hidden = true;
$('expand').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch (error) {
    console.warn('Fullscreen unavailable:', error);
    $('announcement').textContent = 'Fullscreen is unavailable in this browser window.';
  }
});
document.addEventListener('fullscreenchange', () => {
  $('expand').setAttribute('aria-pressed', String(Boolean(document.fullscreenElement)));
});

function makeShade() {
  const canvas = document.createElement('canvas');
  canvas.width = 288; canvas.height = H;
  const c = canvas.getContext('2d');
  const pixels = c.createImageData(canvas.width, H);
  const dither = [0, 2, 3, 1];
  for (let x = 0; x < canvas.width; x++) {
    const v = Phaser.Math.Clamp((x - 90) / 198, 0, 1);
    const darkness = .78 * (1 - v * v * (3 - 2 * v));
    for (let y = 0; y < H; y++) {
      const i = (y * canvas.width + x) * 4;
      pixels.data[i] = 38; pixels.data[i + 1] = 25; pixels.data[i + 2] = 49;
      pixels.data[i + 3] = 255 * Math.floor(darkness * 16 + dither[(x % 2) + 2 * (y % 2)] / 4) / 16;
    }
  }
  c.putImageData(pixels, 0, 0);
  return canvas;
}

function ease(value) {
  const p = Phaser.Math.Clamp(value, 0, 1);
  return p * p * (3 - 2 * p);
}

function drawAlert(c, x, y) {
  x = Math.round(x); y = Math.round(y);
  c.fillStyle = '#532e43'; c.fillRect(x, y, 5, 11);
  c.fillStyle = '#ffdb84'; c.fillRect(x + 1, y + 1, 3, 5); c.fillRect(x + 1, y + 8, 3, 2);
}

function drawAbduction(c, t, age) {
  const rise = ease(age / .83), flee = ease((age - 1.16) / 1.08);
  const x = 227 + 71 * rise - 95 * flee, y = 215 - 58 * rise + 65 * flee;
  const caught = age >= .83;
  c.save();
  c.beginPath(); c.rect(0, 0, W, 174); c.clip();
  drawBoss(c, x, y, t);
  drawBaby(c, caught ? x + 27 : 325, caught ? y + 11 - 7 * ease((age - .83) / .25) : 168, t);
  c.restore();
  drawFlower(c, 407, 134, t);
  if (age > .55) drawAlert(c, 393, 101);
}

function drawReunion(c, t, age) {
  const approach = ease(age / KISS_AT), retreat = ease((age - KISS_HOLD) / .7);
  const x = 307 + 41 * approach - 13 * retreat;
  const y = 169 - 34 * approach + 34 * retreat - 5 * Math.sin(Math.PI * approach);
  drawFlower(c, 364 - 3 * approach + 3 * retreat, 138, t);
  drawBaby(c, x, y, t);
  if (age >= KISS_AT && age <= KISS_HOLD) {
    drawKiss(c, 354, 134, t);
    const beat = (age - KISS_AT) * 10, lift = beat % 24, echo = (beat + 12) % 24;
    drawHeart(c, 356 + lift / 5, 122 - lift, t);
    drawHeart(c, 350 - echo / 4, 123 - echo, t);
  } else if (retreat > 0) drawHeart(c, 347, 142 + Math.sin(t * 2), t);
}

class Voyage extends Phaser.Scene {
  create() {
    voyage = this;
    const art = this.textures.createCanvas('pixel-ocean', W, H);
    this.ctx = art.context;
    this.ctx.imageSmoothingEnabled = false;
    this.add.image(0, 0, art).setOrigin(0);
    this.shade = makeShade();
    this.clock = 0;
    this.effects = [];
    this.changeMode('shore');
    this.paint();
  }

  changeMode(mode) {
    this.mode = mode;
    this.age = 0;
    screen.dataset.mode = mode;
    showStory(mode);
    $('hud').hidden = !isPlaying(mode);
    $('boss-meter').hidden = mode !== 'boss';
    $('distance').hidden = mode !== 'reef';
    $('cue').hidden = true;
    this.cueLeft = 0;
    if (['shore', 'abduction', 'suit', 'jump', 'reunion', 'won'].includes(mode)) setArea(0, 'Sunset shore');
    if (mode === 'reef') setArea(1, 'Coral crossing');
    if (mode === 'boss') setArea(2, 'Kraken lair');
    if (stories[mode]) $('announcement').textContent = `${stories[mode][0]}. ${stories[mode][3]}`;
  }

  start() {
    this.round?.destroy();
    this.round = null;
    this.frame = null;
    this.terminal = null;
    this.effects = [];
    this.lastHp = -1;
    this.lastKills = -1;
    this.lastPercent = -1;
    startRunAudio();
    this.physics.world.resume();
    this.changeMode('abduction');
    this.cue('The parent kraken is taking the little one!', 2.3);
    screen.focus({ preventScroll: true });
  }

  primary() {
    if (this.mode === 'paused') this.togglePause();
    else if (stories[this.mode]) this.start();
  }

  togglePause() {
    if (this.mode === 'paused') {
      this.physics.world.resume();
      this.changeMode(this.beforePause);
      $('announcement').textContent = 'Dive resumed.';
      screen.focus({ preventScroll: true });
    } else if (isPlaying(this.mode)) {
      clearInput();
      this.beforePause = this.mode;
      this.physics.world.pause();
      this.changeMode('paused');
    }
  }

  cue(text, seconds) {
    $('cue').textContent = text;
    $('cue').hidden = false;
    $('announcement').textContent = text;
    this.cueLeft = seconds;
  }

  burst(x, y, colors, count, spread = 38, gravity = 15) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + this.clock, speed = spread * (.4 + Math.random() * .6);
      this.effects.push({
        x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 9, gravity,
        life: .22 + Math.random() * .32, color: colors[i % colors.length], size: i % 4 === 0 ? 2 : 1,
      });
    }
  }

  event(type, x, y) {
    sound(type);
    if (type === 'shot') this.burst(x, y, ['#ffe291', '#a8f4ce'], 3, 14);
    if (type === 'pop') this.burst(x, y, ['#fff0bd', '#ff928b', '#92f5d0'], 12);
    if (type === 'hurt') this.burst(x, y, ['#ffd786', '#ff8b89'], 11, 45);
    if (type === 'power') {
      this.cue('Superbloom! Double-strength seeds!', 3);
      this.burst(x, y, ['#fff1ab', '#ffc64f', '#99f7c5'], 32, 63);
    }
    if (type === 'boss') {
      this.changeMode('boss');
      this.cue('There! Behind the parent kraken!', 2.6);
    }
    if (type === 'win' || type === 'lose') this.terminal = type;
  }

  update(_, delta) {
    const dt = Math.min(delta / 1000, .05);
    const previous = this.age;
    if (this.mode !== 'paused') { this.clock += dt; this.age += dt; }
    const crossed = at => previous < at && this.age >= at;
    if (this.mode === 'abduction') {
      if (crossed(.83)) {
        sound('snatch');
        this.burst(320, 169, ['#fff3b7', '#8ddfd4'], 14, 35, 40);
      }
      if (this.age >= 2.3) {
        this.changeMode('suit');
        this.cue('Pot on. Diving bell sealed. Go!', SUIT_TIME);
      }
    } else if (this.mode === 'suit') {
      if (crossed(SUIT_TIME * .45)) sound('pot');
      if (crossed(SUIT_TIME * .88)) sound('seal');
      if (this.age >= SUIT_TIME) { this.changeMode('jump'); sound('jump'); }
    } else if (this.mode === 'jump') {
      if (crossed(.76)) {
        this.burst(305, 169, ['#fff5b8', '#95e1dc', '#fff2db'], 22, 53, 65);
        sound('splash');
      }
      if (this.age >= 1.02) {
        this.effects = [];
        this.round = createDive(this, (type, x, y) => this.event(type, x, y));
        this.changeMode('reef');
        this.cue('Swim left / Hold Space to fire', 3.5);
      }
    } else if (this.mode === 'defeated' && this.age >= DEFEAT_TIME && bossLineFinished()) {
      startFinale();
      this.changeMode('reunion');
    } else if (this.mode === 'reunion') {
      if (crossed(KISS_AT)) {
        sound('kiss');
        this.cue('One little kiss at sunset.', KISS_LENGTH);
      }
      if (this.age >= KISS_HOLD + .75) this.changeMode('won');
    }
    if (isPlaying(this.mode)) {
      this.frame = this.round.step(dt, controls());
      const { hp, kills, powered, progress, boss } = this.frame;
      if (hp !== this.lastHp) {
        [...$('life').children].forEach((heart, i) => heart.classList.toggle('empty', i >= hp));
        $('life').setAttribute('aria-label', `${hp} of ${MAX_HP} hearts`);
        this.lastHp = hp;
      }
      if (kills !== this.lastKills) {
        $('tally').textContent = powered ? `${kills}` : `${kills}/${POWER_KILLS}`;
        $('strength').hidden = !powered;
        this.lastKills = kills;
      }
      const percent = Math.floor(progress * 100);
      if (percent !== this.lastPercent) {
        $('distance').textContent = `${percent}% to lair`;
        this.lastPercent = percent;
      }
      if (boss) $('boss-health').value = boss.hp / boss.maxHp;
      if (this.terminal) {
        this.physics.world.pause();
        clearInput();
        this.effects = [];
        if (this.terminal === 'win') {
          this.changeMode('defeated');
          this.cue('The kraken gives one last cry...', DEFEAT_TIME);
        } else this.changeMode('lost');
        this.round.destroy();
        this.round = null;
        this.terminal = null;
      }
    }
    if (this.mode !== 'paused') {
      if (this.cueLeft > 0 && (this.cueLeft -= dt) <= 0) $('cue').hidden = true;
      this.effects = this.effects.filter((p) => {
        p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt;
        return p.life > 0;
      });
    }
    this.paint();
  }

  paint() {
    const c = this.ctx, t = this.clock;
    if (['shore', 'abduction', 'suit', 'jump', 'reunion', 'won'].includes(this.mode)) {
      drawShore(c, t);
      if (this.mode === 'shore' || this.mode === 'won') c.drawImage(this.shade, 0, 0);
      if (this.mode === 'abduction') {
        drawAbduction(c, t, this.age);
      } else if (this.mode === 'suit') {
        drawFlower(c, 407, 134, t, -1, false, false, Math.min(1, this.age / SUIT_TIME));
      } else if (this.mode === 'jump') {
        const p = Math.min(this.age / .8, 1);
        if (p < 1) drawFlower(c, 407 - 106 * p, 134 + 43 * p - 54 * Math.sin(Math.PI * p), t, -1, true);
      } else if (this.mode === 'reunion' || this.mode === 'won') {
        drawReunion(c, t, this.mode === 'won' ? KISS_HOLD + 1 : this.age);
      } else {
        drawBaby(c, 325, 169 + Math.round(1.4 * Math.sin(t * 2.4)), t);
        drawFlower(c, 407, 134, t);
        drawHeart(c, 332, 149 - Math.round(2 * Math.sin(t * 2.4)), t);
      }
    } else if (this.frame) {
      const { travel, player, fish, seeds, ink, boss, aim } = this.frame;
      const defeated = this.mode === 'defeated';
      drawReef(c, t, travel, Boolean(boss));
      for (const f of fish) {
        drawFish(c, f.x, f.y, t, f.facing, f.variant);
        if (f.telegraph) drawAlert(c, f.x - 2, f.y - 20);
      }
      if (boss) {
        const release = defeated ? ease(Math.min(this.age / DEFEAT_TIME, bossLineProgress())) : 0;
        const bx = boss.x - 39, by = boss.y - 14 + 2 * Math.sin(t * 3);
        drawBaby(c, bx + (player.x - bx - 25) * release, by + (player.y - by) * release, t);
        if (!defeated) drawHeart(c, bx, by - 16, t);
        c.save();
        c.globalAlpha = 1 - ease((release - .45) / .55);
        const tremble = defeated ? Math.round(2 * Math.sin(this.age * 14) * (1 - release)) : 0;
        drawBoss(c, boss.x + tremble - 12 * release, boss.y + 85 * release, t, boss.flash && release < .12);
        c.restore();
      }
      if (!defeated) {
        for (const blob of ink) drawInk(c, blob.x, blob.y, t);
        for (const seed of seeds) drawSeed(c, seed.x, seed.y, seed.dx, seed.dy, seed.powered);
      }
      drawFlower(c, player.x, player.y, t, player.facing, true, player.hurt);
      if (isPlaying(this.mode)) {
        const x = Math.round(player.x + aim.x * 26), y = Math.round(player.y + aim.y * 26);
        c.fillStyle = '#254854'; c.fillRect(x - 2, y - 1, 5, 3); c.fillRect(x - 1, y - 2, 3, 5);
        c.fillStyle = '#ffdb83'; c.fillRect(x - 2, y, 5, 1); c.fillRect(x, y - 2, 1, 5);
      } else if (!defeated) {
        c.fillStyle = '#17203a70'; c.fillRect(0, 0, W, H);
        c.drawImage(this.shade, 0, 0);
      }
    }
    for (const p of this.effects) {
      c.fillStyle = p.color;
      c.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
  }
}

$('action').addEventListener('click', () => voyage?.primary());
$('pause').addEventListener('click', () => voyage?.togglePause());
document.addEventListener('keydown', (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || !voyage) return;
  if (event.target.closest?.('select')) return;
  const code = event.code, canonical = aliases[code] || code;
  if ((code === 'Enter' || code === 'Space') && event.target.closest?.('.utilities button, #pause')) return;
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyP', 'Escape', 'Enter', 'KeyR'].includes(canonical)) return;
  event.preventDefault();
  held.add(code);
  if (event.repeat) return;
  if (code === 'KeyP' || code === 'Escape') voyage.togglePause();
  else if (code === 'KeyR') voyage.start();
  else if (code === 'Space' || code === 'Enter' || (canonical === 'ArrowLeft' && voyage.mode === 'shore')) voyage.primary();
  syncKeys();
});
document.addEventListener('keyup', (event) => { if (held.delete(event.code)) syncKeys(); });
for (const button of keyButtons) {
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !voyage) return;
    event.preventDefault();
    const code = button.dataset.key;
    button.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, code);
    if (code === 'Space' || (code === 'ArrowLeft' && voyage.mode === 'shore')) voyage.primary();
    syncKeys();
  });
  const release = (event) => { if (pointers.delete(event.pointerId)) syncKeys(); };
  button.addEventListener('pointerup', release);
  button.addEventListener('lostpointercapture', release);
  button.addEventListener('pointercancel', release);
}
function suspend() {
  clearInput();
  if (voyage && isPlaying(voyage.mode)) voyage.togglePause();
}
window.addEventListener('blur', suspend);
document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });

new Phaser.Game({
  type: Phaser.CANVAS, width: W, height: H, parent: 'game',
  pixelArt: true, roundPixels: true, backgroundColor: '#302841', banner: false, autoFocus: false,
  input: { keyboard: false, mouse: false, touch: false }, audio: { noAudio: true },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 } } }, scene: Voyage,
});
