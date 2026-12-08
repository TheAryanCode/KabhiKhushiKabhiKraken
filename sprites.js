function mask(...rows) {
  const runs = new Map();
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const ink = row[x];
      let end = x + 1;
      while (row[end] === ink) end++;
      if (ink !== ".") {
        if (!runs.has(ink)) runs.set(ink, []);
        runs.get(ink).push(x, y, end - x);
      }
      x = end;
    }
  });
  return runs;
}

function stamp(ctx, image, palette, x, y, mirror = false) {
  for (const [ink, spans] of image) {
    ctx.fillStyle = palette[ink];
    for (let i = 0; i < spans.length; i += 3) {
      const w = spans[i + 2];
      ctx.fillRect(x + (mirror ? -spans[i] - w : spans[i]), y + spans[i + 1], w, 1);
    }
  }
}

function center(ctx, x, y, mirror = false) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (mirror) ctx.scale(-1, 1);
}

const grid = (w, h) => Array.from({ length: h }, () => Array(w).fill("."));
const seal = pixels => mask(...pixels.map(row => row.join("")));
const wave = (t, speed, phase = 0) => Math.round(Math.sin(t * speed + phase));
const blink = t => t % 3.6 > 3.44;

const flower = {
  K: "#352334", A: "#a9542e", O: "#e88a2c", Y: "#ffbf35", H: "#ffe361", I: "#fff4aa",
  S: "#693b34", B: "#925336", C: "#b57242", T: "#d79555", P: "#f39572", W: "#fff5db",
  D: "#20594f", V: "#378762", G: "#72bd67", L: "#c5e884",
};
const flowerHurt = { ...flower, A: "#b9544e", O: "#f38253", Y: "#ffb168", P: "#ffb1a1" };

function makePetals() {
  const art = grid(25, 25);
  for (let y = -9; y <= 9; y++) {
    for (let x = -9; x <= 9; x++) {
      const d = x * x + y * y;
      if (d <= 84) art[y + 12][x + 12] = d > 65 ? "K" : "A";
    }
  }
  const back = ["K", "KOK", "KYOK", ".KYOK", ".KYOOK", "..KOOOK", "...KKK"];
  const top = ["..K", ".KHK", ".KIHK", "KHHYK", "KHYYK", "KOYYK", ".KOOK", ".KKK"];
  const corner = ["KK", "KHHK", ".KIHYK", ".KHHYYK", "..KYYYYK", "...KYOOK", "....KKK"];
  function ray(rows, left, up, turn, reflect = false) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        let ink = row[i];
        if (ink === ".") continue;
        let x = (left + i) * (reflect ? -1 : 1);
        let y = up + j;
        for (let q = 0; q < turn; q++) [x, y] = [-y, x];
        if (y > 3 && ink === "I") ink = "H";
        else if (y > 5 && ink === "H") ink = "Y";
        art[y + 12][x + 12] = ink;
      }
    });
  }
  for (let q = 0; q < 4; q++) {
    ray(back, -5, -11, q);
    ray(back, -5, -11, q, true);
  }
  for (let q = 0; q < 4; q++) {
    ray(top, -2, -12, q);
    ray(corner, -9, -9, q);
  }
  return seal(art);
}

