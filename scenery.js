const W = 480;
const H = 270;
const TAU = Math.PI * 2;
const round = Math.round;
const mod = (n, d) => ((n % d) + d) % d;

function box(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function marks(c, color, runs) {
  c.fillStyle = color;
  for (let i = 0; i < runs.length; i += 4) {
    c.fillRect(runs[i], runs[i + 1], runs[i + 2], runs[i + 3]);
  }
}

// Rasterize faces in horizontal cuts: slopes keep a stepped edge even at 1x.
function face(c, color, p, grain = 2) {
  let low = p[1], high = low;
  for (let i = 3; i < p.length; i += 2) {
    low = Math.min(low, p[i]);
    high = Math.max(high, p[i]);
  }
  c.fillStyle = color;
  const crossings = [];
  for (let y = low; y < high; y += grain) {
    const h = Math.min(grain, high - y);
    const scan = y + h / 2;
    crossings.length = 0;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const a = p[j + 1], b = p[i + 1];
      if ((a > scan) !== (b > scan)) {
        crossings.push(round(p[j] + (p[i] - p[j]) * (scan - a) / (b - a)));
      }
    }
    crossings.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      c.fillRect(crossings[i], y, crossings[i + 1] - crossings[i], h);
    }
  }
}

function ridge(c, color, width, contour, bottom = H) {
  face(c, color, [...contour, width, bottom, 0, bottom]);
}

function oval(c, color, x, y, rx, ry) {
  c.fillStyle = color;
  for (let row = -ry; row <= ry; row++) {
    const half = round(rx * Math.sqrt(1 - (row / (ry + 0.3)) ** 2));
    c.fillRect(x - half, y + row, half * 2 + 1, 1);
  }
}

function stroke(c, color, size, path) {
  c.fillStyle = color;
  const offset = Math.floor(size / 2);
  for (let i = 2; i < path.length; i += 2) {
    const x = path[i - 2], y = path[i - 1];
    const dx = path[i] - x, dy = path[i + 1] - y;
    const length = Math.max(1, Math.abs(dx), Math.abs(dy));
    for (let j = 0; j <= length; j++) {
      c.fillRect(x + round(dx * j / length) - offset, y + round(dy * j / length) - offset, size, size);
    }
  }
}

function image(width, height, paint) {
  const canvas = typeof OffscreenCanvas === "function"
    ? new OffscreenCanvas(width, height)
    : Object.assign(document.createElement("canvas"), { width, height });
  const c = canvas.getContext("2d");
  c.imageSmoothingEnabled = false;
  paint(c);
  return canvas;
}

function strip(width, top, paint) {
  return image(width, H - top, c => {
    c.translate(0, -top);
    paint(c);
  });
}

function tile(c, art, offset, y) {
  const x = mod(Math.floor(offset), art.width);
  if (x) c.drawImage(art, x - art.width, y);
  if (x < W) c.drawImage(art, x, y);
}

function beginScene(c) {
  c.save();
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
  c.imageSmoothingEnabled = false;
}

const skyColors = [
  "#493451", "#583954", "#683e59", "#79445e", "#8d4b64",
  "#a15269", "#b65c6e", "#cb676f", "#dc7572", "#e98676",
  "#f1987b", "#f7ab83", "#fbbe8c", "#ffd199", "#ffdaa3",
];

function duskSky(c) {
  for (let y = 0; y < 169; y += 3) {
    let start = 0, last = -1;
    for (let x = 0; x <= W; x += 4) {
      const dx = (x - 324) / 252;
      const warm = Math.max(0, 1 - dx * dx) ** 2;
      const light = (3.4 + 2.9 * Math.max(0, 1 - Math.abs(y - 102) / 102)) * warm;
      const value = Math.min(skyColors.length - 1, Math.floor(y / 19 + light));
      if (value !== last || x === W) {
        if (x > start) box(c, skyColors[last], start, y, x - start, Math.min(3, 169 - y));
        last = value;
        start = x;
      }
    }
  }
}

function cloud(c, x, y, width, height, shadow, lit, edge, mirrored = false) {
  c.save();
  c.translate(x, y);
  c.scale(mirrored ? -1 : 1, 1);
  const points = a => a.map((n, i) => round(n * (i % 2 ? height : width) / 100));
  face(c, shadow, points([0,72, 12,67, 16,50, 26,50, 31,32, 40,32, 45,7, 57,7,
    62,27, 73,27, 78,48, 86,48, 89,65, 100,70, 88,78, 64,78, 58,91, 23,91, 17,80, 0,80]), 1);
  face(c, lit, points([0,77, 29,72, 37,61, 58,61, 65,51, 79,51, 83,64, 69,65,
    63,75, 43,75, 38,86, 11,86, 21,80, 0,80]), 1);
  box(c, edge, round(width * .32), round(height * .85), Math.max(4, round(width * .24)), 1);
  box(c, lit, round(width * .66), height, round(width * .2), 1);
  c.restore();
}

