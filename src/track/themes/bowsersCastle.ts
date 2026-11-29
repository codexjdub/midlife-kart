import * as THREE from 'three';
import { makeGlowSprite } from '../../entities/KartBody';
import { SceneryContext, createStoneMasonryTexture } from './sceneryHelpers';

export function buildBowsersCastleScenery(ctx: SceneryContext): void {
  const { spline, group, disposables, fireProps, orbiters } = ctx;
  const frames = spline.frames;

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
    const pk = new THREE.Mesh(peakGeo, peakMat);
    pk.position.set(110 + Math.cos(a) * 430, 48, Math.sin(a) * 430);
    pk.scale.set(1 + (i % 3) * 0.35, 0.8 + (i % 2) * 0.45, 1);
    if (i % 2 === 0) {
      const glow = makeGlowSprite(0xff5500, 65, 0.45);
      glow.position.y = 66;
      pk.add(glow);
    }
    group.add(pk);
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

  // Towering Spiked Gothic Stone Fortress Archways spanning OVER the bridge!
  const archPillarGeo = new THREE.BoxGeometry(5.2, 26, 5.2);
  const archBeamGeo = new THREE.BoxGeometry(36, 4.6, 5.6);
  const archSpikeGeo = new THREE.ConeGeometry(1.5, 4.2, 6);
  const crestEyeMat = new THREE.MeshBasicMaterial({ color: 0xffb703 });
  const crestEyeGeo = new THREE.SphereGeometry(1.3, 10, 10);
  disposables.push(archPillarGeo, archBeamGeo, archSpikeGeo, crestEyeMat, crestEyeGeo);

  for (let i = 20; i < frames.length; i += 40) {
    const f = frames[i];
    const arch = new THREE.Group();
    arch.position.copy(f.position);
    arch.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
    const hw = f.halfWidth + 5.6;

    for (const s of [-1, 1]) {
      const col = new THREE.Mesh(archPillarGeo, stoneMat);
      col.position.set(s * hw, 10, 0);
      const capSpk = new THREE.Mesh(archSpikeGeo, darkStoneMat);
      capSpk.position.set(s * hw, 25, 0);
      arch.add(col, capSpk);
    }
    const beam = new THREE.Mesh(archBeamGeo, stoneMat);
    beam.position.set(0, 21.5, 0);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 6, 1.2, 6.2), darkStoneMat);
    trim.position.set(0, 24.1, 0);
    arch.add(beam, trim);
    for (let sp = -3; sp <= 3; sp++) {
      const spk = new THREE.Mesh(archSpikeGeo, darkStoneMat);
      spk.position.set(sp * 4.6, 26.2, 0);
      arch.add(spk);
    }
    // Glowing horned fortress crest eyes + fiery additive bloom halos facing oncoming racers!
    for (const es of [-1, 1]) {
      const eye = new THREE.Mesh(crestEyeGeo, crestEyeMat);
      eye.position.set(es * 3.4, 21.6, 2.9);
      const eyeGlowF = makeGlowSprite(0xff9500, 7.5, 0.78);
      eyeGlowF.position.set(es * 3.4, 21.6, 3.4);
      const eyeBack = eye.clone();
      eyeBack.position.z = -2.9;
      const eyeGlowB = makeGlowSprite(0xff9500, 7.5, 0.78);
      eyeGlowB.position.set(es * 3.4, 21.6, -3.4);
      arch.add(eye, eyeGlowF, eyeBack, eyeGlowB);
    }
    group.add(arch);
  }

  for (let i = 10; i < frames.length; i += 18) {
    const f = frames[i];
    for (const side of [-1, 1]) {
      const dist = f.halfWidth + 10.5;
      const pos = f.position.clone().addScaledVector(f.right, side * dist);
      const proj = spline.project(pos);
      if (Math.abs(proj.lateral) < proj.frame.halfWidth + 5) continue;

      const brazier = new THREE.Group();
      brazier.position.set(pos.x, pos.y - 4, pos.z);
      const pil = new THREE.Mesh(pillarGeo, stoneMat);
      pil.position.y = 11;
      const cap = new THREE.Mesh(capGeo, darkStoneMat);
      cap.position.y = 21.6;
      const bowl = new THREE.Mesh(bowlGeo, darkStoneMat);
      bowl.position.y = 23.2;
      const flame = new THREE.Mesh(flameGeo, fireMat);
      flame.position.y = 26.4;
      const core = new THREE.Mesh(coreGeo, fireCoreMat);
      core.position.y = 25.6;
      const fireHalo = makeGlowSprite(0xff6b00, 14.5, 0.68);
      fireHalo.position.y = 26.2;
      brazier.add(pil, cap, bowl, flame, core, fireHalo);
      fireProps.push(flame, core);
      group.add(brazier);
    }
  }
}
