import * as THREE from 'three';
import {
  createAsphaltTexture,
  createCheckeredTexture,
  createCurbTexture,
  createGrassTexture,
  createPitLaneTexture,
  createRunoffTexture
} from './textures';
import { TrackData } from './types';

/**
 * Generates a flat ribbon BufferGeometry following a 3D curve on the XZ plane
 * using true arc-length UV mapping so curbs & dashed lines never stretch or distort.
 */
function buildSplineRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  innerOffset: number,
  outerOffset: number,
  yHeight: number,
  targetTileMeters: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();

  // Pre-sample points & cumulative distances for distortion-free UVs
  const pts: THREE.Vector3[] = [];
  const tans: THREE.Vector3[] = [];
  const cumDists: number[] = [0];

  for (let i = 0; i <= segments; i++) {
    const t = Math.min(1, i / segments);
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    pts.push(p);
    tans.push(tan);
    if (i > 0) {
      cumDists.push(cumDists[i - 1] + p.distanceTo(pts[i - 1]));
    }
  }

  const totalLen = cumDists[cumDists.length - 1] || 1;
  const repeatCount = Math.max(1, Math.round(totalLen / targetTileMeters));

  for (let i = 0; i <= segments; i++) {
    side.crossVectors(tans[i], up).normalize();

    const pInner = pts[i].clone().addScaledVector(side, innerOffset);
    const pOuter = pts[i].clone().addScaledVector(side, outerOffset);

    positions.push(pInner.x, yHeight, pInner.z);
    positions.push(pOuter.x, yHeight, pOuter.z);

    normals.push(0, 1, 0, 0, 1, 0);
    const vCoord = (cumDists[i] / totalLen) * repeatCount;
    uvs.push(0, vCoord, 1, vCoord);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Generates an ultra-smooth mathematical Stadium-Oval perimeter loop
 * matching the exact 2D circuit proportions:
 * - Top straight: z = -9.6, x in [-22, +26]
 * - Right hairpin: center (+26, +2.9), rx = 16.5, rz = 12.5 (apex +42.5, +2.9)
 * - Bottom straight: z = +15.4, x in [+26, -22]
 * - Left hairpin: center (-22, +2.9), rx = 12.5, rz = 12.5 (apex -34.5, +2.9)
 */
function createSmoothStadiumPoints(): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];

  // 1. Left hairpin bottom-to-top (angle PI -> 0, clockwise around (-22, 2.9))
  const leftSteps = 18;
  for (let i = 0; i < leftSteps; i++) {
    const a = Math.PI - (i / leftSteps) * Math.PI;
    // Wait: z = +15.4 at bottom (+PI/2) -> z = 2.9 at apex (PI) -> z = -9.6 at top (3PI/2)
    // Using cos/sin clockwise: x = cx + cos(theta)*rx, z = cz + sin(theta)*rz
    // theta = PI/2 -> (cx, +15.4); theta = PI -> (cx - rx, 2.9); theta = 1.5*PI -> (cx, -9.6)
    void a;
  }

  // Left hairpin: theta from PI/2 -> 1.5*PI
  for (let i = 0; i < 20; i++) {
    const theta = Math.PI * 0.5 + (i / 20) * Math.PI;
    pts.push(new THREE.Vector3(-22.0 + Math.cos(theta) * 12.5, 0, 2.9 + Math.sin(theta) * 12.5));
  }

  // Top straight: x from -22 -> +26 at z = -9.6
  for (let i = 0; i < 16; i++) {
    const x = -22.0 + (i / 16) * 48.0;
    pts.push(new THREE.Vector3(x, 0, -9.6));
  }

  // Right hairpin: theta from -PI/2 -> +PI/2
  for (let i = 0; i < 20; i++) {
    const theta = -Math.PI * 0.5 + (i / 20) * Math.PI;
    pts.push(new THREE.Vector3(26.0 + Math.cos(theta) * 16.5, 0, 2.9 + Math.sin(theta) * 12.5));
  }

  // Bottom straight: x from +26 -> -22 at z = +15.4
  for (let i = 0; i < 16; i++) {
    const x = 26.0 - (i / 16) * 48.0;
    pts.push(new THREE.Vector3(x, 0, 15.4));
  }

  return pts;
}

