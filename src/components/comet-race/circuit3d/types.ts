import * as THREE from 'three';
import { VehicleStage } from '@/types/cometRace';

export type CameraMode3D = 'isometric' | 'chase' | 'topdown' | 'tower' | 'orbit';

export type SectorKey3D =
  | 'wf_agendamento'
  | 'wf_checkin'
  | 'wf_diagnostico'
  | 'wf_orcamento'
  | 'wf_execucao'
  | 'standby'
  | 'wf_testes'
  | 'wf_finalizado';

export interface SectorZoneDef {
  key: SectorKey3D;
  targetStage: VehicleStage;
  label: string;
  shortLabel: string;
  colorHex: string;
  colorNum: number;
  center: THREE.Vector3;
  radius: number;
  dropHalfExtents?: { x: number; z: number };
}

export interface TrackData {
  group: THREE.Group;
  mainCurve: THREE.CatmullRomCurve3;
  pitCurve: THREE.CatmullRomCurve3;
  grassMaterial: THREE.MeshStandardMaterial;
  floodLightSpots: THREE.SpotLight[];
  floodLightBulbMats: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

export interface BaySlotMeta {
  index: number;
  boxId: string;
  position: THREE.Vector3;
  signMat: THREE.MeshBasicMaterial;
  ledMat: THREE.MeshStandardMaterial;
  occupied: boolean;
  lastSignature: string;
}

export interface BuildingsRig {
  group: THREE.Group;
  pitComplexGroup: THREE.Group;
  baySlots: BaySlotMeta[];
  checkinBarrierArm: THREE.Group;
  checkinScannerMat: THREE.MeshBasicMaterial;
  towerRadar: THREE.Group;
  towerBeaconMat: THREE.MeshStandardMaterial;
  trophyGroup: THREE.Group;
  podiumParticles: THREE.Points;
  podiumParticleVelocities: Float32Array;
  podiumParticleOrigin: THREE.Vector3;
  highlightRing: THREE.Mesh;
  highlightPillar: THREE.Mesh;
  rebuildPitBays: (boxCount: number, maxAnisotropy: number) => void;
  updateDynamicElements: (
    elapsed: number,
    delta: number,
    hasCheckinVehicles: boolean,
    highlightedSector: SectorZoneDef | null,
    highlightPos: THREE.Vector3 | null,
    bayOccupants: Map<number, string>
  ) => void;
  dispose: () => void;
}

export interface Vehicle3DRig {
  id: string;
  group: THREE.Group;
  colliderMesh: THREE.Mesh;
  bodyMat: THREE.MeshPhysicalMaterial;
  wheels: THREE.Group[];
  headlightCones: THREE.Mesh[];
  headlightBeamMat: THREE.MeshBasicMaterial;
  selectionRing: THREE.Mesh;
  lastColorHex: string;
  currentPos: THREE.Vector3;
  currentYaw: number;
  lapT: number;
  isMovingOnTrack: boolean;
}