function eveningSun(c) {
  const tones = ["#fff0ad", "#ffe29b", "#ffd68d", "#ffca84", "#ffbc80"];
  for (let dy = -30; dy <= 30; dy++) {
    if (dy === 7 || (dy >= 14 && dy <= 15) || (dy >= 21 && dy <= 23) || (dy >= 27 && dy <= 28)) continue;
    const span = round(31 * Math.sqrt(1 - (dy / 30.3) ** 2));
    const color = tones[dy < -10 ? 0 : dy < 6 ? 1 : dy < 15 ? 2 : dy < 24 ? 3 : 4];
    box(c, color, 323 - span, 88 + dy, 2 * span + 1, 1);
  }
}

function islands(c) {
  ridge(c, "#b97580", W, [0,151, 34,151, 62,146, 80,146, 107,139, 125,139, 145,146,
    172,147, 202,139, 220,139, 239,130, 252,130, 265,117, 272,117, 282,125, 294,127,
    307,137, 319,138, 331,144, 350,144, 368,136, 382,136, 395,141, 411,141,
    433,131, 446,129, 457,122, 467,122, 480,128], 169);
  face(c, "#d08b88", [238,134, 263,118, 271,117, 266,123, 262,123, 251,133, 248,132], 1);
  ridge(c, "#9a657a", W, [0,145, 21,145, 37,141, 51,142, 65,150, 88,152, 108,155,
    144,155, 163,149, 183,148, 193,151, 208,152, 232,143, 242,143, 250,138, 255,140,
    272,151, 285,151, 303,157, 332,157, 348,152, 355,152, 367,145, 382,147,
    398,155, 419,155, 431,146, 440,143, 451,130, 459,129, 470,118, 480,117], 169);
  face(c, "#ab7180", [432,147, 449,131, 457,130, 469,119, 474,119, 462,135, 451,138, 444,146], 1);
  face(c, "#94697e", [272,167, 277,163, 278,157, 282,156, 282,161, 286,162, 288,167], 1);
  box(c, "#bd8588", 278,157,2,4);
  ridge(c, "#795671", W, [0,155, 17,155, 32,151, 47,151, 66,157, 83,157, 102,162,
    137,162, 151,159, 169,159, 185,163, 205,163, 215,160, 224,160, 231,154, 236,152,
    244,152, 249,156, 258,157, 265,163, 280,163, 287,167, 342,167, 352,163,
    360,163, 367,158, 384,158, 396,164, 430,164, 449,152, 461,151, 472,143, 480,143], 169);
  marks(c, "#906078", [222,160,8,1, 233,155,7,1, 249,159,7,1, 267,164,6,1, 349,165,10,1]);
}

const waterBands = [
  [169,"#a3737e","#c18482","#dd9481"], [174,"#986c7b","#b67a7d","#cf8c7d"],
  [181,"#8c657a","#a46e7a","#be7e79"], [191,"#805e77","#956879","#ad7478"],
  [205,"#735873","#865f74","#a16e74"], [222,"#65516d","#795a70","#926671"],
  [242,"#594b68","#6d546a","#845f6b"], [258,"#4c435e","#634d63","#795868"],
];

function eveningSea(c) {
  for (let i = 0; i < waterBands.length; i++) {
    const [y, base, penumbra, inner] = waterBands[i];
    const next = waterBands[i + 1]?.[0] ?? H;
    box(c, base, 0, y, W, next - y);
    for (let row = y; row < next; row += 3) {
      const wave = round(11 * Math.sin(row * .77) + 6 * Math.sin(row * .29));
      const center = 323 - round((row - 169) * .12);
      const span = 75 + round((row - 169) * .32);
      const h = Math.min(3, next - row);
      box(c, penumbra, center - span + wave, row, span * 2 - wave, h);
      box(c, inner, center - round(span * .54) - wave, row, span - wave, h);
    }
  }
  marks(c, "#a87582", [8,173,39,1, 74,177,23,1, 141,174,31,1, 203,179,29,1, 209,186,14,1]);
  marks(c, "#9a6e80", [23,185,23,1, 55,185,10,1, 90,192,46,1, 181,190,21,1, 194,198,23,1]);
  marks(c, "#755a76", [0,213,34,2, 44,214,11,1, 135,203,28,1, 161,204,7,1, 213,219,16,1]);
  marks(c, "#654f6d", [11,232,42,2, 60,233,14,1, 117,245,48,2, 174,246,13,1, 193,234,28,2]);
  marks(c, "#584962", [0,255,24,2, 38,264,49,2, 91,266,16,1, 179,258,37,2, 224,259,9,1]);
  // The bluff steps towards the viewer; each submerged foot breaks its own little wash.
  marks(c, "#986e7a", [354,180,21,1, 362,182,14,2, 357,195,26,2, 365,198,16,2,
    351,202,9,1, 362,205,20,2, 374,212,16,2]);
  marks(c, "#755a70", [366,216,25,2, 372,220,23,2, 381,227,29,2, 388,231,23,2,
    396,237,30,2, 408,241,26,3, 417,248,32,2, 429,254,31,2, 443,260,28,2]);
  face(c, "#645068", [364,221, 367,218, 371,217, 375,220, 378,220, 380,223, 363,223], 1);
  face(c, "#af807f", [364,221, 368,218, 371,218, 370,220], 1);
  face(c, "#624c62", [394,244, 397,240, 403,239, 407,241, 411,245, 393,245], 1);
  face(c, "#a17c80", [395,243, 397,240, 402,240, 400,242], 1);
  marks(c, "#c09590", [359,223,10,1, 374,223,6,1, 378,228,8,1, 390,245,10,1, 405,246,9,1]);
}