const petals = makePetals();
const sunDisk = mask(
  ".....KKKKK", "...KKTTTTTKK", "..KTCCCCCCCBK", ".KTCCCCCCCCCBK",
  ".KTCCCCCCCCCBK", "KTCCCCCCCCCCCBK", "KCCCBBBBBCCBCBK", "KCCBBBBBBBBBCBK",
  "KBBBBBBBBBBBBBK", ".KBBBBBBBBBBBK", ".KSBBBBBBBBBSK", "..KSSBBBBBSSK",
  "...KKSSSSSKK", ".....KKKKK",
);
const sunEyes = mask(".KK....KK", "WKW...WKW", "KKW...KKW", ".K.....K");
const sunBlink = mask(".........", ".........", "KKK...KKK");
const sunWince = mask("K.......K", ".KK...KK", "KK.....KK");
const sunSmile = mask("PP.......PP", "...K..K", "....KK");
const sunGasp = mask("PP.......PP", "....KK", "...KSK", "....KK");
const stalk = mask(
  "......KKK", ".....KVGGKK", "......KVGK", "......KVGK", "......KDVKK",
  ".....KDVVGK", ".....KVVGGK", "....KDVVGGK", "....KDVVVGK", "....KDVKDVK",
  "...KDVK.KVGK", "..KDVVK.KVGGKK", ".KVGGLK..KVVGLK", ".KKKKKK..KKKKKK",
);
const leaf = mask("KK", "KLGKK", "KVGLGKK", ".KVVGLGK", ".KDVVVGGK", "..KKDVVVK", "....KKKKK");
const kick = mask(
  ".............KK", "...........KKLGK", "..........KGLGKK", ".KK.....KKVGGK",
  "KVVKKKKKVVGKK", "KGLGGGVVVKK", ".KDVVVVGGKK", "..KKDDKKVGGK",
  "....KK...KVLKK", "..........KGGVK", "...........KKKK",
);
const paddle = mask(".......KKK", "....KKKVGGK", "..KKLGGVVK", "KLGGGVVKK", ".KVVVKK", "..KKK");

const clay = {
  K: "#53353b", S: "#704144", D: "#a1493d", M: "#c96247",
  C: "#e88057", L: "#f6a26b", H: "#ffce94",
};
const flowerpot = mask(
  ".KKKKKKKKKKKKKKKKK", "KDHSSSSSSSSSSSHLLDK", "KHLLLLLLLLLLLLLLLDK",
  "KLCCCCCCCCCCCCMMDDK", ".KKDDDDDDDDDDDDKKK", "..KLCMMMMMMMMMDDK",
  "..KLCMCCCCCCMMDDK", "...KLCMCMLMLMMDK", "...KLCMCCMLMMMDK",
  "...KMCMMMMMMMMDK", "....KMCMMMMMMDK", "....KKKKKKKKKKK",
);
const glass = {
  K: "#234654", S: "#347a83", M: "#5cbeb8", L: "#acebdb", W: "#e6fff1",
  B: "#ffd27a", G: "rgba(102, 222, 222, 0.12)",
};

function makeBell() {
  const widths = [5, 8, 10, 12, 13, 14, 14, 15, 15, 16, 16, 16, 16, 16,
    16, 16, 16, 16, 16, 16, 16, 16, 15, 15, 14, 13, 12];
  const art = grid(33, widths.length);
  widths.forEach((w, row) => {
    const above = widths[row - 1] ?? -1;
    const below = widths[row + 1] ?? -1;
    for (let x = -w; x <= w; x++) {
      const d = Math.abs(x);
      let ink = "G";
      if (d === w || d > above || d > below) ink = "K";
      else if (d === w - 1 || d >= above - 1 || row === 1) ink = x < 5 ? "L" : "M";
      else if (x === w - 2 && row > 7) ink = "S";
      art[row][x + 16] = ink;
    }
  });
  return seal(art);
}

const divingBell = makeBell();
const paneGlint = mask("....WW", "..WWL", ".WWL", ".WL", ".L", "L");
const bellCollar = mask(
  ".KKKKKKKKKKKKKKKKKKKKKKKKK", "KMBMLLLLLLLLLLLLLLLLLMMBMSK",
  "KSSSMMMMMMMMMMMMMMMMMSSSSK", ".KKKSSSSSSSSSSSSSSSSSKKKK",
);

