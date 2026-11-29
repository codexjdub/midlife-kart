import * as THREE from 'three';
import { createWaterfallMaterial } from '../../effects/WorldShaders';
import { makeGlowSprite } from '../../entities/KartBody';
import {
  InstancedBatch,
  SceneryContext,
  buildMergedCoconutClusterGeo,
  buildMergedPalmCrownFrondGeo,
  createBarkTexture,
  createFoliageTexture,
  createPalmFrondTexture,
} from './sceneryHelpers';

export function buildKoopaBeachScenery(ctx: SceneryContext): void {
  const { spline, group, disposables, fireProps, swayingPalms, shaderMaterials, orbiters } = ctx;
  const frames = spline.frames;
  const batch = new InstancedBatch();
  const dummy = new THREE.Object3D();
  const tmpMat = new THREE.Matrix4();

  // 1. Sculpted Giant Koopa Shell Rock Monument with raised hexagonal emerald shell scutes!
  const shellRock = new THREE.Group();
  shellRock.position.set(112, 0, -45);
  shellRock.updateMatrix();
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
  // Raised hexagonal Koopa shell scute plates across the dome (instanced!)
  batch.addLocal(hexPlateGeo, scuteMat, shellRock.matrix, 0, 32.0, 0, 0, 0, 0, 1.35, 1.0, 1.5);
  for (let sIdx = 0; sIdx < 6; sIdx++) {
    const a = (sIdx / 6) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 23, 21.5, Math.sin(a) * 27);
    dummy.rotation.set(0, 0, 0);
    dummy.lookAt(0, 4, 0);
    dummy.rotateX(Math.PI / 2);
    dummy.scale.set(1.15, 0.95, 1.15);
    dummy.updateMatrix();
    tmpMat.multiplyMatrices(shellRock.matrix, dummy.matrix);
    batch.addMatrix(hexPlateGeo, scuteMat, tmpMat);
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
  const pilingGeo = new THREE.CylinderGeometry(0.42, 0.48, 6.2, 8);
  disposables.push(woodMat, tikiFlameMat, pilingGeo);
  const pier = new THREE.Group();
  pier.position.set(-48, 0.6, 52);
  pier.rotation.y = -0.55;
  pier.updateMatrix();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.55, 38), woodMat);
  deck.position.set(0, 2.2, 0);
  pier.add(deck);
  for (let pz = -16; pz <= 16; pz += 8) {
    for (const px of [-4.2, 4.2]) {
      batch.addLocal(pilingGeo, woodMat, pier.matrix, px, 0.4, pz);
    }
  }
  group.add(pier);

  // Roadside Flickering Tiki Torches with warm additive flame halos (poles & cups instanced!)
  const torchPoleGeo = new THREE.CylinderGeometry(0.22, 0.3, 5.2, 8);
  const torchCupGeo = new THREE.CylinderGeometry(0.52, 0.28, 0.85, 8);
  const torchFlameGeo = new THREE.ConeGeometry(0.45, 1.35, 7);
  disposables.push(torchPoleGeo, torchCupGeo, torchFlameGeo);
  for (let i = 6; i < frames.length; i += 24) {
    const f = frames[i];
    const side = (i / 24) % 2 === 0 ? 1 : -1;
    const tp = f.position.clone().addScaledVector(f.right, side * (f.halfWidth + 8.5));
    const ty = tp.y - 0.3;
    batch.addWorld(torchPoleGeo, woodMat, tp.x, ty + 2.6, tp.z);
    batch.addWorld(torchCupGeo, woodMat, tp.x, ty + 5.3, tp.z);

    const fl = new THREE.Mesh(torchFlameGeo, tikiFlameMat);
    fl.position.set(tp.x, ty + 6.2, tp.z);
    const flGlow = makeGlowSprite(0xfb923c, 5.2, 0.62);
    flGlow.position.set(tp.x, ty + 6.3, tp.z);
    fireProps.push(fl);
    group.add(fl, flGlow);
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

  // 2. REALISTIC Arched Feathered-Frond Tropical Palm Trees (instanced trunks + merged swaying crowns!)
  const palmBarkTex = createBarkTexture(true);
  const palmFrondTex = createPalmFrondTexture();
  const segGeo = new THREE.CylinderGeometry(0.42, 0.56, 2.95, 10);
  const trunkMat = new THREE.MeshLambertMaterial({ map: palmBarkTex });
  const mergedFrondCrownGeo = buildMergedPalmCrownFrondGeo();
  const frondMat = new THREE.MeshLambertMaterial({
    map: palmFrondTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
  });
  const mergedCocoGeo = buildMergedCoconutClusterGeo();
  const cocoMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.65 });
  const umbGeo = new THREE.ConeGeometry(3.9, 1.7, 12);
  const umbPoleGeo = new THREE.CylinderGeometry(0.14, 0.14, 3.6, 8);
  const umbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 });
  const umbColors = [0xef4444, 0x3b82f6, 0xfacc15, 0xec4899];
  disposables.push(
    palmBarkTex, palmFrondTex, segGeo, trunkMat, mergedFrondCrownGeo, frondMat,
    mergedCocoGeo, cocoMat, umbGeo, umbPoleGeo, umbMat,
  );

  for (let i = 8; i < frames.length; i += 13) {
    const f = frames[i];
    for (const side of [-1, 1]) {
      const dist = f.halfWidth + 14 + ((i * 5) % 14);
      const pos = f.position.clone().addScaledVector(f.right, side * dist);
      const proj = spline.project(pos);
      if (Math.abs(proj.lateral) < proj.frame.halfWidth + 8) continue;

      if (i % 2 === 0) {
        const baseY = pos.y - 0.3;
        for (let seg = 0; seg < 5; seg++) {
          const sc = 1 - seg * 0.075;
          batch.addWorld(
            segGeo,
            trunkMat,
            pos.x - side * seg * 0.34,
            baseY + 1.35 + seg * 2.35,
            pos.z,
            0,
            0,
            side * (0.06 + seg * 0.045),
            sc,
            sc,
            sc,
          );
        }
        const crown = new THREE.Group();
        crown.position.set(pos.x - side * 1.55, baseY + 12.2, pos.z);
        crown.rotation.y = (i % 3) * 0.4;
        crown.add(
          new THREE.Mesh(mergedCocoGeo, cocoMat),
          new THREE.Mesh(mergedFrondCrownGeo, frondMat),
        );
        swayingPalms.push(crown);
        group.add(crown);
      } else {
        batch.addWorld(umbPoleGeo, trunkMat, pos.x, pos.y + 1.8, pos.z);
        batch.addWorld(umbGeo, umbMat, pos.x, pos.y + 3.7, pos.z, 0, 0, 0, 1, 1, 1, umbColors[i % umbColors.length]);
      }
    }
  }

  batch.flush(group, disposables);
}