function headland(c) {
  const outer = [353,160, 362,155, 376,153, 383,151, 429,151, 438,149, 462,148, 480,145,
    480,270, 467,270, 461,261, 449,258, 446,251, 435,250, 430,245, 417,244, 417,239,
    405,236, 404,231, 394,230, 394,225, 385,224, 385,219, 379,215, 381,208, 374,207,
    374,203, 367,201, 367,196, 373,193, 373,188, 369,186, 369,181, 364,180, 364,174,
    359,173, 359,169, 353,168];
  face(c, "#573f56", outer, 1);
  face(c, "#a86365", [355,160, 377,154, 426,153, 480,147, 480,255, 452,250, 445,245,
    427,241, 422,235, 410,233, 407,226, 393,224, 390,218, 382,214, 385,207,
    374,204, 370,198, 379,194, 377,187, 371,184, 369,176, 359,171], 1);
  face(c, "#cd8168", [356,161, 423,154, 480,151, 480,170, 459,170, 451,176, 425,174,
    414,180, 390,180, 382,185, 373,183, 368,174, 359,171], 1);
  face(c, "#edaa78", [356,161, 421,155, 449,156, 435,164, 414,165, 407,173,
    384,174, 375,179, 371,176, 371,169, 358,168], 1);
  face(c, "#d4896d", [375,188, 391,182, 414,182, 426,176, 445,177, 437,184,
    423,189, 395,190, 389,194, 373,196], 1);
  face(c, "#e29c74", [370,197, 392,191, 414,191, 407,196, 391,198, 384,202, 371,201], 1);
  face(c, "#8c5663", [386,204, 406,199, 422,188, 445,184, 450,177, 480,172, 480,201,
    461,206, 447,203, 430,210, 412,207, 393,215, 382,214], 1);
  face(c, "#c77d66", [388,217, 410,208, 427,210, 448,203, 462,206, 443,211, 437,218,
    419,218, 411,224, 394,222], 1);
  face(c, "#895765", [404,226, 418,221, 437,221, 446,214, 480,208, 480,245, 457,241,
    447,234, 436,234, 426,226, 414,232], 1);
  face(c, "#b07068", [420,235, 431,228, 443,230, 454,224, 471,224, 480,219, 480,231,
    455,234, 448,240, 432,240], 1);
  face(c, "#754f60", [449,245, 463,241, 471,235, 480,234, 480,264, 466,259, 461,250], 1);
  marks(c, "#f5bd84", [361,166,10,1, 379,167,8,2, 390,166,14,1, 405,163,8,1,
    374,197,10,1, 391,193,7,1, 404,211,8,1]);
  marks(c, "#995d60", [378,178,6,2, 387,176,13,1, 416,173,8,1, 452,167,8,2,
    426,185,7,1, 396,201,9,2, 434,215,8,1, 459,220,14,2, 445,237,6,2]);
  marks(c, "#704c5b", [372,186,10,2, 382,184,9,1, 411,196,8,2, 419,194,5,2,
    449,194,12,2, 459,192,6,2, 392,215,6,1, 415,225,8,2, 451,242,12,2]);
  face(c, "#58544d", [352,159, 360,156, 364,154, 376,154, 382,151, 430,151, 441,149,
    461,148, 480,144, 480,156, 466,156, 463,161, 455,159, 446,162, 430,160,
    422,164, 417,164, 416,161, 399,163, 393,167, 386,167, 386,164, 378,165,
    374,171, 370,171, 369,166, 358,167, 358,163, 352,163], 1);
  face(c, "#77885c", [352,159, 361,156, 365,154, 377,154, 383,151, 430,151, 441,149,
    461,148, 480,144, 480,153, 466,153, 461,157, 448,156, 440,159, 430,157,
    416,160, 399,159, 391,164, 386,163, 377,163, 373,167, 371,164, 359,164, 359,162, 352,162], 1);
  face(c, "#a8ac69", [353,159, 365,155, 378,154, 383,151, 430,151, 441,149, 464,147,
    480,145, 480,149, 458,152, 443,152, 435,154, 410,154, 402,157, 382,157,
    376,159, 364,159, 360,161, 353,161], 1);
  marks(c, "#e2cf82", [357,158,6,1, 365,155,11,1, 382,152,12,1, 399,151,21,1,
    427,152,6,1, 439,150,10,1, 456,148,8,1, 389,158,4,1]);
  marks(c, "#70865b", [372,151,2,4, 370,151,2,2, 377,150,1,4, 385,149,2,3,
    436,147,2,4, 439,145,1,4, 447,146,2,4]);
  face(c, "#576b58", [453,150, 446,140, 452,142, 459,147, 455,134, 459,137, 465,145,
    468,130, 471,126, 470,141, 475,135, 480,132, 480,148, 467,151], 1);
  face(c, "#93a066", [453,149, 446,140, 452,143, 461,149, 456,135, 459,139, 465,147,
    470,132, 470,139, 467,148, 478,136, 475,144, 470,150], 1);
  stroke(c, "#777d56", 2, [469,146, 474,136, 476,123, 480,117]);
  marks(c, "#c3ae70", [474,130,3,2, 478,123,2,3, 475,121,3,2, 479,116,1,3]);
}

