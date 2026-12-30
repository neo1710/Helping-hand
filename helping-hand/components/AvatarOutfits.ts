import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { getBodyProfile } from './AvatarAnatomy';
import * as THREE from 'three';

export interface FullOutfitDef {
  id: string;
  label: string;
  sub: string;
  top: string;
  bottom: string;
  defaultTopColor: string;
  defaultBottomColor: string;
  defaultShoe: string;
}

export const FULL_OUTFITS: Record<string, FullOutfitDef> = {
  saree: {
    id: 'saree',
    label: 'Silk Saree',
    sub: 'Gold edged drape',
    top: 'saree',
    bottom: 'long_skirt',
    defaultTopColor: '#bb365c',
    defaultBottomColor: '#bb365c',
    defaultShoe: 'heels',
  },
  tennis: {
    id: 'tennis',
    label: 'Court Club',
    sub: 'Pleated sport set',
    top: 'crop',
    bottom: 'pleated',
    defaultTopColor: '#fcfaf0',
    defaultBottomColor: '#075e52',
    defaultShoe: 'sneakers',
  },
  city: {
    id: 'city',
    label: 'City Linen',
    sub: 'Relaxed tailoring',
    top: 'blazer',
    bottom: 'palazzo',
    defaultTopColor: '#ce997e',
    defaultBottomColor: '#f9e5ca',
    defaultShoe: 'sandals',
  },
  daydress: {
    id: 'daydress',
    label: 'Day Dress',
    sub: 'Soft tiered skirt',
    top: 'fitted',
    bottom: 'tiered',
    defaultTopColor: '#4175af',
    defaultBottomColor: '#4175af',
    defaultShoe: 'flats',
  },
  floral_sundress: {
    id: 'floral_sundress',
    label: 'Floral Sundress',
    sub: 'Breezy A-line dress',
    top: 'floral_blouse',
    bottom: 'sundress',
    defaultTopColor: '#fda4af',
    defaultBottomColor: '#fb7185',
    defaultShoe: 'flats',
  },
  evening_dress: {
    id: 'evening_dress',
    label: 'Evening Dress',
    sub: 'Floor-length gown',
    top: 'halter',
    bottom: 'evening',
    defaultTopColor: '#581c87',
    defaultBottomColor: '#4c1d95',
    defaultShoe: 'flats',
  },
  dungarees: {
    id: 'dungarees',
    label: 'Dungarees',
    sub: 'Denim bib overalls',
    top: 'dungarees',
    bottom: 'jeans',
    defaultTopColor: '#1e3a5f',
    defaultBottomColor: '#1e3a5f',
    defaultShoe: 'sneakers',
  },
  indian_traditional: {
    id: 'indian_traditional',
    label: 'Traditional Indian',
    sub: 'Festive lehenga & dupatta',
    top: 'indian_traditional',
    bottom: 'indian',
    defaultTopColor: '#9f1239',
    defaultBottomColor: '#881337',
    defaultShoe: 'flats',
  },
  business_suit: {
    id: 'business_suit',
    label: 'Business Suit',
    sub: 'Tailored blazer & slacks',
    top: 'tux',
    bottom: 'slacks',
    defaultTopColor: '#1e293b',
    defaultBottomColor: '#0f172a',
    defaultShoe: 'formal',
  },
  cyber_heroine: {
    id: 'cyber_heroine',
    label: 'Cyber Heroine',
    sub: 'Armored tech bodysuit',
    top: 'armor',
    bottom: 'greaves',
    defaultTopColor: '#0f172a',
    defaultBottomColor: '#1e293b',
    defaultShoe: 'platforms',
  },
  fantasy_warrior: {
    id: 'fantasy_warrior',
    label: 'Fantasy Warrior',
    sub: 'Armored tunic & boots',
    top: 'leather_jacket',
    bottom: 'greaves',
    defaultTopColor: '#3f2e21',
    defaultBottomColor: '#1e293b',
    defaultShoe: 'fantasy_boots',
  },
  astral_mage: {
    id: 'astral_mage',
    label: 'Astral Mage',
    sub: 'Mystic cloak & skirt',
    top: 'robe',
    bottom: 'long_skirt',
    defaultTopColor: '#312e81',
    defaultBottomColor: '#1e1b4b',
    defaultShoe: 'fantasy_boots',
  },
  tracksuit: {
    id: 'tracksuit',
    label: 'Athletic Tracksuit',
    sub: 'Matching sport set',
    top: 'windbreaker',
    bottom: 'joggers',
    defaultTopColor: '#0f766e',
    defaultBottomColor: '#115e59',
    defaultShoe: 'runner',
  },
  explorer: {
    id: 'explorer',
    label: 'Adventure Explorer',
    sub: 'Utility vest & cargo',
    top: 'vest',
    bottom: 'cargo',
    defaultTopColor: '#4d7c0f',
    defaultBottomColor: '#365314',
    defaultShoe: 'boots',
  },
};

