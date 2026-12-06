import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { CUPS, TRACKS, getCupById, mirrorTrackConfig } from '../src/data/tracks';
import { RACERS } from '../src/data/racers';
import { getCombinedStats } from '../src/data/garage';
import { TrackSpline, TrackProjection, computeAntiGravBank } from '../src/track/TrackSpline';
import { ParticleSystem } from '../src/effects/ParticleSystem';
import { SkidMarkSystem } from '../src/effects/SkidMarkSystem';
import {
  stepLapCheckpoint,
  LapCheckpointState,
  computeGlideVerticalStep,
  computeTandemSwap,
  computeDriftSteerAndCharge,
} from '../src/entities/KartPhysics';
import { DEFAULT_SETTINGS } from '../src/core/Settings';
import { GhostPlayer, StoredGhost, encodeGhostCode, decodeGhostCode } from '../src/core/GhostRecorder';
import { ReplayRecorder } from '../src/core/ReplayRecorder';
import { RIVAL_PERSONALITIES, getRivalTrashTalk } from '../src/entities/AIController';
import { isCarbonPaintUnlocked, isGoldPaintUnlocked } from '../src/core/Progression';
import { findProjectileCollisions } from '../src/entities/ItemManager';
import { disposeObjectTree, markShared } from '../src/utils/dispose';
import { CHAOS_MUTATORS, rollNextChaosMutator } from '../src/core/ChaosMutator';
import { ULTIMATE_META, addCrisisCharge, getUltimateMeta } from '../src/entities/UltimateSystem';
import { MUTATION_META } from '../src/track/MutationSystem';
import {
  InstancedBatch,
  buildMergedCoconutClusterGeo,
  buildMergedPalmCrownFrondGeo,
} from '../src/track/themes/sceneryHelpers';
import { mergeStaticChildrenByMaterial } from '../src/utils/meshMerge';

test('TrackSpline builds valid closed orthonormal frames for all 8 courses (including Pickleball Club & DMV Driftway)', () => {
  assert.equal(TRACKS.length, 8);
  for (const cfg of TRACKS) {
    const spline = new TrackSpline(cfg);
    assert.equal(spline.frames.length, spline.sampleCount);
    assert.ok(spline.totalLength > 400, `${cfg.id} should have realistic track length`);
    assert.ok(cfg.glideRamps.length >= 1, `${cfg.id} should have at least 1 Blue Glide Ramp`);
    assert.ok(cfg.skyRings.length >= 2, `${cfg.id} should have at least 2 Sky Boost Rings`);

    // Check seam continuity between last and first frame
    const first = spline.frames[0];
    const last = spline.frames[spline.sampleCount - 1];
    const stepLen = spline.totalLength / spline.sampleCount;
    const seamDist = first.position.distanceTo(last.position);
    assert.ok(seamDist < stepLen * 2.5, `${cfg.id} seam gap ${seamDist} too large`);

    // Verify orthonormal basis on sampled frames
    for (let i = 0; i < spline.sampleCount; i += 25) {
      const f = spline.frames[i];
      assert.ok(Math.abs(f.tangent.length() - 1) < 1e-4);
      assert.ok(Math.abs(f.right.length() - 1) < 1e-4);
      assert.ok(Math.abs(f.normal.length() - 1) < 1e-4);
      assert.ok(Math.abs(f.tangent.dot(f.right)) < 1e-4);
      assert.ok(Math.abs(f.normal.dot(f.right)) < 1e-4);
    }
  }

  // Verify Grand Prix Cups map cleanly to valid tracks
  assert.equal(CUPS.length, 4);
  assert.equal(getCupById('classic').trackIds.length, 3);
  assert.equal(getCupById('suburban').trackIds.length, 3);
  assert.equal(getCupById('midlife_cup').trackIds.length, 3);
  assert.equal(getCupById('all_cup').trackIds.length, 8);
});