export function drawFlower(ctx, x, y, t, facing = -1, swimming = false, hurt = false, gear = swimming ? 1 : 0) {
  center(ctx, x, y, facing > 0);
  const p = hurt ? flowerHurt : flower;
  const beat = wave(t, swimming ? 8 : 3.2);
  const fit = Math.min(1, Math.max(0, gear * 2));
  const close = Math.min(1, Math.max(0, gear * 2 - 1));
  const reach = Math.round(3 * fit);
  if (swimming) {
    stamp(ctx, kick, p, -2 + reach, -2 + reach + beat);
    stamp(ctx, paddle, p, -14 - reach, 5 + reach - beat);
    stamp(ctx, leaf, p, 10 + reach, 4 + reach + beat, true);
  } else {
    stamp(ctx, leaf, p, -12 - reach, 3 + reach + beat);
    stamp(ctx, leaf, p, 12 + reach, 5 + reach - beat, true);
    stamp(ctx, stalk, p, -7, 4 - reach);
  }
  const hx = swimming ? -3 : 0;
  const hy = swimming ? -3 + beat : -5 + (beat > 0 ? 1 : 0);
  stamp(ctx, petals, p, hx - 12, hy - 12);
  if (close > 0) {
    const bellY = hy - Math.round(15 * (1 - close) ** 2);
    ctx.save();
    ctx.globalAlpha *= Math.min(1, close * 4);
    stamp(ctx, divingBell, glass, hx - 16, bellY - 16);
    stamp(ctx, paneGlint, glass, hx - 14, bellY - 11);
    stamp(ctx, bellCollar, glass, hx - 13, bellY + 8);
    ctx.restore();
  }
  // Keep the face clear even while the collar travels past it.
  stamp(ctx, sunDisk, p, hx - 7, hy - 6);
  stamp(ctx, hurt ? sunWince : blink(t) ? sunBlink : sunEyes, p, hx - 5, hy - 3);
  stamp(ctx, hurt ? sunGasp : sunSmile, p, hx - 5, hy + 1);
  if (fit > 0) {
    const potY = (swimming ? hy + 11 : 6) + Math.round(8 * (1 - fit) ** 2);
    ctx.save();
    ctx.globalAlpha *= Math.min(1, fit * 4);
    stamp(ctx, flowerpot, clay, hx - 9 + (swimming ? 2 : 0), potY);
    ctx.restore();
  }
  ctx.restore();
}

const baby = {
  K: "#432847", D: "#865796", V: "#b47ac0", L: "#dda5df", H: "#f5ccec",
  P: "#ff9fbb", S: "#ffe1d8", W: "#fff8e5",
};
const babyMantle = mask(
  ".......KKKK", ".....KKHHHLKK", "....KHSSHHLLLK", "...KHHHHLLLLLLK",
  "..KHHHLLLHHLLLLK", ".KHHLLLHHLLLLLLLK", ".KHLLLLLLLLLLLLLK",
  "KDLLLLLLLLLLLLLLVK", "KDLLLLLLLLLLLLLLVK", "KDLLLLLLLLLLLLLLVK",
  ".KDLLLLLLLLLLLLVK", ".KDVLLLLLLLLLLVVK", "..KDVVLLLLLLLVVK",
  "...KKDVVVVVVVKK", ".....KKKKKKKK",
);
const babyCurl = mask(
  ".KK", "KLHK....KKKK", "KVKK...KVLLLK", "KVK...KVLLLK",
  ".KVLKKVLLPK", ".KVLLLLLPK", "..KVPVLPK", "...KKKKK",
);
const babyFoot = mask("..KKKK", ".KLLLVK", ".KHLLVK", ".KVLLK", "KVLLK", "KVPK", ".KK");
const babyEyes = mask(".KK....KK", "KWWK..KWWK", "KWKK..KWKK", "KKKK..KKKK", ".KK....KK");
const babyBlink = mask("..........", "..........", ".KK....KK", "K..K..K..K");
const babySmile = mask("PP........PP", "....K..K", ".....KK");

export function drawBaby(ctx, x, y, t) {
  center(ctx, x, y);
  const curl = wave(t, 4.6);
  stamp(ctx, babyCurl, baby, -14, -1 + curl);
  stamp(ctx, babyCurl, baby, 14, -1 - curl, true);
  stamp(ctx, babyFoot, baby, -3, 3 + curl);
  stamp(ctx, babyFoot, baby, 8, 2 - curl, true);
  stamp(ctx, babyFoot, baby, -8, 2 - curl);
  stamp(ctx, babyMantle, baby, -9, -11);
  stamp(ctx, blink(t + 1.2) ? babyBlink : babyEyes, baby, -5, -6);
  stamp(ctx, babySmile, baby, -6, -1);
  ctx.restore();
}