export const FULL_OUTFIT_LIST: FullOutfitDef[] = Object.values(FULL_OUTFITS);

export function resolveEffectiveGarments(cfg: {
  fullOutfit?: string;
  clothingStyle?: string;
  pantsStyle?: string;
  shoeStyle?: string;
}) {
  const fo = cfg.fullOutfit && cfg.fullOutfit !== 'none' ? FULL_OUTFITS[cfg.fullOutfit] : undefined;
  if (fo) {
    return {
      isFullOutfit: true,
      top: fo.top,
      bottom: fo.bottom,
      shoe: cfg.shoeStyle && cfg.shoeStyle !== 'auto' ? cfg.shoeStyle : fo.defaultShoe,
    };
  }
  return {
    isFullOutfit: false,
    top: cfg.clothingStyle || 'hoodie',
    bottom: cfg.pantsStyle || 'joggers',
    shoe: cfg.shoeStyle || 'auto',
  };
}

type Fit = ReturnType<typeof getBodyProfile>;
const point = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Cast only while fitting a new outfit. Resolve the stitched panels and
// collar in torso space, even if the avatar is turned or scaled.
function garmentSurface(top: THREE.Group) {
  top.updateWorldMatrix(true, true);
  const surfaces = top.children.filter((child) => child instanceof THREE.Mesh);
  const ray = new THREE.Raycaster();
  const direction = point(0, 0, -1).transformDirection(top.matrixWorld);
  return (x: number, y: number, lift = 0.014) => {
    ray.set(point(x, y, 1).applyMatrix4(top.matrixWorld), direction);
    const hit = ray.intersectObjects(surfaces, false)[0];
    const z = hit ? top.worldToLocal(hit.point).z : 0.08;
    return point(x, y, z + lift);
  };
}

export function attachExtraAccessory(top: THREE.Group, extra: string, toneColor: string, fit: Fit) {
  if (!extra || extra === 'none') return;
  const group = new THREE.Group();
  group.name = 'extraAccessory';
  const metal = new THREE.MeshStandardMaterial({ color: 0xe9b96f, roughness: 0.24, metalness: 0.6 });
  const gem = new THREE.MeshStandardMaterial({ color: toneColor, roughness: 0.21, metalness: 0.17 });
  const surface = garmentSurface(top);
  const h = fit.torso;
  if (extra === 'choker') {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.143, 0.155, 0.042, 40),
      new THREE.MeshStandardMaterial({ color: 0x272235, roughness: 0.67 }),
    );
    band.scale.set(fit.neckRadius, 1, fit.neckRadius);
    band.position.set(0, h * 1.156, -0.025);
    const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.026), metal);
    clasp.position.set(0, band.position.y, 0.158 * fit.neckRadius - 0.025);
    group.add(band, clasp);
  } else if (extra === 'scarf') {
    const knit = new THREE.MeshStandardMaterial({ color: toneColor, roughness: 0.88 });
    for (const side of [-1, 1]) {
      const fold = new THREE.Mesh(new THREE.TorusGeometry(0.203, 0.065, 12, 40), knit);
      fold.rotation.set(Math.PI / 2 + 0.19, side * 0.12, 0);
      fold.position.set(0, h * 1.018 + side * 0.026, 0.004);
      group.add(fold);
    }
    const path = Array.from({ length: 13 }, (_, i) =>
      surface(0.106 + 0.037 * Math.sin(i * 0.26), h * (0.945 - 0.042 * i), 0.036),
    );
    const tail = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 28, 0.048, 10),
      knit,
    );
    group.add(tail);
  } else {
    const pearl = extra === 'pearl_necklace';
    const width = 0.155 * fit.neckRadius;
    const path = Array.from({ length: 21 }, (_, i) => {
      const u = i / 10 - 1;
      return surface(width * u, h * (0.695 + 0.324 * (pearl ? u * u : Math.abs(u))), 0.021);
    });
    const chain = [
      point(-width, 0.99 * h, -0.04),
      ...path,
      point(width, 0.99 * h, -0.04),
      point(0, h, -0.175),
      point(-width, 0.99 * h, -0.04),
    ];
    const curve = new THREE.CatmullRomCurve3(chain);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 76, 0.007, 8), metal));
    if (pearl) {
      const beads = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.019, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xfff0de, roughness: 0.23 }),
        36,
      );
      for (let i = 0; i < beads.count; i++)
        beads.setMatrixAt(i, new THREE.Matrix4().setPosition(curve.getPointAt(i / beads.count)));
      group.add(beads);
    } else {
      const center = path[10];
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 8, 24), metal);
      bezel.position.copy(center).y -= 0.038;
      const stone = new THREE.Mesh(new THREE.OctahedronGeometry(0.038), gem);
      stone.position.copy(bezel.position);
      stone.scale.z = 0.56;
      group.add(bezel, stone);
    }
  }
  top.add(group);
}