test('TrackSpline.project recovers t, lateral, groundY, seam wrap, and distant hint fallback', () => {
  const hoa = TRACKS.find((t) => t.id === 'hoa_cul_de_sac')!;
  const spline = new TrackSpline(hoa);

  // Test mid-track offset point
  const targetT = 0.37;
  const targetLat = 6.5;
  const pt = spline.getWorldPoint(targetT, targetLat, 0);
  const fullProj = spline.project(pt);
  assert.ok(Math.abs(fullProj.t - targetT) < 0.01, `expected t~${targetT}, got ${fullProj.t}`);
  assert.ok(Math.abs(fullProj.lateral - targetLat) < 0.5, `expected lat~${targetLat}, got ${fullProj.lateral}`);
  assert.ok(Math.abs(fullProj.groundY - pt.y) < 0.5);

  // Test hint near seam wrap-around (hint at last frame, point slightly past start line)
  const nearStartPt = spline.getWorldPoint(0.015, -3.0, 0);
  const wrapProj = spline.project(nearStartPt, spline.sampleCount - 2);
  assert.ok(wrapProj.t < 0.04, `expected wrap near 0.015, got ${wrapProj.t}`);
  assert.ok(Math.abs(wrapProj.lateral - -3.0) < 0.6);

  // Test fallback full scan when hint is on opposite side of track
  const oppositeHint = Math.floor(spline.sampleCount * 0.85);
  const fallbackProj = spline.project(pt, oppositeHint);
  assert.ok(Math.abs(fallbackProj.t - targetT) < 0.01);
});

test('stepLapCheckpoint enforces anti-cheat 4-sector progression and tracks bestLapTime', () => {
  let state: LapCheckpointState = {
    lap: 1,
    maxSectorReached: 0,
    currentLapStart: 0,
    bestLapTime: Infinity,
    finished: false,
    finishTime: 0,
  };

  // Reversing across start/finish (0 -> 3 -> 0) must NOT advance lap
  let r = stepLapCheckpoint(state, 0.9, 10, 3);
  state = r.state;
  assert.equal(state.maxSectorReached, 0);
  r = stepLapCheckpoint(state, 0.05, 12, 3);
  state = r.state;
  assert.equal(state.lap, 1);
  assert.equal(r.event, null);

  // Skipping sector 1 (0 -> 2 -> 3 -> 0) must NOT advance lap
  state = stepLapCheckpoint(state, 0.55, 15, 3).state;
  state = stepLapCheckpoint(state, 0.8, 18, 3).state;
  r = stepLapCheckpoint(state, 0.02, 22, 3);
  state = r.state;
  assert.equal(state.lap, 1);
  assert.equal(r.event, null);

  // Complete 3 valid laps: 32s, 28s, 30s
  const lapTimes = [32, 60, 90];
  const expectedEvents = ['lap', 'final_lap', 'finish'] as const;
  for (let i = 0; i < 3; i++) {
    state = stepLapCheckpoint(state, 0.3, lapTimes[i] - 20, 3).state;
    state = stepLapCheckpoint(state, 0.55, lapTimes[i] - 12, 3).state;
    state = stepLapCheckpoint(state, 0.82, lapTimes[i] - 5, 3).state;
    r = stepLapCheckpoint(state, 0.02, lapTimes[i], 3);
    state = r.state;
    assert.equal(r.event, expectedEvents[i]);
  }

  assert.equal(state.lap, 4);
  assert.equal(state.finished, true);
  assert.equal(state.finishTime, 90);
  assert.equal(state.bestLapTime, 28);
});

