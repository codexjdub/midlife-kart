import * as THREE from 'three';
import { createWaterfallMaterial } from '../../effects/WorldShaders';
import { makeGlowSprite } from '../../entities/KartBody';
import {
  SceneryContext,
  buildCurvedPalmFrondGeo,
  createBarkTexture,
  createFoliageTexture,
  createPalmFrondTexture,
} from './sceneryHelpers';

export function buildKoopaBeachScenery(ctx: SceneryContext): void {
  const { spline, group, disposables, fireProps, swayingPalms, shaderMaterials, orbiters } = ctx;
  const frames = spline.frames;

  // 1. Sculpted Giant Koopa Shell Rock Monument with raised hexagonal emerald shell scutes!
  const shellRock = new THREE.Group();
  shellRock.position.set(112, 0, -45);
  const rockFoliage = createFoliageTexture();
  const rockGreen = new THREE.MeshLambertMaterial({ map: rockFoliage, color: 0x76e076 });
  const scuteMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.55, metalness: 0.08 });
  const scuteEdgeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
  const rockCream = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
  const rockHole = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const hexPlateGeo = new THREE.CylinderGeometry(8.5, 9.6, 2.8, 6);
  disposables.push(rockFoliage, rockGreen, scuteMat, scuteEdgeMat, rockCream, rockHole, hexPlateGeo);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(35, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    rockGreen,
  );
  dome.scale.set(1.15, 0.92, 1.35);
  // Raised hexagonal Koopa shell scute plates across the dome!
  const topScute = new THREE.Mesh(hexPlateGeo, scuteMat);
  topScute.position.set(0, 32.0, 0);
  topScute.scale.set(1.35, 1.0, 1.5);
  shellRock.add(topScute);
  for (let sIdx = 0; sIdx < 6; sIdx++) {
    const a = (sIdx / 6) * Math.PI * 2;
    const sc = new THREE.Mesh(hexPlateGeo, scuteMat);
    sc.position.set(Math.cos(a) * 23, 21.5, Math.sin(a) * 27);
    sc.lookAt(0, 4, 0);
    sc.rotateX(Math.PI / 2);
    sc.scale.set(1.15, 0.95, 1.15);
    shellRock.add(sc);
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(36.5, 5.5, 12, 26), rockCream);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1.12, 1.32, 1);
  rim.position.y = 4;
  const cave = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 6, 16), rockHole);
  cave.rotation.x = Math.PI / 2;
  cave.position.set(0, 6, 44);
  shellRock.add(dome, rim, cave);
  // Animated GLSL Cascading Waterfall pouring down the Giant Koopa Shell Rock into a foaming splash pool!
  const waterfallMat = createWaterfallMaterial();
  shaderMaterials.push(waterfallMat);
  const waterfallGeo = new THREE.PlaneGeometry(14, 34, 1, 6);
  const wPos = waterfallGeo.attributes.position;
  for (let wi = 0; wi < wPos.count; wi++) {
    const wy = wPos.getY(wi);
    const frac = (wy + 17) / 34; // 0 bottom -> 1 top
    wPos.setZ(wi, Math.sin((1 - frac) * Math.PI * 0.5) * 6.5);
  }
  waterfallGeo.computeVertexNormals();
  const waterfall = new THREE.Mesh(waterfallGeo, waterfallMat);
  waterfall.position.set(-22, 16, 36);
  waterfall.rotation.y = -0.58;
  const splashRingGeo = new THREE.TorusGeometry(8.5, 1.8, 8, 20);
  splashRingGeo.rotateX(Math.PI / 2);
  const splashMat = new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.78 });
  const splashRing = new THREE.Mesh(splashRingGeo, splashMat);
  splashRing.position.set(-25, 0.6, 40);
  shellRock.add(waterfall, splashRing);
  disposables.push(waterfallMat, waterfallGeo, splashRingGeo, splashMat);
  group.add(shellRock);

  // Sunlit Wooden Beach Pier + Coastal Surfboards near the start bay!
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92603c, roughness: 0.86 });
  const tikiFlameMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
  disposables.push(woodMat, tikiFlameMat);
  const pier = new THREE.Group();
  pier.position.set(-48, 0.6, 52);
  pier.rotation.y = -0.55;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.55, 38), woodMat);
  deck.position.set(0, 2.2, 0);
  pier.add(deck);
  for (let pz = -16; pz <= 16; pz += 8) {
    for (const px of [-4.2, 4.2]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 6.2, 8), woodMat);
      piling.position.set(px, 0.4, pz);
      pier.add(piling);
    }
  }
  group.add(pier);

  // Roadside Flickering Tiki Torches with warm additive flame halos!
  const torchPoleGeo = new THREE.CylinderGeometry(0.22, 0.3, 5.2, 8);
  const torchCupGeo = new THREE.CylinderGeometry(0.52, 0.28, 0.85, 8);
  const torchFlameGeo = new THREE.ConeGeometry(0.45, 1.35, 7);
  disposables.push(torchPoleGeo, torchCupGeo, torchFlameGeo);
  for (let i = 6; i < frames.length; i += 24) {
    const f = frames[i];
    const side = (i / 24) % 2 === 0 ? 1 : -1;
    const tp = f.position.clone().addScaledVector(f.right, side * (f.halfWidth + 8.5));
    const torch = new THREE.Group();
    torch.position.set(tp.x, tp.y - 0.3, tp.z);
    const pole = new THREE.Mesh(torchPoleGeo, woodMat);
    pole.position.y = 2.6;
    const cup = new THREE.Mesh(torchCupGeo, woodMat);
    cup.position.y = 5.3;
    const fl = new THREE.Mesh(torchFlameGeo, tikiFlameMat);
    fl.position.y = 6.2;
    const flGlow = makeGlowSprite(0xfb923c, 5.2, 0.62);
    flGlow.position.y = 6.3;
    torch.add(pole, cup, fl, flGlow);
    fireProps.push(fl);
    group.add(torch);
  }

  // Animated Circling Coastal Seagulls gliding through the tropical sky!
  const gullWingGeo = new THREE.BoxGeometry(2.6, 0.12, 0.65);
  const gullMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  disposables.push(gullWingGeo, gullMat);
  for (let g = 0; g < 6; g++) {
    const gull = new THREE.Group();
    const wL = new THREE.Mesh(gullWingGeo, gullMat);
    wL.position.set(1.1, 0.25, 0);
    wL.rotation.z = 0.28;
    const wR = new THREE.Mesh(gullWingGeo, gullMat);
    wR.position.set(-1.1, 0.25, 0);
    wR.rotation.z = -0.28;
    gull.add(wL, wR);
    group.add(gull);
    orbiters.push({
      obj: gull,
      cx: 65 + (g % 2) * 85,
      cz: -60 + (g % 3) * 45,
      rx: 55 + g * 8,
      rz: 48 + g * 6,
      baseY: 28 + (g % 3) * 7,
      speed: 0.28 + (g % 3) * 0.05,
      phase: g * 1.15,
      bobAmp: 2.0,
      faceTangent: true,
    });
  }

  // Red/White Striped Coastal Lighthouse with radiant beacon glow halo!
  const lh = new THREE.Group();
  lh.position.set(-140, -0.5, -140);
  const lhWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const lhRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const lhGlow = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  disposables.push(lhWhite, lhRed, lhGlow);
  for (let s = 0; s < 5; s++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5 - s * 0.65, 6.2 - s * 0.65, 9, 16),
      s % 2 === 0 ? lhWhite : lhRed,
    );
    seg.position.y = 4.5 + s * 9;
    lh.add(seg);
  }
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 5, 14), lhGlow);
  lantern.position.y = 47.5;
  const beaconHalo = makeGlowSprite(0xfef08a, 24, 0.72);
  beaconHalo.position.y = 47.5;
  const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 5, 14), lhRed);
  lhRoof.position.y = 52.5;
  lh.add(lantern, beaconHalo, lhRoof);
  group.add(lh);

  // 2. REALISTIC Arched Feathered-Frond Tropical Palm Trees + Ringed Bark Trunks + Coconuts!
  const palmBarkTex = createBarkTexture(true);
  const palmFrondTex = createPalmFrondTexture();
  const segGeo = new THREE.CylinderGeometry(0.42, 0.56, 2.95, 10);
  const trunkMat = new THREE.MeshLambertMaterial({ map: palmBarkTex });
  const frondGeo = buildCurvedPalmFrondGeo();
  const frondMat = new THREE.MeshLambertMaterial({
    map: palmFrondTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
  });
  const cocoGeo = new THREE.SphereGeometry(0.44, 8, 8);
  const cocoMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.65 });
  const umbGeo = new THREE.ConeGeometry(3.9, 1.7, 12);
  const umbPoleGeo = new THREE.CylinderGeometry(0.14, 0.14, 3.6, 8);
  const umbColors = [0xef4444, 0x3b82f6, 0xfacc15, 0xec4899];
  disposables.push(palmBarkTex, palmFrondTex, segGeo, trunkMat, frondGeo, frondMat, cocoGeo, cocoMat, umbGeo, umbPoleGeo);

  for (let i = 8; i < frames.length; i += 13) {
    const f = frames[i];
    for (const side of [-1, 1]) {
      const dist = f.halfWidth + 14 + ((i * 5) % 14);
      const pos = f.position.clone().addScaledVector(f.right, side * dist);
      const proj = spline.project(pos);
      if (Math.abs(proj.lateral) < proj.frame.halfWidth + 8) continue;

      if (i % 2 === 0) {
        const palm = new THREE.Group();
        palm.position.set(pos.x, pos.y - 0.3, pos.z);
        for (let seg = 0; seg < 5; seg++) {
          const tMesh = new THREE.Mesh(segGeo, trunkMat);
          tMesh.position.set(-side * seg * 0.34, 1.35 + seg * 2.35, 0);
          tMesh.rotation.z = side * (0.06 + seg * 0.045);
          tMesh.scale.setScalar(1 - seg * 0.075);
          palm.add(tMesh);
        }
        const crown = new THREE.Group();
        crown.position.set(-side * 1.55, 12.2, 0);
        for (let c = 0; c < 3; c++) {
          const co = new THREE.Mesh(cocoGeo, cocoMat);
          const ang = (c / 3) * Math.PI * 2;
          co.position.set(Math.cos(ang) * 0.58, -0.45, Math.sin(ang) * 0.58);
          crown.add(co);
        }
        // 9 lush gracefully arching feathered palm fronds in two natural layers!
        for (let fr = 0; fr < 9; fr++) {
          const frond = new THREE.Mesh(frondGeo, frondMat);
          frond.rotation.y = (fr / 9) * Math.PI * 2 + (i % 3) * 0.4;
          frond.rotation.x = fr % 2 === 0 ? 0.14 : -0.18;
          frond.scale.setScalar(fr % 2 === 0 ? 1.24 : 1.05);
          crown.add(frond);
        }
        palm.add(crown);
        swayingPalms.push(crown);
        group.add(palm);
      } else {
        const uMat = new THREE.MeshStandardMaterial({ color: umbColors[i % umbColors.length], roughness: 0.45 });
        disposables.push(uMat);
        const umbGroup = new THREE.Group();
        umbGroup.position.set(pos.x, pos.y, pos.z);
        const pole = new THREE.Mesh(umbPoleGeo, trunkMat);
        pole.position.y = 1.8;
        const umb = new THREE.Mesh(umbGeo, uMat);
        umb.position.y = 3.7;
        umbGroup.add(pole, umb);
        group.add(umbGroup);
      }
    }
  }
}
