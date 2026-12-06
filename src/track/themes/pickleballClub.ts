import * as THREE from 'three';
import { makeGlowSprite } from '../../entities/KartBody';
import { InstancedBatch, SceneryContext, createBarkTexture, createFoliageTexture } from './sceneryHelpers';

function makeClubSignTex(top: string, main: string, bg: string, border: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = border;
  ctx.lineWidth = 14;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = border;
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(top, 256, 52, 460);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.fillText(main, 256, 126, 468);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildPickleballClubScenery(ctx: SceneryContext): void {
  const { spline, group, disposables, animatedProps } = ctx;
  const frames = spline.frames;
  const batch = new InstancedBatch();
  const parentDummy = new THREE.Object3D();

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x0891b2, roughness: 0.5 });
  const greenCourtMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
  const limeMat = new THREE.MeshStandardMaterial({ color: 0xa3e635, emissive: 0x65a30d, emissiveIntensity: 0.25, roughness: 0.35 });
  const woodMat = new THREE.MeshStandardMaterial({ map: createBarkTexture(), color: 0x9a6b42, roughness: 0.78 });
  const hedgeMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(), color: 0x16a34a, roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.75 });
  const netMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, wireframe: true });

  const postGeo = new THREE.CylinderGeometry(0.32, 0.35, 9.5, 8);
  const beamGeo = new THREE.BoxGeometry(10.5, 0.55, 1.1);
  const pergolaSlatGeo = new THREE.BoxGeometry(10.5, 0.22, 0.45);
  const hedgeGeo = new THREE.BoxGeometry(4.2, 2.6, 12.0);
  const courtPadGeo = new THREE.BoxGeometry(20, 0.35, 34);
  const netGeo = new THREE.PlaneGeometry(18, 2.2, 10, 3);
  const bleacherGeo = new THREE.BoxGeometry(14, 3.6, 5.2);
  const lightPoleGeo = new THREE.CylinderGeometry(0.28, 0.4, 18, 8);
  const lightHeadGeo = new THREE.BoxGeometry(3.8, 1.1, 1.4);
  const pickleballGeo = new THREE.SphereGeometry(2.6, 14, 10);
  const paddleFaceGeo = new THREE.BoxGeometry(3.2, 4.2, 0.35);
  const paddleHandleGeo = new THREE.CylinderGeometry(0.32, 0.36, 2.2, 8);

  disposables.push(
    whiteMat, tealMat, greenCourtMat, limeMat, woodMat, hedgeMat, roofMat, metalMat, netMat,
    postGeo, beamGeo, pergolaSlatGeo, hedgeGeo, courtPadGeo, netGeo, bleacherGeo,
    lightPoleGeo, lightHeadGeo, pickleballGeo, paddleFaceGeo, paddleHandleGeo,
  );

  // 1. Country-club overhead banners ("PICKLEBALL CLUB ROYALE", "STAY OUT OF THE KITCHEN!")
  const banners: [number, string, string, string, string][] = [
    [0.14, 'COUNTRY CLUB CHAMPIONSHIP', 'PICKLEBALL ROYALE', '#0e7490', '#facc15'],
    [0.44, 'PRO SHOP RULE #1', 'NO DRIFTING IN THE KITCHEN!', '#15803d', '#a3e635'],
    [0.74, 'FINAL MATCH POINT', 'PERGOLA SKYWAY JUMP', '#0369a1', '#fde047'],
  ];
  const gantryPillarGeo = new THREE.CylinderGeometry(0.65, 0.85, 13.5, 10);
  const gantryBoardGeo = new THREE.BoxGeometry(28, 4.6, 0.9);
  disposables.push(gantryPillarGeo, gantryBoardGeo);

  for (const [t, top, main, bg, border] of banners) {
    const f = spline.getFrameAtT(t);
    const yaw = Math.atan2(f.tangent.x, f.tangent.z);
    const signTex = makeClubSignTex(top, main, bg, border);
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 });
    disposables.push(signTex, signMat);

    const g = new THREE.Group();
    g.position.copy(f.position);
    g.rotation.y = yaw;
    const pL = new THREE.Mesh(gantryPillarGeo, whiteMat);
    pL.position.set(-(f.halfWidth + 2.4), 6.5, 0);
    const pR = pL.clone();
    pR.position.x = f.halfWidth + 2.4;
    const board = new THREE.Mesh(gantryBoardGeo, signMat);
    board.position.set(0, 12.6, 0);
    g.add(pL, pR, board);
    group.add(g);
  }

  // 2. Side pickleball courts, wooden pergolas, manicured hedges, bleachers & rotating giant pickleballs!
  for (let i = 6; i < frames.length - 8; i += 9) {
    const f = frames[i];
    const yaw = Math.atan2(f.tangent.x, f.tangent.z);
    const side = i % 18 === 0 ? 1 : -1;
    const out = -side; // local +X is -f.right when rotation.y = atan2(tangent.x, tangent.z)
    const off = f.halfWidth + 14;

    parentDummy.position.set(
      f.position.x + f.right.x * side * off,
      f.position.y,
      f.position.z + f.right.z * side * off,
    );
    parentDummy.rotation.set(0, yaw, 0);
    parentDummy.scale.set(1, 1, 1);
    parentDummy.updateMatrix();

    // Manicured country-club hedge lining the track shoulder
    batch.addLocal(hedgeGeo, hedgeMat, parentDummy.matrix, -out * 8.5, 1.3, 0);

    if (i % 27 === 0) {
      // Sideways turquoise pickleball court + net + spectator bleachers (all outside the shoulder!)
      batch.addLocal(courtPadGeo, greenCourtMat, parentDummy.matrix, out * 10, 0.15, 0);
      batch.addLocal(courtPadGeo, tealMat, parentDummy.matrix, out * 10, 0.22, 0, 0, 0, 0, 0.72, 1.0, 0.72);
      batch.addLocal(bleacherGeo, whiteMat, parentDummy.matrix, out * 24, 1.8, 0, 0, Math.PI / 2, 0);
      const net = new THREE.Mesh(netGeo, netMat);
      net.position.set(
        parentDummy.position.x + f.right.x * side * 10,
        parentDummy.position.y + 1.4,
        parentDummy.position.z + f.right.z * side * 10,
      );
      net.rotation.y = yaw;
      group.add(net);
    } else if (i % 18 === 9) {
      // White wooden pergola pavilion + giant spinning lime pickleball trophy!
      for (const px of [-4.5, 4.5]) {
        for (const pz of [-4.5, 4.5]) {
          batch.addLocal(postGeo, whiteMat, parentDummy.matrix, out * 5 + px, 4.75, pz);
        }
      }
      for (let s = -4; s <= 4; s += 2) {
        batch.addLocal(pergolaSlatGeo, woodMat, parentDummy.matrix, out * 5, 9.6, s);
      }
      batch.addLocal(beamGeo, roofMat, parentDummy.matrix, out * 5, 9.2, -4.5);
      batch.addLocal(beamGeo, roofMat, parentDummy.matrix, out * 5, 9.2, 4.5);

      const ball = new THREE.Mesh(pickleballGeo, limeMat);
      ball.position.set(
        parentDummy.position.x + f.right.x * side * 5,
        parentDummy.position.y + 13.0,
        parentDummy.position.z + f.right.z * side * 5,
      );
      group.add(ball);
      animatedProps.push(ball);
    }

    // Court floodlight towers with warm stadium glow
    if (i % 36 === 0) {
      batch.addLocal(lightPoleGeo, metalMat, parentDummy.matrix, -out * 4, 9, 0);
      batch.addLocal(lightHeadGeo, whiteMat, parentDummy.matrix, -out * 4, 18.2, 0);
      const glow = makeGlowSprite(0xfef08a, 7.5, 0.72);
      glow.position.set(
        parentDummy.position.x - f.right.x * side * 4,
        parentDummy.position.y + 18.0,
        parentDummy.position.z - f.right.z * side * 4,
      );
      group.add(glow);
    }
  }

  // Giant crossed pickleball paddles landmark beside the clubhouse turn!
  const landmarkF = spline.getFrameAtT(0.60);
  const landmarkG = new THREE.Group();
  landmarkG.position.set(
    landmarkF.position.x + landmarkF.right.x * (landmarkF.halfWidth + 18),
    landmarkF.position.y + 5.5,
    landmarkF.position.z + landmarkF.right.z * (landmarkF.halfWidth + 18),
  );
  landmarkG.rotation.y = Math.atan2(landmarkF.tangent.x, landmarkF.tangent.z);
  for (const s of [-1, 1]) {
    const p = new THREE.Group();
    const face = new THREE.Mesh(paddleFaceGeo, s > 0 ? tealMat : limeMat);
    face.position.y = 2.0;
    const handle = new THREE.Mesh(paddleHandleGeo, woodMat);
    handle.position.y = -1.1;
    p.add(face, handle);
    p.rotation.z = s * 0.42;
    p.scale.setScalar(2.1);
    landmarkG.add(p);
  }
  group.add(landmarkG);

  batch.flush(group, disposables);
}