test('GhostPlayer.sampleAt interpolates positions, wraps heading across ±π, and resets cleanly', () => {
  const out = new THREE.Vector3();

  // Empty ghost
  const empty = new GhostPlayer({ trackId: 'mario_circuit', racerId: 'gary', totalTime: 0, data: [] });
  assert.deepEqual(empty.sampleAt(1.0, out), { heading: 0, done: true });

  // Single-sample ghost
  const single = new GhostPlayer({
    trackId: 'mario_circuit',
    racerId: 'gary',
    totalTime: 10,
    data: [0, 5, 2, -8, 1.25],
  });
  const sRes = single.sampleAt(0.5, out);
  assert.equal(sRes.done, true);
  assert.equal(sRes.heading, 1.25);
  assert.deepEqual([out.x, out.y, out.z], [5, 2, -8]);

  // Multi-sample ghost crossing the +π / -π seam
  const ghost: StoredGhost = {
    trackId: 'mario_circuit',
    racerId: 'barb',
    totalTime: 2.0,
    data: [
      0.0, 0, 0, 0, Math.PI - 0.2,
      1.0, 10, 4, -20, -Math.PI + 0.2,
      2.0, 20, 4, -40, -Math.PI + 0.2,
    ],
  };
  const player = new GhostPlayer(ghost);
  const mid = player.sampleAt(0.5, out);
  assert.equal(mid.done, false);
  assert.ok(Math.abs(out.x - 5) < 1e-5);
  assert.ok(Math.abs(out.y - 2) < 1e-5);
  assert.ok(Math.abs(out.z - -10) < 1e-5);
  assert.ok(Math.cos(mid.heading) < -0.99, `expected heading near ±π, got ${mid.heading}`);

  // Past end clamps to final sample and reports done
  const end = player.sampleAt(5.0, out);
  assert.equal(end.done, true);
  assert.deepEqual([out.x, out.y, out.z], [20, 4, -40]);

  // Reset rewinds cursor cleanly
  player.reset();
  const rewound = player.sampleAt(0.0, out);
  assert.equal(rewound.done, false);
  assert.deepEqual([out.x, out.y, out.z], [0, 0, 0]);
});

test('findProjectileCollisions resolves non-adjacent pairs without skipping and respects type rules', () => {
  const projs = [
    { type: 'banana' as const, position: new THREE.Vector3(10, 0, 0) },
    { type: 'green_shell' as const, position: new THREE.Vector3(0, 0, 0) },
    { type: 'red_shell' as const, position: new THREE.Vector3(10.5, 0, 0) },
    { type: 'green_shell' as const, position: new THREE.Vector3(0.5, 0, 0) },
  ];
  const pairs = findProjectileCollisions(projs);
  assert.deepEqual(pairs, [
    [3, 1],
    [2, 0],
  ]);

  const nonColliding = [
    { type: 'banana' as const, position: new THREE.Vector3(0, 0, 0) },
    { type: 'banana' as const, position: new THREE.Vector3(0.1, 0, 0) },
    { type: 'blue_shell' as const, position: new THREE.Vector3(0.1, 0, 0) },
  ];
  assert.deepEqual(findProjectileCollisions(nonColliding), []);
});

test('disposeObjectTree disposes owned resources while preserving markShared caches and envMap', () => {
  const sharedGeo = markShared(new THREE.BoxGeometry(1, 1, 1));
  const ownedGeo = new THREE.BoxGeometry(2, 2, 2);
  const sharedTex = markShared(new THREE.DataTexture(new Uint8Array(4), 1, 1));
  const ownedTex = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  const envTex = new THREE.CubeTexture();

  let sharedGeoDisposed = 0;
  let ownedGeoDisposed = 0;
  let sharedTexDisposed = 0;
  let ownedTexDisposed = 0;
  let envDisposed = 0;
  let ownedMatDisposed = 0;
  let sharedMatDisposed = 0;

  sharedGeo.dispose = () => { sharedGeoDisposed++; };
  ownedGeo.dispose = () => { ownedGeoDisposed++; };
  sharedTex.dispose = () => { sharedTexDisposed++; };
  ownedTex.dispose = () => { ownedTexDisposed++; };
  envTex.dispose = () => { envDisposed++; };

  const ownedMat = new THREE.MeshPhongMaterial({ map: ownedTex, envMap: envTex });
  ownedMat.dispose = () => { ownedMatDisposed++; };

  const sharedMat = markShared(new THREE.MeshBasicMaterial({ map: sharedTex }));
  sharedMat.dispose = () => { sharedMatDisposed++; };

  const group = new THREE.Group();
  group.add(new THREE.Mesh(sharedGeo, ownedMat));
  group.add(new THREE.Mesh(ownedGeo, sharedMat));

  disposeObjectTree(group);

  assert.equal(sharedGeoDisposed, 0, 'shared geometry must NOT be disposed');
  assert.equal(sharedTexDisposed, 0, 'shared texture must NOT be disposed');
  assert.equal(sharedMatDisposed, 0, 'shared material must NOT be disposed');
  assert.equal(envDisposed, 0, 'envMap must NOT be disposed');

  assert.equal(ownedGeoDisposed, 1, 'owned geometry must be disposed once');
  assert.equal(ownedTexDisposed, 1, 'owned texture must be disposed once');
  assert.equal(ownedMatDisposed, 1, 'owned material must be disposed once');
});

