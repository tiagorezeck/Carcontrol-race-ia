import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CometVehicle } from '@/types/cometRace';
import { Vehicle3DRig } from './types';

function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 58);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
    grad.addColorStop(0.58, 'rgba(0, 0, 0, 0.34)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 2;
  return tex;
}

function mergeNormalizedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map(part => {
    const g = part.index ? part.toNonIndexed() : part.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    // Ensure consistent attributes (position + normal)
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal') {
        g.deleteAttribute(key);
      }
    }
    part.dispose();
    return g;
  });
  const merged = mergeGeometries(normalized, false);
  normalized.forEach(g => g.dispose());
  return merged || new THREE.BoxGeometry(1.8, 0.6, 4.0);
}

/**
 * Builds a sleek, aerodynamic GT3 coupe bodywork with mirrors & rear wing endplates merged into 1 geometry.
 */
function createMergedBodyGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.05, 0.24);
  shape.lineTo(-2.08, 0.62);
  shape.lineTo(-1.82, 0.72);
  shape.lineTo(-0.98, 1.06);
  shape.lineTo(-0.18, 1.12);
  shape.lineTo(0.68, 0.74);
  shape.lineTo(1.88, 0.56);
  shape.lineTo(2.36, 0.36);
  shape.lineTo(2.32, 0.2);
  shape.lineTo(-2.05, 0.24);

  const mainBody = new THREE.ExtrudeGeometry(shape, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 6
  });
  mainBody.translate(0, 0, -0.78);
  mainBody.rotateY(-Math.PI / 2);
  mainBody.computeVertexNormals();

  const mirrorL = new THREE.BoxGeometry(0.22, 0.1, 0.16);
  mirrorL.translate(-0.92, 0.78, 0.45);
  const mirrorR = new THREE.BoxGeometry(0.22, 0.1, 0.16);
  mirrorR.translate(0.92, 0.78, 0.45);

  const endL = new THREE.BoxGeometry(0.05, 0.24, 0.5);
  endL.translate(-0.98, 1.04, -1.9);
  const endR = new THREE.BoxGeometry(0.05, 0.24, 0.5);
  endR.translate(0.98, 1.04, -1.9);

  return mergeNormalizedParts([mainBody, mirrorL, mirrorR, endL, endR]);
}

function createCanopyGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-1.05, 0.68);
  shape.lineTo(-0.85, 1.01);
  shape.lineTo(-0.18, 1.09);
  shape.lineTo(0.62, 0.73);
  shape.lineTo(0.46, 0.64);
  shape.lineTo(-1.05, 0.68);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.24,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.04,
    bevelSegments: 1
  });
  geo.translate(0, 0, -0.62);
  geo.rotateY(-Math.PI / 2);
  geo.translate(0, 0.06, 0);
  geo.computeVertexNormals();
  return geo;
}

function createMergedCarbonTrimGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  const splitter = new THREE.BoxGeometry(1.94, 0.07, 0.72);
  splitter.translate(0, 0.17, 2.26);
  parts.push(splitter);

  const diffuser = new THREE.BoxGeometry(1.86, 0.14, 0.38);
  diffuser.translate(0, 0.2, -1.96);
  parts.push(diffuser);

  const skirtL = new THREE.BoxGeometry(0.14, 0.1, 2.75);
  skirtL.translate(-0.91, 0.18, 0.05);
  const skirtR = new THREE.BoxGeometry(0.14, 0.1, 2.75);
  skirtR.translate(0.91, 0.18, 0.05);
  parts.push(skirtL, skirtR);

  const hoodVent = new THREE.BoxGeometry(0.64, 0.04, 0.48);
  hoodVent.rotateX(0.15);
  hoodVent.translate(0, 0.62, 1.38);
  parts.push(hoodVent);

  const wing = new THREE.BoxGeometry(1.98, 0.06, 0.42);
  wing.translate(0, 1.06, -1.9);
  parts.push(wing);

  const pylonL = new THREE.BoxGeometry(0.07, 0.36, 0.24);
  pylonL.translate(-0.48, 0.86, -1.86);
  const pylonR = new THREE.BoxGeometry(0.07, 0.36, 0.24);
  pylonR.translate(0.48, 0.86, -1.86);
  parts.push(pylonL, pylonR);

  const wheelCoords: Array<[number, number]> = [
    [-0.84, 1.32],
    [0.84, 1.32],
    [-0.84, -1.28],
    [0.84, -1.28]
  ];
  for (const [fx, fz] of wheelCoords) {
    const flare = new THREE.CylinderGeometry(0.46, 0.46, 0.22, 12, 1, false, 0, Math.PI);
    flare.rotateZ(Math.PI / 2);
    flare.rotateY(Math.PI / 2);
    flare.translate(fx, 0.38, fz);
    parts.push(flare);
  }

  return mergeNormalizedParts(parts);
}