const glints = [
  [170,-21,1, 10,3,22,4,8], [172,-29,1, 6,4,25,3,15],
  [175,-16,1, 12,4,12,2,7], [178,-33,1, 7,7,19,4,13],
  [182,-25,2, 17,6,14,3,5], [187,-35,1, 8,5,24,7,10],
  [193,-28,2, 11,4,22,6,6], [201,-40,2, 6,8,23,7,14],
  [210,-35,2, 16,6,18,8,8], [218,-49,2, 8,8,25,6,15],
  [229,-40,2, 19,7,14,11,14], [241,-58,2, 12,9,27,9,15],
  [254,-54,3, 20,9,19,10,8], [266,-47,2, 9,8,29,14,12],
];

const gold = ["#ffe4a0","#ffdc97","#ffd090","#f9be86","#efad80","#da997d","#c4887b"];
let coastArt;

export function drawShore(ctx, t) {
  if (!coastArt) {
    coastArt = {
      sky: image(W, H, c => {
        duskSky(c);
        cloud(c, -16, 20, 98, 11, "#62405b", "#704761", "#805067");
        cloud(c, 218, 48, 66, 12, "#ae6778", "#d27b7c", "#ed9482");
        cloud(c, 472, 31, 99, 19, "#a16579", "#c47780", "#e18b85", true);
        eveningSun(c);
        cloud(c, 344, 98, 67, 9, "#df8d82", "#f0a285", "#ffc28e");
        marks(c, "#eda087", [246,92,18,1, 268,91,9,1, 361,81,18,1, 382,80,7,1]);
        islands(c);
        eveningSea(c);
      }),
      bluff: image(W - 348, H - 115, c => { c.translate(-348, -115); headland(c); }),
    };
  }
  beginScene(ctx);
  ctx.drawImage(coastArt.sky, 0, 0);
  const tick = Math.floor(t * 7) / 7;
  for (let i = 0; i < glints.length; i++) {
    const row = glints[i];
    const swell = round(Math.sin(tick * 1.24 + i * 1.71) * (1.3 + i * .29));
    let x = 323 - round(i * .83) + row[1] + swell;
    for (let j = 3; j < row.length; j++) {
      const length = row[j] + round(1.7 * Math.sin(tick * 1.4 + j * 2.4 + i));
      if (j % 2) box(ctx, gold[Math.min(6, Math.floor(i / 2.3) + (j === 5 ? 0 : 1))], x, row[0], length, row[2]);
      x += length;
    }
  }
  ctx.drawImage(coastArt.bluff, 348, 115);
  ctx.restore();
}

const reefPalettes = [
  {
    water: ["#56c3b4","#44b4ae","#38a7a7","#319b9f","#2b8f9b","#278598","#247b93",
      "#23728f","#226789","#215e82","#20547a","#204b70","#204266","#203b5e"],
    distant: "#275e7b", distantLight: "#2e6d83", distantDark: "#255674",
    bank: "#23546e", bankLight: "#2b6b7b", bankDark: "#214b69", garden: "#2e6a76",
    bed: "#224a63", bedRim: "#3d727a", silt: "#568885",
    stone: ["#233d58","#30566a","#42737b","#63948d"],
    weed: ["#214e61","#286c71","#37867b","#62a88a"],
    antler: ["#88536c","#cd716f","#f49378","#ffd191"],
    plate: ["#634d76","#935e88","#c1809e","#efadb0"],
    sponge: ["#825c66","#bc8269","#e7ae7d","#ffda9a"],
    bubble: ["#59a6aa","#8ecac1"],
  },
  {
    water: ["#4faeac","#439fa4","#398f9d","#328298","#2d7792","#2b6c8c","#296385",
      "#285a81","#28517b","#274873","#273f6d","#263766","#252f5c","#232953"],
    distant: "#2e4b71", distantLight: "#365a7a", distantDark: "#2b426a",
    bank: "#323f67", bankLight: "#405678", bankDark: "#2c375e", garden: "#3b5674",
    bed: "#2d3556", bedRim: "#485a74", silt: "#626e85",
    stone: ["#2b2c4c","#3c4566","#525d7b","#707e91"],
    weed: ["#303b5d","#3b596d","#497877","#70a091"],
    antler: ["#804965","#bc6074","#e7888a","#ffc49a"],
    plate: ["#594571","#805b91","#ac80ae","#dfadcc"],
    sponge: ["#71516a","#a36e79","#d19a8d","#f0c4a4"],
    bubble: ["#6396a7","#9bbac6"],
  },
];

