// Emberwild — FX runtime (codeart2d fx-runtime, ported to plain JS) +
// game-feel juice: trauma screen shake + hit-stop. Visual only: it never
// moves bodies, never stalls simulation logic (hit-stop only scales dt in
// the rAF loop in main.js, never inside stepGame, so shots.js stays pure).
export function createFX() {
  return {
    particles: [],
    trauma: 0,
    hitStop: 0,
    hitStopId: 0,
    flash: 0,
    flashColor: '#ffffff',
    time: 0,
  };
}

function addParticle(fx, p) {
  if (fx.particles.length > 220) fx.particles.shift();
  fx.particles.push(p);
}

/** Spawn a burst: 'slash' | 'sparks' | 'dust' | 'leaves' | 'heal' | 'burst'. */
export function fxBurst(fx, type, x, y, dir) {
  const n = type === 'burst' ? 26 : type === 'sparks' ? 12 : type === 'slash' ? 8 : 6;
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * (type === 'burst' ? 260 : 140);
    const color = type === 'sparks' || type === 'slash'
      ? (i % 3 === 0 ? '#ffe066' : i % 3 === 1 ? '#ff8c2e' : '#ffffff')
      : type === 'heal' ? '#8fe388'
      : type === 'leaves' ? (i % 2 ? '#5da34b' : '#8cc168')
      : '#c9b078';
    addParticle(fx, {
      x, y,
      vx: Math.cos(a) * sp + (dir || 0) * 60,
      vy: Math.sin(a) * sp - (type === 'dust' ? 30 : 60),
      life: 0.35 + Math.random() * 0.4,
      maxLife: 0.75,
      size: 2 + Math.random() * 3.5,
      color,
      kind: type === 'slash' ? 'streak' : 'dot',
      angle: a,
    });
  }
  // A slash also draws one bright arc that fades fast.
  if (type === 'slash') {
    addParticle(fx, {
      x, y, vx: 0, vy: 0, life: 0.16, maxLife: 0.16, size: 34,
      color: '#ffffff', kind: 'arc', angle: dir >= 0 ? -0.6 : Math.PI - 0.6,
    });
  }
}

/** One feedback bundle per event tier (game-feel tiers). */
export function fxFeedback(fx, tier, x, y, dir) {
  if (tier === 'small') {
    fx.trauma = Math.min(1, fx.trauma + 0.12);
    fxBurst(fx, 'dust', x, y + 10, 0);
  } else if (tier === 'medium') {
    fx.trauma = Math.min(1, fx.trauma + 0.4);
    fxBurst(fx, 'sparks', x, y, dir || 0);
    fxHitStop(fx, 0.05);
    fx.flash = 0.12;
    fx.flashColor = '#ffffff';
  } else if (tier === 'large') {
    fx.trauma = Math.min(1, fx.trauma + 0.8);
    fxBurst(fx, 'burst', x, y, 0);
    fxBurst(fx, 'sparks', x, y, 0);
    fxHitStop(fx, 0.1);
    fx.flash = 0.18;
    fx.flashColor = '#ffd23e';
  }
}

/** Hit-stop: only the newest call owns the restore (game-feel pattern). */
export function fxHitStop(fx, duration) {
  fx.hitStopId += 1;
  fx.hitStop = Math.max(fx.hitStop, duration);
}

/** Advance particles with sim dt; decay trauma + hit-stop with real dt. */
export function fxUpdate(fx, dt, realDt) {
  const rdt = realDt === undefined ? dt : realDt;
  fx.time += rdt;
  fx.trauma = Math.max(0, fx.trauma - 1.4 * rdt);
  fx.hitStop = Math.max(0, fx.hitStop - rdt);
  fx.flash = Math.max(0, fx.flash - rdt * 2.2);
  for (let i = fx.particles.length - 1; i >= 0; i -= 1) {
    const p = fx.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      fx.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    p.vx *= 0.96;
  }
}

/** Camera shake offset (summed sines, never per-frame random buzz). */
export function fxShakeOffset(fx) {
  if (!fx || fx.trauma <= 0.001) return { x: 0, y: 0 };
  const shake = fx.trauma * fx.trauma;
  const t = fx.time * 30;
  return {
    x: 12 * shake * Math.sin(t * 1.7) + 4 * shake * Math.sin(t * 3.1),
    y: 9 * shake * Math.sin(t * 2.3) + 3 * shake * Math.sin(t * 2.9),
  };
}

/** Draw live particles + hit flash. Called after the night overlay so
 * sparks stay visible in the dark. */
export function fxDraw(ctx, fx, camera) {
  if (!fx) return;
  for (const p of fx.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    const sx = p.x - camera.x;
    const sy = p.y - camera.y;
    if (sx < -40 || sx > 1320 || sy < -40 || sy > 760) continue;
    if (p.kind === 'arc') {
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, p.angle, p.angle + 1.9);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'streak') {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * 0.7;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - Math.cos(p.angle) * 12, sy - Math.sin(p.angle) * 12);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  if (fx.flash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.28, fx.flash * 1.4);
    ctx.fillStyle = fx.flashColor;
    ctx.fillRect(0, 0, 1280, 720);
    ctx.restore();
  }
}
