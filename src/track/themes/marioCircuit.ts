import * as THREE from 'three';
import { makeGlowSprite } from '../../entities/KartBody';
import { mergeStaticChildrenByMaterial } from '../../utils/meshMerge';
import {
  SceneryContext,
  createBarkTexture,
  createBlimpTexture,
  createFoliageTexture,
  createQBlockTexture,
  createSponsorBillboardTexture,
  createStadiumTierTexture,
} from './sceneryHelpers';

export function buildMarioCircuitScenery(ctx: SceneryContext): void {
  const { spline, group, disposables, animatedProps, orbiters, envMap } = ctx;
  const frames = spline.frames;

  // Glossy Metallic Green Warp Pipes, Bark-Textured Organic Leafy Trees, Modern Stadium Grandstands & Peach's Castle!
  const pipeMat = new THREE.MeshPhongMaterial({
    color: 0x16a34a,
    specular: 0xdcfce7,
    shininess: 125,
    envMap: envMap ?? null,
    reflectivity: 0.16,
    combine: THREE.AddOperation,
  });
  const pipeHoleMat = new THREE.MeshBasicMaterial({ color: 0x052e16 });
  const pipeBodyGeo = new THREE.CylinderGeometry(2.15, 2.15, 6.4, 14);
  const pipeRimGeo = new THREE.CylinderGeometry(2.6, 2.6, 1.55, 14);
  const pipeHoleGeo = new THREE.CircleGeometry(1.92, 12);
  pipeHoleGeo.rotateX(-Math.PI / 2);

  const piranhaMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.25 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const piranhaHeadGeo = new THREE.SphereGeometry(1.45, 12, 10);
  const lipGeo = new THREE.TorusGeometry(1.12, 0.25, 8, 12);
  const qTex = createQBlockTexture();
  const qGeo = new THREE.BoxGeometry(2.7, 2.7, 2.7);
  const qMat = new THREE.MeshStandardMaterial({
    map: qTex,
    roughness: 0.25,
    metalness: 0.35,
  });

  const barkTex = createBarkTexture(false);
  const foliageTex = createFoliageTexture();
  const treeTrunkGeo = new THREE.CylinderGeometry(0.58, 1.05, 5.6, 8);
  const treeTrunkMat = new THREE.MeshLambertMaterial({ map: barkTex });
  const leafGeo = new THREE.DodecahedronGeometry(2.7, 1);
  const leafMat1 = new THREE.MeshLambertMaterial({ map: foliageTex, color: 0xd8f8c4 });
  const leafMat2 = new THREE.MeshLambertMaterial({ map: foliageTex, color: 0xa7e888 });

  const makeShroomCapTex = (bg: string, hi: string) => {
    const mc = document.createElement('canvas');
    mc.width = 256;
    mc.height = 128;
    const mctx = mc.getContext('2d')!;
    mctx.scale(0.5, 0.5);
    const mg = mctx.createLinearGradient(0, 0, 0, 256);
    mg.addColorStop(0, hi);
    mg.addColorStop(0.7, bg);
    mg.addColorStop(1, '#1e1b4b');
    mctx.fillStyle = mg;
    mctx.fillRect(0, 0, 512, 256);
    // Iconic big round glossy white Mario mushroom spots cleanly painted into the cap!
    mctx.fillStyle = '#fffef5';
    for (const [sx, sy, rx, ry] of [
      [64, 138, 38, 32],
      [192, 138, 38, 32],
      [320, 138, 38, 32],
      [448, 138, 38, 32],
      [128, 62, 34, 24],
      [256, 62, 34, 24],
      [384, 62, 34, 24],
    ]) {
      mctx.beginPath();
      mctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      mctx.fill();
    }
    // Cream gill trim along the underside lip
    mctx.fillStyle = '#fef3c7';
    mctx.fillRect(0, 232, 512, 24);
    const t = new THREE.CanvasTexture(mc);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const shroomRedTex = makeShroomCapTex('#dc2626', '#f87171');
  const shroomBlueTex = makeShroomCapTex('#2563eb', '#60a5fa');

  const tentCapGeo = new THREE.SphereGeometry(5.8, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const tentStemGeo = new THREE.CylinderGeometry(2.8, 3.6, 5.4, 18);
  const tentCapRed = new THREE.MeshPhongMaterial({ map: shroomRedTex, specular: 0xffffff, shininess: 95 });
  const tentCapBlue = new THREE.MeshPhongMaterial({ map: shroomBlueTex, specular: 0xffffff, shininess: 95 });
  const tentStemMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.58 });
  const spotGeo = new THREE.SphereGeometry(0.1, 4, 4);

  disposables.push(
    pipeMat, pipeHoleMat, pipeBodyGeo, pipeRimGeo, pipeHoleGeo,
    piranhaMat, whiteMat, piranhaHeadGeo, lipGeo, qTex, qGeo, qMat,
    barkTex, foliageTex, treeTrunkGeo, treeTrunkMat, leafGeo, leafMat1, leafMat2,
    shroomRedTex, shroomBlueTex, tentCapGeo, tentStemGeo, tentCapRed, tentCapBlue, tentStemMat, spotGeo,
  );

  // Architectural Modern Racing Stadium Grandstands (Steel Struts + Curved Roof Canopy + Concrete Seating Tiers!)
  const tierTex = createStadiumTierTexture();
  const tierMat = new THREE.MeshLambertMaterial({ map: tierTex });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.25,
  });
  const strutSteelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.8,
    roughness: 0.25,
  });
  const floodLightMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  disposables.push(tierTex, tierMat, canopyMat, strutSteelMat, floodLightMat);

  const startF = frames[0];
  const startYaw = Math.atan2(startF.tangent.x, startF.tangent.z);
  for (const side of [-1, 1]) {
    const stand = new THREE.Group();
    const sp = startF.position.clone().addScaledVector(startF.right, side * (startF.halfWidth + 24));
    stand.position.set(sp.x, sp.y, sp.z);
    stand.rotation.y = startYaw;

    // True 3D stepped concrete stadium seating tiers!
    const tierCount = 6;
    for (let t = 0; t < tierCount; t++) {
      const tierH = 1.45;
      const tierW = 1.75;
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(tierW, (t + 1) * tierH, 42), tierMat);
      stepMesh.position.set(-side * 3.8 + side * t * 1.65, ((t + 1) * tierH) * 0.5, 0);
      stand.add(stepMesh);
    }
    // Back concrete retaining wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 10.2, 42.4), canopyMat);
    backWall.position.set(side * 5.6, 5.1, 0);
    stand.add(backWall);

    // Angled white tubular steel roof columns
    for (let z = -18; z <= 18; z += 9) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 13.5, 8), strutSteelMat);
      col.position.set(side * 5.2, 6.75, z);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.32, 0.32), strutSteelMat);
      arm.position.set(side * 0.4, 13.0, z);
      arm.rotation.z = side * 0.14;
      stand.add(col, arm);
    }

    // Sleek overhanging curved white fiberglass stadium canopy roof + racing color fascia
    const roof = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.55, 44), canopyMat);
    roof.position.set(side * 0.2, 13.3, 0);
    roof.rotation.z = side * 0.14;
    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 1.05, 44),
      side > 0 ? tentCapRed : tentCapBlue,
    );
    fascia.position.set(-side * 5.7, 12.5, 0);
    stand.add(roof, fascia);

    // Stadium Floodlight Banks with crisp additive daylight glare halos!
    for (const fz of [-20, 20]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 22, 10), strutSteelMat);
      tower.position.set(side * 6.0, 11, fz);
      const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.2, 4.2), floodLightMat);
      lampHead.position.set(side * 5.4, 21.5, fz);
      lampHead.rotation.z = side * 0.45;
      const lampGlow = makeGlowSprite(0xfffbeb, 10.5, 0.48);
      lampGlow.position.set(side * 4.8, 21.3, fz);
      stand.add(tower, lampHead, lampGlow);
    }
    mergeStaticChildrenByMaterial(stand);
    group.add(stand);
  }

  // Detailed Peach's Castle Landmark with painted masonry, stained-glass medallion, battlements & pennants!
  const castle = new THREE.Group();
  castle.position.set(112, 1, -34);
  const cwCanvas = document.createElement('canvas');
  cwCanvas.width = 256;
  cwCanvas.height = 256;
  const cwCtx = cwCanvas.getContext('2d')!;
  cwCtx.fillStyle = '#faf5ef';
  cwCtx.fillRect(0, 0, 256, 256);
  cwCtx.strokeStyle = 'rgba(180, 162, 142, 0.45)';
  cwCtx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    cwCtx.beginPath(); cwCtx.moveTo(0, y); cwCtx.lineTo(256, y); cwCtx.stroke();
    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = off; x < 256; x += 64) {
      cwCtx.beginPath(); cwCtx.moveTo(x, y); cwCtx.lineTo(x, y + 32); cwCtx.stroke();
    }
  }
  // Arched palace windows painted cleanly into masonry
  for (const wx of [48, 128, 208]) {
    cwCtx.fillStyle = '#38bdf8';
    cwCtx.beginPath();
    cwCtx.arc(wx, 120, 14, Math.PI, 0);
    cwCtx.lineTo(wx + 14, 152);
    cwCtx.lineTo(wx - 14, 152);
    cwCtx.closePath();
    cwCtx.fill();
    cwCtx.strokeStyle = '#facc15';
    cwCtx.lineWidth = 3;
    cwCtx.stroke();
  }
  const castleWallTex = new THREE.CanvasTexture(cwCanvas);
  castleWallTex.wrapS = THREE.RepeatWrapping;
  castleWallTex.wrapT = THREE.RepeatWrapping;
  castleWallTex.repeat.set(2, 1.5);
  castleWallTex.colorSpace = THREE.SRGBColorSpace;

  const glassCanvas = document.createElement('canvas');
  glassCanvas.width = 256;
  glassCanvas.height = 256;
  const gctx = glassCanvas.getContext('2d')!;
  const gg = gctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  gg.addColorStop(0, '#fef08a');
  gg.addColorStop(0.45, '#f472b6');
  gg.addColorStop(0.75, '#38bdf8');
  gg.addColorStop(1, '#1d4ed8');
  gctx.fillStyle = gg;
  gctx.fillRect(0, 0, 256, 256);
  gctx.strokeStyle = '#facc15';
  gctx.lineWidth = 8;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    gctx.beginPath(); gctx.moveTo(128, 128); gctx.lineTo(128 + Math.cos(a) * 126, 128 + Math.sin(a) * 126); gctx.stroke();
  }
  gctx.fillStyle = '#facc15';
  gctx.beginPath(); gctx.arc(128, 128, 36, 0, Math.PI * 2); gctx.fill();
  const stainedGlassTex = new THREE.CanvasTexture(glassCanvas);
  stainedGlassTex.colorSpace = THREE.SRGBColorSpace;

  const castleWallMat = new THREE.MeshStandardMaterial({ map: castleWallTex, roughness: 0.55 });
  const castleRoofMat = new THREE.MeshStandardMaterial({ color: 0xe62429, roughness: 0.26, metalness: 0.2 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.92, roughness: 0.14 });
  const glassMat = new THREE.MeshStandardMaterial({
    map: stainedGlassTex,
    emissiveMap: stainedGlassTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
    roughness: 0.1,
  });
  const castleGateMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78 });
  const pennantMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.4, side: THREE.DoubleSide });
  disposables.push(castleWallTex, stainedGlassTex, castleWallMat, castleRoofMat, goldMat, glassMat, castleGateMat, pennantMat);

  const keep = new THREE.Mesh(new THREE.BoxGeometry(36, 24, 28), castleWallMat);
  keep.position.y = 12;
  const upperKeep = new THREE.Mesh(new THREE.BoxGeometry(24, 14, 20), castleWallMat);
  upperKeep.position.y = 28;
  // Crenellated stone battlements along the keep roof!
  for (let bx = -16; bx <= 16; bx += 4) {
    const mF = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 1.4), castleWallMat);
    mF.position.set(bx, 25.0, 13.6);
    const mB = mF.clone();
    mB.position.z = -13.6;
    castle.add(mF, mB);
  }
  // Grand oak entrance door
  const gate = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 1.2, 16, 1, false, 0, Math.PI), castleGateMat);
  gate.rotation.x = Math.PI / 2;
  gate.rotation.z = Math.PI / 2;
  gate.position.set(0, 6.5, 14.1);
  const gateBase = new THREE.Mesh(new THREE.BoxGeometry(11, 7, 1.2), castleGateMat);
  gateBase.position.set(0, 3.5, 14.1);

  const centralTower = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.4, 46, 18), castleWallMat);
  centralTower.position.y = 23;
  const centralSpire = new THREE.Mesh(new THREE.ConeGeometry(8.8, 19, 18), castleRoofMat);
  centralSpire.position.y = 55;
  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(2.8, 0), goldMat);
  crown.position.y = 66;
  const crownGlow = makeGlowSprite(0xfef08a, 14, 0.55);
  crownGlow.position.y = 66;
  const windowDisc = new THREE.Mesh(new THREE.CircleGeometry(4.8, 22), glassMat);
  windowDisc.position.set(0, 22, 14.35);
  const windowRim = new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.55, 8, 24), goldMat);
  windowRim.position.set(0, 22, 14.35);
  castle.add(keep, upperKeep, gate, gateBase, centralTower, centralSpire, crown, crownGlow, windowDisc, windowRim);

  const pennantGeo = new THREE.PlaneGeometry(5.5, 2.2);
  disposables.push(pennantGeo);
  for (const [tx, tz] of [[-18, 14], [18, 14], [-18, -14], [18, -14]]) {
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.9, 34, 16), castleWallMat);
    tw.position.set(tx, 17, tz);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(5.9, 13, 16), castleRoofMat);
    sp.position.set(tx, 40, tz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5.5, 6), goldMat);
    pole.position.set(tx, 48.5, tz);
    const flag = new THREE.Mesh(pennantGeo, pennantMat);
    flag.position.set(tx + 2.8, 50.2, tz);
    castle.add(tw, sp, pole, flag);
  }
  mergeStaticChildrenByMaterial(castle);
  group.add(castle);

  // Circling MIDLIFE GP Airship Blimp soaring high above the sunlit valley!
  const blimp = new THREE.Group();
  const blimpTex = createBlimpTexture();
  const blimpMat = new THREE.MeshPhongMaterial({ map: blimpTex, shininess: 65, specular: 0xffffff });
  const blimpHull = new THREE.Mesh(new THREE.SphereGeometry(11, 20, 14), blimpMat);
  blimpHull.scale.set(0.95, 0.85, 2.35);
  const blimpGondola = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 8.5), strutSteelMat);
  blimpGondola.position.set(0, -9.8, 0);
  const finGeo = new THREE.BoxGeometry(0.4, 7.5, 8.5);
  const finTop = new THREE.Mesh(finGeo, tentCapRed);
  finTop.position.set(0, 6.2, -18.5);
  const finSide = new THREE.Mesh(new THREE.BoxGeometry(15, 0.4, 8.0), tentCapBlue);
  finSide.position.set(0, 0, -18.5);
  blimp.add(blimpHull, blimpGondola, finTop, finSide);
  group.add(blimp);
  disposables.push(blimpTex, blimpMat, finGeo);
  orbiters.push({ obj: blimp, cx: 110, cz: -30, rx: 145, rz: 135, baseY: 82, speed: 0.08, phase: 2.35, bobAmp: 3.5, faceTangent: true });

  // 3 Colorful Mario-Style Hot-Air Balloons bobbing in the distant sky!
  const balloonColors = [0xef4444, 0xfacc15, 0x3b82f6];
  const balloonEnvGeo = new THREE.SphereGeometry(7.2, 16, 12);
  const balloonBasketGeo = new THREE.BoxGeometry(2.6, 2.2, 2.6);
  disposables.push(balloonEnvGeo, balloonBasketGeo);
  for (let b = 0; b < 3; b++) {
    const bal = new THREE.Group();
    const bMat = new THREE.MeshStandardMaterial({ color: balloonColors[b], roughness: 0.42 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    disposables.push(bMat, stripeMat);
    const env = new THREE.Mesh(balloonEnvGeo, bMat);
    env.scale.set(1, 1.18, 1);
    const band = new THREE.Mesh(new THREE.TorusGeometry(7.25, 0.8, 8, 20), stripeMat);
    band.rotation.x = Math.PI / 2;
    const basket = new THREE.Mesh(balloonBasketGeo, treeTrunkMat);
    basket.position.y = -11.5;
    bal.add(env, band, basket);
    group.add(bal);
    orbiters.push({
      obj: bal,
      cx: 95 + (b - 1) * 90,
      cz: -135 + b * 45,
      rx: 28,
      rz: 22,
      baseY: 56 + b * 11,
      speed: 0.06 + b * 0.015,
      phase: b * 2.1,
      bobAmp: 4.0,
      faceTangent: false,
    });
  }

  // Overhead Festival Bunting Flags spanning the track + Trackside Sponsor Billboards!
  const flagColors = [0xef4444, 0xfacc15, 0x2563eb, 0x22c55e, 0xf97316];
  const flagGeo = new THREE.ConeGeometry(0.95, 1.85, 3);
  flagGeo.rotateX(Math.PI);
  const flagMats = flagColors.map((c) => new THREE.MeshLambertMaterial({ color: c }));
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const flagPoleGeo = new THREE.CylinderGeometry(0.18, 0.24, 15, 8);
  disposables.push(flagGeo, wireMat, flagPoleGeo, ...flagMats);
  const buntingGroup = new THREE.Group();
  for (const fi of [22, 72, 130, 195]) {
    if (fi >= frames.length) continue;
    const f = frames[fi];
    const span = new THREE.Group();
    span.position.copy(f.position);
    span.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
    const hw = f.halfWidth + 2.4;
    for (const s of [-1, 1]) {
      const pole = new THREE.Mesh(flagPoleGeo, strutSteelMat);
      pole.position.set(s * hw, 7.5, 0);
      span.add(pole);
    }
    const wire = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.1, 0.1), wireMat);
    wire.position.set(0, 13.6, 0);
    span.add(wire);
    for (let k = -6; k <= 6; k++) {
      const fl = new THREE.Mesh(flagGeo, flagMats[Math.abs(k + fi) % flagMats.length]);
      fl.position.set(k * (hw * 0.145), 12.6 - Math.cos((k / 6) * 1.1) * 0.9, 0);
      span.add(fl);
    }
    buntingGroup.add(span);
  }
  mergeStaticChildrenByMaterial(buntingGroup);
  group.add(buntingGroup);

  // Trackside Sponsor Billboards
  const billboardDefs = [
    { idx: 44, side: 1, label: 'SUPER TURBO', a: '#dc2626', b: '#7f1d1d', acc: '#facc15' },
    { idx: 105, side: -1, label: 'MIDLIFE GP', a: '#1d4ed8', b: '#0f172a', acc: '#38bdf8' },
    { idx: 168, side: 1, label: 'COUPON KING', a: '#059669', b: '#064e3b', acc: '#fde047' },
  ];
  const bbGeo = new THREE.BoxGeometry(11.5, 4.4, 0.5);
  disposables.push(bbGeo);
  const bbAllGroup = new THREE.Group();
  for (const bd of billboardDefs) {
    if (bd.idx >= frames.length) continue;
    const f = frames[bd.idx];
    const tex = createSponsorBillboardTexture(bd.label, bd.a, bd.b, bd.acc);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 });
    disposables.push(tex, mat);
    const bbGroup = new THREE.Group();
    const pos = f.position.clone().addScaledVector(f.right, bd.side * (f.halfWidth + 11));
    bbGroup.position.set(pos.x, pos.y, pos.z);
    bbGroup.rotation.y = Math.atan2(f.tangent.x, f.tangent.z) - bd.side * 0.45;
    const board = new THREE.Mesh(bbGeo, mat);
    board.position.y = 4.6;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.6, 8), strutSteelMat);
    legL.position.set(-4.2, 2.3, 0);
    const legR = legL.clone();
    legR.position.set(4.2, 2.3, 0);
    bbGroup.add(board, legL, legR);
    bbAllGroup.add(bbGroup);
  }
  mergeStaticChildrenByMaterial(bbAllGroup);
  group.add(bbAllGroup);

  // Roadside Scenery: Batched with InstancedMesh for silky-smooth 60 FPS!
  const dummy = new THREE.Object3D();
  const pipePos: THREE.Vector3[] = [];
  const piranhaPos: THREE.Vector3[] = [];
  const tentRedPos: THREE.Vector3[] = [];
  const tentBluePos: THREE.Vector3[] = [];
  const qBlockPos: THREE.Vector3[] = [];
  const treePos: THREE.Vector3[] = [];

  for (let i = 24; i < frames.length - 20; i += 14) {
    const f = frames[i];
    for (const side of [-1, 1]) {
      const dist = f.halfWidth + 16 + ((i * 5) % 12);
      const pos = f.position.clone().addScaledVector(f.right, side * dist);
      const proj = spline.project(pos);
      if (Math.abs(proj.lateral) < proj.frame.halfWidth + 8) continue;

      const kind = (i + (side > 0 ? 1 : 0)) % 4;
      if (kind === 0) {
        pipePos.push(pos);
        if (i % 28 === 10) piranhaPos.push(pos);
      } else if (kind === 1) {
        if (i % 2 === 0) tentRedPos.push(pos);
        else tentBluePos.push(pos);
      } else if (kind === 2) {
        for (let b = -1; b <= 1; b++) {
          qBlockPos.push(new THREE.Vector3(pos.x + b * 2.9, pos.y + 6.6, pos.z));
        }
      } else {
        treePos.push(pos);
      }
    }
  }

  const addInstanced = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    items: { pos: THREE.Vector3; sx?: number; sy?: number; sz?: number; ox?: number; oy?: number; oz?: number }[],
  ) => {
    if (items.length === 0) return;
    const im = new THREE.InstancedMesh(geo, mat, items.length);
    for (let idx = 0; idx < items.length; idx++) {
      const it = items[idx];
      dummy.position.set(it.pos.x + (it.ox ?? 0), it.pos.y + (it.oy ?? 0), it.pos.z + (it.oz ?? 0));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1);
      dummy.updateMatrix();
      im.setMatrixAt(idx, dummy.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.computeBoundingBox();
    im.matrixAutoUpdate = false;
    im.updateMatrix();
    group.add(im);
    disposables.push(im);
  };

  // Pipes & Piranha Plants
  addInstanced(pipeBodyGeo, pipeMat, pipePos.map((pos) => ({ pos, oy: 3.2 })));
  addInstanced(pipeRimGeo, pipeMat, pipePos.map((pos) => ({ pos, oy: 6.4 })));
  addInstanced(pipeHoleGeo, pipeHoleMat, pipePos.map((pos) => ({ pos, oy: 7.2 })));
  addInstanced(piranhaHeadGeo, piranhaMat, piranhaPos.map((pos) => ({ pos, oy: 8.6 })));
  addInstanced(lipGeo, whiteMat, piranhaPos.map((pos) => ({ pos, oy: 8.9, oz: 0.9 })));

  // Mushroom Tents (glossy painted spotted caps + cream stalks!)
  const allTents = [...tentRedPos, ...tentBluePos];
  addInstanced(tentStemGeo, tentStemMat, allTents.map((pos) => ({ pos, oy: 2.7 })));
  addInstanced(tentCapGeo, tentCapRed, tentRedPos.map((pos) => ({ pos, oy: 5.2 })));
  addInstanced(tentCapGeo, tentCapBlue, tentBluePos.map((pos) => ({ pos, oy: 5.2 })));

  // Floating ?-Blocks
  addInstanced(qGeo, qMat, qBlockPos.map((pos) => ({ pos })));

  // Organic Bark-Textured Trees with Dappled Multi-Lobe Foliage Crowns
  addInstanced(treeTrunkGeo, treeTrunkMat, treePos.map((pos) => ({ pos, oy: 2.8 })));
  addInstanced(leafGeo, leafMat1, [
    ...treePos.map((pos) => ({ pos, oy: 6.4, sx: 1.25, sy: 0.95, sz: 1.25 })),
    ...treePos.map((pos) => ({ pos, oy: 9.2, sx: 0.72, sy: 0.72, sz: 0.72 })),
  ]);
  addInstanced(leafGeo, leafMat2, [
    ...treePos.map((pos) => ({ pos, ox: 1.5, oy: 7.8, oz: 0.9, sx: 0.85, sy: 0.8, sz: 0.85 })),
    ...treePos.map((pos) => ({ pos, ox: -1.4, oy: 7.6, oz: -0.8, sx: 0.82, sy: 0.78, sz: 0.82 })),
  ]);
}