export function createTrackAndEnvironment(maxAnisotropy: number): TrackData {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Manicured Stadium Turf Terrain
  const grassTex = createGrassTexture(maxAnisotropy);
  disposables.push(grassTex);
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    roughness: 0.94,
    metalness: 0.02
  });
  const groundGeo = new THREE.PlaneGeometry(460, 460);
  const groundMesh = new THREE.Mesh(groundGeo, grassMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = 0;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);
  disposables.push(groundGeo, grassMat);

  // 2. Smooth Closed Stadium-Oval Track Spline
  const mainCurve = new THREE.CatmullRomCurve3(createSmoothStadiumPoints(), true, 'centripetal', 0.5);

  // Outer Asphalt Run-Off Apron (subtle F1 striped border under track shoulders)
  const runoffTex = createRunoffTexture(maxAnisotropy);
  disposables.push(runoffTex);
  const runoffGeo = buildSplineRibbonGeometry(mainCurve, 160, -5.2, 5.5, 0.012, 12);
  const runoffMat = new THREE.MeshStandardMaterial({
    map: runoffTex,
    roughness: 0.88,
    metalness: 0.06,
    side: THREE.DoubleSide
  });
  const runoffMesh = new THREE.Mesh(runoffGeo, runoffMat);
  runoffMesh.receiveShadow = true;
  group.add(runoffMesh);
  disposables.push(runoffGeo, runoffMat);

  // Dark Track Shoulder Base
  const bedGeo = buildSplineRibbonGeometry(mainCurve, 160, -4.55, 4.55, 0.02, 20);
  const bedMat = new THREE.MeshBasicMaterial({ color: 0x090f1d, side: THREE.DoubleSide });
  const bedMesh = new THREE.Mesh(bedGeo, bedMat);
  group.add(bedMesh);
  disposables.push(bedGeo, bedMat);

  // Main 2-Lane F1 Asphalt Ribbon (crisp uniform arc-length UVs)
  const asphaltTex = createAsphaltTexture(maxAnisotropy);
  disposables.push(asphaltTex);
  const roadGeo = buildSplineRibbonGeometry(mainCurve, 160, -3.55, 3.55, 0.036, 9.0);
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.72,
    metalness: 0.1,
    side: THREE.DoubleSide
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);
  disposables.push(roadGeo, roadMat);

  // Inner & Outer FIA Red-White Curbs
  const curbTex = createCurbTexture(maxAnisotropy);
  disposables.push(curbTex);
  const curbMat = new THREE.MeshStandardMaterial({
    map: curbTex,
    roughness: 0.52,
    metalness: 0.06,
    side: THREE.DoubleSide
  });
  const innerCurbGeo = buildSplineRibbonGeometry(mainCurve, 160, -4.35, -3.54, 0.044, 4.2);
  const outerCurbGeo = buildSplineRibbonGeometry(mainCurve, 160, 3.54, 4.35, 0.044, 4.2);
  const innerCurb = new THREE.Mesh(innerCurbGeo, curbMat);
  const outerCurb = new THREE.Mesh(outerCurbGeo, curbMat);
  innerCurb.receiveShadow = true;
  outerCurb.receiveShadow = true;
  group.add(innerCurb, outerCurb);
  disposables.push(innerCurbGeo, outerCurbGeo, curbMat);

  // Neon Cyan Outer Track Accent Line
  const cyanEdgeGeo = buildSplineRibbonGeometry(mainCurve, 160, 4.42, 4.6, 0.048, 20);
  const cyanEdgeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
  const cyanEdge = new THREE.Mesh(cyanEdgeGeo, cyanEdgeMat);
  group.add(cyanEdge);
  disposables.push(cyanEdgeGeo, cyanEdgeMat);

  // 3. Tecpro Safety Guardrails along outer hairpins (InstancedMesh = 2 draw calls)
  const barrierRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, metalness: 0.2 });
  const barrierWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4, metalness: 0.2 });
  const barrierBlockGeo = new THREE.BoxGeometry(2.4, 0.72, 0.45);
  disposables.push(barrierRedMat, barrierWhiteMat, barrierBlockGeo);

  const redBarrierPts: Array<{ x: number; z: number; rot: number }> = [];
  const whiteBarrierPts: Array<{ x: number; z: number; rot: number }> = [];

  const leftWallCount = 15;
  for (let i = 0; i < leftWallCount; i++) {
    const theta = Math.PI * 0.58 + (i / (leftWallCount - 1)) * Math.PI * 0.84;
    const item = {
      x: -22.0 + Math.cos(theta) * 18.2,
      z: 2.9 + Math.sin(theta) * 18.2,
      rot: -theta + Math.PI / 2
    };
    if (i % 2 === 0) redBarrierPts.push(item);
    else whiteBarrierPts.push(item);
  }
  const rightWallCount = 17;
  for (let i = 0; i < rightWallCount; i++) {
    const theta = -Math.PI * 0.44 + (i / (rightWallCount - 1)) * Math.PI * 0.88;
    const item = {
      x: 26.0 + Math.cos(theta) * 22.3,
      z: 2.9 + Math.sin(theta) * 18.2,
      rot: -theta + Math.PI / 2
    };
    if (i % 2 === 0) redBarrierPts.push(item);
    else whiteBarrierPts.push(item);
  }

  const barrierDummy = new THREE.Object3D();
  const redBarrierInst = new THREE.InstancedMesh(barrierBlockGeo, barrierRedMat, redBarrierPts.length);
  redBarrierPts.forEach((b, idx) => {
    barrierDummy.position.set(b.x, 0.36, b.z);
    barrierDummy.rotation.set(0, b.rot, 0);
    barrierDummy.updateMatrix();
    redBarrierInst.setMatrixAt(idx, barrierDummy.matrix);
  });
  redBarrierInst.instanceMatrix.needsUpdate = true;

  const whiteBarrierInst = new THREE.InstancedMesh(barrierBlockGeo, barrierWhiteMat, whiteBarrierPts.length);
  whiteBarrierPts.forEach((b, idx) => {
    barrierDummy.position.set(b.x, 0.36, b.z);
    barrierDummy.rotation.set(0, b.rot, 0);
    barrierDummy.updateMatrix();
    whiteBarrierInst.setMatrixAt(idx, barrierDummy.matrix);
  });
  whiteBarrierInst.instanceMatrix.needsUpdate = true;
  group.add(redBarrierInst, whiteBarrierInst);

  // 4. Smooth Pit-Lane Branch Spline (from Left Curve -> Pit Complex at z=+3.2 -> rejoins Bottom Straight)
  const pitControlPoints = [
    new THREE.Vector3(-33.5, 0, -1.5),
    new THREE.Vector3(-28.5, 0, 2.0),
    new THREE.Vector3(-21.0, 0, 3.2),
    new THREE.Vector3(0.0, 0, 3.2),
    new THREE.Vector3(21.0, 0, 3.2),
    new THREE.Vector3(25.5, 0, 7.2),
    new THREE.Vector3(25.2, 0, 14.8)
  ];
  const pitCurve = new THREE.CatmullRomCurve3(pitControlPoints, false, 'centripetal', 0.5);
  const pitTex = createPitLaneTexture(maxAnisotropy);
  disposables.push(pitTex);

  const pitRoadGeo = buildSplineRibbonGeometry(pitCurve, 64, -1.75, 1.75, 0.03, 7.0);
  const pitRoadMat = new THREE.MeshStandardMaterial({
    map: pitTex,
    roughness: 0.78,
    metalness: 0.06,
    side: THREE.DoubleSide
  });
  const pitRoadMesh = new THREE.Mesh(pitRoadGeo, pitRoadMat);
  pitRoadMesh.receiveShadow = true;
  group.add(pitRoadMesh);
  disposables.push(pitRoadGeo, pitRoadMat);

  // 5. Crisp Checkered Start/Finish Line, F1 Starting Grid Boxes & Timing Arch at (9.5, 0, 15.4)
  const checkeredStripTex = createCheckeredTexture(maxAnisotropy, 6, 18);
  disposables.push(checkeredStripTex);
  const finishStripGeo = new THREE.PlaneGeometry(1.75, 7.0);
  const finishStripMat = new THREE.MeshStandardMaterial({
    map: checkeredStripTex,
    roughness: 0.45
  });
  const finishStrip = new THREE.Mesh(finishStripGeo, finishStripMat);
  finishStrip.rotation.x = -Math.PI / 2;
  finishStrip.position.set(9.5, 0.052, 15.4);
  finishStrip.receiveShadow = true;
  group.add(finishStrip);
  disposables.push(finishStripGeo, finishStripMat);

  // F1 Staggered Starting Grid Slots ahead of Checkered Line (right -> left direction)
  const gridMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85 });
  const gridBarGeo = new THREE.PlaneGeometry(0.16, 1.5);
  const gridSideGeo = new THREE.PlaneGeometry(1.1, 0.16);
  disposables.push(gridMat, gridBarGeo, gridSideGeo);
  for (let g = 0; g < 4; g++) {
    const gx = 12.2 + g * 3.1;
    const gz = g % 2 === 0 ? 13.8 : 17.0;
    const front = new THREE.Mesh(gridBarGeo, gridMat);
    front.rotation.x = -Math.PI / 2;
    front.position.set(gx - 0.55, 0.052, gz);
    const topBar = new THREE.Mesh(gridSideGeo, gridMat);
    topBar.rotation.x = -Math.PI / 2;
    topBar.position.set(gx, 0.052, gz - 0.72);
    const botBar = new THREE.Mesh(gridSideGeo, gridMat);
    botBar.rotation.x = -Math.PI / 2;
    botBar.position.set(gx, 0.052, gz + 0.72);
    group.add(front, topBar, botBar);
  }

  // Sleek Timing & Finish Gantry Arch with Start Lights
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(9.5, 0, 15.4);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.32 });
  const pillarGeo = new THREE.BoxGeometry(0.42, 4.9, 0.42);
  const pLeft = new THREE.Mesh(pillarGeo, steelMat);
  pLeft.position.set(0, 2.45, -4.2);
  pLeft.castShadow = true;
  const pRight = new THREE.Mesh(pillarGeo, steelMat);
  pRight.position.set(0, 2.45, 4.2);
  pRight.castShadow = true;

  const bannerGeo = new THREE.BoxGeometry(0.48, 0.95, 8.8);
  const bannerTex = createCheckeredTexture(maxAnisotropy, 18, 2);
  const bannerMat = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.42 });
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, 4.55, 0);
  banner.castShadow = true;

  const trimLightGeo = new THREE.BoxGeometry(0.54, 0.14, 8.9);
  const trimLightMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const trimLight = new THREE.Mesh(trimLightGeo, trimLightMat);
  trimLight.position.set(0, 4.02, 0);

  gantryGroup.add(pLeft, pRight, banner, trimLight);
  group.add(gantryGroup);
  disposables.push(steelMat, pillarGeo, bannerGeo, bannerTex, bannerMat, trimLightGeo, trimLightMat);

  // 6. Trackside Spectator Grandstand (outside top-center/right corner where clear of buildings)
  const standGroup = new THREE.Group();
  standGroup.position.set(27.5, 0, -19.8);
  const standStepGeo = new THREE.BoxGeometry(9.5, 0.75, 1.4);
  const standMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.3 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4, metalness: 0.4 });
  disposables.push(standStepGeo, standMat, roofMat);
  for (let row = 0; row < 3; row++) {
    const step = new THREE.Mesh(standStepGeo, standMat);
    step.position.set(0, 0.38 + row * 0.72, -row * 1.1);
    step.castShadow = true;
    step.receiveShadow = true;
    standGroup.add(step);
  }
  const standRoofGeo = new THREE.BoxGeometry(10.0, 0.25, 4.2);
  const standRoof = new THREE.Mesh(standRoofGeo, roofMat);
  standRoof.position.set(0, 3.6, -1.2);
  standRoof.rotation.x = 0.15;
  standRoof.castShadow = true;
  standGroup.add(standRoof);
  group.add(standGroup);
  disposables.push(standRoofGeo);

  // 7. Perimeter 3D Multi-Tier Forest (InstancedMesh, safely clear of all areas)
  const treePositions: Array<{ x: number; z: number; scale: number; shade: number }> = [];
  const totalRingTrees = 84;
  for (let i = 0; i < totalRingTrees; i++) {
    const angle = (i / totalRingTrees) * Math.PI * 2;
    const radiusX = 58 + (i % 3) * 6.5 + Math.sin(i * 2.3) * 2.4;
    const radiusZ = 34 + ((i + 1) % 3) * 5.5 + Math.cos(i * 1.7) * 2.2;
    const tx = Math.cos(angle) * radiusX;
    const tz = Math.sin(angle) * radiusZ;
    if (tx < -12 && tx > -50 && tz < -14 && tz > -32) continue;
    if (tx < -22 && tx > -50 && tz > 12 && tz < 31) continue;

    treePositions.push({
      x: tx,
      z: tz,
      scale: 0.85 + ((i * 37) % 10) * 0.045,
      shade: 0.8 + ((i * 19) % 10) * 0.035
    });
  }
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2 + 0.14;
    const radiusX = 78 + (i % 4) * 7;
    const radiusZ = 52 + (i % 4) * 6;
    treePositions.push({
      x: Math.cos(angle) * radiusX,
      z: Math.sin(angle) * radiusZ,
      scale: 1.05 + (i % 5) * 0.12,
      shade: 0.72 + (i % 5) * 0.05
    });
  }

  const treeCount = treePositions.length;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 2.1, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f2d21, roughness: 0.92 });
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

  const coneLowGeo = new THREE.ConeGeometry(2.1, 3.6, 7);
  const coneHighGeo = new THREE.ConeGeometry(1.5, 3.0, 7);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const coneLowInst = new THREE.InstancedMesh(coneLowGeo, foliageMat, treeCount);
  const coneHighInst = new THREE.InstancedMesh(coneHighGeo, foliageMat, treeCount);

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, 1.05 * tp.scale, tp.z);
    dummy.scale.set(tp.scale, tp.scale, tp.scale);
    dummy.rotation.y = (idx * 0.7) % (Math.PI * 2);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tp.x, 3.15 * tp.scale, tp.z);
    dummy.updateMatrix();
    coneLowInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tp.x, 4.95 * tp.scale, tp.z);
    dummy.updateMatrix();
    coneHighInst.setMatrixAt(idx, dummy.matrix);

    tint.setRGB(0.24 * tp.shade, 0.54 * tp.shade, 0.36 * tp.shade);
    coneLowInst.setColorAt(idx, tint);
    tint.setRGB(0.30 * tp.shade, 0.62 * tp.shade, 0.42 * tp.shade);
    coneHighInst.setColorAt(idx, tint);
  });

  trunkInst.instanceMatrix.needsUpdate = true;
  coneLowInst.instanceMatrix.needsUpdate = true;
  coneHighInst.instanceMatrix.needsUpdate = true;
  if (coneLowInst.instanceColor) coneLowInst.instanceColor.needsUpdate = true;
  if (coneHighInst.instanceColor) coneHighInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  coneLowInst.computeBoundingSphere();
  coneHighInst.computeBoundingSphere();

  group.add(trunkInst, coneLowInst, coneHighInst);
  disposables.push(trunkGeo, trunkMat, coneLowGeo, coneHighGeo, foliageMat);

  // 8. Four Corner Stadium Floodlight Towers (lightweight emissive panels)
  const floodLightSpots: THREE.SpotLight[] = [];
  const floodLightBulbMats: THREE.MeshStandardMaterial[] = [];

  const towerCorners: Array<[number, number]> = [
    [-50, -27],
    [50, -27],
    [-50, 27],
    [50, 27]
  ];

  const towerPoleGeo = new THREE.CylinderGeometry(0.28, 0.46, 15, 7);
  const towerPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.4 });
  const headFrameGeo = new THREE.BoxGeometry(3.8, 1.35, 0.5);
  const bulbPanelGeo = new THREE.PlaneGeometry(3.4, 1.05);
  disposables.push(towerPoleGeo, towerPoleMat, headFrameGeo, bulbPanelGeo);

  towerCorners.forEach(([tx, tz]) => {
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);

    const pole = new THREE.Mesh(towerPoleGeo, towerPoleMat);
    pole.position.y = 7.5;
    tower.add(pole);

    const head = new THREE.Group();
    head.position.y = 14.8;
    head.lookAt(0, 0, 0);

    const frame = new THREE.Mesh(headFrameGeo, towerPoleMat);
    head.add(frame);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0xf8fafc,
      emissiveIntensity: 1.8,
      roughness: 0.2
    });
    const bulbMesh = new THREE.Mesh(bulbPanelGeo, bulbMat);
    bulbMesh.position.z = 0.27;
    head.add(bulbMesh);
    floodLightBulbMats.push(bulbMat);
    disposables.push(bulbMat);

    tower.add(head);
    group.add(tower);
  });

  return {
    group,
    mainCurve,
    pitCurve,
    grassMaterial: grassMat,
    floodLightSpots,
    floodLightBulbMats,
    dispose: () => {
      disposables.forEach(d => d.dispose());
    }
  };
}
