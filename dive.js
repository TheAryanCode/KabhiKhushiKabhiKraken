export const POWER_KILLS = 5;
export const MAX_HP = 3;

const W = 480, H = 270, START_X = 365, MID_Y = 135;
const SPEED = 116, ROUTE = SPEED * 17, FINISH_X = START_X - ROUTE;
const LEFT_ANCHOR = 218, RIGHT_ANCHOR = 326, MAX_TRAVEL = LEFT_ANCHOR - FINISH_X;
const SEED_SPEED = 342, SHOT_INTERVAL = 0.32, POWER_INTERVAL = 0.25, AIM_RANGE = 180;
const BOSS_HP = 36, DART = 3, PUFFER = 4, SHARK = 5;
const GLIDE = 0, WINDUP = 1, DASH = 2;
// [leftward distance, entrance height, species]; the final shark has over three seconds of open water.
const ROSTER = [
  [24, 97, 0], [182, 201, 1], [361, 47, SHARK],
  [556, 178, 2], [746, 66, DART], [947, 222, SHARK],
  [1130, 62, PUFFER], [1332, 183, 0], [1552, 49, SHARK]
];
const FANS = [[-0.48, 0, 0.48], [-0.66, -0.29, 0.29, 0.66]];
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));

export function createDive(scene, emit = () => {}) {
  const world = scene.physics.world;
  const fish = [], seeds = [], ink = [], events = [];
  let travel = 0, progress = 0, hp = MAX_HP, kills = 0, facing = -1;
  let headingX = -1, headingY = 0, aimX = -1, aimY = 0;
  let immunity = 0, reload = 0, powered = false, aimTarget = null;
  let nextFish = 0;
  let boss = null, outcome = null, destroyed = false;

  function place(actor, x, y) {
    const b = actor.body;
    b.position.set(x - b.halfWidth, y - b.halfHeight);
    b.updateCenter();
  }

  function circle(x, y, radius) {
    // Keep Arcade integration and overlaps, but let step() be the only clock.
    const body = scene.physics.add.body(x - radius, y - radius);
    world.remove(body);
    body.setCircle(radius).setAllowGravity(false).setAllowRotation(false);
    return { body, pos: body.center };
  }

  const hero = circle(START_X, MID_Y, 7);
  const screenX = a => a.pos.x + travel;
  const point = a => ({ x: screenX(a), y: a.pos.y });
  const hits = (a, b) => world.intersects(a.body, b.body);
  const outside = (a, pad) => screenX(a) < -pad || screenX(a) > W + pad ||
    a.pos.y < -pad || a.pos.y > H + pad;
  const signal = (type, a) => events.push([type, screenX(a), a.pos.y]);
  function remove(list, i) {
    list[i].body.destroy();
    list.splice(i, 1);
  }
  function clear(list) {
    while (list.length) list.pop().body.destroy();
  }

  function finish(type, actor) {
    if (outcome) return;
    outcome = type;
    signal(type, actor);
  }

  function hurt() {
    if (immunity > 0 || outcome) return;
    hp--;
    immunity = 2.5;
    signal('hurt', hero);
    if (hp === 0) finish('lose', hero);
  }

  function enterBoss() {
    clear(fish);
    clear(seeds);
    reload = 0;
    travel = MAX_TRAVEL;
    boss = circle(73 - travel, MID_Y, 23);
    Object.assign(boss, { hp: BOSS_HP, age: 0, flash: 0, volleyIn: 1.65, volley: 0 });
    signal('boss', boss);
  }

  function swim(dt, mx, my) {
    hero.body.setVelocity(mx * SPEED, my * SPEED);
    hero.body.update(dt);
    const x = clamp(hero.pos.x, boss ? 17 - travel : FINISH_X, W - 17 - (boss ? travel : 0));
    place(hero, x, clamp(hero.pos.y, 30, H - 24));
    if (boss) return;

    // Backtracking moves the scenery back, but cannot farm the distance record.
    const sx = screenX(hero);
    travel = clamp(travel + clamp(sx, LEFT_ANCHOR, RIGHT_ANCHOR) - sx, 0, MAX_TRAVEL);
    progress = Math.max(progress, clamp((START_X - x) / ROUTE, 0, 1));
    if (progress === 1) enterBoss();
  }

  function releaseFish() {
    while (nextFish < ROSTER.length && progress * ROUTE >= ROSTER[nextFish][0]) {
      const [, y, variant] = ROSTER[nextFish++];
      const f = circle(-10 - travel, y, variant === PUFFER || variant === SHARK ? 11 : 9);
      Object.assign(f, {
        variant, hp: variant === PUFFER ? 2 : 1, facing: 1, angle: 0,
        phase: GLIDE, timer: 0.4, beat: nextFish * 1.7
      });
      fish.push(f);
    }
  }

  function steerFish(f, dt) {
    const dx = hero.pos.x - f.pos.x, dy = hero.pos.y - f.pos.y;
    const distance = Math.hypot(dx, dy) || 1, ux = dx / distance, uy = dy / distance;
    const speed = 28 + 14 * progress + 3 * f.variant;
    let vx = ux * speed, vy = uy * speed, look = dx;
    if (f.variant === SHARK) {
      // Sharks close fast but turn in wide arcs, so a sidestep can carry the swimmer past them.
      const turn = Math.atan2(dy, dx) - f.angle;
      f.angle += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -1.65 * dt, 1.65 * dt);
      const cruise = 84 + 8 * progress;
      vx = Math.cos(f.angle) * cruise;
      vy = Math.sin(f.angle) * cruise;
      look = vx;
    } else if (f.variant === DART) {
      f.timer -= dt;
      if (f.timer <= 0) {
        if (f.phase === GLIDE && distance < 260 && screenX(f) > 4 && screenX(f) < W - 4) {
          f.phase = WINDUP; f.timer = 0.58; f.dartX = ux; f.dartY = uy;
        } else if (f.phase === WINDUP) {
          f.phase = DASH; f.timer = 0.43;
        } else if (f.phase === DASH) {
          f.phase = GLIDE; f.timer = 1.15;
        }
      }
      if (f.phase !== GLIDE) {
        // Back up and shiver facing the locked line; the ensuing dash cannot steer.
        const thrust = f.phase === WINDUP ? -17 : 122;
        const shake = f.phase === WINDUP ? 19 * Math.sin(f.timer * 38) : 0;
        vx = f.dartX * thrust - f.dartY * shake;
        vy = f.dartY * thrust + f.dartX * shake;
        look = f.dartX;
      }
    } else if (f.variant === PUFFER) {
      f.beat += 2.25 * dt;
      const weave = 27 * Math.sin(f.beat), drift = 15 + 5 * progress;
      vx = ux * drift - uy * weave;
      vy = uy * drift + ux * weave;
    }
    if (Math.abs(look) > 0.04) f.facing = Math.sign(look);
    f.body.setVelocity(vx, vy);
    f.body.update(dt);
  }

  function updateFish(dt) {
    releaseFish();
    for (let i = fish.length - 1; i >= 0; i--) {
      const f = fish[i];
      steerFish(f, dt);
      if (outside(f, 45)) remove(fish, i);
    }
  }

  function updateBoss(dt) {
    boss.age += dt;
    boss.flash = Math.max(0, boss.flash - dt);
    place(boss, boss.pos.x, MID_Y + 38 * Math.sin(boss.age * 0.52));
    boss.volleyIn -= dt;
    if (boss.volleyIn > 0) return;
    boss.volleyIn += 2.3;
    const bearing = Math.atan2(hero.pos.y - boss.pos.y, hero.pos.x - boss.pos.x);
    // The alternating fan leaves the middle lane clear; ink never homes after launch.
    for (const offset of FANS[boss.volley++ % FANS.length]) {
      const dx = Math.cos(bearing + offset), dy = Math.sin(bearing + offset);
      const blob = circle(boss.pos.x + 20 * dx, boss.pos.y + 20 * dy, 4);
      blob.body.setVelocity(59 * dx, 59 * dy);
      ink.push(blob);
    }
  }

  function aim() {
    let target = boss, best = Infinity;
    if (!target) {
      for (const f of fish) {
        if (outside(f, 0)) continue;
        const d = (f.pos.x - hero.pos.x) ** 2 + (f.pos.y - hero.pos.y) ** 2;
        if (d > AIM_RANGE ** 2) continue;
        // Prefer a fresh target over one already covered by seeds still flying toward it.
        let incoming = 0;
        for (const s of seeds) {
          if (s.target === f && (f.pos.x - s.pos.x) * s.dx + (f.pos.y - s.pos.y) * s.dy > 0) {
            incoming += s.powered ? 2 : 1;
          }
        }
        const score = d + (incoming >= f.hp ? AIM_RANGE ** 2 : 0);
        if (score < best) { best = score; target = f; }
      }
    }
    aimTarget = target;
    let dx = target ? target.pos.x - hero.pos.x : 0;
    let dy = target ? target.pos.y - hero.pos.y : 0;
    if (target && !boss) {
      const lead = Math.min(0.35, Math.hypot(dx, dy) / SEED_SPEED);
      dx += target.body.velocity.x * lead;
      dy += target.body.velocity.y * lead;
    }
    const len = Math.hypot(dx, dy);
    aimX = len > 0.001 ? dx / len : headingX;
    aimY = len > 0.001 ? dy / len : headingY;
  }

  function shoot() {
    const seed = circle(hero.pos.x + 10 * aimX, hero.pos.y + 10 * aimY, powered ? 4 : 3);
    seed.dx = aimX;
    seed.dy = aimY;
    seed.powered = powered;
    seed.target = aimTarget;
    seed.body.setVelocity(SEED_SPEED * aimX, SEED_SPEED * aimY);
    seeds.push(seed);
    reload = powered ? POWER_INTERVAL : SHOT_INTERVAL;
    signal('shot', seed);
  }

  function updateSeeds(dt) {
    for (let i = seeds.length - 1; i >= 0; i--) {
      const s = seeds[i];
      s.body.update(dt);
      const damage = s.powered ? 2 : 1;
      if (boss && hits(s, boss)) {
        signal('pop', s);
        remove(seeds, i);
        boss.hp = Math.max(0, boss.hp - damage);
        boss.flash = 0.14;
        if (!boss.hp) { finish('win', boss); return; }
      } else {
        const hit = fish.findIndex(f => hits(s, f));
        if (hit !== -1) {
          remove(seeds, i);
          fish[hit].hp -= damage;
          if (fish[hit].hp <= 0) {
            signal('pop', fish[hit]);
            remove(fish, hit);
            if (++kills === POWER_KILLS) {
              powered = true;
              reload = Math.min(reload, POWER_INTERVAL);
              signal('power', hero);
            }
          }
        } else if (outside(s, 12)) remove(seeds, i);
      }
    }
  }

  function tick(dt, mx, my, firing) {
    immunity = Math.max(0, immunity - dt);
    reload = Math.max(0, reload - dt);
    swim(dt, mx, my);
    if (boss) updateBoss(dt); else updateFish(dt);
    aim();
    if (firing && Math.abs(aimX) > 0.08) facing = Math.sign(aimX);
    else if (Math.abs(mx) > 0.05) facing = Math.sign(mx);
    if (firing && !reload) shoot();
    updateSeeds(dt);
    if (outcome) return;
    for (let i = fish.length - 1; i >= 0; i--) {
      if (hits(hero, fish[i])) { remove(fish, i); hurt(); }
    }
    for (let i = ink.length - 1; i >= 0; i--) {
      const b = ink[i];
      b.body.update(dt);
      if (hits(hero, b)) { remove(ink, i); hurt(); }
      else if (outside(b, 10)) remove(ink, i);
    }
    // Contact never separates or blocks the swimmer, including against walls.
    if (boss && hits(hero, boss)) hurt();
  }

  function snapshot() {
    return {
      player: { ...point(hero), facing, hurt: immunity > 0 },
      fish: fish.map(f => ({ ...point(f), facing: f.facing, variant: f.variant, telegraph: f.phase === WINDUP })),
      seeds: seeds.map(s => ({ ...point(s), dx: s.dx, dy: s.dy, powered: s.powered })),
      ink: ink.map(point),
      boss: boss && { ...point(boss), hp: boss.hp, maxHp: BOSS_HP, flash: boss.flash > 0 },
      progress, hp, aim: { x: aimX, y: aimY }, travel, kills, powered
    };
  }

  let lastView = snapshot();
  return {
    step(dt, input = {}) {
      if (outcome || destroyed) return lastView;
      const x = clamp(input.x || 0, -1, 1), y = clamp(input.y || 0, -1, 1);
      const length = Math.hypot(x, y);
      const scale = length > 0.04 ? 1 / Math.max(1, length) : 0;
      if (scale) { headingX = x / length; headingY = y / length; }
      let remaining = Number.isFinite(dt) ? clamp(dt, 0, 1) : 0;
      while (remaining > 0 && !outcome) {
        const slice = Math.min(1 / 60, remaining);
        tick(slice, x * scale, y * scale, input.fire);
        remaining -= slice;
      }
      if (!outcome) aim();
      lastView = snapshot();
      // Take the final view before feedback handlers can end or destroy this dive.
      for (const event of events.splice(0)) {
        if (destroyed) break;
        emit(...event);
      }
      return lastView;
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      clear(fish);
      clear(seeds);
      clear(ink);
      hero.body.destroy();
      if (boss) boss.body.destroy();
      events.length = 0;
    }
  };
}