test('v4.0 Ultimates, World Mutations, and Chaos Mutators cover all racers/courses and avoid repeats', () => {
  // Every racer has a unique signature Ultimate
  assert.equal(Object.keys(ULTIMATE_META).length, 8);
  for (const r of RACERS) {
    const meta = getUltimateMeta(r.id);
    assert.equal(meta.racerId, r.id);
    assert.ok(meta.duration >= 2.0);
  }

  // Crisis Meter charges cleanly and clamps at 100
  let meter = 0;
  meter = addCrisisCharge(meter, 'drift_3');
  assert.equal(meter, 34);
  meter = addCrisisCharge(meter, 'sky_ring');
  assert.equal(meter, 58);
  meter = addCrisisCharge(meter, 'drift_3');
  meter = addCrisisCharge(meter, 'drift_3');
  assert.equal(meter, 100);

  // Every course has a Lap-3 World Mutation
  for (const t of TRACKS) {
    assert.ok(MUTATION_META[t.id], `missing mutation meta for ${t.id}`);
    assert.ok(MUTATION_META[t.id].title.length > 3);
  }

  // Chaos Mutator Roulette never repeats the previous mutator
  assert.equal(CHAOS_MUTATORS.length, 6);
  for (let i = 0; i < 30; i++) {
    const prev = CHAOS_MUTATORS[i % CHAOS_MUTATORS.length].id;
    const next = rollNextChaosMutator(prev);
    assert.notEqual(next.id, prev, 'Chaos roulette must roll a different mutator each lap');
  }
});

test('v4.0 Double Dash Tandem swap and Hang-Glider vertical pitch helpers behave accurately', () => {
  // Tandem swap exchanges driver <-> coPilot and primaryItem <-> secondaryItem
  const swapped = computeTandemSwap('barb', 'rick', { type: 'red_shell', uses: 1 }, { type: 'mushroom', uses: 1 });
  assert.equal(swapped.driver, 'rick');
  assert.equal(swapped.coPilot, 'barb');
  assert.deepEqual(swapped.primaryItem, { type: 'mushroom', uses: 1 });
  assert.deepEqual(swapped.secondaryItem, { type: 'red_shell', uses: 1 });

  // Glider flight: pulling up (pitchInput = +1) gives higher verticalVel than neutral or diving (-1)
  const climb = computeGlideVerticalStep(2.0, 1.0, 0.1, 1.0);
  const level = computeGlideVerticalStep(2.0, 0.0, 0.1, 1.0);
  const dive = computeGlideVerticalStep(2.0, -1.0, 0.1, 1.0);
  assert.ok(climb.verticalVel > level.verticalVel, 'Pulling up should add climb lift');
  assert.ok(level.verticalVel > dive.verticalVel, 'Diving should descend faster');
  assert.ok(dive.speedDelta > 0, 'Diving should grant extra forward airspeed');
  assert.ok(climb.targetPitch > dive.targetPitch, 'Pulling up should pitch nose higher than diving');
});

