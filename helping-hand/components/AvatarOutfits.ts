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

/** Attach necklace, hair bow, earrings, watch, bracelet, or handbag cleanly to skeletal joints. */
export function attachExtraAccessory(
  topGroup: THREE.Group,
  extra: string | undefined,
  toneColor: string
) {
  const existing = topGroup.getObjectByName('extraAccessory');
  if (existing) topGroup.remove(existing);
  if (!extra || extra === 'none') return;

  const group = new THREE.Group();
  group.name = 'extraAccessory';
  const metal = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.88 });
  const gem = new THREE.MeshStandardMaterial({
    color: toneColor,
    emissive: toneColor,
    emissiveIntensity: 0.65,
    roughness: 0.14,
    metalness: 0.25,
  });

  if (extra === 'necklace' || extra === 'pendant') {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.016, 10, 36), metal);
    chain.rotation.x = Math.PI / 2 + 0.34;
    chain.position.set(0, 0.90, 0.055);
    group.add(chain);
    const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.058), gem);
    pendant.scale.set(0.85, 1.25, 0.45);
    pendant.position.set(0, 0.77, 0.33);
    group.add(pendant);
  } else if (extra === 'choker') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.022, 10, 32), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }));
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 1.07, -0.02);
    group.add(band);
    const charm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), gem);
    charm.position.set(0, 1.06, 0.22);
    group.add(charm);
  } else if (extra === 'pearl_necklace') {
    const count = 16;
    const pearlMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.18, metalness: 0.15 });
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), pearlMat);
      pearl.position.set(Math.sin(a) * 0.275, 0.91 - Math.cos(a) * 0.08, Math.cos(a) * 0.245 + 0.055);
      group.add(pearl);
    }
  } else if (extra === 'scarf') {
    const scarfMat = new THREE.MeshStandardMaterial({ color: toneColor, roughness: 0.85 });
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.085, 12, 36), scarfMat);
    wrap.rotation.x = Math.PI / 2;
    wrap.position.set(0, 0.98, 0.0);
    group.add(wrap);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.04), scarfMat);
    tail.position.set(0.14, 0.66, 0.36);
    tail.rotation.z = -0.14;
    tail.rotation.x = -0.16;
    group.add(tail);
  }

  topGroup.add(group);
}

export function attachWristAccessory(
  leftForearm: THREE.Group,
  rightForearm: THREE.Group,
  handAccessory: string | undefined,
  toneColor: string
) {
  for (const fa of [leftForearm, rightForearm]) {
    const prev = fa.getObjectByName('wristAcc');
    if (prev) fa.remove(prev);
  }
  if (!handAccessory || handAccessory === 'none') return;

  const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.88 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.65 });
  const glow = new THREE.MeshStandardMaterial({ color: toneColor, emissive: toneColor, emissiveIntensity: 0.55 });

  if (handAccessory === 'watch') {
    const g = new THREE.Group();
    g.name = 'wristAcc';
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.018, 8, 24), dark);
    strap.rotation.x = Math.PI / 2;
    strap.position.y = -0.295;
    g.add(strap);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.025, 18), gold);
    dial.rotation.z = Math.PI / 2;
    dial.position.set(-0.098, -0.295, 0.01);
    g.add(dial);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.036, 16), glow);
    face.rotation.y = -Math.PI / 2;
    face.position.set(-0.112, -0.295, 0.01);
    g.add(face);
    leftForearm.add(g);
  } else if (handAccessory === 'bracelet' || handAccessory === 'bangles') {
    const count = handAccessory === 'bangles' ? 3 : 1;
    const g = new THREE.Group();
    g.name = 'wristAcc';
    for (let i = 0; i < count; i++) {
      const bangle = new THREE.Mesh(
        new THREE.TorusGeometry(0.094, 0.015, 8, 24),
        i % 2 === 0 ? gold : glow
      );
      bangle.rotation.x = Math.PI / 2;
      bangle.position.y = -0.275 - i * 0.026;
      g.add(bangle);
    }
    rightForearm.add(g);
  }
}

export function attachBagAccessory(
  hipGroup: THREE.Group,
  bag: string | undefined,
  toneColor: string
) {
  const prev = hipGroup.getObjectByName('bagAcc');
  if (prev) hipGroup.remove(prev);
  if (!bag || bag === 'none') return;

  const g = new THREE.Group();
  g.name = 'bagAcc';
  const leather = new THREE.MeshStandardMaterial({ color: 0x3b1f14, roughness: 0.45, metalness: 0.12 });
  const accent = new THREE.MeshStandardMaterial({ color: toneColor, roughness: 0.42, metalness: 0.18 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.88 });

  if (bag === 'handbag') {
    g.position.set(0.64, 0.04, 0.24);
    g.rotation.y = 0.2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.34), accent);
    g.add(body);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.10, 0.35), leather);
    flap.position.y = 0.10;
    g.add(flap);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.07), gold);
    clasp.position.set(0.09, 0.04, 0);
    g.add(clasp);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.014, 8, 24, Math.PI), leather);
    strap.rotation.y = Math.PI / 2;
    strap.position.y = 0.14;
    g.add(strap);
  } else if (bag === 'crossbody') {
    g.position.set(-0.50, 0.06, 0.10);
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.28), leather);
    g.add(pouch);
    const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), gold);
    clasp.position.set(-0.08, 0.02, 0);
    g.add(clasp);
    const strap = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.10, 0.10),
      new THREE.Vector3(0.14, 0.56, 0.32),
      new THREE.Vector3(0.52, 0.96, 0.16),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(strap, 16, 0.018, 8, false), accent));
  }

  hipGroup.add(g);
}