const shoal = [
  { M: "#ff9752", V: "#db6648", H: "#ffd184", A: "#fff3cf", F: "#ffc756" },
  { M: "#59d5c6", V: "#279698", H: "#a1f2c9", A: "#fff392", F: "#ffcd67" },
  { M: "#eb80b5", V: "#b05398", H: "#ffb4c6", A: "#ffde8a", F: "#fea089" },
  { M: "#5caee8", V: "#486fa9", H: "#b9edfa", A: "#edfa89", F: "#83d1ed" },
  { M: "#f1bb62", V: "#cb854f", H: "#ffe5a0", A: "#aa6860", F: "#f89661" },
  { M: "#91b3c9", V: "#6288a5", H: "#dcebf1", A: "#f8fdff", F: "#405d78" },
].map(p => ({ K: "#2c283e", W: "#fff9e4", ...p }));
const fishBody = mask(
  ".........KK", ".......KKFK", "......KHFVK", "....KKHHMMVKK", "..KKHHHMMMMMVK",
  ".KHMMMMMMMMMMVK", "KMMMMMMMMMMMMVVK", "KMMMMMMMMMMMMVVK", ".KMMMMMMMHMMVVK",
  "..KHHHHHHVVVVK", "...KKHHHHVVKK", ".....KKKVVK", "........KK",
);
const fishTail = mask(
  ".....KK", "....KFK", "...KFFK", "..KFFVK", ".KVFVK", "KVMVK",
  "KVVVK", ".KVFVK", "..KVFFK", "...KFFK", "....KVK", ".....KK",
);
const fishMarks = [
  mask("A...A", "AA..AA", "AA...A", ".AA..A", ".AA", "..A"),
  mask(".AA", "AA...A", "....AA", "..A", ".AA"),
  mask("A...A", ".A...A", "..A...A", ".A...A", "A...A"),
];
const fishEye = mask(".KK", "WKW", "KKW", ".K");
const fishFin = mask("KVVFK", ".KFFK", "..KK");
const dartBody = mask(
  "..............KKK", "............KKHFK", ".........KKKHFVKK",
  "......KKKHHHMMMKKKK", "...KKKHHHMMMMMMMMMVKK", ".KKAAAAAAAAMMMMMMMMVVKK",
  "KHHMMMMMMMMMAAAAAAAHMVK", ".KKHHHHHMMMMMMMMMVVKK", "....KKKKHHHHHHVVKK",
  "........KKKKVVVK", ".............KK",
);
const dartTail = mask(
  ".......KK", ".....KKFK", "...KKMVK", "..KMMVK", "KHHVVK",
  ".KAVVK", "..KMMVK", "...KKMVK", ".....KKFK", ".......KK",
);
const dartEye = mask("..KK", "WKKW", ".KK");
const puffTop = mask(
  ".....K.......K", ".....KF.....KHK", ".K...KHFK..KHHK...K",
  ".KFK.KHFVK.KHHK..KFK", "..KHFKHHFK.KHFK.KHFK", "...KKKKKK...KKK.KKK",
);
const puffBottom = mask(
  "...KKK..KKK...KKK", ".KHFVK..KVFVK..KHFK", "KHFVK...KHFVK...KVFK",
  "KKK.....KHK......KK", "K........K",
);
const puffHull = mask(
  "......KKKKK", "....KKHHHHHKK", "...KHHMMAMMMHK", "..KHHHMMMMAAMMK",
  ".KHHMMAMMMMMMMVK", ".KHMMAAMMMMAAMMVK", "KHHMMMMMMMMAMMVVK", "KMMMMMMMMMMMMMVVK",
  ".KHHHHHHHMMMMVVVK", ".KHHHHHHHHHHVVVK", "..KHHWWWHHHHVVK", "...KHHHHHHHVVK",
  "....KKHHHHVKK", "......KKKKK",
);
const puffTail = mask("....KK", "..KKFFK", "KKHFFFK", "KVMVFFK", ".KKKFFK", "....KK");
const puffLip = mask(".KKK", "KHFHK", ".KKK");
const puffEye = mask(".KKK", "KWWK", "WKKW", "KKKW", ".KK");
const puffFin = mask(".KKK", "KFFFK", ".KHVK", "..KK");
const sharkBody = mask(
  "................KK", "...............KFK", "..............KVFK", "............KKVFFK",
  "..........KKMVVFFKK", ".......KKKMMMMMMMMMKK", "....KKKHHHMMMMMMMMMMMVKK",
  "..KKHMMWKMMMMMMMMMMMMVVVKK", "KKHMMMMKKMMMVMVMMMMMVVVVVK", "KHHHHHHMMMMMVMVMMMMMMMVVVK",
  ".KKAAAAAAKKHMMMMMMMMMVVKK", "...KKAKAKAKAHHHHHHHHVKK", ".....KKKKKAAAAHHHHHKK",
  "........KKAAAAAAAHKK", "..........KKKKKKKK",
);
const sharkTail = mask(
  "........KK", ".......KFK", "......KFFK", ".....KVFK", "....KVFK", "..KKVVK", "KKMMVK",
  "KMVVK", "KKVVK", "..KHVK", "...KHVK", "....KVFK", ".....KKFK", ".......KK",
);
const sharkFin = mask("KVVVVKK", ".KFVVFK", "..KFVFK", "...KVFK", "....KVFK", ".....KFK", "......KK");