const depths = [0,5,13,25,41,59,80,103,127,151,178,202,227,251,H];
const FAR = 672, MID = 620, BED = 752, LIGHT = 584;
const FAR_TOP = 143, MID_TOP = 167, BED_TOP = 194;

function shaft(c, x, w, lean, h, strength) {
  for (let edge = 0; edge < 2; edge++) {
    const width = edge ? round(w * .50) : w;
    const origin = x + (edge ? round(w * .13) : 0);
    for (let y = 0; y < h; y += 12) {
      const end = Math.min(h, y + 12);
      const u = y / h, v = end / h;
      const a = origin + round(lean * u), b = origin + round(lean * v);
      const opacity = strength * (1 - (u + v) / 2) ** 1.25 * (edge ? .58 : 1);
      face(c, `rgba(185,255,220,${opacity})`, [a,y, a+width+round(u*8),y,
        b+width+round(v*8),end, b,end], 3);
    }
  }
}

function beams(c) {
  shaft(c, 74, 29, -70, 156, .10);
  shaft(c, 113, 9, -64, 129, .12);
  shaft(c, 240, 53, -88, 194, .115);
  shaft(c, 308, 11, -66, 144, .10);
  shaft(c, 408, 18, -47, 126, .07);
  shaft(c, 510, 41, -80, 179, .105);
  marks(c, "rgba(201,255,225,.22)", [24,1,25,2, 55,2,9,1, 76,4,18,1, 92,2,35,2, 145,5,17,1,
    217,1,21,1, 245,3,46,2, 295,5,11,1, 306,2,21,1, 379,5,18,1, 405,3,21,1, 464,1,12,1,
    495,3,39,2, 545,2,19,1]);
  marks(c, "rgba(149,237,213,.16)", [5,8,13,1, 65,9,16,1, 106,7,21,1, 184,3,22,1, 223,7,10,1,
    262,8,16,1, 332,4,12,1, 365,8,14,1, 447,6,22,1, 520,9,18,1, 560,6,11,1]);
  face(c, "rgba(174,245,211,.16)", [49,13, 69,12, 79,8, 92,7, 103,8, 118,7,
    108,10, 81,10, 71,14, 53,15], 1);
  face(c, "rgba(174,245,211,.13)", [220,10, 237,9, 250,5, 270,5, 254,7, 243,11,
    226,12, 214,15], 1);
  face(c, "rgba(174,245,211,.13)", [459,14, 476,14, 492,8, 511,7, 523,9,
    545,7, 534,10, 505,10, 496,9, 478,16, 462,16], 1);
}

function remoteReef(c, p) {
  // A cut-through sea arch: the water and light shafts show through the opening.
  face(c, p.distant, [56,225, 69,204, 74,179, 82,176, 88,162, 102,161, 110,154, 137,154,
    146,160, 154,161, 164,180, 168,198, 181,217, 148,221, 144,193, 141,182, 132,174,
    118,173, 109,177, 103,187, 99,207, 94,220], 2);
  face(c, p.distantLight, [74,179, 84,174, 90,162, 103,162, 110,155, 134,155, 125,159,
    112,160, 105,167, 93,168, 87,177], 2);
  face(c, p.distantDark, [133,173, 147,169, 156,175, 164,192, 168,209, 147,212, 145,190], 2);
  ridge(c, p.distant, FAR, [0,207, 28,206, 47,211, 69,209, 83,202, 92,200, 104,213, 133,216,
    154,208, 180,204, 193,195, 205,194, 215,182, 224,181, 228,189, 238,191, 246,203,
    270,205, 288,215, 312,218, 340,213, 357,205, 370,204, 382,191, 399,190, 412,174,
    423,174, 425,160, 437,156, 442,148, 452,149, 457,168, 470,174, 483,192, 491,193,
    503,184, 516,184, 531,201, 549,204, 564,213, 600,212, 622,203, 638,202, 652,207, FAR,207]);
  face(c, p.distantLight, [387,191, 411,174, 422,174, 427,161, 436,158, 443,149, 451,149,
    443,160, 436,164, 432,177, 416,179, 401,191], 2);
  face(c, p.distantDark, [451,149, 456,169, 470,176, 484,193, 494,197, 507,213,
    460,212, 452,190, 446,184, 449,172], 2);
  marks(c, p.distantLight, [196,195,8,2, 211,186,7,2, 508,186,9,2, 622,205,12,2]);
}

