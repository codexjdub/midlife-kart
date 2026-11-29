import * as THREE from 'three';
import { makeGlowSprite } from '../../entities/KartBody';
import { SceneryContext, createBarkTexture, createFoliageTexture } from './sceneryHelpers';

export function buildHoaCulDeSacScenery(ctx: SceneryContext): void {
  const { spline, group, disposables, animatedProps, orbiters, envMap } = ctx;
  const frames = spline.frames;

  // 1. Iconic Cul-de-Sac Landscaped Monument Island ("SHADY PINES HOA • EST. 1984")!
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xa64432, roughness: 0.82 });
  const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
  const hedgeMat = new THREE.MeshLambertMaterial({ color: 0x15803d });
  const flowerMatA = new THREE.MeshLambertMaterial({ color: 0xf43f5e });
  const flowerMatB = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.65 });
  const lampGlobeMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 });
  const flamingoLegMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.6 });
  disposables.push(
    brickMat, stoneTrimMat, hedgeMat, flowerMatA, flowerMatB,
    lampPostMat, lampGlobeMat, pinkMat, flamingoLegMat,
  );

  const makeHoaSignTex = (topLine: string, mainLine: string, accent: string) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 18;
    ctx.strokeRect(12, 12, 488, 232);
    ctx.fillStyle = accent;
    ctx.fillRect(22, 22, 468, 66);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(topLine, 256, 56, 440);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 50px system-ui, sans-serif';
    ctx.fillText(mainLine, 256, 162, 446);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const flamingoLegGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.05, 6);
  const flamingoBodyGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const flamingoNeckGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.72, 8);
  const flamingoHeadGeo = new THREE.SphereGeometry(0.14, 8, 8);
  disposables.push(flamingoLegGeo, flamingoBodyGeo, flamingoNeckGeo, flamingoHeadGeo);

  const makeFlamingo = () => {
    const fg = new THREE.Group();
    const leg = new THREE.Mesh(flamingoLegGeo, flamingoLegMat);
    leg.position.y = 0.52;
    const body = new THREE.Mesh(flamingoBodyGeo, pinkMat);
    body.scale.set(0.85, 0.72, 1.35);
    body.position.set(0, 1.05, 0);
    const neck = new THREE.Mesh(flamingoNeckGeo, pinkMat);
    neck.position.set(0, 1.45, 0.34);
    neck.rotation.x = 0.25;
    const head = new THREE.Mesh(flamingoHeadGeo, pinkMat);
    head.position.set(0, 1.8, 0.44);
    fg.add(leg, body, neck, head);
    return fg;
  };

  // Cul-de-Sac Center Monument Island inside the north turnaround loop
  const island = new THREE.Group();
  island.position.set(44, 2.2, -226);
  const planter = new THREE.Mesh(new THREE.CylinderGeometry(20, 21.5, 1.8, 24), brickMat);
  planter.position.y = 0.9;
  const planterCap = new THREE.Mesh(new THREE.TorusGeometry(20.4, 0.55, 8, 28), stoneTrimMat);
  planterCap.rotation.x = Math.PI / 2;
  planterCap.position.y = 1.85;
  const islandTurf = new THREE.Mesh(new THREE.CylinderGeometry(19.5, 19.5, 0.4, 24), hedgeMat);
  islandTurf.position.y = 1.75;
  island.add(planter, planterCap, islandTurf);

  // Brick Monument Wall + "SHADY PINES HOA" plaque facing oncoming racers
  const monWall = new THREE.Mesh(new THREE.BoxGeometry(15.5, 5.4, 2.2), brickMat);
  monWall.position.set(0, 4.4, 0);
  const monCap = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.65, 2.8), stoneTrimMat);
  monCap.position.set(0, 7.3, 0);
  const monTex = makeHoaSignTex('SHADY PINES HOA • EST. 1984', 'WELCOME NEIGHBORS!', '#15803d');
  const monMat = new THREE.MeshStandardMaterial({ map: monTex, roughness: 0.35 });
  const monPlaqueGeo = new THREE.PlaneGeometry(13.6, 4.1);
  disposables.push(monTex, monMat, monPlaqueGeo);
  const monFront = new THREE.Mesh(monPlaqueGeo, monMat);
  monFront.position.set(0, 4.6, 1.15);
  const monBack = new THREE.Mesh(monPlaqueGeo, monMat);
  monBack.position.set(0, 4.6, -1.15);
  monBack.rotation.y = Math.PI;
  island.add(monWall, monCap, monFront, monBack);

  // Ornamental bushes, flowerbeds, colonial lamp & lawn flamingos on the island
  const bushGeo = new THREE.SphereGeometry(2.1, 10, 8);
  const flowerGeo = new THREE.SphereGeometry(0.75, 8, 6);
  disposables.push(bushGeo, flowerGeo);
  for (let b = 0; b < 8; b++) {
    const a = (b / 8) * Math.PI * 2;
    const bush = new THREE.Mesh(bushGeo, hedgeMat);
    bush.position.set(Math.cos(a) * 14.2, 2.7, Math.sin(a) * 14.2);
    bush.scale.set(1.1, 0.85, 1.1);
    island.add(bush);
    const fl = new THREE.Mesh(flowerGeo, b % 2 === 0 ? flowerMatA : flowerMatB);
    fl.position.set(Math.cos(a + 0.3) * 16.4, 2.3, Math.sin(a + 0.3) * 16.4);
    island.add(fl);
  }
  for (const [fx, fz, rot] of [[-7.2, 8.5, 0.4], [6.8, 7.2, -0.6], [0.5, -10.5, 2.4]]) {
    const flm = makeFlamingo();
    flm.position.set(fx, 1.9, fz);
    flm.rotation.y = rot;
    flm.scale.setScalar(1.45);
    island.add(flm);
  }
  group.add(island);

  // 2. Comedic HOA Bylaw Signs right along visible corners & straightaways!
  const bylawDefs: { t: number; side: -1 | 1; top: string; msg: string; accent: string }[] = [
    { t: 0.065, side: -1, top: '⚠ HOA BYLAW #42', msg: 'GRASS MAX 3 INCHES!', accent: '#dc2626' },
    { t: 0.22, side: 1, top: '🏡 SHADY PINES HOA', msg: 'HOA SPEED LIMIT 15', accent: '#1d4ed8' },
    { t: 0.48, side: -1, top: '⚠ NOISE ORDINANCE', msg: 'NO SHELLS AFTER 9 PM', accent: '#b45309' },
    { t: 0.80, side: 1, top: '🗑 REMINDER', msg: 'BINS IN BY 6:00 PM!', accent: '#15803d' },
  ];
  const bylawBoardGeo = new THREE.BoxGeometry(8.8, 4.4, 0.45);
  const bylawPostGeo = new THREE.BoxGeometry(0.42, 6.2, 0.42);
  const whiteWoodMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  disposables.push(bylawBoardGeo, bylawPostGeo, whiteWoodMat);

  const bylawPositions: THREE.Vector3[] = [];
  for (const bd of bylawDefs) {
    const f = spline.getFrameAtT(bd.t);
    const pos = f.position.clone().addScaledVector(f.right, bd.side * (f.halfWidth + 7.2));
    bylawPositions.push(pos);
    const tex = makeHoaSignTex(bd.top, bd.msg, bd.accent);
    const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 });
    disposables.push(tex, faceMat);
    const signMats = [whiteWoodMat, whiteWoodMat, whiteWoodMat, whiteWoodMat, faceMat, faceMat];
    const sg = new THREE.Group();
    sg.position.set(pos.x, pos.y, pos.z);
    sg.rotation.y = Math.atan2(f.tangent.x, f.tangent.z) + (bd.side > 0 ? -0.35 : 0.35);
    const board = new THREE.Mesh(bylawBoardGeo, signMats);
    board.position.y = 5.0;
    const pL = new THREE.Mesh(bylawPostGeo, whiteWoodMat);
    pL.position.set(-3.2, 3.0, 0);
    const pR = new THREE.Mesh(bylawPostGeo, whiteWoodMat);
    pR.position.set(3.2, 3.0, 0);
    sg.add(board, pL, pR);
    group.add(sg);
  }

  // 3. Charming 2-Story Suburban Houses, Mailboxes, Streetlamps, Flamingos & Maple Yard Trees!
  // Crisp 4-pane colonial window texture with navy shutters & white cross mullions
  const winCanvas = document.createElement('canvas');
  winCanvas.width = 128;
  winCanvas.height = 128;
  const wctx = winCanvas.getContext('2d')!;
  wctx.fillStyle = '#1e3a5f'; // colonial dark shutters on sides
  wctx.fillRect(0, 0, 128, 128);
  wctx.fillStyle = '#f8fafc'; // white window frame
  wctx.fillRect(20, 8, 88, 112);
  const glassGrad = wctx.createLinearGradient(26, 14, 102, 114);
  glassGrad.addColorStop(0, '#1e40af');
  glassGrad.addColorStop(0.55, '#38bdf8');
  glassGrad.addColorStop(1, '#bae6fd');
  wctx.fillStyle = glassGrad;
  wctx.fillRect(26, 14, 76, 100);
  // White cross-mullions + sill
  wctx.fillStyle = '#ffffff';
  wctx.fillRect(61, 14, 6, 100);
  wctx.fillRect(26, 61, 76, 6);
  wctx.fillRect(16, 114, 96, 10);
  const winTex = new THREE.CanvasTexture(winCanvas);
  winTex.colorSpace = THREE.SRGBColorSpace;

  // Paneled suburban garage door texture with top transom windows!
  const garCanvas = document.createElement('canvas');
  garCanvas.width = 256;
  garCanvas.height = 192;
  const gctx = garCanvas.getContext('2d')!;
  gctx.fillStyle = '#f1f5f9';
  gctx.fillRect(0, 0, 256, 192);
  gctx.strokeStyle = '#94a3b8';
  gctx.lineWidth = 4;
  for (let row = 0; row < 4; row++) {
    const y = row * 48;
    gctx.strokeRect(4, y + 4, 248, 40);
    for (let col = 0; col < 4; col++) {
      if (row === 0) {
        gctx.fillStyle = '#334155';
        gctx.fillRect(16 + col * 58, 12, 46, 22);
      } else {
        gctx.strokeStyle = '#cbd5e1';
        gctx.strokeRect(16 + col * 58, y + 10, 46, 26);
      }
    }
    gctx.strokeStyle = '#94a3b8';
  }
  const garTex = new THREE.CanvasTexture(garCanvas);
  garTex.colorSpace = THREE.SRGBColorSpace;

  const houseColors = [0xfef08a, 0xbfdbfe, 0xbbf7d0, 0xfde68a, 0xfecaca, 0xf1f5f9, 0xe9d5ff];
  const roofColors = [0x334155, 0x7c2d12, 0x475569, 0x57534e];
  const doorColors = [0xdc2626, 0x1d4ed8, 0x15803d, 0x92400e, 0x7c3aed];
  const houseMats = houseColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65 }));
  const roofMats = roofColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 }));
  const doorMats = doorColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.48 }));
  const winMat = new THREE.MeshStandardMaterial({ map: winTex, roughness: 0.28, metalness: 0.1 });
  const garageMat = new THREE.MeshStandardMaterial({ map: garTex, roughness: 0.55 });
  const drivewayMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });

  const houseBaseGeo = new THREE.BoxGeometry(16, 9.6, 12.5);
  const roofGeo = new THREE.ConeGeometry(12.2, 5.4, 4);
  roofGeo.rotateY(Math.PI / 4);
  const chimneyGeo = new THREE.BoxGeometry(1.7, 4.2, 1.7);
  const doorGeo = new THREE.BoxGeometry(2.1, 3.8, 0.25);
  const winGeo = new THREE.BoxGeometry(3.1, 2.35, 0.24);
  const garageGeo = new THREE.BoxGeometry(5.2, 3.8, 0.25);
  const porchRoofGeo = new THREE.BoxGeometry(6.2, 0.42, 2.8);
  const porchColGeo = new THREE.CylinderGeometry(0.18, 0.18, 3.8, 8);
  const driveGeo = new THREE.BoxGeometry(5.8, 0.12, 11.5);

  const mbPostGeo = new THREE.BoxGeometry(0.24, 2.1, 0.24);
  const mbBoxGeo = new THREE.BoxGeometry(0.55, 0.52, 1.05);
  const mbFlagGeo = new THREE.BoxGeometry(0.08, 0.42, 0.24);
  const mbBoxMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.55 });
  const mbRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const woodPostMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });

  const barkTex = createBarkTexture(false);
  const foliageTex = createFoliageTexture();
  const treeTrunkGeo = new THREE.CylinderGeometry(0.52, 0.88, 5.2, 8);
  const treeTrunkMat = new THREE.MeshLambertMaterial({ map: barkTex });
  const canopyGeo = new THREE.SphereGeometry(3.8, 12, 10);
  const treeMats = [
    new THREE.MeshLambertMaterial({ map: foliageTex, color: 0x4ade80 }),
    new THREE.MeshLambertMaterial({ map: foliageTex, color: 0x86efac }),
    new THREE.MeshLambertMaterial({ map: foliageTex, color: 0xfbbf24 }), // golden autumn maple!
  ];

  const lampPoleGeo = new THREE.CylinderGeometry(0.14, 0.22, 6.4, 8);
  const lampGlobeGeo = new THREE.SphereGeometry(0.62, 10, 8);

  disposables.push(
    winTex, garTex,
    ...houseMats, ...roofMats, ...doorMats, winMat, garageMat, drivewayMat,
    houseBaseGeo, roofGeo, chimneyGeo, doorGeo, winGeo, garageGeo, porchRoofGeo, porchColGeo, driveGeo,
    mbPostGeo, mbBoxGeo, mbFlagGeo, mbBoxMat, mbRedMat, woodPostMat,
    barkTex, foliageTex, treeTrunkGeo, treeTrunkMat, canopyGeo, ...treeMats,
    lampPoleGeo, lampGlobeGeo,
  );

  let houseCount = 0;
  for (let i = 6; i < frames.length; i += 14) {
    const f = frames[i];
    for (const side of [-1, 1]) {
      const houseDist = f.halfWidth + 27.5;
      const hPos = f.position.clone().addScaledVector(f.right, side * houseDist);
      const proj = spline.project(hPos);
      // Never overlap any road segment or the cul-de-sac island!
      if (Math.abs(proj.lateral) < proj.frame.halfWidth + 16) continue;
      if (Math.hypot(hPos.x - 44, hPos.z + 226) < 34) continue;

      const hGroup = new THREE.Group();
      hGroup.position.set(hPos.x, hPos.y - 0.35, hPos.z);
      // Face the front of the house cleanly toward the street!
      const faceDir = f.right.clone().multiplyScalar(-side);
      hGroup.rotation.y = Math.atan2(faceDir.x, faceDir.z);

      const body = new THREE.Mesh(houseBaseGeo, houseMats[houseCount % houseMats.length]);
      body.position.y = 4.8;
      const roof = new THREE.Mesh(roofGeo, roofMats[houseCount % roofMats.length]);
      roof.position.y = 12.2;
      roof.scale.set(1.06, 1.0, 0.88);
      const chimney = new THREE.Mesh(chimneyGeo, brickMat);
      chimney.position.set(4.5, 13.0, -2.0);

      const door = new THREE.Mesh(doorGeo, doorMats[houseCount % doorMats.length]);
      door.position.set(-2.4, 2.0, 6.32);
      const porchRoof = new THREE.Mesh(porchRoofGeo, whiteWoodMat);
      porchRoof.position.set(-2.4, 4.3, 7.5);
      const pc1 = new THREE.Mesh(porchColGeo, whiteWoodMat);
      pc1.position.set(-5.0, 2.2, 8.6);
      const pc2 = new THREE.Mesh(porchColGeo, whiteWoodMat);
      pc2.position.set(0.2, 2.2, 8.6);
      const porchGlow = makeGlowSprite(0xfef08a, 3.2, 0.65);
      porchGlow.position.set(-2.4, 3.7, 7.1);

      const garage = new THREE.Mesh(garageGeo, garageMat);
      garage.position.set(4.1, 2.0, 6.32);
      const driveway = new THREE.Mesh(driveGeo, drivewayMat);
      driveway.position.set(4.1, 0.08, 12.0);

      hGroup.add(body, roof, chimney, door, porchRoof, pc1, pc2, porchGlow, garage, driveway);

      // Upstairs & downstairs shuttered 4-pane windows
      for (const [wx, wy] of [[-4.8, 7.2], [0, 7.2], [4.8, 7.2], [-5.2, 2.8]]) {
        const w = new THREE.Mesh(winGeo, winMat);
        w.position.set(wx, wy, 6.32);
        hGroup.add(w);
      }

      // Mailbox at curb edge of driveway
      const mb = new THREE.Group();
      mb.position.set(1.0, 0, 14.5);
      const mp = new THREE.Mesh(mbPostGeo, woodPostMat);
      mp.position.y = 1.05;
      const mbox = new THREE.Mesh(mbBoxGeo, mbBoxMat);
      mbox.position.y = 2.15;
      const mflag = new THREE.Mesh(mbFlagGeo, mbRedMat);
      mflag.position.set(0.32, 2.38, 0.1);
      mb.add(mp, mbox, mflag);
      hGroup.add(mb);

      // Occasional front-yard pink flamingo!
      if (houseCount % 2 === 0) {
        const flm = makeFlamingo();
        flm.position.set(-5.2, 0.1, 11.2);
        flm.rotation.y = (houseCount % 5) * 0.7;
        hGroup.add(flm);
      }

      group.add(hGroup);
      houseCount++;
    }
  }

  // Suburban Streetlamps (keeping clear of HOA bylaw signs!) + Leafy Maple/Oak Shade Trees between houses
  for (let i = 10; i < frames.length; i += 16) {
    const f = frames[i];
    const side = (i / 16) % 2 === 0 ? 1 : -1;
    const lpPos = f.position.clone().addScaledVector(f.right, side * (f.halfWidth + 4.4));
    const nearBylaw = bylawPositions.some((bp) => bp.distanceTo(lpPos) < 18);
    if (!nearBylaw) {
      const lp = new THREE.Group();
      lp.position.set(lpPos.x, lpPos.y, lpPos.z);
      const pole = new THREE.Mesh(lampPoleGeo, lampPostMat);
      pole.position.y = 3.2;
      const globe = new THREE.Mesh(lampGlobeGeo, lampGlobeMat);
      globe.position.y = 6.7;
      const halo = makeGlowSprite(0xfef3c7, 5.2, 0.45);
      halo.position.y = 6.7;
      lp.add(pole, globe, halo);
      group.add(lp);
    }

    // Shade tree on the opposite yard
    const trPos = f.position.clone().addScaledVector(f.right, -side * (f.halfWidth + 16.5));
    const proj = spline.project(trPos);
    if (Math.abs(proj.lateral) >= proj.frame.halfWidth + 10) {
      const tree = new THREE.Group();
      tree.position.set(trPos.x, trPos.y - 0.3, trPos.z);
      const trunk = new THREE.Mesh(treeTrunkGeo, treeTrunkMat);
      trunk.position.y = 2.6;
      const tMat = treeMats[(i / 16) % treeMats.length | 0];
      const c1 = new THREE.Mesh(canopyGeo, tMat);
      c1.position.set(0, 7.2, 0);
      const c2 = new THREE.Mesh(canopyGeo, tMat);
      c2.position.set(2.0, 5.8, 1.2);
      c2.scale.setScalar(0.72);
      const c3 = new THREE.Mesh(canopyGeo, tMat);
      c3.position.set(-1.9, 6.0, -1.1);
      c3.scale.setScalar(0.75);
      tree.add(trunk, c1, c2, c3);
      group.add(tree);
    }
  }

  // Floating Neighborhood Party Balloons drifting over the cul-de-sac sky!
  const balGeo = new THREE.SphereGeometry(2.8, 12, 10);
  const balColors = [0xef4444, 0x3b82f6, 0xfacc15, 0xec4899, 0x22c55e];
  disposables.push(balGeo);
  for (let b = 0; b < 4; b++) {
    const bGroup = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const bm = new THREE.MeshStandardMaterial({ color: balColors[(b + k) % balColors.length], roughness: 0.22 });
      disposables.push(bm);
      const sp = new THREE.Mesh(balGeo, bm);
      sp.scale.set(0.88, 1.15, 0.88);
      sp.position.set((k - 1) * 2.4, (k % 2) * 1.4, (k - 1) * 1.1);
      bGroup.add(sp);
    }
    group.add(bGroup);
    orbiters.push({
      obj: bGroup,
      cx: 65,
      cz: -120,
      rx: 120 + b * 24,
      rz: 110 + b * 20,
      baseY: 46 + b * 8,
      speed: 0.14 + b * 0.03,
      phase: b * 1.6,
      bobAmp: 4.5,
      faceTangent: false,
    });
  }
}
