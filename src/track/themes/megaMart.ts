import * as THREE from 'three';
import { makeGlowSprite } from '../../entities/KartBody';
import { SceneryContext, createBarkTexture, createFoliageTexture } from './sceneryHelpers';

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

  disposables.push(
    steelOrangeMat, steelBlueMat, concreteWallMat, roofTrussMat, skylightMat, glassDoorMat,
    tpWhiteMat, woodPalletMat, yellowLineMat, redAccentMat, darkMetalMat, tireMat,
    barkTex, foliageTex, trunkMat, leafMat, ...boxTextures, ...boxMats,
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

  // ==================== 2. INDOOR WAREHOUSE AISLES: PALLET RACKS, TP TOWERS & ROOF BEAMS (t = 0.21..0.62) ====================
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
      const beam = new THREE.Group();
      beam.position.copy(f.position);
      beam.rotation.y = yaw;
      const truss = new THREE.Mesh(trussGeo, roofTrussMat);
      truss.position.y = 20.5;
      const light = new THREE.Mesh(lightBarGeo, skylightMat);
      light.rotation.x = Math.PI / 2;
      light.position.y = 19.8;
      const glow = makeGlowSprite(0xe0f2fe, 10, 0.32);
      glow.position.y = 19.2;
      beam.add(truss, light, glow);
      group.add(beam);
    }

    // Towering 3-tier Steel Pallet Racks lining BOTH sides of the warehouse aisle!
    for (const side of [-1, 1]) {
      const rack = new THREE.Group();
      const offset = f.halfWidth + 7.2;
      rack.position.set(
        f.position.x + f.right.x * side * offset,
        f.position.y,
        f.position.z + f.right.z * side * offset,
      );
      rack.rotation.y = yaw + Math.PI / 2;

      for (const px of [-4.8, 0, 4.8]) {
        for (const pz of [-1.4, 1.4]) {
          const post = new THREE.Mesh(rackPostGeo, steelBlueMat);
          post.position.set(px, 8.25, pz);
          rack.add(post);
        }
      }
      for (const shelfY of [4.2, 8.8, 13.4]) {
        const bF = new THREE.Mesh(rackBeamGeo, steelOrangeMat);
        bF.position.set(0, shelfY, 1.4);
        const bB = new THREE.Mesh(rackBeamGeo, steelOrangeMat);
        bB.position.set(0, shelfY, -1.4);
        rack.add(bF, bB);

        // Bulk merchandise cartons or giant white Toilet Paper towers on every shelf!
        for (const bx of [-2.6, 2.6]) {
          const pal = new THREE.Mesh(palletGeo, woodPalletMat);
          pal.position.set(bx, shelfY + 0.4, 0);
          rack.add(pal);
          const isTpAisle = i > frames.length * 0.40 && i < frames.length * 0.52;
          const cargo = new THREE.Mesh(
            isTpAisle ? tpPackGeo : bulkBoxGeo,
            isTpAisle ? tpWhiteMat : boxMats[(i + Math.round(shelfY) + (bx > 0 ? 1 : 0)) % boxMats.length],
          );
          cargo.position.set(bx, shelfY + 1.85, 0);
          rack.add(cargo);
        }
      }
      group.add(rack);
    }
  }

  // ==================== 3. OUTDOOR SUNDAY PARKING LOT: SUVS, STALLS & LAMP POSTS ====================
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
  const suvMats = suvColors.map((hex) =>
    new THREE.MeshPhongMaterial({
      color: hex,
      specular: 0xf8fafc,
      shininess: 95,
      envMap: envMap ?? null,
      reflectivity: 0.2,
      combine: THREE.AddOperation,
    }),
  );
  disposables.push(...suvMats);

  for (let i = 0; i < frames.length; i += 12) {
    const t = i / frames.length;
    if (t >= 0.19 && t <= 0.64) continue; // Inside warehouse!
    const f = frames[i];
    const yaw = Math.atan2(f.tangent.x, f.tangent.z);

    for (const side of [-1, 1]) {
      // Yellow painted parking bay lines
      const stall = new THREE.Mesh(stallGeo, yellowLineMat);
      const stallOff = f.halfWidth + 6.5;
      stall.position.set(
        f.position.x + f.right.x * side * stallOff,
        f.position.y + 0.06,
        f.position.z + f.right.z * side * stallOff,
      );
      stall.rotation.y = yaw + Math.PI / 2;
      group.add(stall);

      // Parked suburban SUVs & minivans in the Sunday lot!
      if ((i + (side > 0 ? 6 : 0)) % 24 === 0) {
        const suv = new THREE.Group();
        const off = f.halfWidth + 10.2;
        suv.position.set(
          f.position.x + f.right.x * side * off,
          f.position.y,
          f.position.z + f.right.z * side * off,
        );
        suv.rotation.y = yaw + side * Math.PI * 0.5;
        const mat = suvMats[(i + (side > 0 ? 3 : 0)) % suvMats.length];
        const body = new THREE.Mesh(suvBodyGeo, mat);
        body.position.y = 1.15;
        const cabin = new THREE.Mesh(suvCabinGeo, mat);
        cabin.position.set(0, 2.35, -0.3);
        suv.add(body, cabin);
        for (const wx of [-1.5, 1.5]) {
          for (const wz of [-1.85, 1.85]) {
            const w = new THREE.Mesh(suvWheelGeo, tireMat);
            w.position.set(wx, 0.55, wz);
            suv.add(w);
          }
        }
        group.add(suv);
      }

      // Tall parking lot floodlights + perimeter landscaping trees
      if (i % 36 === 0) {
        const lamp = new THREE.Group();
        const off = f.halfWidth + 18.5;
        lamp.position.set(
          f.position.x + f.right.x * side * off,
          f.position.y,
          f.position.z + f.right.z * side * off,
        );
        const pole = new THREE.Mesh(lampPoleGeo, darkMetalMat);
        pole.position.y = 6.25;
        const glow = makeGlowSprite(0xfef9c3, 4.4, 0.7);
        glow.position.y = 12.6;
        lamp.add(pole, glow);
        group.add(lamp);
      } else if (i % 24 === 12) {
        const tree = new THREE.Group();
        const off = f.halfWidth + 24;
        tree.position.set(
          f.position.x + f.right.x * side * off,
          f.position.y,
          f.position.z + f.right.z * side * off,
        );
        const tr = new THREE.Mesh(trunkGeo, trunkMat);
        tr.position.y = 2.3;
        const cr = new THREE.Mesh(crownGeo, leafMat);
        cr.position.y = 5.9;
        tree.add(tr, cr);
        group.add(tree);
      }
    }
  }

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
