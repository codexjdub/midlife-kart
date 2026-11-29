import * as THREE from 'three';
import { makeGlowSprite } from '../../entities/KartBody';
import { SceneryContext, createGasGiantTexture } from './sceneryHelpers';

export function buildRainbowRoadScenery(ctx: SceneryContext): void {
  const { spline, group, disposables, animatedProps, orbiters, envMap } = ctx;
  const frames = spline.frames;

  const ringColors = [0xff3b5c, 0xfacc15, 0x22e56b, 0x38bdf8, 0xa855f7, 0xf472b6];
  const ringGeo = new THREE.TorusGeometry(19.5, 0.78, 12, 42);
  const innerRingGeo = new THREE.TorusGeometry(18.1, 0.28, 8, 36);
  const starGeo = new THREE.OctahedronGeometry(3.8, 0);
  const planetGeo = new THREE.SphereGeometry(20, 24, 18);
  const planetRingGeo = new THREE.TorusGeometry(31, 2.5, 10, 36);
  disposables.push(ringGeo, innerRingGeo, starGeo, planetGeo, planetRingGeo);

  const planetTex = createGasGiantTexture();
  const planetMat = new THREE.MeshStandardMaterial({
    map: planetTex,
    emissive: 0x3b1768,
    emissiveMap: planetTex,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const pRingMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const pRingOuterMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const pRingOuterGeo = new THREE.RingGeometry(36, 44, 40);
  disposables.push(planetTex, planetMat, pRingMat, pRingOuterMat, pRingOuterGeo);
  const planet = new THREE.Group();
  planet.position.set(125, 48, -16);
  const pSphere = new THREE.Mesh(planetGeo, planetMat);
  pSphere.scale.setScalar(1.35);
  planet.add(pSphere);
  const pRing = new THREE.Mesh(planetRingGeo, pRingMat);
  pRing.rotation.x = 1.25;
  pRing.rotation.y = 0.4;
  pRing.scale.setScalar(1.25);
  const pRingOuter = new THREE.Mesh(pRingOuterGeo, pRingOuterMat);
  pRingOuter.rotation.x = 1.25;
  pRingOuter.rotation.y = 0.4;
  planet.add(pRing, pRingOuter);
  group.add(planet);

  // 2 Orbiting Cosmic Moons + 2 Radiant Streaking Comets!
  const moonGeo = new THREE.SphereGeometry(5.5, 16, 12);
  const moonMat1 = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.55, roughness: 0.3 });
  const moonMat2 = new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xbe185d, emissiveIntensity: 0.55, roughness: 0.3 });
  const cometHeadGeo = new THREE.SphereGeometry(1.8, 10, 10);
  const cometTailGeo = new THREE.ConeGeometry(1.6, 18, 8);
  cometTailGeo.rotateX(-Math.PI / 2);
  const cometHeadMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cometTailMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
  disposables.push(moonGeo, moonMat1, moonMat2, cometHeadGeo, cometTailGeo, cometHeadMat, cometTailMat);

  const moon1 = new THREE.Mesh(moonGeo, moonMat1);
  const moon2 = new THREE.Mesh(moonGeo, moonMat2);
  moon2.scale.setScalar(0.7);
  group.add(moon1, moon2);
  orbiters.push(
    { obj: moon1, cx: 125, cz: -16, rx: 64, rz: 52, baseY: 56, speed: 0.22, phase: 0.5, bobAmp: 6, faceTangent: false },
    { obj: moon2, cx: 125, cz: -16, rx: 82, rz: 68, baseY: 42, speed: -0.16, phase: 2.8, bobAmp: 8, faceTangent: false },
  );
  for (let cm = 0; cm < 2; cm++) {
    const comet = new THREE.Group();
    const head = new THREE.Mesh(cometHeadGeo, cometHeadMat);
    const tail = new THREE.Mesh(cometTailGeo, cometTailMat);
    tail.position.z = -9;
    const cHalo = makeGlowSprite(0x7dd3fc, 16, 0.85);
    comet.add(head, tail, cHalo);
    group.add(comet);
    orbiters.push({
      obj: comet,
      cx: 110,
      cz: -10,
      rx: 260 + cm * 55,
      rz: 240 + cm * 45,
      baseY: 74 + cm * 26,
      speed: 0.36 + cm * 0.14,
      phase: cm * 3.1,
      bobAmp: 12,
      faceTangent: true,
    });
  }

  // Translucent Iridescent Star-Studded Prism Gate Arches with Additive Starlight Flares (shared palette materials!)
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const gateRingMats = ringColors.map(
    (col) =>
      new THREE.MeshPhongMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.65,
        specular: 0xffffff,
        shininess: 140,
        transparent: true,
        opacity: 0.82,
      }),
  );
  const starMats = ringColors.map((col) => new THREE.MeshBasicMaterial({ color: col }));
  disposables.push(whiteMat, ...gateRingMats, ...starMats);

  for (let i = 18; i < frames.length; i += 38) {
    const f = frames[i];
    const colIdx = (i / 4) % ringColors.length | 0;
    const col = ringColors[colIdx];
    const gate = new THREE.Group();
    gate.position.copy(f.position).add(new THREE.Vector3(0, 6.8, 0));
    gate.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
    const outer = new THREE.Mesh(ringGeo, gateRingMats[colIdx]);
    const inner = new THREE.Mesh(innerRingGeo, whiteMat);
    gate.add(outer, inner);
    // 3 glowing starlight flares crowning the holographic gate!
    for (const ang of [Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75]) {
      const flare = makeGlowSprite(col, 9.5, 0.82);
      flare.position.set(Math.cos(ang) * 19.5, Math.sin(ang) * 19.5, 0);
      gate.add(flare);
    }
    group.add(gate);
    animatedProps.push(outer);
  }

  for (let i = 0; i < 60; i++) {
    const f = frames[(i * 8) % frames.length];
    const colIdx = i % ringColors.length;
    const col = ringColors[colIdx];
    const star = new THREE.Mesh(starGeo, starMats[colIdx]);
    const side = i % 2 === 0 ? 1 : -1;
    const dist = f.halfWidth + 28 + (i % 5) * 14;
    const pos = f.position.clone().addScaledVector(f.right, side * dist);
    star.position.set(pos.x, pos.y + ((i % 7) - 3) * 8, pos.z);
    if (i % 2 === 0) {
      star.add(makeGlowSprite(col, 13, 0.62));
    }
    group.add(star);
    animatedProps.push(star);
  }
}
