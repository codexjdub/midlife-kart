import * as THREE from 'three';
import { makeGlowSprite } from '../../entities/KartBody';
import { InstancedBatch, SceneryContext, createStoneMasonryTexture } from './sceneryHelpers';

export function buildBowsersCastleScenery(ctx: SceneryContext): void {
  const { spline, group, disposables, fireProps } = ctx;
  const frames = spline.frames;
  const batch = new InstancedBatch();
  const parentDummy = new THREE.Object3D();
  const tmpPos = new THREE.Vector3();

  // Craggy Volcanic Peaks with glowing caldera rims + Masonry Fortress + Fire Braziers with Additive Glow Halos!
  const peakMat = new THREE.MeshLambertMaterial({ color: 0x261518 });
  const calderaMat = new THREE.MeshBasicMaterial({ color: 0xff5500 });
  const peakGeo = new THREE.ConeGeometry(88, 136, 9, 4);
  const pPos = peakGeo.attributes.position;
  for (let pi = 0; pi < pPos.count; pi++) {
    const py = pPos.getY(pi);
    if (py > -60) {
      const j = 1 + Math.sin(pi * 3.7) * 0.14 + Math.cos(pi * 2.1) * 0.1;
      pPos.setX(pi, pPos.getX(pi) * j);
      pPos.setZ(pi, pPos.getZ(pi) * j);
    }
  }
  peakGeo.computeVertexNormals();
  const calderaGeo = new THREE.TorusGeometry(10, 2.2, 6, 12);
  calderaGeo.rotateX(Math.PI / 2);
  disposables.push(peakMat, calderaMat, peakGeo, calderaGeo);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const px = 110 + Math.cos(a) * 430;
    const pz = Math.sin(a) * 430;
    const sx = 1 + (i % 3) * 0.35;
    const sy = 0.8 + (i % 2) * 0.45;
    batch.addWorld(peakGeo, peakMat, px, 48, pz, 0, 0, 0, sx, sy, 1);
    if (i % 2 === 0) {
      const glow = makeGlowSprite(0xff5500, 65, 0.45);
      glow.position.set(px, 48 + 66 * sy, pz);
      group.add(glow);
    }
  }

  const stoneTex = createStoneMasonryTexture();
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.72, metalness: 0.22 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.35 });
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const fireCoreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const pillarGeo = new THREE.BoxGeometry(4.6, 22, 4.6);
  const capGeo = new THREE.BoxGeometry(5.6, 1.6, 5.6);
  const bowlGeo = new THREE.CylinderGeometry(2.8, 1.5, 1.8, 10);
  const flameGeo = new THREE.ConeGeometry(2.2, 5.8, 8);
  const coreGeo = new THREE.ConeGeometry(1.15, 3.6, 8);
  disposables.push(stoneTex, stoneMat, darkStoneMat, fireMat, fireCoreMat, pillarGeo, capGeo, bowlGeo, flameGeo, coreGeo);

  const fortress = new THREE.Group();
  fortress.position.set(110, -2, 10);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(26, 36, 50, 10), stoneMat);
  base.position.y = 25;
  const crownRing = new THREE.Mesh(new THREE.TorusGeometry(26, 3.2, 10, 16), darkStoneMat);
  crownRing.rotation.x = Math.PI / 2;
  crownRing.position.y = 50;
  const megaFlame = new THREE.Mesh(new THREE.ConeGeometry(15, 32, 10), fireMat);
  megaFlame.position.y = 61;
  const megaCore = new THREE.Mesh(new THREE.ConeGeometry(8, 22, 8), fireCoreMat);
  megaCore.position.y = 57;
  const megaGlow = makeGlowSprite(0xff6b00, 68, 0.72);
  megaGlow.position.y = 62;
  fortress.add(base, crownRing, megaFlame, megaCore, megaGlow);
  fireProps.push(megaFlame, megaCore);
  group.add(fortress);

  // Towering Spiked Gothic Stone Fortress Archways spanning OVER the bridge (instanced!)
  const archPillarGeo = new THREE.BoxGeometry(5.2, 26, 5.2);
  const archBeamGeo = new THREE.BoxGeometry(36, 4.6, 5.6);
  const archTrimUnitGeo = new THREE.BoxGeometry(1, 1.2, 6.2);
  const archSpikeGeo = new THREE.ConeGeometry(1.5, 4.2, 6);
  const crestEyeMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
  const crestEyeGeo = new THREE.SphereGeometry(1.3, 10, 10);
  disposables.push(archPillarGeo, archBeamGeo, archTrimUnitGeo, archSpikeGeo, crestEyeMat, crestEyeGeo);

  for (let i = 20; i < frames.length; i += 40) {
    const f = frames[i];
    parentDummy.position.copy(f.position);
    parentDummy.rotation.set(0, Math.atan2(f.tangent.x, f.tangent.z), 0);
    parentDummy.scale.set(1, 1, 1);
    parentDummy.updateMatrix();
    const am = parentDummy.matrix;
    const hw = f.halfWidth + 5.6;

    for (const s of [-1, 1]) {
      batch.addLocal(archPillarGeo, stoneMat, am, s * hw, 10, 0);
      batch.addLocal(archSpikeGeo, darkStoneMat, am, s * hw, 25, 0);
    }
    batch.addLocal(archBeamGeo, stoneMat, am, 0, 21.5, 0);
    batch.addLocal(archTrimUnitGeo, darkStoneMat, am, 0, 24.1, 0, 0, 0, 0, hw * 2 + 6, 1, 1);
    for (let sp = -3; sp <= 3; sp++) {
      batch.addLocal(archSpikeGeo, darkStoneMat, am, sp * 4.6, 26.2, 0);
    }
    // Glowing horned fortress crest eyes + fiery additive bloom halos facing oncoming racers!
    for (const es of [-1, 1]) {
      batch.addLocal(crestEyeGeo, crestEyeMat, am, es * 3.4, 21.6, 2.9);
      batch.addLocal(crestEyeGeo, crestEyeMat, am, es * 3.4, 21.6, -2.9);
      const eyeGlowF = makeGlowSprite(0xff9500, 7.5, 0.78);
      tmpPos.set(es * 3.4, 21.6, 3.4).applyMatrix4(am);
      eyeGlowF.position.copy(tmpPos);
      const eyeGlowB = makeGlowSprite(0xff9500, 7.5, 0.78);
      tmpPos.set(es * 3.4, 21.6, -3.4).applyMatrix4(am);
      eyeGlowB.position.copy(tmpPos);
      group.add(eyeGlowF, eyeGlowB);
    }
  }

  for (let i = 10; i < frames.length; i += 18) {
    const f = frames[i];
    for (const side of [-1, 1]) {
      const dist = f.halfWidth + 10.5;
      const pos = f.position.clone().addScaledVector(f.right, side * dist);
      const proj = spline.project(pos);
      if (Math.abs(proj.lateral) < proj.frame.halfWidth + 5) continue;

      const by = pos.y - 4;
      batch.addWorld(pillarGeo, stoneMat, pos.x, by + 11, pos.z);
      batch.addWorld(capGeo, darkStoneMat, pos.x, by + 21.6, pos.z);
      batch.addWorld(bowlGeo, darkStoneMat, pos.x, by + 23.2, pos.z);

      const flame = new THREE.Mesh(flameGeo, fireMat);
      flame.position.set(pos.x, by + 26.4, pos.z);
      const core = new THREE.Mesh(coreGeo, fireCoreMat);
      core.position.set(pos.x, by + 25.6, pos.z);
      const fireHalo = makeGlowSprite(0xff6b00, 14.5, 0.68);
      fireHalo.position.set(pos.x, by + 26.2, pos.z);
      fireProps.push(flame, core);
      group.add(flame, core, fireHalo);
    }
  }

  batch.flush(group, disposables);
}