const coralTwigs = [
  [0,0, -1,-9, -5,-14, -5,-24, -8,-27, -8,-32],
  [-3,-11, -12,-15, -15,-19, -15,-24],
  [-14,-18, -21,-20, -23,-24, -23,-27],
  [-5,-18, 0,-22, 1,-29, 4,-33, 4,-37],
  [0,-5, 6,-10, 7,-16, 13,-20, 14,-28],
  [6,-13, 3,-17, 3,-20], [12,-20, 19,-21, 22,-26, 22,-30],
  [-6,-23, -12,-25, -13,-30], [14,-24, 18,-27, 18,-32],
];

function antler(c, x, y, scale, colors, flip = 1, detail = true) {
  const paths = coralTwigs.map(branch => branch.map((n, i) => i % 2 ? y + round(n * scale) : x + round(n * flip * scale)));
  for (const branch of paths) stroke(c, colors[0], Math.max(2, round(5 * scale)), branch);
  if (!detail) return;
  for (const branch of paths) stroke(c, colors[1], Math.max(1, round(3 * scale)), branch);
  for (let i = 0; i < paths.length; i++) {
    const b = paths[i], j = b.length - 2;
    stroke(c, colors[2], Math.max(1, round(2 * scale)), b.slice(-4));
    box(c, i % 3 === 1 ? colors[2] : colors[3], b[j] - 1, b[j+1] - 1, 2, 2);
  }
}

function boulder(c, x, y, w, h, colors, flip = 1) {
  const pts = arr => arr.map((v, i) => i % 2 ? y + round(v * h / 10) : x + flip * round(v * w / 10));
  face(c, colors[0], pts([-5,-1, -4,-6, -2,-9, 2,-10, 4,-7, 5,-2, 4,0, -3,0]), 1);
  face(c, colors[1], pts([-5,-2, -4,-6, -2,-9, 2,-10, 1,-5, 3,-3, 1,-1, -3,-1]), 1);
  face(c, colors[2], pts([-4,-6, -2,-9, 2,-10, 1,-6, -1,-5, -2,-3]), 1);
  box(c, colors[3], x - round(w * .12), y - h + 1, Math.max(2, round(w * .23)), 1);
}

function middleReef(c, p) {
  antler(c, 33,226,.82,[p.garden],1,false);
  antler(c, 194,227,.54,[p.bankLight],-1,false);
  antler(c, 337,227,.97,[p.garden],-1,false);
  antler(c, 521,227,.66,[p.bankLight],1,false);
  const bankStone = [p.bankDark,p.bank,p.bankLight,p.garden];
  boulder(c, 146,238,52,31,bankStone);
  boulder(c, 421,236,42,25,bankStone,-1);
  boulder(c, 454,239,62,18,bankStone);
  ridge(c, p.bank, MID, [0,229, 19,228, 27,222, 42,222, 51,219, 64,219, 75,227, 88,228,
    102,235, 130,234, 155,225, 175,224, 187,218, 202,218, 219,227, 244,229, 259,237,
    280,238, 295,232, 307,233, 322,225, 339,225, 347,216, 361,216, 374,222, 393,226,
    412,232, 434,229, 449,233, 473,233, 493,224, 513,224, 525,216, 538,216, 549,221,
    566,222, 581,231, 600,231, MID,229]);
  face(c, p.bankLight, [10,231, 28,223, 44,223, 53,220, 64,220, 55,224, 36,226, 29,230], 1);
  face(c, p.bankLight, [308,235, 322,226, 339,226, 347,217, 359,217, 350,221, 344,229, 325,230], 1);
  face(c, p.bankDark, [143,233, 164,228, 185,227, 195,222, 207,222, 199,234, 182,238, 171,244, 148,244], 2);
  face(c, p.bankDark, [498,233, 517,225, 535,222, 553,224, 538,231, 520,232, 509,240], 2);
}

function tube(c, x, y, h, w, lean, colors) {
  const mouth = x + lean, top = y - h;
  const r = Math.max(2, round(w / 2));
  face(c, colors[0], [x-r,y, mouth-r,top, mouth+r+1,top, x+r+1,y], 1);
  face(c, colors[1], [x-r,y-1, mouth-r,top, mouth+r-1,top, x+r-1,y-2], 1);
  face(c, colors[2], [x-r,y-4, mouth-r,top, mouth-1,top, x-1,y-7], 1);
  oval(c, colors[3], mouth, top, r + 1, 2);
  box(c, colors[0], mouth-r+1, top-1, r*2-1, 2);
  box(c, colors[2], mouth-r+1, top+2, r*2-1, 1);
  if (h > 13) {
    box(c, colors[0], x + round(lean*.53) + 1, y - round(h * .53), 2, 2);
    box(c, colors[2], x + round(lean*.53) + 1, y - round(h * .53) + 2, 2, 1);
  }
}

