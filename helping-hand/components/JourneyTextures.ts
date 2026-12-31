import * as THREE from 'three';

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  aniso: number,
  opts: { repeat?: [number, number]; srgb?: boolean; clamp?: boolean } = {},
) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, aniso));
  tex.needsUpdate = true;
  return tex;
}

export interface JourneyTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  stoneMap: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  checkerMap: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  lavaMap: THREE.CanvasTexture;
  auroraMap: THREE.CanvasTexture;
  buildingMap: THREE.CanvasTexture;
  buildingEmissive: THREE.CanvasTexture;
  petalSprite: THREE.CanvasTexture;
  snowSprite: THREE.CanvasTexture;
  cloudSprite: THREE.CanvasTexture;
  sparkSprite: THREE.CanvasTexture;
  dispose: () => void;
}

export function createJourneyTextures(maxAniso: number): JourneyTextureSet {
  const all: THREE.CanvasTexture[] = [];
  const keep = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  /* ── 1. Fine Asphalt + subtle wear lanes + bump ── */
  const asphalt = makeCanvas(512, 512);
  const asphaltB = makeCanvas(512, 512);
  {
    const rng = seededRandom(101);
    const { ctx } = asphalt;
    const bctx = asphaltB.ctx;
    ctx.fillStyle = '#252c36';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 512, 512);

    // Subtle darkened tire tracks
    for (const x of [155, 355]) {
      const grad = ctx.createLinearGradient(x - 65, 0, x + 65, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, 'rgba(10,14,20,0.28)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 65, 0, 130, 512);
    }

    // Aggregate mineral speckles
    for (let i = 0; i < 12000; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const sz = 1 + rng() * 2.1;
      const v = 28 + Math.floor(rng() * 55);
      const a = 0.14 + rng() * 0.25;
      ctx.fillStyle = `rgba(${v},${v + 5},${v + 12},${a})`;
      ctx.fillRect(x, y, sz, sz);
      const bv = 90 + Math.floor(rng() * 90);
      bctx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
      bctx.fillRect(x, y, sz, sz);
    }

    // Subtle transverse expansion seam
    ctx.fillStyle = 'rgba(10,14,20,0.45)';
    ctx.fillRect(0, 252, 512, 5);
    bctx.fillStyle = '#202020';
    bctx.fillRect(0, 252, 512, 5);
  }
  const asphaltMap = keep(finalizeTexture(asphalt.canvas, maxAniso));
  const asphaltBump = keep(finalizeTexture(asphaltB.canvas, maxAniso, { srgb: false }));

  /* ── 2. Interlocking Cobblestone / Cut Stone ── */
  const stone = makeCanvas(512, 512);
  const stoneB = makeCanvas(512, 512);
  {
    const rng = seededRandom(202);
    const { ctx } = stone;
    const bctx = stoneB.ctx;
    ctx.fillStyle = '#3a3d42';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#1e1e1e';
    bctx.fillRect(0, 0, 512, 512);

    const rows = 8;
    const cols = 6;
    const rh = 512 / rows;
    const cw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 0 ? 0 : cw * 0.5;
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset + 3;
        const y = r * rh + 3;
        const w = cw - 6;
        const h = rh - 6;
        const tone = 112 + Math.floor(rng() * 44);
        const warm = Math.floor((rng() - 0.35) * 18);
        ctx.fillStyle = `rgb(${tone + warm},${tone + Math.floor(warm * 0.5)},${tone - warm * 0.4})`;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 8);
        ctx.fill();

        // Top highlight bevel
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x + 4, y + 3, w - 8, 5);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x + 4, y + h - 6, w - 8, 4);

        const bv = 165 + Math.floor(rng() * 55);
        bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bctx.beginPath();
        bctx.roundRect(x + 1, y + 1, w - 2, h - 2, 7);
        bctx.fill();
      }
    }
    // Fine stone grain
    for (let i = 0; i < 4500; i++) {
      const v = rng() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},0.06)`;
      ctx.fillRect(rng() * 512, rng() * 512, 2, 2);
    }
  }
  const stoneMap = keep(finalizeTexture(stone.canvas, maxAniso));
  const stoneBump = keep(finalizeTexture(stoneB.canvas, maxAniso, { srgb: false }));

  /* ── 3. Warm Timber Bridge Planks ── */
  const wood = makeCanvas(512, 512);
  const woodB = makeCanvas(512, 512);
  {
    const rng = seededRandom(303);
    const { ctx } = wood;
    const bctx = woodB.ctx;
    ctx.fillStyle = '#26170d';
    ctx.fillRect(0, 0, 512, 512);
    bctx.fillStyle = '#181818';
    bctx.fillRect(0, 0, 512, 512);

    const planks = 10;
    const ph = 512 / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph + 2;
      const h = ph - 4;
      const r = 122 + Math.floor(rng() * 34);
      const g = 78 + Math.floor(rng() * 24);
      const b = 45 + Math.floor(rng() * 16);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, y, 512, h);

      // Wood grain streaks
      for (let s = 0; s < 18; s++) {
        const sy = y + rng() * h;
        ctx.strokeStyle = rng() > 0.5 ? 'rgba(52,28,12,0.22)' : 'rgba(210,155,105,0.16)';
        ctx.lineWidth = 1 + rng() * 1.4;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.bezierCurveTo(170, sy + (rng() - 0.5) * 6, 340, sy + (rng() - 0.5) * 6, 512, sy);
        ctx.stroke();
      }
      // Subtle iron nails at edges
      ctx.fillStyle = '#2b2623';
      for (const nx of [26, 486]) {
        ctx.beginPath();
        ctx.arc(nx, y + h * 0.35, 3, 0, Math.PI * 2);
        ctx.arc(nx, y + h * 0.65, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      const bv = 170 + Math.floor(rng() * 45);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(0, y + 1, 512, h - 2);
    }
  }
  const woodMap = keep(finalizeTexture(wood.canvas, maxAniso));
  const woodBump = keep(finalizeTexture(woodB.canvas, maxAniso, { srgb: false }));

  /* ── 4. Checkered Start / Finish Line ── */
  const checker = makeCanvas(256, 64);
  {
    const { ctx } = checker;
    const cols = 12;
    const rows = 2;
    const cw = 256 / cols;
    const rh = 64 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(c * cw, r * rh, cw, rh);
      }
    }
  }
  const checkerMap = keep(finalizeTexture(checker.canvas, maxAniso, { clamp: true }));

  /* ── 5. Organic Water Ripple Bump ── */
  const water = makeCanvas(512, 512);
  {
    const rng = seededRandom(505);
    const { ctx } = water;
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 420; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const rx = 18 + rng() * 64;
      const ry = 5 + rng() * 14;
      const bright = rng() > 0.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
      g.addColorStop(0, bright ? 'rgba(235,235,235,0.22)' : 'rgba(20,20,20,0.22)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const waterBump = keep(finalizeTexture(water.canvas, maxAniso, { repeat: [12, 12], srgb: false }));

  /* ── 6. Molten Volcanic Lava Flow ── */
  const lava = makeCanvas(512, 512);
  {
    const rng = seededRandom(606);
    const { ctx } = lava;
    ctx.fillStyle = '#330804';
    ctx.fillRect(0, 0, 512, 512);

    // Hot glowing river veins
    for (let i = 0; i < 36; i++) {
      const sx = rng() * 512;
      const width = 10 + rng() * 34;
      const grad = ctx.createLinearGradient(sx, 0, sx, 512);
      grad.addColorStop(0, '#ff4500');
      grad.addColorStop(0.5, '#ffae00');
      grad.addColorStop(1, '#ff4500');
      ctx.strokeStyle = grad;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.55 + rng() * 0.35;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.bezierCurveTo(
        sx + (rng() - 0.5) * 140,
        170,
        sx + (rng() - 0.5) * 140,
        340,
        sx,
        512,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Cooling basalt crust islands
    for (let i = 0; i < 160; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 6 + rng() * 24;
      ctx.fillStyle = `rgba(28,12,10,${0.45 + rng() * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.45 + rng() * 0.45), rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Bright white-gold magma cores
    for (let i = 0; i < 110; i++) {
      const x = rng() * 512;
      const y = rng() * 512;
      const r = 4 + rng() * 14;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,244,180,0.85)');
      g.addColorStop(1, 'rgba(255,90,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const lavaMap = keep(finalizeTexture(lava.canvas, maxAniso, { repeat: [5, 5] }));

  /* ── 7. Aurora Borealis Curtain ── */
  const aurora = makeCanvas(512, 256);
  {
    const rng = seededRandom(707);
    const { ctx } = aurora;
    ctx.clearRect(0, 0, 512, 256);
    for (let x = 0; x < 512; x += 2) {
      const wave = 0.45 + 0.55 * Math.pow(Math.sin(x * 0.045) * 0.5 + 0.5, 2);
      const streak = rng() * 0.4 + wave * 0.6;
      const g = ctx.createLinearGradient(x, 256, x, 0);
      g.addColorStop(0.0, 'rgba(255,255,255,0)');
      g.addColorStop(0.18, `rgba(255,255,255,${streak * 0.9})`);
      g.addColorStop(0.55, `rgba(220,255,245,${streak * 0.42})`);
      g.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 3, 256);
    }
  }
  const auroraMap = keep(finalizeTexture(aurora.canvas, maxAniso, { clamp: true }));

  /* ── 8. Cyberpunk Skyscraper Window Facade (Diffuse + Emissive) ── */
  const bldg = makeCanvas(256, 512);
  const bldgE = makeCanvas(256, 512);
  {
    const rng = seededRandom(808);
    const { ctx } = bldg;
    const ectx = bldgE.ctx;
    ctx.fillStyle = '#0e1124';
    ctx.fillRect(0, 0, 256, 512);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 256, 512);

    const palette = ['#67e8f9', '#e879f9', '#a78bfa', '#fde68a', '#38bdf8', '#f472b6'];
    const cols = 8;
    const rows = 28;
    const cw = 256 / cols;
    const rh = 512 / rows;
    for (let r = 1; r < rows - 1; r++) {
      const floorBand = rng() > 0.25;
      for (let c = 0; c < cols; c++) {
        const lit = floorBand && rng() > 0.38;
        const x = c * cw + 5;
        const y = r * rh + 4;
        const w = cw - 10;
        const h = rh - 7;
        ctx.fillStyle = lit ? '#2b325c' : '#141830';
        ctx.fillRect(x, y, w, h);
        if (lit) {
          const col = palette[Math.floor(rng() * palette.length)];
          ectx.fillStyle = col;
          ectx.globalAlpha = 0.5 + rng() * 0.5;
          ectx.fillRect(x, y, w, h);
        }
      }
    }
    ectx.globalAlpha = 1;
    // Horizontal neon trim band near top
    ectx.fillStyle = '#38bdf8';
    ectx.fillRect(0, 20, 256, 5);
    ectx.fillStyle = '#f472b6';
    ectx.fillRect(0, 180, 256, 3);
  }
  const buildingMap = keep(finalizeTexture(bldg.canvas, maxAniso, { repeat: [1, 1] }));
  const buildingEmissive = keep(finalizeTexture(bldgE.canvas, maxAniso, { repeat: [1, 1] }));

  /* ── 9. Particle Sprites (Petal, Snowflake, Cloud Puff, Glow Spark) ── */
  const petal = makeCanvas(64, 64);
  {
    const { ctx } = petal;
    ctx.translate(32, 32);
    ctx.rotate(-0.4);
    const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, 26);
    g.addColorStop(0, '#fff5f8');
    g.addColorStop(0.6, '#fbcfe8');
    g.addColorStop(1, 'rgba(244,114,182,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.bezierCurveTo(18, -14, 18, 12, 0, 22);
    ctx.bezierCurveTo(-18, 12, -18, -14, 0, -24);
    ctx.fill();
  }
  const petalSprite = keep(finalizeTexture(petal.canvas, maxAniso, { clamp: true }));

  const snow = makeCanvas(64, 64);
  {
    const { ctx } = snow;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 28);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(240,249,255,0.85)');
    g.addColorStop(1, 'rgba(240,249,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const snowSprite = keep(finalizeTexture(snow.canvas, maxAniso, { clamp: true }));

  const cloud = makeCanvas(128, 128);
  {
    const { ctx } = cloud;
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    g.addColorStop(0, 'rgba(255,255,255,0.75)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.32)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const cloudSprite = keep(finalizeTexture(cloud.canvas, maxAniso, { clamp: true }));

  const spark = makeCanvas(64, 64);
  {
    const { ctx } = spark;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const sparkSprite = keep(finalizeTexture(spark.canvas, maxAniso, { clamp: true }));

  return {
    asphaltMap,
    asphaltBump,
    stoneMap,
    stoneBump,
    woodMap,
    woodBump,
    checkerMap,
    waterBump,
    lavaMap,
    auroraMap,
    buildingMap,
    buildingEmissive,
    petalSprite,
    snowSprite,
    cloudSprite,
    sparkSprite,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}

/** Crisp canvas plaque texture for START / FINISH banners or milestone distance markers */
export function createSignTexture(
  title: string,
  subtitle?: string,
  opts: { bg?: string; border?: string; color?: string; accent?: string } = {},
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 160);
  const bg = opts.bg ?? '#0b1c29';
  const border = opts.border ?? '#22d3ee';
  const color = opts.color ?? '#f8fafc';
  const accent = opts.accent ?? border;

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 144, 24);
  ctx.fill();

  ctx.lineWidth = 8;
  ctx.strokeStyle = border;
  ctx.beginPath();
  ctx.roundRect(12, 12, 488, 136, 20);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (subtitle) {
    ctx.fillStyle = color;
    ctx.font = '800 58px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(title, 256, 62);
    ctx.fillStyle = accent;
    ctx.font = '700 30px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(subtitle, 256, 114);
  } else {
    ctx.fillStyle = color;
    ctx.font = '800 72px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(title, 256, 82);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Crisp floating milestone pill sprite anchored above roadside checkpoint markers */
export function createMilestoneBadgeTexture(
  label: string,
  reached: boolean,
  accent: string,
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 96);
  ctx.clearRect(0, 0, 256, 96);

  ctx.fillStyle = reached ? 'rgba(6, 28, 38, 0.94)' : 'rgba(15, 23, 38, 0.88)';
  ctx.beginPath();
  ctx.roundRect(12, 14, 232, 68, 34);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = reached ? accent : '#f59e0b';
  ctx.beginPath();
  ctx.roundRect(14, 16, 228, 64, 32);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = reached ? '#ffffff' : '#fde68a';
  ctx.font = '800 34px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(reached ? `★ ${label}` : label, 128, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