test('InstancedBatch consolidates scenery draw calls and merged palm crown geos stay valid', () => {
  const batch = new InstancedBatch();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const sphGeo = new THREE.SphereGeometry(0.5, 6, 6);
  const matA = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const matB = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  const parent = new THREE.Object3D();
  parent.position.set(10, 2, -5);
  parent.rotation.y = Math.PI / 2;
  parent.updateMatrix();

  batch.addWorld(boxGeo, matA, 1, 2, 3, 0, 0, 0, 1, 1, 1, 0xff0000);
  batch.addLocal(boxGeo, matA, parent.matrix, 0, 3, 0, 0, 0, 0, 1, 1, 1, 0x00ff00);
  batch.addWorld(sphGeo, matB, -4, 1, 8);

  assert.equal(batch.getBucketCount(), 2);
  assert.equal(batch.getInstanceCount(), 3);

  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [boxGeo, sphGeo, matA, matB];
  const meshes = batch.flush(group, disposables);

  assert.equal(meshes.length, 2);
  assert.equal(group.children.length, 2);
  assert.equal(batch.getBucketCount(), 0);

  const boxIm = meshes.find((m) => m.geometry === boxGeo)!;
  assert.equal(boxIm.count, 2);
  assert.equal(boxIm.matrixAutoUpdate, false);
  assert.ok(boxIm.boundingSphere !== null && boxIm.boundingSphere.radius > 0);
  assert.ok(boxIm.instanceColor !== null, 'colored bucket should allocate instanceColor');

  const m1 = new THREE.Matrix4();
  boxIm.getMatrixAt(1, m1);
  const pos1 = new THREE.Vector3().setFromMatrixPosition(m1);
  assert.ok(Math.abs(pos1.x - 10) < 1e-4 && Math.abs(pos1.y - 5) < 1e-4 && Math.abs(pos1.z - -5) < 1e-4);

  const palmFronds = buildMergedPalmCrownFrondGeo();
  const coconuts = buildMergedCoconutClusterGeo();
  assert.ok(palmFronds.attributes.position.count > 100);
  assert.ok(palmFronds.attributes.uv !== undefined);
  assert.ok(palmFronds.index !== null);
  assert.ok(coconuts.attributes.position.count > 50);

  palmFronds.dispose();
  coconuts.dispose();
  disposables.forEach((d) => d.dispose());
});

test('mergeStaticChildrenByMaterial merges static sub-meshes per material while preserving dynamic pivots and mirrored winding', () => {
  const root = new THREE.Group();
  const matA = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  const matB = new THREE.MeshStandardMaterial({ color: 0x00ff00 });

  const box1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matA);
  box1.position.set(2, 0, 0);
  const box2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matA);
  box2.position.set(-2, 0, 0);
  box2.scale.set(-1, 1, 1); // negative determinant mirrored mesh!

  const subGroup = new THREE.Group();
  subGroup.position.set(0, 3, 0);
  const box3 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), matA);
  subGroup.add(box3);

  const uniqueMesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), matB);
  const dynamicPivot = new THREE.Group();
  const dynChild = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matA);
  dynamicPivot.add(dynChild);

  root.add(box1, box2, subGroup, uniqueMesh, dynamicPivot);

  const saved = mergeStaticChildrenByMaterial(root, new Set<THREE.Object3D>([dynamicPivot]));
  assert.equal(saved, 2, '3 static matA meshes should merge into 1, saving 2 draw calls');
  assert.ok(root.children.includes(dynamicPivot), 'excluded dynamic pivot must stay intact');
  assert.equal(dynamicPivot.children.length, 1, 'excluded dynamic child must stay untouched');
  assert.ok(root.children.includes(uniqueMesh), 'single-mesh bucket stays untouched');
  assert.ok(!root.children.includes(subGroup), 'emptied static subgroup should be pruned');

  const mergedMatA = root.children.find(
    (c): c is THREE.Mesh => (c as THREE.Mesh).isMesh && (c as THREE.Mesh).material === matA,
  );
  assert.ok(mergedMatA !== undefined, 'merged matA mesh must exist');
  assert.equal(mergedMatA.geometry.attributes.position.count, 24 * 3);
  assert.ok(mergedMatA.geometry.index instanceof THREE.BufferAttribute);
  assert.equal(mergedMatA.matrixAutoUpdate, false, 'merged static mesh should freeze local matrix updates');

  disposeObjectTree(root);
});

