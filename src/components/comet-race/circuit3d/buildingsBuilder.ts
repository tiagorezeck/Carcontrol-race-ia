import * as THREE from 'three';
import { createBaySignTexture, createFloorDecalTexture } from './textures';
import { BaySlotMeta, BuildingsRig, SectorZoneDef } from './types';

export const SECTOR_ZONES: SectorZoneDef[] = [
  {
    key: 'wf_agendamento',
    targetStage: 'wf_agendamento',
    label: 'Estacionamento · Agendados',
    shortLabel: 'Agendados',
    colorHex: '#38bdf8',
    colorNum: 0x38bdf8,
    center: new THREE.Vector3(-29, 0, -21.0),
    radius: 9.0,
    dropHalfExtents: { x: 11.5, z: 5.5 }
  },
  {
    key: 'wf_checkin',
    targetStage: 'wf_checkin',
    label: '1. Entrada · Check-in',
    shortLabel: '1. Entrada',
    colorHex: '#06b6d4',
    colorNum: 0x06b6d4,
    center: new THREE.Vector3(-34.5, 0, 2.9),
    radius: 8.5,
    dropHalfExtents: { x: 8.5, z: 8.5 }
  },
  {
    key: 'wf_diagnostico',
    targetStage: 'wf_diagnostico',
    label: '2. Diagnóstico · Scanner',
    shortLabel: '2. Diagnóstico',
    colorHex: '#0ea5e9',
    colorNum: 0x0ea5e9,
    center: new THREE.Vector3(-14.0, 0, -12.0),
    radius: 9.0,
    dropHalfExtents: { x: 10.5, z: 8.5 }
  },
  {
    key: 'wf_orcamento',
    targetStage: 'wf_orcamento',
    label: '3. Orçamento · Aprovação',
    shortLabel: '3. Orçamento',
    colorHex: '#eab308',
    colorNum: 0xeab308,
    center: new THREE.Vector3(14.0, 0, -12.0),
    radius: 9.0,
    dropHalfExtents: { x: 10.5, z: 8.5 }
  },
  {
    key: 'wf_execucao',
    targetStage: 'wf_execucao',
    label: '4. Execução · Complexo dos Boxes',
    shortLabel: '4. Boxes',
    colorHex: '#f97316',
    colorNum: 0xf97316,
    center: new THREE.Vector3(0, 0, -1.5),
    radius: 15.0,
    dropHalfExtents: { x: 23.0, z: 6.5 }
  },
  {
    key: 'wf_testes',
    targetStage: 'wf_testes',
    label: '5. Testes de Pista · Validação',
    shortLabel: '5. Testes',
    colorHex: '#a855f7',
    colorNum: 0xa855f7,
    center: new THREE.Vector3(42.5, 0, 2.9),
    radius: 9.5,
    dropHalfExtents: { x: 9.0, z: 9.5 }
  },
  {
    key: 'standby',
    targetStage: 'standby',
    label: '6. Stand By · Aguardando Peças',
    shortLabel: '6. Stand By',
    colorHex: '#ef4444',
    colorNum: 0xef4444,
    center: new THREE.Vector3(-37.5, 0, 23.5),
    radius: 8.5,
    dropHalfExtents: { x: 9.0, z: 5.5 }
  },
  {
    key: 'wf_finalizado',
    targetStage: 'wf_finalizado',
    label: '7. Finalização · Pódio & Entrega',
    shortLabel: '7. Pódio / Entrega',
    colorHex: '#10b981',
    colorNum: 0x10b981,
    center: new THREE.Vector3(7.0, 0, 14.8),
    radius: 14.0,
    dropHalfExtents: { x: 24.0, z: 9.5 }
  }
];

