import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { TRACKS } from '../src/data/tracks';
import { TrackSpline } from '../src/track/TrackSpline';
import { stepLapCheckpoint, LapCheckpointState } from '../src/entities/KartPhysics';
import { GhostPlayer, StoredGhost } from '../src/core/GhostRecorder';
import { findProjectileCollisions } from '../src/entities/ItemManager';
import { disposeObjectTree, markShared } from '../src/utils/dispose';

test('TrackSpline builds valid closed orthonormal frames for all 5 courses', () => {
  assert.equal(TRACKS.length, 5);
  for (const cfg of TRACKS) {
    const spline = new TrackSpline(cfg);
    assert.equal(spline.frames.length, spline.sampleCount);
    assert.ok(spline.totalLength > 400, `${cfg.id} should have realistic track length`);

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
  // Shortest arc between (π - 0.2) and (-π + 0.2) goes through π (cos(heading) ≈ -1, NOT +1)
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
  // Indices:
  // 0: banana at (10, 0, 0)
  // 1: green_shell at (0, 0, 0)
  // 2: red_shell at (10.5, 0, 0) -> hits index 0!
  // 3: green_shell at (0.5, 0, 0) -> hits index 1!
  // Previously, splicing 3 & 1 with extra i-- could be fragile; pure pair solver must catch BOTH [3,1] and [2,0]!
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

  // Two bananas touching should NOT collide; blue_shell should NOT collide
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