export function drawFish(ctx, x, y, t, facing = -1, variant = 0) {
  center(ctx, x, y, facing > 0);
  const i = ((Math.trunc(variant) % shoal.length) + shoal.length) % shoal.length;
  const p = shoal[i];
  const flick = wave(t, i === 3 || i === 5 ? 17 : 10, i);
  if (i === 3) {
    stamp(ctx, dartTail, p, 5 - Math.abs(flick), -5 + flick);
    stamp(ctx, dartBody, p, -14, -5);
    stamp(ctx, dartEye, p, -8, -2);
  } else if (i === 4) {
    const puff = wave(t, 4) > 0 ? 1 : 0;
    stamp(ctx, puffTail, p, 5, -2 + flick);
    stamp(ctx, puffTop, p, -10, -8 - puff);
    stamp(ctx, puffBottom, p, -9, 4 + puff);
    stamp(ctx, puffHull, p, -8, -6);
    stamp(ctx, puffFin, p, 1, flick);
    stamp(ctx, puffEye, p, -6, -4);
    stamp(ctx, puffLip, p, -11, 1);
  } else if (i === 5) {
    stamp(ctx, sharkTail, p, 7 - Math.abs(flick), -7 + flick);
    stamp(ctx, sharkBody, p, -16, -9);
    stamp(ctx, sharkFin, p, -2, 2);
  } else {
    stamp(ctx, fishTail, p, 3 - Math.abs(flick), -5 + flick);
    stamp(ctx, fishBody, p, -10, -6);
    stamp(ctx, fishMarks[i], p, -3, -3);
    stamp(ctx, fishFin, p, -2, 1 + (flick > 0 ? 1 : 0));
    stamp(ctx, fishEye, p, -8, -2);
  }
  ctx.restore();
}

const boss = {
  K: "#2b223e", A: "#493665", D: "#6b498c", V: "#925bb2", M: "#af74ca",
  L: "#d49ee0", H: "#f6cee6", P: "#f39ebd", C: "#763d60", E: "#35233e",
  G: "#f7b456", I: "#ffe6a1", W: "#fff9df",
};
const bossFlash = {
  ...boss, A: "#a67199", D: "#ca8eae", V: "#e4acd0", M: "#f7cdda",
  L: "#ffe4da", H: "#fff5de", P: "#fff4cc",
};