function createMergedStripesGeometry(): THREE.BufferGeometry {
  const sL = new THREE.BoxGeometry(0.16, 0.025, 3.6);
  sL.rotateX(0.09);
  sL.translate(-0.22, 0.68, 0.25);
  const sR = new THREE.BoxGeometry(0.16, 0.025, 3.6);
  sR.rotateX(0.09);
  sR.translate(0.22, 0.68, 0.25);
  return mergeNormalizedParts([sL, sR]);
}

function createMergedHeadlightsGeometry(): THREE.BufferGeometry {
  const hlL = new THREE.BoxGeometry(0.36, 0.09, 0.12);
  hlL.rotateY(-0.18);
  hlL.translate(-0.62, 0.42, 2.26);
  const hlR = new THREE.BoxGeometry(0.36, 0.09, 0.12);
  hlR.rotateY(0.18);
  hlR.translate(0.62, 0.42, 2.26);
  return mergeNormalizedParts([hlL, hlR]);
}

function createMergedExhaustsGeometry(): THREE.BufferGeometry {
  const exL = new THREE.CylinderGeometry(0.065, 0.065, 0.18, 10);
  exL.rotateX(Math.PI / 2);
  exL.translate(-0.42, 0.24, -2.14);
  const exR = new THREE.CylinderGeometry(0.065, 0.065, 0.18, 10);
  exR.rotateX(Math.PI / 2);
  exR.translate(0.42, 0.24, -2.14);
  return mergeNormalizedParts([exL, exR]);
}

function createMergedConesGeometry(): THREE.BufferGeometry {
  const cL = new THREE.ConeGeometry(0.88, 4.1, 14, 1, true);
  cL.translate(0, -2.05, 0);
  cL.rotateX(-Math.PI / 2);
  cL.translate(-0.62, 0.36, 2.34);

  const cR = new THREE.ConeGeometry(0.88, 4.1, 14, 1, true);
  cR.translate(0, -2.05, 0);
  cR.rotateX(-Math.PI / 2);
  cR.translate(0.62, 0.36, 2.34);

  return mergeNormalizedParts([cL, cR]);
}

function createMergedWheelRimGeometry(): THREE.BufferGeometry {
  const rim = new THREE.CylinderGeometry(0.23, 0.23, 0.3, 14);
  rim.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.09, 0.09, 0.32, 10);
  hub.rotateZ(Math.PI / 2);
  return mergeNormalizedParts([rim, hub]);
}