export function createBuildingsAndSectors(
  initialBoxCount: number,
  maxAnisotropy: number
): BuildingsRig {
  const group = new THREE.Group();
  const staticDisposables: Array<{ dispose: () => void }> = [];
  let pitDisposables: Array<{ dispose: () => void }> = [];

  const darkBuildingMat = new THREE.MeshStandardMaterial({
    color: 0x1b2333,
    roughness: 0.65,
    metalness: 0.25
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x252e3f,
    roughness: 0.88,
    metalness: 0.08
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.6
  });
  staticDisposables.push(darkBuildingMat, concreteMat, steelMat);

  const addFloorDecal = (
    badgeNum: string,
    title: string,
    subtitle: string,
    accentColor: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number
  ) => {
    const tex = createFloorDecalTexture(badgeNum, title, subtitle, accentColor, maxAnisotropy);
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    group.add(mesh);
    staticDisposables.push(tex, geo, mat);
  };

  // --- 0. ESTACIONAMENTO • AGENDADOS (Top-Left OUTSIDE Track) ---
  const agendaApron = new THREE.Mesh(new THREE.BoxGeometry(22.5, 0.14, 9.6), concreteMat);
  agendaApron.position.set(-29, 0.07, -21.0);
  agendaApron.receiveShadow = true;
  group.add(agendaApron);
  staticDisposables.push(agendaApron.geometry);

  const agendaTrimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const agendaTrimFront = new THREE.Mesh(new THREE.BoxGeometry(22.6, 0.08, 0.18), agendaTrimMat);
  agendaTrimFront.position.set(-29, 0.16, -16.25);
  const agendaTrimBack = new THREE.Mesh(new THREE.BoxGeometry(22.6, 0.08, 0.18), agendaTrimMat);
  agendaTrimBack.position.set(-29, 0.16, -25.75);
  group.add(agendaTrimFront, agendaTrimBack);
  staticDisposables.push(agendaTrimMat, agendaTrimFront.geometry, agendaTrimBack.geometry);

  // 4 Marked Parking Bays (-36.5, -31.5, -26.5, -21.5)
  const bayLineMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
  const bayDivGeo = new THREE.PlaneGeometry(0.14, 5.2);
  const bayFirstMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const bayFirstGeo = new THREE.PlaneGeometry(3.8, 0.24);
  for (let i = 0; i <= 4; i++) {
    const lx = -39.0 + i * 5.0;
    const div = new THREE.Mesh(bayDivGeo, bayLineMat);
    div.rotation.x = -Math.PI / 2;
    div.position.set(lx, 0.15, -19.2);
    group.add(div);
  }
  const firstBayMark = new THREE.Mesh(bayFirstGeo, bayFirstMat);
  firstBayMark.rotation.x = -Math.PI / 2;
  firstBayMark.position.set(-36.5, 0.16, -16.8);
  group.add(firstBayMark);
  staticDisposables.push(bayLineMat, bayDivGeo, bayFirstMat, bayFirstGeo);

  addFloorDecal('P', 'ESTACIONAMENTO', 'AGENDADOS · ENTRADA', '#38bdf8', -29, 0.16, -23.8, 10.6, 3.0);

  // --- 1. SETOR 1: ENTRADA (CHECK-IN) GANTRY + SCANNER + BARRIER (Left Curve) ---
  const checkinGroup = new THREE.Group();
  checkinGroup.position.set(-34.5, 0, 2.9);
  const ckPillarGeo = new THREE.BoxGeometry(0.45, 4.8, 0.45);
  const ckLeft = new THREE.Mesh(ckPillarGeo, darkBuildingMat);
  ckLeft.position.set(-4.6, 2.4, 0);
  ckLeft.castShadow = true;
  const ckRight = new THREE.Mesh(ckPillarGeo, darkBuildingMat);
  ckRight.position.set(4.6, 2.4, 0);
  ckRight.castShadow = true;

  const ckBeamGeo = new THREE.BoxGeometry(10.0, 0.78, 0.68);
  const ckBeam = new THREE.Mesh(ckBeamGeo, darkBuildingMat);
  ckBeam.position.set(0, 4.6, 0);
  ckBeam.castShadow = true;

  const checkinScannerMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.85
  });
  const scannerStripGeo = new THREE.BoxGeometry(9.0, 0.18, 0.74);
  const scannerStrip = new THREE.Mesh(scannerStripGeo, checkinScannerMat);
  scannerStrip.position.set(0, 4.25, 0);

  // Articulated barrier arm pivoting at left post
  const checkinBarrierArm = new THREE.Group();
  checkinBarrierArm.position.set(-4.2, 1.15, 0.42);
  const barrierArmMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
  const barrierStripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const armGeo = new THREE.BoxGeometry(8.0, 0.16, 0.14);
  const armMesh = new THREE.Mesh(armGeo, barrierArmMat);
  armMesh.position.set(4.0, 0, 0);
  const stripeGeo = new THREE.BoxGeometry(1.35, 0.18, 0.16);
  for (let s = 0; s < 3; s++) {
    const st = new THREE.Mesh(stripeGeo, barrierStripeMat);
    st.position.set(1.5 + s * 2.4, 0, 0);
    checkinBarrierArm.add(st);
  }
  checkinBarrierArm.add(armMesh);

  checkinGroup.add(ckLeft, ckRight, ckBeam, scannerStrip, checkinBarrierArm);
  group.add(checkinGroup);
  staticDisposables.push(
    ckPillarGeo,
    ckBeamGeo,
    checkinScannerMat,
    scannerStripGeo,
    barrierArmMat,
    barrierStripeMat,
    armGeo,
    stripeGeo
  );

  addFloorDecal('1', 'ENTRADA', 'CHECK-IN & TRIAGEM', '#06b6d4', -44.2, 0.06, 2.9, 7.6, 2.7);

  // --- 2. SETOR 2: DIAGNÓSTICO (3-Bay Workshop with Blue Hydraulic Lifts) ---
  const diagGroup = new THREE.Group();
  diagGroup.position.set(-14.0, 0, -19.2);

  const diagBodyGeo = new THREE.BoxGeometry(13.8, 3.9, 5.4);
  const diagBody = new THREE.Mesh(diagBodyGeo, darkBuildingMat);
  diagBody.position.y = 1.95;
  diagBody.castShadow = true;
  diagBody.receiveShadow = true;

  const diagRoofGeo = new THREE.BoxGeometry(14.6, 0.42, 6.2);
  const diagRoofMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4, metalness: 0.5 });
  const diagRoof = new THREE.Mesh(diagRoofGeo, diagRoofMat);
  diagRoof.position.set(0, 4.1, 0.25);
  diagRoof.castShadow = true;

  const liftBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.5 });
  const liftPostGeo = new THREE.BoxGeometry(0.22, 2.5, 0.22);
  const bayInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x0284c7,
    emissiveIntensity: 0.28
  });
  const bayRecessGeo = new THREE.PlaneGeometry(3.2, 2.5);

  for (let b = -1; b <= 1; b++) {
    const bx = b * 4.2;
    const recess = new THREE.Mesh(bayRecessGeo, bayInteriorMat);
    recess.position.set(bx, 1.35, 2.72);
    diagGroup.add(recess);

    const pL = new THREE.Mesh(liftPostGeo, liftBlueMat);
    pL.position.set(bx - 1.25, 1.25, 3.15);
    const pR = new THREE.Mesh(liftPostGeo, liftBlueMat);
    pR.position.set(bx + 1.25, 1.25, 3.15);
    diagGroup.add(pL, pR);
  }
  diagGroup.add(diagBody, diagRoof);
  group.add(diagGroup);
  staticDisposables.push(
    diagBodyGeo,
    diagRoofGeo,
    diagRoofMat,
    liftBlueMat,
    liftPostGeo,
    bayInteriorMat,
    bayRecessGeo
  );

  addFloorDecal('2', 'DIAGNÓSTICO', 'ANÁLISE & SCANNER', '#0ea5e9', -14.0, 0.06, -15.0, 7.8, 2.5);

  // --- 3A. TORRE DE CONTROLE OCTOGONAL ---
  const towerGroup = new THREE.Group();
  towerGroup.position.set(0, 0, -19.8);

  const towerBaseGeo = new THREE.CylinderGeometry(1.85, 2.25, 1.2, 8);
  const towerBase = new THREE.Mesh(towerBaseGeo, darkBuildingMat);
  towerBase.position.y = 0.6;
  towerBase.castShadow = true;

  const towerShaftGeo = new THREE.CylinderGeometry(1.35, 1.72, 5.2, 8);
  const towerShaft = new THREE.Mesh(towerShaftGeo, darkBuildingMat);
  towerShaft.position.y = 3.8;
  towerShaft.castShadow = true;

  const collarGeo = new THREE.CylinderGeometry(1.62, 1.62, 0.38, 8);
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.4
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.y = 5.85;

  const deckGeo = new THREE.CylinderGeometry(2.5, 2.0, 1.85, 8);
  const deckGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.7,
    roughness: 0.15,
    metalness: 0.25,
    clearcoat: 1
  });
  const deck = new THREE.Mesh(deckGeo, deckGlassMat);
  deck.position.y = 7.15;
  deck.castShadow = true;

  const towerCapGeo = new THREE.ConeGeometry(2.85, 1.15, 8);
  const towerCap = new THREE.Mesh(towerCapGeo, steelMat);
  towerCap.position.y = 8.65;
  towerCap.castShadow = true;

  const towerRadar = new THREE.Group();
  towerRadar.position.set(0, 9.55, 0);
  const mastGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.0, 8);
  const mast = new THREE.Mesh(mastGeo, steelMat);
  const dishGeo = new THREE.CylinderGeometry(0.68, 0.18, 0.28, 12);
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.5, roughness: 0.3 });
  const dish = new THREE.Mesh(dishGeo, dishMat);
  dish.rotation.x = Math.PI / 3;
  dish.position.set(0, 0.32, 0.22);
  towerRadar.add(mast, dish);

  const beaconGeo = new THREE.SphereGeometry(0.25, 12, 12);
  const towerBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xf87171,
    emissive: 0xef4444,
    emissiveIntensity: 2.2
  });
  const beacon = new THREE.Mesh(beaconGeo, towerBeaconMat);
  beacon.position.set(0, 10.45, 0);

  towerGroup.add(towerBase, towerShaft, collar, deck, towerCap, towerRadar, beacon);
  group.add(towerGroup);
  staticDisposables.push(
    towerBaseGeo,
    towerShaftGeo,
    collarGeo,
    collarMat,
    deckGeo,
    deckGlassMat,
    towerCapGeo,
    mastGeo,
    dishGeo,
    dishMat,
    beaconGeo,
    towerBeaconMat
  );

  // --- 3B. SETOR 3: ORÇAMENTO (Golden-Roofed Pavilion) ---
  const orcGroup = new THREE.Group();
  orcGroup.position.set(14.0, 0, -19.2);

  const orcBodyGeo = new THREE.BoxGeometry(13.2, 3.8, 5.4);
  const orcBody = new THREE.Mesh(orcBodyGeo, darkBuildingMat);
  orcBody.position.y = 1.9;
  orcBody.castShadow = true;
  orcBody.receiveShadow = true;

  const orcRoofGeo = new THREE.BoxGeometry(14.0, 0.45, 6.2);
  const orcRoofMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    emissive: 0x713f12,
    emissiveIntensity: 0.45,
    metalness: 0.5,
    roughness: 0.35
  });
  const orcRoof = new THREE.Mesh(orcRoofGeo, orcRoofMat);
  orcRoof.position.y = 4.02;
  orcRoof.castShadow = true;

  const orcWinGeo = new THREE.PlaneGeometry(11.2, 1.7);
  const orcWinMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.55
  });
  const orcWin = new THREE.Mesh(orcWinGeo, orcWinMat);
  orcWin.position.set(0, 2.0, 2.72);

  orcGroup.add(orcBody, orcRoof, orcWin);
  group.add(orcGroup);
  staticDisposables.push(orcBodyGeo, orcRoofGeo, orcRoofMat, orcWinGeo, orcWinMat);

  addFloorDecal('3', 'ORÇAMENTO', 'APROVAÇÃO SERVIÇOS', '#eab308', 14.0, 0.06, -15.0, 7.8, 2.5);

  // --- 4. SETOR 4: EXECUÇÃO (Dynamic N-Bay Pit Complex Container in Center Infield) ---
  const pitComplexGroup = new THREE.Group();
  pitComplexGroup.position.set(0, 0, -2.0);
  group.add(pitComplexGroup);

  const baySlots: BaySlotMeta[] = [];

  const rebuildPitBays = (boxCount: number, anisotropy: number) => {
    while (pitComplexGroup.children.length > 0) {
      pitComplexGroup.remove(pitComplexGroup.children[0]);
    }
    pitDisposables.forEach(d => d.dispose());
    pitDisposables = [];
    baySlots.length = 0;

    const clampedCount = Math.max(5, Math.min(20, boxCount));
    const totalMaxSpan = 42;
    const baySpacing = Math.min(5.2, totalMaxSpan / clampedCount);
    const totalWidth = clampedCount * baySpacing + 2.2;
    const scaleFactor = Math.min(1, baySpacing / 4.4);

    // Concrete Pit Apron (stays cleanly north of Pit-Lane at z=+3.4)
    const apronGeo = new THREE.BoxGeometry(totalWidth + 2, 0.14, 7.2);
    const apronMesh = new THREE.Mesh(apronGeo, concreteMat);
    apronMesh.position.set(0, 0.07, 0.1);
    apronMesh.receiveShadow = true;
    pitComplexGroup.add(apronMesh);
    pitDisposables.push(apronGeo);

    // Main Pit Hall Back Building & Canopy
    const hallGeo = new THREE.BoxGeometry(totalWidth, 3.8, 2.0);
    const hallMesh = new THREE.Mesh(hallGeo, darkBuildingMat);
    hallMesh.position.set(0, 1.9, -2.05);
    hallMesh.castShadow = true;
    hallMesh.receiveShadow = true;

    const canopyGeo = new THREE.BoxGeometry(totalWidth + 1.0, 0.32, 5.8);
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x293448,
      metalness: 0.55,
      roughness: 0.38
    });
    const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
    canopyMesh.position.set(0, 3.96, -0.1);
    canopyMesh.castShadow = true;

    const neonTrimGeo = new THREE.BoxGeometry(totalWidth + 1.05, 0.16, 0.16);
    const neonTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 1.5
    });
    const neonTrim = new THREE.Mesh(neonTrimGeo, neonTrimMat);
    neonTrim.position.set(0, 3.8, 2.82);

    pitComplexGroup.add(hallMesh, canopyMesh, neonTrim);
    pitDisposables.push(hallGeo, canopyGeo, canopyMat, neonTrimGeo, neonTrimMat);

    // Shared geometries/materials for bay lifts & dividers
    const redLiftMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.4 });
    const blueLiftMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35, metalness: 0.4 });
    const postGeo = new THREE.BoxGeometry(0.22 * scaleFactor, 2.4, 0.22 * scaleFactor);
    const stripeGeo = new THREE.PlaneGeometry(0.1, 3.8);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
    const signGeo = new THREE.PlaneGeometry(2.2 * scaleFactor, 1.1 * scaleFactor);
    const ledGeo = new THREE.SphereGeometry(0.18, 10, 10);
    pitDisposables.push(redLiftMat, blueLiftMat, postGeo, stripeGeo, stripeMat, signGeo, ledGeo);

    const startX = -((clampedCount - 1) * baySpacing) / 2;

    for (let i = 0; i < clampedCount; i++) {
      const bx = startX + i * baySpacing;
      const boxId = `box-${String(i + 1).padStart(2, '0')}`;

      // Bay divider floor line
      if (i > 0) {
        const div = new THREE.Mesh(stripeGeo, stripeMat);
        div.rotation.x = -Math.PI / 2;
        div.position.set(bx - baySpacing / 2, 0.15, 1.1);
        pitComplexGroup.add(div);
      }

      // 2-post Hydraulic Lift (Red left, Blue right)
      const liftOffset = 1.15 * scaleFactor;
      const leftPost = new THREE.Mesh(postGeo, redLiftMat);
      leftPost.position.set(bx - liftOffset, 1.2, 1.1);
      const rightPost = new THREE.Mesh(postGeo, blueLiftMat);
      rightPost.position.set(bx + liftOffset, 1.2, 1.1);
      pitComplexGroup.add(leftPost, rightPost);

      // Digital Bay Sign on Hall Front Wall
      const signTex = createBaySignTexture(i + 1, false, undefined, anisotropy);
      const signMat = new THREE.MeshBasicMaterial({ map: signTex });
      const signMesh = new THREE.Mesh(signGeo, signMat);
      signMesh.position.set(bx, 2.95, -0.98);
      pitComplexGroup.add(signMesh);
      pitDisposables.push(signTex, signMat);

      // Status LED above bay on fascia
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 1.6
      });
      const ledMesh = new THREE.Mesh(ledGeo, ledMat);
      ledMesh.position.set(bx, 4.14, 2.82);
      pitComplexGroup.add(ledMesh);
      pitDisposables.push(ledMat);

      baySlots.push({
        index: i,
        boxId,
        // World coordinate for parked car inside this bay (pitComplexGroup is at z=-2.0)
        position: new THREE.Vector3(bx, 0, -0.9),
        signMat,
        ledMat,
        occupied: false,
        lastSignature: 'free'
      });
    }

    // Glowing "4 EXECUÇÃO · PIT BAYS" Roof Marquee angled for Isometric & Top-Down clarity
    const execDecalTex = createFloorDecalTexture(
      '4',
      'EXECUÇÃO',
      'PIT BAYS · BOXES',
      '#f97316',
      anisotropy
    );
    const execDecalGeo = new THREE.PlaneGeometry(8.8, 2.4);
    const execDecalMat = new THREE.MeshBasicMaterial({
      map: execDecalTex,
      transparent: true
    });
    const execDecal = new THREE.Mesh(execDecalGeo, execDecalMat);
    execDecal.rotation.x = -Math.PI / 3;
    execDecal.position.set(0, 4.85, 0.8);
    pitComplexGroup.add(execDecal);
    pitDisposables.push(execDecalTex, execDecalGeo, execDecalMat);
  };

  rebuildPitBays(initialBoxCount, maxAnisotropy);

  // --- 🏆 PÓDIO DA SEMANA (Shifted Right, Clear of Pit Boxes) ---
  const podiumOrigin = new THREE.Vector3(17.5, 0, 8.6);
  const podiumGroup = new THREE.Group();
  podiumGroup.position.copy(podiumOrigin);

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    metalness: 0.85,
    roughness: 0.22
  });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.25 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.7, roughness: 0.35 });

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.75, 2.2), goldMat);
  step1.position.set(0, 0.875, 0);
  step1.castShadow = true;
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 2.0), silverMat);
  step2.position.set(-2.3, 0.625, 0.1);
  step2.castShadow = true;
  const step3 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 2.0), bronzeMat);
  step3.position.set(2.3, 0.475, 0.1);
  step3.castShadow = true;

  podiumGroup.add(step1, step2, step3);

  const trophyGroup = new THREE.Group();
  trophyGroup.position.set(0, 2.1, 0);
  const cupBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.32, 12), goldMat);
  const cupStem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 0.6, 10), goldMat);
  cupStem.position.y = 0.42;
  const cupBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.3, 0.85, 14), goldMat);
  cupBowl.position.y = 1.08;
  trophyGroup.add(cupBase, cupStem, cupBowl);
  podiumGroup.add(trophyGroup);
  group.add(podiumGroup);
  staticDisposables.push(
    goldMat,
    silverMat,
    bronzeMat,
    step1.geometry,
    step2.geometry,
    step3.geometry,
    cupBase.geometry,
    cupStem.geometry,
    cupBowl.geometry
  );

  addFloorDecal('🏆', 'PÓDIO', 'SEMANA · ENTREGA', '#f59e0b', 10.6, 0.06, 8.6, 6.8, 2.2);

  // 3D Podium Fireworks / Golden Sparks Particle System
  const particleCount = 90;
  const pPositions = new Float32Array(particleCount * 3);
  const pColors = new Float32Array(particleCount * 3);
  const pVelocities = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    pPositions[i * 3] = podiumOrigin.x + (Math.random() - 0.5) * 4;
    pPositions[i * 3 + 1] = 1.8 + Math.random() * 5.0;
    pPositions[i * 3 + 2] = podiumOrigin.z + (Math.random() - 0.5) * 3.2;

    pVelocities[i * 3] = (Math.random() - 0.5) * 1.4;
    pVelocities[i * 3 + 1] = 1.2 + Math.random() * 2.2;
    pVelocities[i * 3 + 2] = (Math.random() - 0.5) * 1.4;

    const isGold = Math.random() > 0.28;
    pColors[i * 3] = 1.0;
    pColors[i * 3 + 1] = isGold ? 0.78 : 0.25;
    pColors[i * 3 + 2] = isGold ? 0.18 : 0.22;
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
  const particleMat = new THREE.PointsMaterial({
    size: 0.4,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const podiumParticles = new THREE.Points(particleGeo, particleMat);
  group.add(podiumParticles);
  staticDisposables.push(particleGeo, particleMat);

  // --- 5. SETOR 5: TESTES DE PISTA (Purple Radar Gantry on Right Curve) ---
  const testGroup = new THREE.Group();
  testGroup.position.set(42.5, 0, 2.9);

  const testPillarGeo = new THREE.BoxGeometry(0.42, 4.6, 0.42);
  const tL = new THREE.Mesh(testPillarGeo, darkBuildingMat);
  tL.position.set(-4.6, 2.3, 0);
  tL.castShadow = true;
  const tR = new THREE.Mesh(testPillarGeo, darkBuildingMat);
  tR.position.set(4.6, 2.3, 0);
  tR.castShadow = true;

  const tBeamGeo = new THREE.BoxGeometry(10.0, 0.65, 0.65);
  const tBeam = new THREE.Mesh(tBeamGeo, darkBuildingMat);
  tBeam.position.set(0, 4.5, 0);
  tBeam.castShadow = true;

  const purpleNeonMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
  const tStripGeo = new THREE.BoxGeometry(9.2, 0.16, 0.72);
  const tStrip = new THREE.Mesh(tStripGeo, purpleNeonMat);
  tStrip.position.set(0, 4.18, 0);

  testGroup.add(tL, tR, tBeam, tStrip);
  group.add(testGroup);
  staticDisposables.push(testPillarGeo, tBeamGeo, purpleNeonMat, tStripGeo);

  addFloorDecal('5', 'TESTES', 'PISTA & VALIDAÇÃO', '#a855f7', 52.0, 0.06, 2.9, 7.6, 2.7);

  // --- 6. SETOR 6: STAND BY (Containment Pad & Red Barriers Outside Bottom-Left) ---
  const standbyGroup = new THREE.Group();
  standbyGroup.position.set(-37.5, 0, 23.5);

  const standbyPadGeo = new THREE.BoxGeometry(16.0, 0.14, 7.6);
  const standbyPad = new THREE.Mesh(standbyPadGeo, concreteMat);
  standbyPad.position.y = 0.07;
  standbyPad.receiveShadow = true;
  standbyGroup.add(standbyPad);

  const barrierRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.45,
    roughness: 0.45
  });
  const standbyTrimGeo = new THREE.BoxGeometry(16.1, 0.08, 0.18);
  const standbyTrim = new THREE.Mesh(standbyTrimGeo, barrierRedMat);
  standbyTrim.position.set(0, 0.16, -3.72);
  standbyGroup.add(standbyTrim);

  const barrierGeo = new THREE.BoxGeometry(3.1, 0.8, 0.5);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(barrierGeo, barrierRedMat);
    b.position.set(-5.0 + i * 3.35, 0.42, -3.1);
    b.rotation.y = 0.2;
    b.castShadow = true;
    standbyGroup.add(b);
  }
  group.add(standbyGroup);
  staticDisposables.push(standbyPadGeo, barrierRedMat, standbyTrimGeo, barrierGeo);

  addFloorDecal('6', 'STAND BY', 'AGUARDANDO PEÇA', '#ef4444', -37.5, 0.16, 26.2, 8.2, 2.5);

  // --- 7. SETOR 7: FINALIZAÇÃO & ENTREGA (Bottom-Right Showroom + Bottom Label) ---
  const showroomGroup = new THREE.Group();
  showroomGroup.position.set(23.5, 0, 23.8);

  const showBodyGeo = new THREE.BoxGeometry(12.5, 3.8, 5.4);
  const showBody = new THREE.Mesh(showBodyGeo, darkBuildingMat);
  showBody.position.y = 1.9;
  showBody.castShadow = true;
  showBody.receiveShadow = true;

  const showRoofGeo = new THREE.BoxGeometry(13.3, 0.4, 6.2);
  const showRoof = new THREE.Mesh(showRoofGeo, steelMat);
  showRoof.position.y = 4.0;
  showRoof.castShadow = true;

  const emeraldTrimGeo = new THREE.BoxGeometry(13.35, 0.16, 6.25);
  const emeraldTrimMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 1.5
  });
  const emeraldTrim = new THREE.Mesh(emeraldTrimGeo, emeraldTrimMat);
  emeraldTrim.position.y = 3.82;

  showroomGroup.add(showBody, showRoof, emeraldTrim);
  group.add(showroomGroup);
  staticDisposables.push(showBodyGeo, showRoofGeo, emeraldTrimGeo, emeraldTrimMat);

  addFloorDecal('7', 'FINALIZAÇÃO', 'ENTREGA · CHEGADA', '#10b981', 0, 0.06, 22.0, 9.2, 2.7);

  // --- HOLOGRAPHIC DRAG-TARGET RING & PILLAR ---
  const ringGeo = new THREE.RingGeometry(4.2, 5.1, 40);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85
  });
  const highlightRing = new THREE.Mesh(ringGeo, ringMat);
  highlightRing.rotation.x = -Math.PI / 2;
  highlightRing.position.y = 0.22;
  highlightRing.visible = false;

  const pillarHoloGeo = new THREE.CylinderGeometry(3.4, 4.2, 12, 24, 1, true);
  const pillarHoloMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.14,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const highlightPillar = new THREE.Mesh(pillarHoloGeo, pillarHoloMat);
  highlightPillar.position.y = 6;
  highlightPillar.visible = false;
  group.add(highlightRing, highlightPillar);
  staticDisposables.push(ringGeo, ringMat, pillarHoloGeo, pillarHoloMat);

  const updateDynamicElements = (
    elapsed: number,
    delta: number,
    hasCheckinVehicles: boolean,
    highlightedSector: SectorZoneDef | null,
    highlightPos: THREE.Vector3 | null,
    bayOccupants: Map<number, string>
  ) => {
    // 1. Check-in barrier gate & scanner pulse
    const targetArmRot = hasCheckinVehicles ? 1.15 : 0;
    checkinBarrierArm.rotation.z = THREE.MathUtils.damp(
      checkinBarrierArm.rotation.z,
      targetArmRot,
      5,
      delta
    );
    checkinScannerMat.opacity = 0.55 + Math.sin(elapsed * 4.5) * 0.35;

    // 2. Tower radar & aerial beacon
    towerRadar.rotation.y += delta * 1.4;
    towerBeaconMat.emissiveIntensity = 1.0 + Math.max(0, Math.sin(elapsed * 4.0)) * 2.2;

    // 3. Trophy rotation & podium sparks
    trophyGroup.rotation.y += delta * 1.1;
    const posAttr = podiumParticles.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < particleCount; i++) {
      let px = posAttr.getX(i) + pVelocities[i * 3] * delta;
      let py = posAttr.getY(i) + pVelocities[i * 3 + 1] * delta;
      let pz = posAttr.getZ(i) + pVelocities[i * 3 + 2] * delta;

      if (py > 6.8) {
        px = podiumOrigin.x + (Math.random() - 0.5) * 3.6;
        py = 1.6 + Math.random() * 0.7;
        pz = podiumOrigin.z + (Math.random() - 0.5) * 2.8;
      }
      posAttr.setXYZ(i, px, py, pz);
    }
    posAttr.needsUpdate = true;

    // 4. Synchronize Pit Bay digital signage & LEDs (only recreate canvas when status changes)
    for (const slot of baySlots) {
      const occPlate = bayOccupants.get(slot.index);
      const isOccupied = Boolean(occPlate);
      const sig = isOccupied ? `occ:${occPlate}` : 'free';
      if (sig !== slot.lastSignature) {
        slot.lastSignature = sig;
        slot.occupied = isOccupied;
        const oldMap = slot.signMat.map;
        slot.signMat.map = createBaySignTexture(slot.index + 1, isOccupied, occPlate, maxAnisotropy);
        slot.signMat.needsUpdate = true;
        if (oldMap) oldMap.dispose();

        if (isOccupied) {
          slot.ledMat.color.setHex(0xfb923c);
          slot.ledMat.emissive.setHex(0xf97316);
        } else {
          slot.ledMat.color.setHex(0x34d399);
          slot.ledMat.emissive.setHex(0x10b981);
        }
      }
    }

    // 5. Drag-and-drop holographic target indicator
    if (highlightedSector) {
      const targetPos = highlightPos || highlightedSector.center;
      highlightRing.visible = true;
      highlightPillar.visible = true;
      highlightRing.position.set(targetPos.x, 0.22, targetPos.z);
      highlightPillar.position.set(targetPos.x, 6.0, targetPos.z);
      const pulse = 1 + Math.sin(elapsed * 7) * 0.08;
      highlightRing.scale.set(pulse, pulse, 1);
      (highlightRing.material as THREE.MeshBasicMaterial).color.setHex(highlightedSector.colorNum);
      (highlightPillar.material as THREE.MeshBasicMaterial).color.setHex(highlightedSector.colorNum);
    } else {
      highlightRing.visible = false;
      highlightPillar.visible = false;
    }
  };

  return {
    group,
    pitComplexGroup,
    baySlots,
    checkinBarrierArm,
    checkinScannerMat,
    towerRadar,
    towerBeaconMat,
    trophyGroup,
    podiumParticles,
    podiumParticleVelocities: pVelocities,
    podiumParticleOrigin: podiumOrigin,
    highlightRing,
    highlightPillar,
    rebuildPitBays,
    updateDynamicElements,
    dispose: () => {
      staticDisposables.forEach(d => d.dispose());
      pitDisposables.forEach(d => d.dispose());
    }
  };
}