// Each spine runs from a hidden shoulder to a curling tip. Cache the ten
// poses as pixel runs so none of the limb geometry is built during a frame.
const arms = [
  [[-11,4,6],[-20,5,5],[-28,1,4],[-33,-7,3],[-33,-14,2],[-29,-17,2],[-26,-15,1],[-26,-12,1]],
  [[-9,5,6],[-15,15,5],[-24,21,4],[-31,22,3],[-34,19,2],[-33,15,1],[-30,15,1]],
  [[-4,9,6],[-6,21,5],[-12,27,4],[-16,29,3],[-20,27,2],[-20,24,1]],
  [[9,6,6],[17,11,5],[25,8,4],[29,2,3],[29,-5,2],[32,-8,2],[35,-7,1],[35,-4,1]],
  [[8,9,6],[13,19,5],[21,25,4],[28,24,3],[32,19,2],[30,16,1],[28,16,1]],
  [[-8,7,6],[-16,12,5],[-24,13,5],[-31,10,4],[-33,5,3],[-33,1,2],[-30,1,1]],
  [[-1,8,7],[1,17,6],[-1,24,5],[0,29,4],[5,30,3],[9,29,2],[9,26,1]],
  [[8,6,7],[16,12,6],[22,15,5],[29,13,4],[33,8,3],[33,3,2],[35,1,1]],
];

function armFrame(angle) {
  const art = grid(77, 71);
  function dab(x, y, r, ink) {
    for (let j = -r; j <= r; j++) {
      const row = art[y + j + 35];
      if (!row) continue;
      const w = Math.floor(Math.sqrt((r + 0.12) ** 2 - j * j));
      row.fill(ink, Math.max(0, x + 38 - w), Math.min(77, x + 39 + w));
    }
  }
  arms.forEach((arm, n) => {
    const points = arm.map(([x, y, r], i) => {
      const reach = i / (arm.length - 1);
      const a = angle + n * 1.7 + reach * 2;
      return [x + Math.round(2 * reach * Math.cos(a)), y + Math.round(3 * reach * Math.sin(a)), r];
    });
    const spine = [];
    for (let i = 1; i < points.length; i++) {
      const [x, y, r] = points[i - 1];
      const [ex, ey, er] = points[i];
      const steps = Math.max(1, Math.abs(ex - x), Math.abs(ey - y));
      for (let s = i === 1 ? 0 : 1; s <= steps; s++) {
        const f = s / steps;
        spine.push([Math.round(x + (ex - x) * f), Math.round(y + (ey - y) * f), Math.round(r + (er - r) * f)]);
      }
    }
    const front = n >= 4;
    for (const [x, y, r] of spine) dab(x, y, r, "K");
    for (const [x, y, r] of spine) dab(x, y, r - 1, front ? "V" : "D");
    for (const [x, y, r] of spine) {
      if (r > 1) dab(x, y - 1, Math.max(0, r - 3), front ? "M" : "V");
    }
    for (let i = 4; i < spine.length - 2; i += 6) {
      const [x, y, r] = spine[i];
      if (r < 2) continue;
      dab(x, y + Math.floor(r / 2), r >= 4 ? 1 : 0, front ? "P" : "M");
      if (r >= 4) dab(x + 1, y + Math.floor(r / 2), 0, front ? "H" : "L");
    }
  });
  return seal(art);
}

const armFrames = Array.from({ length: 10 }, (_, i) => armFrame(i * Math.PI / 5));