function sponges(c, x, y, colors) {
  tube(c,x-4,y-1,19,7,-4,colors);
  tube(c,x+3,y,25,8,3,colors);
  tube(c,x+9,y,13,6,5,colors);
  tube(c,x-1,y+1,11,6,-1,colors);
}

function plates(c, x, y, colors) {
  c.save();
  c.translate(x,y);
  face(c, colors[0], [-9,0, -7,-5, -14,-9, -15,-12, -9,-12, -4,-8, -3,-15, -7,-20,
    -4,-23, 1,-18, 2,-12, 9,-16, 14,-15, 11,-10, 4,-7, 5,-3, 11,0], 1);
  for (const [cx, cy, width] of [[-5,-23,14],[10,-17,19],[-11,-14,19],[-1,-8,20],[10,-3,15]]) {
    const l = cx - Math.floor(width / 2), r = l + width;
    face(c, colors[1], [l,cy+1, l+3,cy-2, cx,cy-2, cx+2,cy-3, r-4,cy-3, r,cy,
      r-1,cy+2, cx+2,cy+4, cx-3,cy+4, l+2,cy+3], 1);
    box(c, colors[2],l+2,cy,width-3,2);
    box(c, colors[3],l+4,cy-1,Math.max(3,round(width*.37)),1);
  }
  c.restore();
}

function seaFan(c, x, y, colors) {
  const ribs = [
    [0,0, -2,-8, -12,-13, -17,-19, -20,-21, -22,-26],
    [-2,-8, -8,-17, -10,-22, -15,-27, -16,-31],
    [-2,-8, -3,-17, -6,-24, -4,-29, -7,-35],
    [-1,-6, 3,-14, 2,-20, 5,-25, 4,-31, 7,-36],
    [2,-12, 9,-17, 11,-24, 15,-29, 15,-33],
    [8,-17, 16,-19, 19,-25, 23,-28, 23,-31],
  ];
  const mesh = [
    [-16,-18, -12,-18, -9,-20], [-19,-23, -15,-23, -12,-25],
    [-8,-16, -5,-17, -3,-20], [-10,-23, -7,-23, -5,-26],
    [-3,-17, 0,-16, 3,-18], [-5,-25, -1,-25, 3,-28],
    [3,-19, 7,-19, 11,-22], [5,-27, 9,-26, 13,-29],
    [11,-23, 15,-23, 19,-26],
  ];
  c.save();
  c.translate(x,y);
  for (const rib of ribs) stroke(c,colors[0],3,rib);
  for (const link of mesh) stroke(c,colors[1],1,link);
  for (const rib of ribs) {
    stroke(c,colors[1],2,rib);
    stroke(c,colors[2],1,rib.slice(-6));
  }
  face(c,colors[0],[-7,1, -3,-4, -2,-9, 1,-8, 2,-3, 7,1],1);
  c.restore();
}

function seafloor(c, p) {
  const outline = [0,254, 21,254, 38,249, 57,249, 72,244, 93,244, 106,249, 126,249,
    142,254, 166,255, 180,251, 196,251, 210,256, 243,257, 259,253, 283,253, 297,247,
    317,247, 330,250, 352,250, 370,254, 397,254, 411,259, 438,259, 450,256, 473,256,
    487,250, 508,250, 523,244, 541,244, 553,249, 574,249, 588,255, 613,256, 627,252,
    653,252, 669,257, 695,257, 710,253, 728,253, 741,254, BED,254];
  ridge(c,p.bedRim,BED,outline);
  ridge(c,p.bed,BED,outline.map((v,i) => i%2 ? v+3 : v));
  for (const [x,y,w] of [[2,258,16],[42,251,12],[113,250,11],[151,258,14],[219,259,17],
    [267,255,11],[372,256,17],[421,261,13],[464,258,9],[556,251,12],[597,258,12],[690,259,9]]) {
    marks(c,p.silt,[x,y,w,1, x+w+3,y,3,1]);
    marks(c,p.bedRim,[x+6,y+5,5,1, x+14,y+4,3,1]);
  }
  for (const [x,y,w,h,f] of [[40,252,29,13,1],[69,250,43,19,-1],[94,248,23,9,1],
    [176,254,22,9,-1],[274,254,26,10,1],[306,251,48,21,1],[339,252,20,8,-1],
    [478,255,24,9,-1],[529,249,48,16,1],[557,250,25,10,1],[645,254,30,11,-1],[713,255,15,6,1]]) {
    boulder(c,x,y,w,h,p.stone,f);
  }
  antler(c,69,245,1.08,p.antler,-1);
  antler(c,544,246,.8,p.antler);
  plates(c,292,248,p.plate);
  plates(c,652,252,p.plate);
  seaFan(c,420,258,p.plate);
  sponges(c,104,250,p.sponge);
  sponges(c,488,253,p.sponge);
  for (const [x,y,w,h,f] of [[62,249,22,8,1],[83,250,13,5,-1],[101,253,12,5,1],
    [283,251,15,5,-1],[314,252,25,9,1],[416,259,13,5,-1],[496,256,12,5,1],
    [535,249,21,7,-1],[643,255,22,7,1]]) {
    boulder(c,x,y,w,h,p.stone,f);
  }
}