test('Pure-code efficiency: projectInto, InstancedBatch 2x2 quadrant culling, and dense Particle/Skid pools work accurately', () => {
  // 1. TrackSpline.projectInto (zero-GC + 2-pass coarse-to-fine) matches exact frame across all tracks
  const out = {} as TrackProjection;
  for (const cfg of TRACKS) {
    const spline = new TrackSpline(cfg);
    for (const frac of [0.05, 0.37, 0.68, 0.94]) {
      const sample = spline.getWorldPoint(frac, 3.2, 0);
      const ref = spline.project(sample);
      const reused = spline.projectInto(sample, out);
      assert.equal(reused, out, 'projectInto must mutate and return the caller scratch object');
      assert.equal(reused.index, ref.index);
      assert.ok(Math.abs(reused.lateral - 3.2) < 0.8, `expected lateral ~3.2 on ${cfg.id}, got ${reused.lateral}`);
    }
  }

  // 2. InstancedBatch splits wide track-spanning buckets into 2x2 spatial quadrants for frustum culling
  const batch = new InstancedBatch();
  const geo = new THREE.BoxGeometry(2, 2, 2);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const [qx, qz] of [[-120, -120], [120, -120], [-120, 120], [120, 120]]) {
    for (let k = 0; k < 5; k++) {
      batch.addWorld(geo, mat, qx + k * 4, 0, qz + k * 4);
    }
  }
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [geo, mat];
  const meshes = batch.flush(group, disposables);
  assert.equal(meshes.length, 4, 'wide 20-instance batch spanning 4 quadrants should emit 4 frustum-cullable meshes');
  const totalCount = meshes.reduce((sum, m) => sum + m.count, 0);
  assert.equal(totalCount, 20);
  for (const m of meshes) {
    assert.ok(m.boundingSphere !== null && m.boundingSphere.radius < 40, 'each quadrant sphere should stay tight');
  }
  disposables.forEach((d) => d.dispose());

  // 3. ParticleSystem & SkidMarkSystem stay hidden with count=0 when idle and track exact active count
  const scene = new THREE.Scene();
  const particles = new ParticleSystem(scene);
  const pMesh = scene.children[0] as THREE.InstancedMesh;
  assert.equal(pMesh.count, 0);
  assert.equal(pMesh.visible, false);

  particles.emit(new THREE.Vector3(1, 2, 3), new THREE.Vector3(0, 5, 0), 0xff0000, 1, 0.2);
  particles.emit(new THREE.Vector3(4, 5, 6), new THREE.Vector3(0, 5, 0), 0x00ff00, 1, 0.5);
  particles.update(0.1);
  assert.equal(pMesh.count, 2);
  assert.equal(pMesh.visible, true);

  particles.update(0.2); // First particle expires, second stays alive via swap-with-last
  assert.equal(pMesh.count, 1);
  assert.equal(pMesh.visible, true);

  particles.update(0.5); // All expired -> 0 GPU work
  assert.equal(pMesh.count, 0);
  assert.equal(pMesh.visible, false);
  particles.dispose();

  const skids = new SkidMarkSystem(scene);
  const sMesh = scene.children[0] as THREE.InstancedMesh;
  assert.equal(sMesh.count, 0);
  assert.equal(sMesh.visible, false);
  skids.stampPair(new THREE.Vector3(0, 0, 0), 0.5, 0);
  assert.equal(sMesh.count, 2);
  assert.equal(sMesh.visible, true);
  skids.dispose();
});