export function attachWristAccessory(
  leftForearm: THREE.Group,
  rightForearm: THREE.Group,
  handAccessory: string | undefined,
  toneColor: string,
  lower: number,
  radius: number,
) {
  for (const fa of [leftForearm, rightForearm]) {
    const prev = fa.getObjectByName('wristAcc');
    if (prev) fa.remove(prev);
  }
  if (!handAccessory || handAccessory === 'none') return;

  const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.62 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.65 });
  const glow = new THREE.MeshStandardMaterial({
    color: toneColor,
    emissive: toneColor,
    emissiveIntensity: 0.55,
  });

  if (handAccessory === 'watch') {
    const g = new THREE.Group();
    g.name = 'wristAcc';
    g.position.y = 0.37 - lower;
    g.scale.set(radius, 1, radius);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.018, 8, 24), dark);
    strap.rotation.x = Math.PI / 2;
    strap.position.y = -0.295;
    g.add(strap);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 18), gold);
    g.rotation.y = 0.93;
    dial.rotation.z = Math.PI / 2;
    dial.position.set(-0.098, -0.295, 0.01);
    g.add(dial);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.044, 24), glow);
    face.rotation.y = -Math.PI / 2;
    face.position.set(-0.112, -0.295, 0.01);
    g.add(face);
    leftForearm.add(g);
  } else if (handAccessory === 'bracelet' || handAccessory === 'bangles') {
    const count = handAccessory === 'bangles' ? 3 : 1;
    const g = new THREE.Group();
    g.name = 'wristAcc';
    g.position.y = 0.37 - lower;
    g.scale.set(radius, 1, radius);
    for (let i = 0; i < count; i++) {
      const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.015, 8, 24), i % 2 === 0 ? gold : glow);
      bangle.rotation.x = Math.PI / 2;
      bangle.position.y = -0.275 - i * 0.026;
      g.add(bangle);
    }
    rightForearm.add(g);
  }
}

export function attachBagAccessory(top: THREE.Group, bag: string, toneColor: string, fit: Fit) {
  if (!bag || bag === 'none') return;
  const g = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0x492e29, roughness: 0.54 });
  const accent = new THREE.MeshStandardMaterial({ color: toneColor, roughness: 0.48 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xeac47f, roughness: 0.25, metalness: 0.65 });
  const held = bag === 'handbag';
  const w = held ? 0.276 : 0.232;
  const pouch = new THREE.Mesh(new RoundedBoxGeometry(w, 0.204, 0.125, 4, 0.038), held ? accent : leather);
  const flap = new THREE.Mesh(
    new RoundedBoxGeometry(w + 0.006, 0.105, 0.14, 4, 0.028),
    held ? leather : accent,
  );
  const clasp = new THREE.Mesh(new RoundedBoxGeometry(0.053, 0.04, 0.02, 3, 0.008), gold);
  flap.position.y = 0.054;
  clasp.position.set(0, 0.008, 0.074);
  g.add(pouch, flap, clasp);
  if (held) {
    // The handle origin follows the fingers, with the bag hanging below it.
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.012, 10, 24, Math.PI), leather);
    handle.position.y = 0.099;
    g.add(handle);
    g.position.y = -0.185;
    g.rotation.y = -1.06;
    const grip = new THREE.Group();
    grip.name = 'handbag';
    grip.add(g);
    top.add(grip);
    return;
  }
  const surface = garmentSurface(top);
  const x = -0.255 * fit.hipWidth;
  const y = -0.073;
  const z = 0.214 * fit.hipDepth;
  g.position.set(x, y, z);
  g.rotation.y = -0.43;
  const strap = [point(x - 0.048, y + 0.075, z), point(x, 0.12, 0.24 * fit.hipDepth)];
  for (let i = 0; i <= 22; i++) {
    const t = i / 22;
    strap.push(
      surface(THREE.MathUtils.lerp(x, 0.214 * fit.shoulderWidth, t), fit.torso * (0.21 + 0.762 * t), 0.038),
    );
  }
  strap.push(
    point(0.225 * fit.shoulderWidth, fit.torso * 1.024, 0),
    point(0.21, fit.torso * 0.88, -0.21),
    point(-0.12, fit.torso * 0.35, -0.266),
    point(x - 0.127, 0.051, -0.142),
    point(x - 0.13, y + 0.039, 0.087),
    point(x - 0.093, y + 0.06, z),
  );
  top.add(
    g,
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strap), 84, 0.018, 8), leather),
  );
}