export class VehicleMeshFactory {
  private sharedShadowTex: THREE.CanvasTexture;
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];

  private mergedBodyGeo = createMergedBodyGeometry();
  private canopyGeo = createCanopyGeometry();
  private carbonTrimGeo = createMergedCarbonTrimGeometry();
  private stripesGeo = createMergedStripesGeometry();
  private headlightsGeo = createMergedHeadlightsGeometry();
  private taillightBarGeo = new THREE.BoxGeometry(1.48, 0.08, 0.08);
  private exhaustsGeo = createMergedExhaustsGeometry();
  private conesGeo = createMergedConesGeometry();
  private tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.28, 16);
  private wheelRimGeo = createMergedWheelRimGeometry();
  private shadowGeo = new THREE.PlaneGeometry(2.65, 4.9);
  private ringGeo = new THREE.RingGeometry(1.95, 2.28, 32);
  private colliderGeo = new THREE.BoxGeometry(2.6, 1.7, 4.9);

  private carbonMat = new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.38, metalness: 0.48 });
  private glassMat = new THREE.MeshStandardMaterial({
    color: 0x091226,
    roughness: 0.08,
    metalness: 0.65,
    envMapIntensity: 1.4
  });
  private stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.2 });
  private tireMat = new THREE.MeshStandardMaterial({ color: 0x070a12, roughness: 0.85 });
  private rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.18 });
  private headlightMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
  private taillightMat = new THREE.MeshBasicMaterial({ color: 0xff2a3a });
  private exhaustMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.25 });
  private shadowMat: THREE.MeshBasicMaterial;
  private colliderMat = new THREE.MeshBasicMaterial({ visible: false });

  constructor() {
    this.sharedShadowTex = createSoftShadowTexture();
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.sharedShadowTex,
      transparent: true,
      depthWrite: false
    });

    this.tireGeo.rotateZ(Math.PI / 2);

    this.sharedGeos.push(
      this.mergedBodyGeo,
      this.canopyGeo,
      this.carbonTrimGeo,
      this.stripesGeo,
      this.headlightsGeo,
      this.taillightBarGeo,
      this.exhaustsGeo,
      this.conesGeo,
      this.tireGeo,
      this.wheelRimGeo,
      this.shadowGeo,
      this.ringGeo,
      this.colliderGeo
    );

    this.sharedMats.push(
      this.carbonMat,
      this.glassMat,
      this.stripeMat,
      this.tireMat,
      this.rimMat,
      this.headlightMat,
      this.taillightMat,
      this.exhaustMat,
      this.shadowMat,
      this.colliderMat
    );
  }

  public createVehicleRig(veh: CometVehicle, initialPos: THREE.Vector3, initialYaw: number): Vehicle3DRig {
    const group = new THREE.Group();
    group.position.copy(initialPos);
    group.rotation.y = initialYaw;

    const colorHex = veh.corCarro || '#38bdf8';
    const bodyMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      metalness: 0.62,
      roughness: 0.22,
      envMapIntensity: 1.25
    });

    const chassis = new THREE.Mesh(this.mergedBodyGeo, bodyMat);
    chassis.castShadow = true;
    chassis.receiveShadow = true;

    const canopy = new THREE.Mesh(this.canopyGeo, this.glassMat);
    const carbonTrim = new THREE.Mesh(this.carbonTrimGeo, this.carbonMat);
    const stripes = new THREE.Mesh(this.stripesGeo, this.stripeMat);
    const headlights = new THREE.Mesh(this.headlightsGeo, this.headlightMat);

    const tlBar = new THREE.Mesh(this.taillightBarGeo, this.taillightMat);
    tlBar.position.set(0, 0.56, -2.09);

    const exhausts = new THREE.Mesh(this.exhaustsGeo, this.exhaustMat);

    group.add(chassis, canopy, carbonTrim, stripes, headlights, tlBar, exhausts);

    const wheels: THREE.Group[] = [];
    const wheelOffsets: Array<[number, number, number]> = [
      [-0.86, 0.35, 1.32],
      [0.86, 0.35, 1.32],
      [-0.86, 0.35, -1.28],
      [0.86, 0.35, -1.28]
    ];

    wheelOffsets.forEach(([wx, wy, wz]) => {
      const wheelPivot = new THREE.Group();
      wheelPivot.position.set(wx, wy, wz);

      const tire = new THREE.Mesh(this.tireGeo, this.tireMat);
      const rim = new THREE.Mesh(this.wheelRimGeo, this.rimMat);

      wheelPivot.add(tire, rim);
      group.add(wheelPivot);
      wheels.push(wheelPivot);
    });

    const headlightBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const conesMesh = new THREE.Mesh(this.conesGeo, headlightBeamMat);
    group.add(conesMesh);

    const shadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.06;
    group.add(shadow);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9
    });
    const selectionRing = new THREE.Mesh(this.ringGeo, ringMat);
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.position.y = 0.08;
    selectionRing.visible = false;
    group.add(selectionRing);

    const colliderMesh = new THREE.Mesh(this.colliderGeo, this.colliderMat);
    colliderMesh.position.set(0, 0.75, 0);
    colliderMesh.userData.vehicleId = veh.id;
    group.add(colliderMesh);

    return {
      id: veh.id,
      group,
      colliderMesh,
      bodyMat,
      wheels,
      headlightCones: [conesMesh],
      headlightBeamMat,
      selectionRing,
      lastColorHex: colorHex,
      currentPos: initialPos.clone(),
      currentYaw: initialYaw,
      lapT: (Math.abs(veh.id.charCodeAt(veh.id.length - 1) || 1) * 0.17) % 1,
      isMovingOnTrack: false
    };
  }

  public disposeRig(rig: Vehicle3DRig) {
    rig.bodyMat.dispose();
    rig.headlightBeamMat.dispose();
    (rig.selectionRing.material as THREE.Material).dispose();
  }

  public dispose() {
    this.sharedShadowTex.dispose();
    this.sharedGeos.forEach(g => g.dispose());
    this.sharedMats.forEach(m => m.dispose());
  }
}