function ribbon(c, x, y, h, lean, phase, colors, bright) {
  const left = [], right = [], vein = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const center = x + round(u * lean + u * (4.1 * Math.sin(u * 7.7 + phase) + 2.8 * Math.sin(u * 3 + phase)));
    const width = i === 12 ? 0 : round(1.2 + 1.7 * Math.sin(Math.PI * u) + (i % 4 < 2 ? .9 : 0));
    const level = y - round(h * u);
    left.push(center-width,level);
    right.unshift(center+width+1,level);
    vein.push(center-width+1,level);
  }
  face(c, colors[bright ? 2 : 1], [...left,...right], 1);
  stroke(c, colors[bright ? 3 : 2], 1, vein.slice(6,22));
}

const FROND_W = 56, FROND_H = 54, FRAMES = 8;
const plants = [[14,253,0],[197,252,4],[365,253,2],[576,251,6],[699,256,3]];

function kelpSheet(p) {
  return image(FROND_W * FRAMES, FROND_H, c => {
    for (let i = 0; i < FRAMES; i++) {
      const phase = i * TAU / FRAMES, x = i * FROND_W + 27, y = 51;
      ribbon(c,x-4,y,25,-13,phase+.9,p.weed,false);
      ribbon(c,x+3,y,40,11,phase+1.6,p.weed,false);
      ribbon(c,x,y,49,-6,phase,p.weed,true);
      ribbon(c,x-2,y,30,4,phase+2.6,p.weed,true);
      face(c,p.weed[0],[x-8,y+1, x-5,y-3, x-1,y-2, x+5,y-5, x+7,y, x+5,y+2, x-5,y+2],1);
    }
  });
}

const reefArt = [];
function makeReef(p) {
  return {
    water: image(W,H,c => {
      for (let i=0; i<p.water.length; i++) box(c,p.water[i],0,depths[i],W,depths[i+1]-depths[i]);
    }),
    light: image(LIGHT,196,beams),
    far: strip(FAR,FAR_TOP,c => remoteReef(c,p)),
    middle: strip(MID,MID_TOP,c => middleReef(c,p)),
    bed: strip(BED,BED_TOP,c => seafloor(c,p)),
    fronds: kelpSheet(p),
  };
}

const vents = [[102,243,143,0],[188,244,86,13],[337,229,107,39],[489,248,159,34],[653,241,107,20]];

function bubbles(c,t,offset,p) {
  for (let i=0; i<vents.length; i++) {
    const [origin,base,rise,seed] = vents[i];
    const x = mod(origin + offset + 8,BED)-8;
    if (x < -6 || x > W+5) continue;
    for (let j=0; j<3; j++) {
      const up = mod(t*(7.6+i*.63) + seed + j*(rise*.31) + j*j*3, rise);
      if (up > rise-6) continue;
      const cx = x + round(2.4*Math.sin(up*.085+j) + 1.7*Math.sin(up*.17+i));
      const cy = base - Math.floor(up);
      if ((i+j)%3 === 0 && up > 14) {
        box(c,p.bubble[0],cx-1,cy-2,3,1);
        box(c,p.bubble[0],cx+2,cy-1,1,3);
        box(c,p.bubble[0],cx-1,cy+2,3,1);
        box(c,p.bubble[1],cx-2,cy-1,1,2);
        box(c,p.bubble[1],cx-1,cy-2,1,1);
      } else {
        box(c,p.bubble[0],cx,cy,2,2);
        box(c,p.bubble[1],cx,cy,1,1);
      }
    }
  }
}

export function drawReef(ctx, t, travel, boss) {
  const index = boss ? 1 : 0;
  const p = reefPalettes[index];
  const art = reefArt[index] ?? (reefArt[index] = makeReef(p));
  const drift = Math.floor(travel * .73);
  beginScene(ctx);
  ctx.drawImage(art.water,0,0);
  tile(ctx,art.light,travel*.058 + 3*Math.sin(t*.22),0);
  tile(ctx,art.far,travel*.16,FAR_TOP);
  tile(ctx,art.middle,travel*.36,MID_TOP);
  ctx.globalAlpha = .67;
  bubbles(ctx,t,drift,p);
  ctx.globalAlpha = 1;
  tile(ctx,art.bed,drift,BED_TOP);
  const beat = Math.floor(t*2.7);
  for (const [origin,base,seed] of plants) {
    const x = mod(origin+drift+FROND_W/2,BED)-FROND_W;
    if (x <= -FROND_W || x >= W) continue;
    const frame = mod(beat+seed,FRAMES);
    ctx.drawImage(art.fronds,frame*FROND_W,0,FROND_W,FROND_H,x,base-51,FROND_W,FROND_H);
  }
  ctx.restore();
}