function makeMantle() {
  const art = grid(53, 50);
  function facet(ink, points) {
    for (let row = 0; row < art.length; row++) {
      const y = row - 35 + 0.5;
      const cuts = [];
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [ax, ay] = points[j], [bx, by] = points[i];
        if ((ay > y) !== (by > y)) cuts.push(ax + (y - ay) * (bx - ax) / (by - ay));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i < cuts.length; i += 2) {
        art[row].fill(ink, 25 + Math.ceil(cuts[i] - 0.5), 25 + Math.ceil(cuts[i + 1] - 0.5));
      }
    }
  }
  facet("K", [[-20,-35],[-12,-35],[-6,-33],[2,-30],[9,-27],[15,-22],[20,-15],[22,-11],[25,-9],[27,-5],[26,-1],[23,2],[21,6],[17,9],[10,11],[6,14],[-4,14],[-12,11],[-18,7],[-22,2],[-24,-4],[-25,-10],[-23,-17],[-19,-23],[-15,-27],[-16,-30],[-21,-33]]);
  facet("A", [[-18,-34],[-12,-34],[-4,-31],[4,-28],[11,-24],[17,-18],[21,-11],[24,-8],[25,-5],[24,-1],[21,2],[19,6],[13,9],[8,10],[5,12],[-4,12],[-11,10],[-17,6],[-21,1],[-23,-5],[-23,-11],[-21,-17],[-17,-23],[-13,-27],[-15,-31]]);
  facet("V", [[-18,-34],[-12,-34],[-4,-31],[4,-28],[11,-24],[17,-18],[21,-11],[24,-8],[25,-4],[23,-1],[21,2],[17,6],[9,8],[2,9],[-6,7],[-12,4],[-17,0],[-20,-6],[-21,-12],[-19,-18],[-13,-26],[-13,-29]]);
  facet("M", [[-17,-33],[-11,-33],[-4,-30],[4,-27],[10,-24],[15,-18],[12,-15],[6,-16],[0,-18],[-6,-18],[-12,-15],[-17,-10],[-20,-8],[-21,-13],[-18,-20],[-13,-26],[-13,-29]]);
  facet("L", [[-16,-33],[-11,-33],[-4,-30],[1,-28],[-1,-26],[-7,-26],[-13,-22],[-18,-16],[-20,-14],[-17,-21],[-12,-26],[-12,-29]]);
  facet("H", [[-14,-33],[-11,-33],[-6,-31],[-4,-30],[-8,-30]]);
  facet("D", [[-21,-6],[-17,-10],[-14,-11],[-16,-7],[-15,-4],[-11,-2],[-13,0],[-17,-1],[-19,-3]]);
  facet("D", [[-12,2],[-7,4],[-1,4],[5,3],[4,6],[8,8],[1,9],[-7,7]]);
  facet("M", [[1,-14],[7,-15],[12,-13],[17,-12],[21,-13],[24,-9],[20,-8],[13,-9],[7,-11],[2,-11]]);
  facet("L", [[17,-14],[20,-13],[22,-11],[22,-10],[18,-11]]);
  return seal(art);
}

const mantle = makeMantle();
const pearls = mask(".......HH", "......HLLH...LL", "..HH...LL....LL", ".HLLH", "..LL");
const bigEye = mask(
  "..KKKKKK", ".KIIIIIGGK", "KIIWWWIGGGK", "KIIIIGEEEGK", "KIIIGGEWEGK",
  "KIGGGGEEEGK", ".KGGGGEEGK", "..KGGGGGK", "...KKKKK",
);
const farEye = mask(".KKKK", "KIIIGK", "KIGEEGK", "KIGWEGK", ".KGEEGK", "..KGGK", "...KK");
const closedEyes = mask(".KKKKKK...........KKK", "KIIIIGGKK.......KIGGK", "..KKKKKK.........KKK");
const brows = mask("KKKKK", "KLMVVKK", ".KKLMMVKK.........KKKK", "...KKLLMVKK.....KMLLLK", "......KKLMVK...KLMVKK", "........KKKK...KKKK");
const beak = mask("KK.....KK", ".KKKKKKK", "..KCCPK", "...KPPK", "....KK");
const firmBeak = mask("KK.....KK", ".KK...KK", "...KKKK");