test('v5.0 Garage stat combining, Mirror track flipping, Ghost Codes, ReplayRecorder, AI Personalities, and Unlocks', () => {
  // 1. Garage stat combining clamps to [1, 5] and reflects part deltas
  const gary = RACERS.find((r) => r.id === 'gary')!;
  const stock = getCombinedStats(gary, { chassis: 'stock', tires: 'slicks', glider: 'parasol', paint: 'racer' });
  assert.deepEqual(stock, gary.stats);
  const mowerNB = getCombinedStats(gary, { chassis: 'mower', tires: 'newbalance', glider: 'patio', paint: 'sunset_chrome' });
  assert.ok(mowerNB.accel >= stock.accel, 'Mower + New Balance should boost accel');
  assert.ok(mowerNB.speed >= 1 && mowerNB.speed <= 5);
  assert.ok(mowerNB.weight >= 1 && mowerNB.weight <= 5);

  // 2. mirrorTrackConfig negates X coordinates and lateral placements cleanly
  const pb = TRACKS.find((t) => t.id === 'pickleball_club')!;
  const mirrored = mirrorTrackConfig(pb);
  assert.equal(mirrored.controlPoints.length, pb.controlPoints.length);
  for (let i = 0; i < pb.controlPoints.length; i++) {
    assert.equal(mirrored.controlPoints[i].x, -pb.controlPoints[i].x);
    assert.equal(mirrored.controlPoints[i].y, pb.controlPoints[i].y);
    assert.equal(mirrored.controlPoints[i].z, pb.controlPoints[i].z);
  }
  const mirroredSpline = new TrackSpline(mirrored);
  assert.ok(mirroredSpline.totalLength > 400);

  // 3. Shareable Ghost Code encode/decode round-trip (MKG1:...)
  const ghost: StoredGhost = {
    trackId: 'dmv_driftway',
    racerId: 'gary',
    totalTime: 84.52,
    data: [0, 1.2, 0.0, -4.5, 0.5, 0.5, 12.4, 0.1, -18.2, 0.65, 1.0, 26.8, 0.2, -31.0, 0.8],
  };
  const code = encodeGhostCode(ghost);
  assert.ok(code.startsWith('MKG1:'), 'Ghost code must start with MKG1:');
  const decoded = decodeGhostCode(code);
  assert.ok(decoded !== null, 'Valid ghost code must decode');
  assert.equal(decoded!.trackId, 'dmv_driftway');
  assert.equal(decoded!.racerId, 'gary');
  assert.ok(Math.abs(decoded!.totalTime - 84.52) < 0.02);
  assert.equal(decoded!.data.length, ghost.data.length);
  assert.equal(decodeGhostCode('INVALID:garbage'), null);

  // 4. ReplayRecorder ring buffer records 30Hz poses and interpolates cleanly
  const rec = new ReplayRecorder(2);
  const fakeKarts = [
    { position: new THREE.Vector3(0, 0, 0), heading: 0, speed: 20, driftDir: 0, boostTimer: 0, starTimer: 0 },
    { position: new THREE.Vector3(5, 0, 5), heading: 1, speed: 25, driftDir: 1, boostTimer: 1, starTimer: 0 },
  ];
  for (let i = 0; i < 15; i++) {
    fakeKarts[0].position.x = i * 2;
    rec.recordStep(1 / 30, fakeKarts as never);
  }
  assert.ok(rec.getFrameCount() >= 10);
  const outPose = { x: 0, y: 0, z: 0, heading: 0, speed: 0, steer: 0, driftDir: 0, isBoosting: false };
  const ok = rec.sampleKart(0.15, 0, outPose);
  assert.equal(ok, true);
  assert.ok(outPose.x > 0, 'Replay pose should interpolate forward along x');

  // 5. AI personalities & trash-talk cover all 8 racers
  for (const r of RACERS) {
    assert.ok(RIVAL_PERSONALITIES[r.id], `Missing AI personality for ${r.id}`);
    assert.ok(getRivalTrashTalk(r.id, 'overtake').length > 4);
    assert.ok(getRivalTrashTalk(r.id, 'hit').length > 4);
    assert.ok(getRivalTrashTalk(r.id, 'battle').length > 4);
  }

  // 6. Progression paint unlocks respond accurately to trophy counts
  assert.equal(isCarbonPaintUnlocked({ cupTrophies: {}, achievements: [], racesCompleted: 0, battleWins: 0, mirrorUnlocked: false }), false);
  assert.equal(isCarbonPaintUnlocked({ cupTrophies: { 'classic:100': 'gold' }, achievements: [], racesCompleted: 3, battleWins: 0, mirrorUnlocked: true }), true);
  assert.equal(isGoldPaintUnlocked({ cupTrophies: { 'classic:100': 'gold' }, achievements: [], racesCompleted: 3, battleWins: 0, mirrorUnlocked: true }), false);
  assert.equal(
    isGoldPaintUnlocked({
      cupTrophies: { 'classic:100': 'gold', 'suburban:100': 'silver', 'midlife_cup:100': 'bronze' },
      achievements: [],
      racesCompleted: 9,
      battleWins: 0,
      mirrorUnlocked: true,
    }),
    true,
  );
});

