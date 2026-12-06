import * as THREE from 'three';
import { makeGlowSprite } from '../../entities/KartBody';
import { InstancedBatch, SceneryContext } from './sceneryHelpers';

function makeDmvSignTex(top: string, main: string, bg: string, fg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = fg;
  ctx.font = '900 28px monospace, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(top, 256, 52, 460);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 50px monospace, sans-serif';
  ctx.fillText(main, 256, 126, 468);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildDmvDriftwayScenery(ctx: SceneryContext): void {
  const { spline, group, disposables } = ctx;
  const frames = spline.frames;
  const batch = new InstancedBatch();
  const parentDummy = new THREE.Object3D();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.2, roughness: 0.4 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.6 });

  const buildingGeo = new THREE.BoxGeometry(16, 11, 22);
  const kioskGeo = new THREE.BoxGeometry(9.5, 4.2, 4.5);
  const coneGeo = new THREE.ConeGeometry(0.95, 2.6, 8);
  const coneStripeGeo = new THREE.CylinderGeometry(0.55, 0.72, 0.6, 8);
  const benchSeatGeo = new THREE.BoxGeometry(7.2, 0.55, 2.2);
  const benchBackGeo = new THREE.BoxGeometry(7.2, 1.8, 0.4);
  const lampPostGeo = new THREE.CylinderGeometry(0.28, 0.36, 15, 8);
  const lampArmGeo = new THREE.BoxGeometry(4.2, 0.35, 0.4);

  disposables.push(
    wallMat, trimMat, counterMat, orangeMat, whiteMat, chairMat, poleMat,
    buildingGeo, kioskGeo, coneGeo, coneStripeGeo, benchSeatGeo, benchBackGeo, lampPostGeo, lampArmGeo,
  );

  // 1. Iconic DMV overhead LED gantries!
  const gantries: [number, string, string, string, string][] = [
    [0.12, 'DEPARTMENT OF MOTOR VEHICLES', 'NOW SERVING: #407', '#0f172a', '#ef4444'],
    [0.42, 'VISION TEST CHECKPOINT', 'E  F  P  T  O  Z', '#f8fafc', '#1e293b'],
    [0.72, 'WINDOWS 1–14 CLOSED', 'PARALLEL PARK DRIFT!', '#1e293b', '#facc15'],
  ];
  const pillarGeo = new THREE.BoxGeometry(1.5, 13.5, 1.5);
  const boardGeo = new THREE.BoxGeometry(27, 4.8, 1.1);
  disposables.push(pillarGeo, boardGeo);

  for (const [t, top, main, bg, fg] of gantries) {
    const f = spline.getFrameAtT(t);
    const yaw = Math.atan2(f.tangent.x, f.tangent.z);
    const tex = makeDmvSignTex(top, main, bg, fg);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: bg === '#0f172a' ? 0xef4444 : 0x000000,
      emissiveMap: bg === '#0f172a' ? tex : undefined,
      emissiveIntensity: bg === '#0f172a' ? 0.55 : 0,
      roughness: 0.35,
    });
    disposables.push(tex, mat);

    const g = new THREE.Group();
    g.position.copy(f.position);
    g.rotation.y = yaw;
    const pL = new THREE.Mesh(pillarGeo, poleMat);
    pL.position.set(-(f.halfWidth + 2.2), 6.5, 0);
    const pR = pL.clone();
    pR.position.x = f.halfWidth + 2.2;
    const board = new THREE.Mesh(boardGeo, mat);
    board.position.set(0, 12.6, 0);
    g.add(pL, pR, board);
    group.add(g);
  }

  // 2. Roadside orange road-test cones, waiting-room benches, ticket kiosks, & fluorescent DMV office blocks!
  for (let i = 6; i < frames.length - 8; i += 7) {
    const f = frames[i];
    const yaw = Math.atan2(f.tangent.x, f.tangent.z);
    const side = i % 14 === 0 ? 1 : -1;
    const out = -side; // local +X is -f.right when rotation.y = atan2(tangent.x, tangent.z)
    const off = f.halfWidth + 11;

    parentDummy.position.set(
      f.position.x + f.right.x * side * off,
      f.position.y,
      f.position.z + f.right.z * side * off,
    );
    parentDummy.rotation.set(0, yaw, 0);
    parentDummy.scale.set(1, 1, 1);
    parentDummy.updateMatrix();

    // Bright orange road-test cones along the shoulder
    batch.addLocal(coneGeo, orangeMat, parentDummy.matrix, -out * 7.2, 1.3, 0);
    batch.addLocal(coneStripeGeo, whiteMat, parentDummy.matrix, -out * 7.2, 1.55, 0);

    if (i % 21 === 0) {
      // Concrete DMV annex building cleanly outside the shoulder
      batch.addLocal(buildingGeo, wallMat, parentDummy.matrix, out * 16, 5.5, 0);
      batch.addLocal(kioskGeo, trimMat, parentDummy.matrix, out * 4.5, 2.1, 0, 0, Math.PI / 2, 0);
    } else if (i % 14 === 7) {
      // Row of blue DMV waiting-room chairs!
      batch.addLocal(benchSeatGeo, chairMat, parentDummy.matrix, out * 3.5, 1.1, 0, 0, Math.PI / 2, 0);
      batch.addLocal(benchBackGeo, chairMat, parentDummy.matrix, out * 4.4, 2.1, 0, 0, Math.PI / 2, 0);
      batch.addLocal(kioskGeo, counterMat, parentDummy.matrix, out * 11, 2.1, 0, 0, Math.PI / 2, 0);
    }

    if (i % 28 === 0) {
      // Fluorescent parking-lot streetlamp with cool glow
      batch.addLocal(lampPostGeo, poleMat, parentDummy.matrix, -out * 3.5, 7.5, 0);
      batch.addLocal(lampArmGeo, poleMat, parentDummy.matrix, -out * 5.2, 14.8, 0);
      const glow = makeGlowSprite(0xfde68a, 6.5, 0.72);
      glow.position.set(
        parentDummy.position.x - f.right.x * side * 6.8,
        parentDummy.position.y + 14.4,
        parentDummy.position.z - f.right.z * side * 6.8,
      );
      group.add(glow);
    }
  }

  batch.flush(group, disposables);
}
