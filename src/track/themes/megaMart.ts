import * as THREE from 'three';
import { makeGlowSprite } from '../../entities/KartBody';
import { InstancedBatch, SceneryContext, createBarkTexture, createFoliageTexture } from './sceneryHelpers';

function makeStoreSignTex(top: string, main: string, bg: string, border: string): THREE.CanvasTexture {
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
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(top, 256, 52, 460);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(main, 256, 126, 468);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBulkBoxTex(label: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(10, 26, 108, 76);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 64, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildMegaMartScenery(ctx: SceneryContext): void {
  const { spline, group, disposables, animatedProps, envMap } = ctx;
  const frames = spline.frames;
  const batch = new InstancedBatch();
  const parentDummy = new THREE.Object3D();

  // Shared materials
  const steelOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42, metalness: 0.45 });
  const steelBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.45 });
  const concreteWallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });
  const roofTrussMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.5 });
  const skylightMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const glassDoorMat = new THREE.MeshPhongMaterial({
    color: 0x38bdf8,
    specular: 0xffffff,
    shininess: 140,
    envMap: envMap ?? null,
    reflectivity: 0.35,
    combine: THREE.AddOperation,
    transparent: true,
    opacity: 0.42,
  });
  const tpWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const woodPalletMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.88 });
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const redAccentMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
  const barkTex = createBarkTexture(false);
  const foliageTex = createFoliageTexture();
  const trunkMat = new THREE.MeshLambertMaterial({ map: barkTex });
  const leafMat = new THREE.MeshLambertMaterial({ map: foliageTex, color: 0x38a136 });

  const boxTextures = [
    makeBulkBoxTex('CHIPS 48x', '#ef4444'),
    makeBulkBoxTex('SODA 36x', '#2563eb'),
    makeBulkBoxTex('CEREAL XL', '#f59e0b'),
    makeBulkBoxTex('SNACKS!', '#16a34a'),
  ];
  const boxMats = boxTextures.map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.48 }));

  // Single instanced SUV paint material tinted via per-instance colors!
  const suvPaintMat = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    specular: 0xf8fafc,
    shininess: 95,
    envMap: envMap ?? null,
    reflectivity: 0.2,
    combine: THREE.AddOperation,
  });

  disposables.push(
    steelOrangeMat, steelBlueMat, concreteWallMat, roofTrussMat, skylightMat, glassDoorMat,
    tpWhiteMat, woodPalletMat, yellowLineMat, redAccentMat, darkMetalMat, tireMat,
    barkTex, foliageTex, trunkMat, leafMat, suvPaintMat, ...boxTextures, ...boxMats,
  );

  // ==================== 1. MEGA-MART ENTRANCE ARCH & SLIDING GLASS DOORS (t = 0.21) ====================
  const buildWarehousePortal = (t: number, topText: string, mainText: string, bg: string, border: string, withGlass: boolean) => {
    const f = spline.getFrameAtT(t);
    const yaw = Math.atan2(f.tangent.x, f.tangent.z);
    const portal = new THREE.Group();
    portal.position.copy(f.position);
    portal.rotation.y = yaw;

    const span = f.halfWidth * 2 + 12;
    const pillarGeo = new THREE.BoxGeometry(4.5, 19, 4.5);
    const headerGeo = new THREE.BoxGeometry(span + 6, 6.2, 4.8);
    const signTex = makeStoreSignTex(topText, mainText, bg, border);
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.3 });
    const signGeo = new THREE.PlaneGeometry(span - 2, 5.2);
    disposables.push(pillarGeo, headerGeo, signTex, signMat, signGeo);

    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(pillarGeo, concreteWallMat);
      p.position.set(s * (span * 0.5), 9.5, 0);
      portal.add(p);
      if (withGlass) {
        // Automatic sliding glass doors held wide open on either side!
        const door = new THREE.Mesh(new THREE.BoxGeometry(4.6, 11.5, 0.4), glassDoorMat);
        door.position.set(s * (f.halfWidth + 1.8), 5.8, 0);
        portal.add(door);
      }
    }
    const header = new THREE.Mesh(headerGeo, concreteWallMat);
    header.position.set(0, 17.5, 0);
    const signFront = new THREE.Mesh(signGeo, signMat);
    signFront.position.set(0, 17.5, -2.55);
    signFront.rotation.y = Math.PI;
    const signBack = new THREE.Mesh(signGeo, signMat);
    signBack.position.set(0, 17.5, 2.55);
    portal.add(header, signFront, signBack);
    group.add(portal);
  };

  buildWarehousePortal(0.20, 'WHOLESALE CLUB • MEMBERS ONLY', 'MEGA-MART', '#1e3a8a', '#ef4444', true);
  buildWarehousePortal(0.34, '★ AISLE 3 SPECIAL ★', 'FREE SAMPLES!', '#b91c1c', '#facc15', false);
  buildWarehousePortal(0.62, 'CAUTION: SKYWAY LAUNCH', 'LOADING DOCK EXIT', '#0f172a', '#38bdf8', false);

  // ==================== 2. INDOOR WAREHOUSE AISLES: INSTANCED PALLET RACKS, TP TOWERS & ROOF BEAMS ====================
  const rackPostGeo = new THREE.BoxGeometry(0.65, 16.5, 0.65);
  const rackBeamGeo = new THREE.BoxGeometry(10.5, 0.55, 0.55);
  const palletGeo = new THREE.BoxGeometry(3.2, 0.35, 2.6);
  const bulkBoxGeo = new THREE.BoxGeometry(2.8, 2.5, 2.3);
  const tpPackGeo = new THREE.BoxGeometry(2.7, 2.3, 2.2);
  const trussGeo = new THREE.BoxGeometry(36, 1.1, 1.1);
  const lightBarGeo = new THREE.PlaneGeometry(18, 2.4);
  disposables.push(rackPostGeo, rackBeamGeo, palletGeo, bulkBoxGeo, tpPackGeo, trussGeo, lightBarGeo);

  const startIdx = Math.floor(frames.length * 0.21);
  const endIdx = Math.floor(frames.length * 0.61);

  for (let i = startIdx; i <= endIdx; i += 9) {
    const f = frames[i];
    const yaw = Math.atan2(f.tangent.x, f.tangent.z);

    // Overhead steel warehouse roof truss + bright fluorescent skylight bar
    if ((i - startIdx) % 18 === 0) {
      parentDummy.position.copy(f.position);
      parentDummy.rotation.set(0, yaw, 0);
      parentDummy.scale.set(1, 1, 1);
      parentDummy.updateMatrix();
      batch.addLocal(trussGeo, roofTrussMat, parentDummy.matrix, 0, 20.5, 0);
      batch.addLocal(lightBarGeo, skylightMat, parentDummy.matrix, 0, 19.8, 0, Math.PI / 2, 0, 0);
      const glow = makeGlowSprite(0xe0f2fe, 10, 0.32);
      glow.position.set(f.position.x, f.position.y + 19.2, f.position.z);
      group.add(glow);
    }

    // Towering 3-tier Steel Pallet Racks lining BOTH sides of the warehouse aisle!
    for (const side of [-1, 1]) {
      const offset = f.halfWidth + 7.2;
      parentDummy.position.set(
        f.position.x + f.right.x * side * offset,
        f.position.y,
        f.position.z + f.right.z * side * offset,
      );
      parentDummy.rotation.set(0, yaw + Math.PI / 2, 0);
      parentDummy.scale.set(1, 1, 1);
      parentDummy.updateMatrix();

      for (const px of [-4.8, 0, 4.8]) {
        for (const pz of [-1.4, 1.4]) {
          batch.addLocal(rackPostGeo, steelBlueMat, parentDummy.matrix, px, 8.25, pz);
        }
      }
      const isTpAisle = i > frames.length * 0.40 && i < frames.length * 0.52;
      for (const shelfY of [4.2, 8.8, 13.4]) {
        batch.addLocal(rackBeamGeo, steelOrangeMat, parentDummy.matrix, 0, shelfY, 1.4);
        batch.addLocal(rackBeamGeo, steelOrangeMat, parentDummy.matrix, 0, shelfY, -1.4);

        // Bulk merchandise cartons or giant white Toilet Paper towers on every shelf!
        for (const bx of [-2.6, 2.6]) {
          batch.addLocal(palletGeo, woodPalletMat, parentDummy.matrix, bx, shelfY + 0.4, 0);
          batch.addLocal(
            isTpAisle ? tpPackGeo : bulkBoxGeo,
            isTpAisle ? tpWhiteMat : boxMats[(i + Math.round(shelfY) + (bx > 0 ? 1 : 0)) % boxMats.length],
            parentDummy.matrix,
            bx,
            shelfY + 1.85,
            0,
          );
        }
      }
    }
  }

  // ==================== 3. OUTDOOR SUNDAY PARKING LOT: INSTANCED SUVS, STALLS & LAMP POSTS ====================
  const suvBodyGeo = new THREE.BoxGeometry(3.2, 1.55, 6.2);
  const suvCabinGeo = new THREE.BoxGeometry(2.85, 1.25, 3.6);
  const suvWheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.45, 10);
  suvWheelGeo.rotateZ(Math.PI / 2);
  const lampPoleGeo = new THREE.CylinderGeometry(0.2, 0.28, 12.5, 8);
  const trunkGeo = new THREE.CylinderGeometry(0.48, 0.78, 4.6, 8);
  const crownGeo = new THREE.DodecahedronGeometry(2.9, 1);
  const stallGeo = new THREE.PlaneGeometry(0.32, 6.4);
  stallGeo.rotateX(-Math.PI / 2);
  disposables.push(suvBodyGeo, suvCabinGeo, suvWheelGeo, lampPoleGeo, trunkGeo, crownGeo, stallGeo);

  const suvColors = [0xdc2626, 0x2563eb, 0xf8fafc, 0x334155, 0x16a34a, 0xd97706, 0x7c3aed];

  for (let i = 0; i < frames.length; i += 12) {
    const t = i / frames.length;
    if (t >= 0.19 && t <= 0.64) continue; // Inside warehouse!
    const f = frames[i];
    const yaw = Math.atan2(f.tangent.x, f.tangent.z);

    for (const side of [-1, 1]) {
      // Yellow painted parking bay lines
      const stallOff = f.halfWidth + 6.5;
      batch.addWorld(
        stallGeo,
        yellowLineMat,
        f.position.x + f.right.x * side * stallOff,
        f.position.y + 0.06,
        f.position.z + f.right.z * side * stallOff,
        0,
        yaw + Math.PI / 2,
        0,
      );

      // Parked suburban SUVs & minivans in the Sunday lot!
      if ((i + (side > 0 ? 6 : 0)) % 24 === 0) {
        const off = f.halfWidth + 10.2;
        parentDummy.position.set(
          f.position.x + f.right.x * side * off,
          f.position.y,
          f.position.z + f.right.z * side * off,
        );
        parentDummy.rotation.set(0, yaw + side * Math.PI * 0.5, 0);
        parentDummy.scale.set(1, 1, 1);
        parentDummy.updateMatrix();
        const col = suvColors[(i + (side > 0 ? 3 : 0)) % suvColors.length];
        batch.addLocal(suvBodyGeo, suvPaintMat, parentDummy.matrix, 0, 1.15, 0, 0, 0, 0, 1, 1, 1, col);
        batch.addLocal(suvCabinGeo, suvPaintMat, parentDummy.matrix, 0, 2.35, -0.3, 0, 0, 0, 1, 1, 1, col);
        for (const wx of [-1.5, 1.5]) {
          for (const wz of [-1.85, 1.85]) {
            batch.addLocal(suvWheelGeo, tireMat, parentDummy.matrix, wx, 0.55, wz);
          }
        }
      }

      // Tall parking lot floodlights + perimeter landscaping trees
      if (i % 36 === 0) {
        const off = f.halfWidth + 18.5;
        const lx = f.position.x + f.right.x * side * off;
        const lz = f.position.z + f.right.z * side * off;
        batch.addWorld(lampPoleGeo, darkMetalMat, lx, f.position.y + 6.25, lz);
        const glow = makeGlowSprite(0xfef9c3, 4.4, 0.7);
        glow.position.set(lx, f.position.y + 12.6, lz);
        group.add(glow);
      } else if (i % 24 === 12) {
        const off = f.halfWidth + 24;
        const tx = f.position.x + f.right.x * side * off;
        const tz = f.position.z + f.right.z * side * off;
        batch.addWorld(trunkGeo, trunkMat, tx, f.position.y + 2.3, tz);
        batch.addWorld(crownGeo, leafMat, tx, f.position.y + 5.9, tz);
      }
    }
  }

  batch.flush(group, disposables);

  // Giant floating grand-opening balloon clusters over the Mega-Mart entrance!
  const balGeo = new THREE.SphereGeometry(2.6, 14, 12);
  disposables.push(balGeo);
  const entFrame = spline.getFrameAtT(0.20);
  const balCols = [0xef4444, 0xfacc15, 0x3b82f6];
  balCols.forEach((hex, idx) => {
    const bm = new THREE.MeshPhongMaterial({ color: hex, specular: 0xffffff, shininess: 110 });
    disposables.push(bm);
    const b = new THREE.Mesh(balGeo, bm);
    b.position.set(
      entFrame.position.x + (idx - 1) * 14,
      entFrame.position.y + 26 + idx * 2,
      entFrame.position.z,
    );
    b.userData.baseY = b.position.y;
    b.userData.bobPhase = idx * 1.9;
    animatedProps.push(b);
    group.add(b);
  });
}