test('v6.0 MK8 Overdrive: Anti-Gravity banking, Spin-Boost Bumpers, Shortcuts, Mirror flip, MK8 Drift carving & Bloom setting', () => {
  // 1. Every one of the 8 courses has Anti-Gravity banked zones with Spin-Boost Bumpers & Off-Road Shortcuts
  for (const cfg of TRACKS) {
    assert.ok(cfg.antiGravZones && cfg.antiGravZones.length >= 1, `${cfg.id} must have >=1 Anti-Grav zone`);
    const totalBumpers = cfg.antiGravZones.reduce((acc, z) => acc + (z.bumpers?.length ?? 0), 0);
    assert.ok(totalBumpers >= 2, `${cfg.id} must have >=2 Spin-Boost Bumpers`);
    assert.ok(cfg.shortcuts && cfg.shortcuts.length >= 1, `${cfg.id} must have >=1 Off-Road Shortcut`);

    const spline = new TrackSpline(cfg);
    const z0 = cfg.antiGravZones[0];
    const midT = (z0.tStart + z0.tEnd) * 0.5;
    const midFrame = spline.getFrameAtT(midT);
    assert.equal(midFrame.isAntiGrav, true, `${cfg.id} mid-zone frame should be isAntiGrav`);
    assert.ok(
      Math.abs(midFrame.bankAngle - z0.bankAngle) < 0.03,
      `${cfg.id} mid-zone bankAngle should match config`,
    );

    // Banked groundY at lateral=+6 should differ from lateral=-6 with exact sin(bankAngle) sign
    const pPlus = spline.getWorldPoint(midT, 6, 0);
    const pMinus = spline.getWorldPoint(midT, -6, 0);
    const expectedDiff = Math.sin(midFrame.bankAngle) * 12;
    assert.ok(
      Math.abs((pPlus.y - pMinus.y) - expectedDiff) < 0.25,
      `${cfg.id} banked road surface height lift must match sin(bankAngle)`,
    );

    // Mirror Mode must invert Anti-Grav bankAngle, bumper lateral, and shortcut side
    const mirrored = mirrorTrackConfig(cfg);
    assert.equal(mirrored.antiGravZones![0].bankAngle, -z0.bankAngle);
    assert.equal(mirrored.antiGravZones![0].bumpers![0].lateral, -z0.bumpers![0].lateral);
    assert.equal(mirrored.shortcuts![0].side, -cfg.shortcuts![0].side);
  }

  // 2. computeAntiGravBank smoothly eases from 0 at zone boundary to full bankAngle in interior
  const testZone = [{ tStart: 0.2, tEnd: 0.4, bankAngle: 0.36 }];
  assert.deepEqual(computeAntiGravBank(0.1, testZone), { isAntiGrav: false, bankAngle: 0 });
  const edge = computeAntiGravBank(0.205, testZone);
  const mid = computeAntiGravBank(0.30, testZone);
  assert.equal(edge.isAntiGrav, true);
  assert.ok(edge.bankAngle > 0 && edge.bankAngle < mid.bankAngle, 'bankAngle should ease in smoothly');
  assert.ok(Math.abs(mid.bankAngle - 0.36) < 1e-6);

  // 3. MK8 Drift carving: leaning into the apex carves tighter & charges mini-turbo faster than neutral or counter-steer
  const insideApex = computeDriftSteerAndCharge(1.0, 1, 1.8, 0.7, 1.0, false, 1.0);
  const neutral = computeDriftSteerAndCharge(0.0, 1, 1.8, 0.7, 1.0, false, 1.0);
  const counterSteer = computeDriftSteerAndCharge(-1.0, 1, 1.8, 0.7, 1.0, false, 1.0);
  const brakeDrift = computeDriftSteerAndCharge(1.0, 1, 1.8, 0.7, 1.0, true, 1.0);

  assert.ok(insideApex.turnRate > neutral.turnRate, 'inside steer must tighten drift arc');
  assert.ok(neutral.turnRate > counterSteer.turnRate && counterSteer.turnRate > 0, 'counter-steer must widen arc smoothly without reversing drift');
  assert.ok(insideApex.chargeRate >= neutral.chargeRate * 1.45, 'inside apex lean must charge mini-turbo >=1.45x faster');
  assert.ok(brakeDrift.turnRate > insideApex.turnRate, 'brake-drifting must tighten cornering for 200cc');

  // 4. Post-FX Bloom setting defaults to enabled
  assert.equal(DEFAULT_SETTINGS.bloomEnabled, true);
});