export function drawBoss(ctx, x, y, t, flash = false) {
  center(ctx, x, y);
  const p = flash ? bossFlash : boss;
  const frame = ((Math.floor(t * 7) % armFrames.length) + armFrames.length) % armFrames.length;
  const breath = wave(t, 2.5);
  stamp(ctx, armFrames[frame], p, -38, -35);
  stamp(ctx, mantle, p, -25, -35 + breath);
  stamp(ctx, pearls, p, -15, -20 + breath);
  if (t % 4.1 > 3.88) {
    stamp(ctx, closedEyes, p, 3, -5 + breath);
  } else {
    stamp(ctx, farEye, p, 18, -9 + breath);
    stamp(ctx, bigEye, p, 2, -9 + breath);
  }
  stamp(ctx, brows, p, 2, -15 + breath + (flash ? 1 : 0));
  stamp(ctx, breath < 0 || flash ? beak : firmBeak, p, 9, 2 + breath);
  ctx.restore();
}

const seed = { K: "#543a35", M: "#d89742", H: "#ffda77", W: "#fff4be" };
const seedSide = mask(".KKKK", "KWHHHKK", "KMWWWHHKK", "KMMHHMKK", ".KKKKK");
const seedDiagonal = mask(".KKK", "KWHHK", "KMWHHK", ".KMWHK", "..KMWHK", "...KMHK", "....KKK", "......K");
const charged = { K: "#bf7739", M: "#ffb53b", H: "#ffe879", S: "#da9240", W: "#fffde2" };
const chargedSide = mask(
  "...KKKKK", ".KKHHHHHHKK", "KHWWWHHHHHHKK", "KHSWWWWWWWWHHK",
  "KMHSSMMMMMWWK", ".KMMHHHHHMKK", "..KKMMMMKK", "....KKKK",
);
const chargedDiagonal = mask(
  "..KKK", ".KWHHK", "KWWWHHK", "KHWWWHHK", ".KHSWWHHK", "..KHSWWHHK",
  "...KHSMWWHK", "....KHHMWHHK", ".....KMHHWHK", "......KMMWHK", ".......KKHHK", ".........KKK",
);

export function drawSeed(ctx, x, y, dx, dy, powered = false) {
  center(ctx, x, y);
  const ax = Math.abs(dx), ay = Math.abs(dy);
  const p = powered ? charged : seed;
  ctx.scale(dx < 0 ? -1 : 1, dy < 0 ? -1 : 1);
  if (ay <= ax * 0.4143 || ax <= ay * 0.4143) {
    if (ay > ax) ctx.transform(0, 1, 1, 0, 0, 0);
    stamp(ctx, powered ? chargedSide : seedSide, p, powered ? -7 : -4, powered ? -4 : -2);
  } else {
    stamp(ctx, powered ? chargedDiagonal : seedDiagonal, p, powered ? -6 : -3, powered ? -6 : -4);
  }
  ctx.restore();
}

const ink = { K: "#bc8cda", D: "#382b56", V: "#604480", M: "#9665b1", H: "#f5c6ea" };
const inkGlob = mask(
  ".....KKKK", "....KMHHMK", ".KKKVMHVVVK", "KDVVVVVVDDK", ".KDDVVVDDDK",
  "...KDVDDDVK", "...KDDDDVK", "....KKVVK", "......KK",
);
const love = { K: "#883d65", P: "#f27c99", L: "#ffb3bb", W: "#ffe8d6" };
const heart = mask(".KK.KK", "KWLPLPK", "KLPPPPK", ".KPPPK", "..KPK", "...K");
const kiss = mask(".PP.PP", "PWLPLLP", ".PKKKP", "..PPP");
const twinkle = mask(".L", "LWL", ".L");

export function drawInk(ctx, x, y, t) {
  center(ctx, x, y);
  if (wave(t, 7) < 0) ctx.scale(1, -1);
  stamp(ctx, inkGlob, ink, -5, -4);
  ctx.restore();
}

export function drawHeart(ctx, x, y, t) {
  center(ctx, x, y);
  stamp(ctx, heart, love, -3, -3 + (wave(t, 4) < 0 ? -1 : 0));
  ctx.restore();
}

export function drawKiss(ctx, x, y, t) {
  center(ctx, x, y);
  const shine = wave(t, 13);
  stamp(ctx, kiss, love, -3, -2);
  stamp(ctx, twinkle, love, shine < 0 ? -6 : 3, shine < 0 ? 1 : -4 - shine);
  ctx.restore();
}
