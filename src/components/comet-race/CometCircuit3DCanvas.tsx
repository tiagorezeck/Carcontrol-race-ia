import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Gamepad2,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { toast } from 'sonner';
import {
  CometMechanic,
  CometVehicle,
  TelemetryEvent,
  VehicleStage,
  WeatherMode
} from '@/types/cometRace';
import { cometAudio } from '@/utils/cometAudio';
import { createTrackAndEnvironment } from './circuit3d/trackBuilder';
import { createBuildingsAndSectors, SECTOR_ZONES } from './circuit3d/buildingsBuilder';
import { VehicleMeshFactory } from './circuit3d/vehicleBuilder';
import { CameraMode3D, SectorZoneDef, Vehicle3DRig } from './circuit3d/types';

interface CometCircuit3DCanvasProps {
  vehicles: CometVehicle[];
  onSelectVehicle: (vehicle: CometVehicle) => void;
  onMoveStage?: (vehicleId: string, newStage: VehicleStage, targetBoxSlot?: string) => void;
  onOpenAgenda?: (vehicle: CometVehicle) => void;
  onNewAgendamento?: () => void;
  isSimulating: boolean;
  onToggleSimulation?: () => void;
  weather: WeatherMode;
  setWeather: (w: WeatherMode) => void;
  isLightMode?: boolean;
  boxCount: number;
  onChangeBoxCount?: (count: number) => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  mechanics?: CometMechanic[];
  onAddTelemetryEvent?: (event: Omit<TelemetryEvent, 'id' | 'hora'>) => void;
  isExpandedView?: boolean;
  onToggleExpandView?: () => void;
  onSwitchTo2D: () => void;
}

interface WeatherVisualConfig {
  skyHex: number;
  fogDensity: number;
  ambientHex: number;
  ambientInt: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiInt: number;
  sunHex: number;
  sunInt: number;
  sunPos: [number, number, number];
  exposure: number;
  headlightOpacity: number;
  floodIntensity: number;
}

const WEATHER_PRESETS: Record<WeatherMode, WeatherVisualConfig> = {
  day: {
    skyHex: 0x0f213d,
    fogDensity: 0.0042,
    ambientHex: 0xe2e8f0,
    ambientInt: 0.72,
    hemiSkyHex: 0x93c5fd,
    hemiGroundHex: 0x1e3a2f,
    hemiInt: 0.85,
    sunHex: 0xfffbeb,
    sunInt: 2.15,
    sunPos: [42, 64, 34],
    exposure: 1.08,
    headlightOpacity: 0.05,
    floodIntensity: 0.0
  },
  sunset: {
    skyHex: 0x261729,
    fogDensity: 0.0056,
    ambientHex: 0xfdba74,
    ambientInt: 0.56,
    hemiSkyHex: 0xf97316,
    hemiGroundHex: 0x1c1917,
    hemiInt: 0.7,
    sunHex: 0xfb923c,
    sunInt: 1.75,
    sunPos: [-58, 22, 24],
    exposure: 1.02,
    headlightOpacity: 0.22,
    floodIntensity: 32.0
  },
  rain: {
    skyHex: 0x0b1528,
    fogDensity: 0.0072,
    ambientHex: 0x94a3b8,
    ambientInt: 0.58,
    hemiSkyHex: 0x64748b,
    hemiGroundHex: 0x0f172a,
    hemiInt: 0.68,
    sunHex: 0xcbd5e1,
    sunInt: 1.1,
    sunPos: [25, 50, 20],
    exposure: 0.96,
    headlightOpacity: 0.25,
    floodIntensity: 40.0
  },
  night: {
    skyHex: 0x060c18,
    fogDensity: 0.0052,
    ambientHex: 0x60a5fa,
    ambientInt: 0.48,
    hemiSkyHex: 0x1e3a8a,
    hemiGroundHex: 0x06140f,
    hemiInt: 0.55,
    sunHex: 0xc7d2fe,
    sunInt: 1.05,
    sunPos: [30, 56, 38],
    exposure: 1.04,
    headlightOpacity: 0.34,
    floodIntensity: 68.0
  }
};

function detectSectorAtPoint(pt: THREE.Vector3): SectorZoneDef | null {
  // Prefer rectangular bounds for structured zones first
  for (const z of SECTOR_ZONES) {
    if (z.dropHalfExtents) {
      if (
        Math.abs(pt.x - z.center.x) <= z.dropHalfExtents.x &&
        Math.abs(pt.z - z.center.z) <= z.dropHalfExtents.z
      ) {
        return z;
      }
    }
  }
  // Otherwise closest radial zone within generous radius
  let best: SectorZoneDef | null = null;
  let bestDist = Infinity;
  for (const z of SECTOR_ZONES) {
    const d = Math.hypot(pt.x - z.center.x, pt.z - z.center.z);
    if (d <= z.radius + 3.0 && d < bestDist) {
      bestDist = d;
      best = z;
    }
  }
  return best;
}

const SECTOR_ICONS: Record<string, string> = {
  wf_agendamento: '🅿️',
  wf_checkin: '🏁',
  wf_diagnostico: '🔍',
  wf_orcamento: '📋',
  wf_execucao: '🛠️',
  wf_testes: '⚙️',
  standby: '⚠️',
  wf_finalizado: '🏆'
};

function matchesSector(veh: CometVehicle, sectorKey: string): boolean {
  const st = veh.stage || 'wf_checkin';
  switch (sectorKey) {
    case 'wf_agendamento':
      return st === 'wf_agendamento';
    case 'wf_checkin':
      return st === 'wf_checkin' || st === 'entrada';
    case 'wf_diagnostico':
      return st === 'wf_diagnostico' || st === 'diagnostico';
    case 'wf_orcamento':
      return st === 'wf_orcamento' || st === 'orcamento' || st === 'wf_liberado';
    case 'wf_execucao':
      return st === 'wf_execucao' || st === 'execucao';
    case 'wf_testes':
      return st === 'wf_testes' || st === 'finalizacao';
    case 'standby':
      return st === 'standby';
    case 'wf_finalizado':
      return st === 'wf_finalizado' || st === 'podio' || st === 'finalizacao' || st === 'wf_cancelado';
    default:
      return false;
  }
}

function getSectorFocusView(sector: SectorZoneDef): { camPos: THREE.Vector3; target: THREE.Vector3 } {
  switch (sector.key) {
    case 'wf_agendamento':
      return { target: new THREE.Vector3(-29, 0.5, -20.5), camPos: new THREE.Vector3(-26, 18, -1) };
    case 'wf_checkin':
      return { target: new THREE.Vector3(-34.5, 0.8, 3.2), camPos: new THREE.Vector3(-17, 17, 18) };
    case 'wf_diagnostico':
      return { target: new THREE.Vector3(-14, 0.8, -11.0), camPos: new THREE.Vector3(-14, 17, 8) };
    case 'wf_orcamento':
      return { target: new THREE.Vector3(14, 0.8, -11.0), camPos: new THREE.Vector3(14, 17, 8) };
    case 'wf_execucao':
      return { target: new THREE.Vector3(0, 0.8, -1.2), camPos: new THREE.Vector3(0, 20, 22) };
    case 'wf_testes':
      return { target: new THREE.Vector3(42.5, 0.8, 2.9), camPos: new THREE.Vector3(24, 18, 20) };
    case 'standby':
      return { target: new THREE.Vector3(-37.5, 0.5, 23.2), camPos: new THREE.Vector3(-28, 16, 40) };
    case 'wf_finalizado':
    default:
      return { target: new THREE.Vector3(6.5, 0.8, 13.0), camPos: new THREE.Vector3(6.5, 19, 34) };
  }
}

function getCameraPresetVectors(
  mode: CameraMode3D,
  focusPos: THREE.Vector3,
  focusYaw: number
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  switch (mode) {
    case 'topdown':
      return {
        pos: new THREE.Vector3(2, 78, 2),
        target: new THREE.Vector3(2, 0, 0)
      };
    case 'tower':
      return {
        pos: new THREE.Vector3(-40, 26, 34),
        target: new THREE.Vector3(2, 1.5, -2)
      };
    case 'chase': {
      const backX = focusPos.x - Math.sin(focusYaw) * 14;
      const backZ = focusPos.z - Math.cos(focusYaw) * 14;
      return {
        pos: new THREE.Vector3(backX, 7.5, backZ),
        target: new THREE.Vector3(focusPos.x, 1.2, focusPos.z)
      };
    }
    case 'isometric':
    default:
      return {
        pos: new THREE.Vector3(2, 52, 62),
        target: new THREE.Vector3(2, 0, -1)
      };
  }
}

export const CometCircuit3DCanvas: React.FC<CometCircuit3DCanvasProps> = ({
  vehicles,
  onSelectVehicle,
  onMoveStage,
  onOpenAgenda,
  onNewAgendamento,
  isSimulating,
  onToggleSimulation,
  weather,
  setWeather,
  isLightMode = false,
  boxCount,
  onChangeBoxCount,
  soundEnabled = true,
  onToggleSound,
  onAddTelemetryEvent,
  isExpandedView = false,
  onToggleExpandView,
  onSwitchTo2D
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const badgeElsRef = useRef<Map<string, HTMLDivElement>>(new Map());

  const [cameraMode, setCameraMode] = useState<CameraMode3D>('isometric');
  const [focusedSectorKey, setFocusedSectorKey] = useState<string | null>(null);
  const [dockVisible, setDockVisible] = useState<boolean>(true);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [tickerMessage, setTickerMessage] = useState<string>(
    'Motor 3D WebGL Ativo • Clique em qualquer carro para abrir o Card ou arraste entre zonas'
  );
  const [fpsLabel, setFpsLabel] = useState<string>('60 FPS Real-Time PBR');
  const [webglError, setWebglError] = useState<string | null>(null);

  // Refs synced cleanly without tearing down WebGL scene
  const vehiclesRef = useRef<CometVehicle[]>(vehicles);
  const weatherRef = useRef<WeatherMode>(weather);
  const isSimulatingRef = useRef<boolean>(isSimulating);
  const boxCountRef = useRef<number>(boxCount);
  const cameraModeRef = useRef<CameraMode3D>(cameraMode);
  const focusedSectorRef = useRef<SectorZoneDef | null>(null);
  const selectedIdRef = useRef<string | null>(selectedVehicleId);
  const cameraLerpActiveRef = useRef<boolean>(false);
  const zoomDeltaQueueRef = useRef<number>(0);

  const onSelectVehicleRef = useRef(onSelectVehicle);
  const onMoveStageRef = useRef(onMoveStage);
  const onOpenAgendaRef = useRef(onOpenAgenda);
  const onAddTelemetryRef = useRef(onAddTelemetryEvent);

  useEffect(() => {
    vehiclesRef.current = vehicles;
  }, [vehicles]);
  useEffect(() => {
    weatherRef.current = weather;
  }, [weather]);
  useEffect(() => {
    isSimulatingRef.current = isSimulating;
  }, [isSimulating]);
  useEffect(() => {
    boxCountRef.current = boxCount;
  }, [boxCount]);
  useEffect(() => {
    cameraModeRef.current = cameraMode;
    cameraLerpActiveRef.current = cameraMode !== 'orbit';
  }, [cameraMode]);
  useEffect(() => {
    selectedIdRef.current = selectedVehicleId;
  }, [selectedVehicleId]);
  useEffect(() => {
    onSelectVehicleRef.current = onSelectVehicle;
    onMoveStageRef.current = onMoveStage;
    onOpenAgendaRef.current = onOpenAgenda;
    onAddTelemetryRef.current = onAddTelemetryEvent;
  }, [onSelectVehicle, onMoveStage, onOpenAgenda, onAddTelemetryEvent]);

  const handleSelectCameraMode = (mode: CameraMode3D) => {
    setFocusedSectorKey(null);
    focusedSectorRef.current = null;
    setCameraMode(mode);
    cameraModeRef.current = mode;
    cameraLerpActiveRef.current = mode !== 'orbit';
    cometAudio.playPitWrenchSound();
  };

  const handleZoomStep = (factor: number) => {
    zoomDeltaQueueRef.current += factor;
  };

  const handleResetCamera = () => {
    setFocusedSectorKey(null);
    focusedSectorRef.current = null;
    setCameraMode('isometric');
    cameraModeRef.current = 'isometric';
    cameraLerpActiveRef.current = true;
    setTickerMessage('Visão panorâmica da pista completa restaurada.');
    cometAudio.playPitWrenchSound();
  };

  const handleFocusVehicle = () => {
    setFocusedSectorKey(null);
    focusedSectorRef.current = null;
    const list = vehiclesRef.current;
    if (list.length === 0) return;
    const currentIdx = list.findIndex(v => v.id === selectedIdRef.current);
    const nextVeh = list[(currentIdx + 1) % list.length];
    setSelectedVehicleId(nextVeh.id);
    selectedIdRef.current = nextVeh.id;
    setCameraMode('chase');
    cameraModeRef.current = 'chase';
    cameraLerpActiveRef.current = true;
    setTickerMessage(`Câmera focada em OS-${nextVeh.osNumber} [${nextVeh.placa}] · ${nextVeh.modelo}`);
    cometAudio.playEngineRev(undefined, 0.7);
  };

  const handleFocusSector = (sector: SectorZoneDef) => {
    if (focusedSectorKey === sector.key) {
      handleResetCamera();
      return;
    }

    const sectorVehicles = vehiclesRef.current.filter(v => matchesSector(v, sector.key));
    setFocusedSectorKey(sector.key);
    focusedSectorRef.current = sector;
    setCameraMode('orbit');
    cameraModeRef.current = 'orbit';
    cameraLerpActiveRef.current = false;

    const view = getSectorFocusView(sector);
    focusTargetRef.current = view.target;
    focusCamPosRef.current = view.camPos;
    focusPendingRef.current = true;
    setTickerMessage(
      `Área em foco: ${sector.label} (${sectorVehicles.length} veículo${sectorVehicles.length === 1 ? '' : 's'})`
    );
    cometAudio.playPitWrenchSound();
  };

  const focusTargetRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const focusCamPosRef = useRef<THREE.Vector3>(new THREE.Vector3());
  const focusPendingRef = useRef<boolean>(false);

  // Persistent single-mount Three.js Engine
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL Renderer Detection (per Three.js skill)
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) {
        setWebglError('WebGL não disponível neste dispositivo.');
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) {
        const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
        if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr)) {
          isSoftwareGl = true;
        }
      }
    } catch {
      // Proceed cleanly
    }

    const width = container.clientWidth || 1024;
    const height = container.clientHeight || 640;

    // 2. Renderer Setup (Balanced Crispness & High FPS)
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance'
    });
    const nativeDpr = window.devicePixelRatio || 1;
    const targetDpr = isSoftwareGl ? 1.0 : Math.min(nativeDpr, 1.5);
    renderer.setPixelRatio(targetDpr);
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFShadowMap;
    }
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('Contexto WebGL pausado temporariamente. Clique em 2D Clássica ou recarregue.');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // 3. Scene & Procedural Studio IBL Environment
    const scene = new THREE.Scene();
    const initialPreset = WEATHER_PRESETS[weatherRef.current] || WEATHER_PRESETS.night;
    const skyColor = new THREE.Color(initialPreset.skyHex);
    scene.background = skyColor;
    const fog = new THREE.FogExp2(initialPreset.skyHex, initialPreset.fogDensity);
    scene.fog = fog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 4. Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.5, 420);
    camera.position.set(2, 52, 62);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minPolarAngle = 0.14;
    controls.minDistance = 12;
    controls.maxDistance = 135;
    controls.target.set(2, 0, -1);

    const onControlStart = () => {
      cameraLerpActiveRef.current = false;
      focusPendingRef.current = false;
      if (cameraModeRef.current !== 'orbit') {
        cameraModeRef.current = 'orbit';
        setCameraMode('orbit');
      }
    };
    controls.addEventListener('start', onControlStart);

    // 5. Scene Lights
    const ambientLight = new THREE.AmbientLight(initialPreset.ambientHex, initialPreset.ambientInt);
    const hemiLight = new THREE.HemisphereLight(
      initialPreset.hemiSkyHex,
      initialPreset.hemiGroundHex,
      initialPreset.hemiInt
    );
    const sunLight = new THREE.DirectionalLight(initialPreset.sunHex, initialPreset.sunInt);
    sunLight.position.set(...initialPreset.sunPos);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      const shadowRes = 1024;
      sunLight.shadow.mapSize.set(shadowRes, shadowRes);
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 145;
      sunLight.shadow.camera.left = -46;
      sunLight.shadow.camera.right = 46;
      sunLight.shadow.camera.top = 32;
      sunLight.shadow.camera.bottom = -32;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.025;
    }
    scene.add(ambientLight, hemiLight, sunLight);

    // 6. Track, Environment, Buildings & Vehicle Factory
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);
    const trackData = createTrackAndEnvironment(maxAnisotropy);
    scene.add(trackData.group);

    let builtBoxCount = boxCountRef.current;
    const buildingsRig = createBuildingsAndSectors(builtBoxCount, maxAnisotropy);
    scene.add(buildingsRig.group);

    const vehicleFactory = new VehicleMeshFactory();
    const vehicleRigs = new Map<string, Vehicle3DRig>();

    // 7. Drag Trajectory Arc Line
    const arcSegments = 24;
    const arcPositions = new Float32Array((arcSegments + 1) * 3);
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPositions, 3));
    const arcMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92
    });
    const dragArcLine = new THREE.Line(arcGeo, arcMat);
    dragArcLine.visible = false;
    dragArcLine.frustumCulled = false;
    scene.add(dragArcLine);

    // Pre-allocated math helpers for zero GC inside tick()
    const _v3A = new THREE.Vector3();
    const _v3B = new THREE.Vector3();
    const _v3Proj = new THREE.Vector3();
    const _raycaster = new THREE.Raycaster();
    const _pointerNdc = new THREE.Vector2();
    const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const _targetColor = new THREE.Color();
    const _targetHemiSky = new THREE.Color();
    const _targetHemiGround = new THREE.Color();
    const _targetSunColor = new THREE.Color();
    const _targetAmbientColor = new THREE.Color();
    const _camDesiredPos = new THREE.Vector3();
    const _camDesiredTarget = new THREE.Vector3();

    // Drag & Pick Interaction State
    interface DragState {
      vehicleId: string;
      startScreenX: number;
      startScreenY: number;
      originWorld: THREE.Vector3;
      currentWorld: THREE.Vector3;
      isDragging: boolean;
      targetSector: SectorZoneDef | null;
      targetBoxSlot: string | undefined;
      highlightPos: THREE.Vector3 | null;
    }
    let activeDrag: DragState | null = null;
    let hoveredVehicleId: string | null = null;

    const updateNdcFromClient = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    let collidersCache: THREE.Object3D[] = [];
    let collidersDirty = true;
    let lastHoverRayMs = 0;

    const pickVehicleAtPointer = (): string | null => {
      if (collidersDirty) {
        collidersCache = [];
        vehicleRigs.forEach(rig => collidersCache.push(rig.colliderMesh));
        collidersDirty = false;
      }
      if (collidersCache.length === 0) return null;
      _raycaster.setFromCamera(_pointerNdc, camera);
      const hits = _raycaster.intersectObjects(collidersCache, false);
      if (hits.length > 0) {
        return String(hits[0].object.userData.vehicleId || '');
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      updateNdcFromClient(e.clientX, e.clientY);
      const vid = pickVehicleAtPointer();
      if (!vid) {
        if (selectedIdRef.current) {
          setSelectedVehicleId(null);
          selectedIdRef.current = null;
        }
        return;
      }
      const rig = vehicleRigs.get(vid);
      if (!rig) return;

      activeDrag = {
        vehicleId: vid,
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        originWorld: rig.currentPos.clone(),
        currentWorld: rig.currentPos.clone(),
        isDragging: false,
        targetSector: null,
        targetBoxSlot: undefined,
        highlightPos: null
      };
      setSelectedVehicleId(vid);
      selectedIdRef.current = vid;
      controls.enabled = false;
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNdcFromClient(e.clientX, e.clientY);

      if (activeDrag) {
        const distPx = Math.hypot(
          e.clientX - activeDrag.startScreenX,
          e.clientY - activeDrag.startScreenY
        );
        if (!activeDrag.isDragging && distPx > 12) {
          activeDrag.isDragging = true;
          const veh = vehiclesRef.current.find(v => v.id === activeDrag?.vehicleId);
          if (veh) {
            setTickerMessage(`Arrastando OS-${veh.osNumber} [${veh.placa}] · Solte sobre um setor ou Box`);
          }
        }

        if (activeDrag.isDragging) {
          _raycaster.setFromCamera(_pointerNdc, camera);
          if (_raycaster.ray.intersectPlane(_groundPlane, _v3A)) {
            activeDrag.currentWorld.copy(_v3A);

            // Detect hovered sector & nearest box slot if Execução
            const sec = detectSectorAtPoint(_v3A);
            activeDrag.targetSector = sec;
            activeDrag.targetBoxSlot = undefined;
            activeDrag.highlightPos = null;

            if (sec && sec.key === 'wf_execucao' && buildingsRig.baySlots.length > 0) {
              let bestBay = buildingsRig.baySlots[0];
              let bestDist = Infinity;
              for (const b of buildingsRig.baySlots) {
                const dx = Math.abs(_v3A.x - b.position.x);
                if (dx < bestDist) {
                  bestDist = dx;
                  bestBay = b;
                }
              }
              activeDrag.targetBoxSlot = bestBay.boxId;
              activeDrag.highlightPos = bestBay.position.clone();
              setTickerMessage(`Destino: ${bestBay.boxId.toUpperCase()} · Execução (Solte para alocar)`);
            } else if (sec) {
              setTickerMessage(`Destino: ${sec.label} (Solte para mover etapa)`);
            } else {
              setTickerMessage('Mova o cursor sobre um dos setores da pista...');
            }

            // Update cyan trajectory arc
            const posAttr = dragArcLine.geometry.attributes.position as THREE.BufferAttribute;
            for (let i = 0; i <= arcSegments; i++) {
              const t = i / arcSegments;
              const px = THREE.MathUtils.lerp(activeDrag.originWorld.x, activeDrag.currentWorld.x, t);
              const pz = THREE.MathUtils.lerp(activeDrag.originWorld.z, activeDrag.currentWorld.z, t);
              const py = 0.6 + Math.sin(t * Math.PI) * 5.2;
              posAttr.setXYZ(i, px, py, pz);
            }
            posAttr.needsUpdate = true;
            dragArcLine.visible = true;
          }
        }
        return;
      }

      // Throttled hover feedback when not dragging (avoids saturating CPU on mousemove)
      const now = performance.now();
      if (now - lastHoverRayMs < 45) return;
      lastHoverRayMs = now;
      const hoverId = pickVehicleAtPointer();
      if (hoverId !== hoveredVehicleId) {
        hoveredVehicleId = hoverId;
        renderer.domElement.style.cursor = hoverId ? 'pointer' : 'default';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!activeDrag) return;
      controls.enabled = true;
      dragArcLine.visible = false;

      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }

      const draggedVeh = vehiclesRef.current.find(v => v.id === activeDrag?.vehicleId);
      const distMoved = Math.hypot(
        e.clientX - activeDrag.startScreenX,
        e.clientY - activeDrag.startScreenY
      );
      if (!activeDrag.isDragging || distMoved < 14) {
        // Click on car -> Always open vehicle details card
        if (draggedVeh) {
          cometAudio.playPitWrenchSound();
          setTickerMessage(
            `Selecionado OS-${draggedVeh.osNumber} [${draggedVeh.placa}] · ${draggedVeh.modelo} (${draggedVeh.progress}%)`
          );
          onSelectVehicleRef.current(draggedVeh);
        }
      } else if (draggedVeh && activeDrag.targetSector) {
        const targetStage = activeDrag.targetSector.targetStage;
        const targetBox = activeDrag.targetBoxSlot;
        const sameStage =
          targetStage === draggedVeh.stage ||
          (targetStage === 'wf_execucao' && draggedVeh.stage === 'execucao') ||
          (targetStage === 'wf_checkin' && draggedVeh.stage === 'entrada') ||
          (targetStage === 'wf_diagnostico' && draggedVeh.stage === 'diagnostico') ||
          (targetStage === 'wf_orcamento' &&
            (draggedVeh.stage === 'orcamento' || draggedVeh.stage === 'wf_liberado')) ||
          (targetStage === 'wf_testes' && draggedVeh.stage === 'finalizacao') ||
          (targetStage === 'wf_finalizado' && draggedVeh.stage === 'podio');

        const changedBox = targetBox && targetBox !== draggedVeh.boxSlot;

        if ((!sameStage || changedBox) && onMoveStageRef.current) {
          if (targetStage === 'wf_execucao' || targetStage === 'execucao') {
            const isLiberado =
              draggedVeh.stage === 'wf_liberado' ||
              draggedVeh.isLiberado ||
              draggedVeh.semaphoro === 'green';
            if (!isLiberado) {
              cometAudio.playBrakingSound();
              toast.error(
                `⛔ FAROL VERMELHO! O veículo #${draggedVeh.osNumber} está na Proposta e NÃO foi Liberado. Acenda o Farol Verde (Liberado) para ir aos Boxes.`
              );
              setTickerMessage(`⛔ Farol Vermelho bloqueou OS-${draggedVeh.osNumber} de entrar nos Boxes`);
              activeDrag = null;
              return;
            }
          }

          onMoveStageRef.current(draggedVeh.id, targetStage, targetBox);
          if (targetStage === 'wf_execucao' || targetStage === 'wf_testes') {
            cometAudio.playEngineRev();
          } else if (targetStage === 'standby') {
            cometAudio.playBrakingSound();
          } else {
            cometAudio.playPitWrenchSound();
          }

          const destText = targetBox
            ? `${activeDrag.targetSector.shortLabel} (${targetBox.toUpperCase()})`
            : activeDrag.targetSector.shortLabel;
          setTickerMessage(`OS-${draggedVeh.osNumber} [${draggedVeh.placa}] movido para ${destText}`);
          if (onAddTelemetryRef.current) {
            onAddTelemetryRef.current({
              tipo: targetStage === 'standby' ? 'standby' : targetStage === 'wf_finalizado' ? 'podio' : 'box',
              titulo: 'Manobra 3D Pit Wall',
              descricao: `OS #${draggedVeh.osNumber} [${draggedVeh.placa}] transferida no circuito 3D para ${destText}.`,
              veiculoPlaca: draggedVeh.placa
            });
          }
        }
      }

      activeDrag = null;
      renderer.domElement.style.cursor = 'default';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // 8. ResizeObserver for responsive container
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    // 9. Helper to compute deterministic non-overlapping parking position (zero GC allocation)
    const _targetPos = new THREE.Vector3();
    const computeTargetTransform = (
      veh: CometVehicle,
      stageGroups: Map<string, CometVehicle[]>,
      bayAssignments: Map<string, number>,
      elapsed: number,
      delta: number,
      rig: Vehicle3DRig | undefined,
      outPos: THREE.Vector3
    ): { yaw: number; moving: boolean } => {
      const st = veh.stage || 'wf_checkin';

      // 5. Testes de Pista: ALWAYS drive laps along the FREE OUTER RACING LANE (-side * 1.75m)
      if (st === 'wf_testes' || st === 'finalizacao') {
        const testList = stageGroups.get('wf_testes') || [veh];
        const tIdx = Math.max(0, testList.findIndex(v => v.id === veh.id));
        if (rig && !rig.isMovingOnTrack) {
          rig.lapT = (0.46 + tIdx * 0.085) % 1;
          rig.isMovingOnTrack = true;
        }
        const speed = isSimulatingRef.current ? 0.095 : 0.06;
        const currentT = rig ? rig.lapT : (0.46 + tIdx * 0.085) % 1;
        const nextT = (currentT + delta * speed) % 1;
        if (rig) rig.lapT = nextT;
        trackData.mainCurve.getPointAt(nextT, outPos);
        trackData.mainCurve.getTangentAt(nextT, _v3B).normalize();
        // Outer racing lane offset (-side = (+tan.z, 0, -tan.x))
        outPos.x += _v3B.z * 1.75;
        outPos.z += -_v3B.x * 1.75;
        outPos.y = 0.05;
        const yaw = Math.atan2(_v3B.x, _v3B.z);
        return { yaw, moving: true };
      }

      if (rig) {
        rig.isMovingOnTrack = false;
      }

      if (st === 'wf_execucao' || st === 'execucao') {
        const bayIdx = bayAssignments.get(veh.id) ?? 0;
        const slot = buildingsRig.baySlots[bayIdx % Math.max(1, buildingsRig.baySlots.length)];
        if (slot) {
          outPos.set(slot.position.x, 0.08, slot.position.z);
          return { yaw: 0, moving: false };
        }
      }

      const groupKey =
        st === 'entrada'
          ? 'wf_checkin'
          : st === 'diagnostico'
          ? 'wf_diagnostico'
          : st === 'orcamento' || st === 'wf_liberado'
          ? 'wf_orcamento'
          : st === 'podio' || st === 'wf_cancelado'
          ? 'wf_finalizado'
          : st;
      const list = stageGroups.get(groupKey) || [veh];
      const idx = Math.max(0, list.findIndex(v => v.id === veh.id));

      if (groupKey === 'wf_agendamento') {
        const col = idx % 4;
        const row = Math.floor(idx / 4);
        outPos.set(-36.5 + col * 5.0, 0.14, -19.2 - row * 4.2);
        return { yaw: Math.PI / 2, moving: false };
      }

      // 1. Entrada (Check-in): single-file along INNER lane of left curve (outer lane free for test cars)
      if (groupKey === 'wf_checkin') {
        const t = ((0.165 - idx * 0.036) % 1 + 1) % 1;
        trackData.mainCurve.getPointAt(t, outPos);
        trackData.mainCurve.getTangentAt(t, _v3B).normalize();
        // Inner lane offset (+side = (-tan.z, 0, +tan.x))
        outPos.x += -_v3B.z * 1.75;
        outPos.z += _v3B.x * 1.75;
        outPos.y = 0.05;
        return {
          yaw: Math.atan2(_v3B.x, _v3B.z),
          moving: isSimulatingRef.current && Math.sin(elapsed * 2 + idx) > 0.95
        };
      }

      // 2. Diagnóstico: single-file along INNER lane (z = -7.85) on top-left straight
      if (groupKey === 'wf_diagnostico') {
        outPos.set(-19.5 + idx * 5.2, 0.05, -7.85);
        return { yaw: Math.PI / 2, moving: false };
      }

      // 3. Orçamento: single-file along INNER lane (z = -7.85) on top-right straight
      if (groupKey === 'wf_orcamento') {
        outPos.set(7.5 + idx * 5.2, 0.05, -7.85);
        return { yaw: Math.PI / 2, moving: false };
      }

      if (groupKey === 'standby') {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        outPos.set(-42.0 + col * 4.6, 0.14, 23.0 + row * 4.0);
        return { yaw: -Math.PI / 4, moving: false };
      }

      // 7. Finalização / Pódio: single-file along INNER lane (z = +13.65) on bottom straight
      outPos.set(5.5 - idx * 5.2, 0.05, 13.65);
      return { yaw: -Math.PI / 2, moving: false };
    };

    // 10. Animation Loop with FPS meter (full native RAF speed)
    let rafId = 0;
    let disposed = false;
    const clock = new THREE.Clock();
    let frameCounter = 0;
    let fpsAccum = 0;

    const scheduleNext = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);
    };

    const tick = () => {
      if (disposed) return;
      const rawDelta = clock.getDelta();
      const delta = Math.min(rawDelta, 0.1);
      const elapsed = clock.elapsedTime;

      frameCounter++;
      fpsAccum += rawDelta;
      if (fpsAccum >= 0.75) {
        const avgFps = Math.round(frameCounter / fpsAccum);
        setFpsLabel(`${Math.min(60, Math.max(12, avgFps))} FPS Real-Time PBR`);
        frameCounter = 0;
        fpsAccum = 0;
      }

      // Rebuild dynamic pit bays if boxCount changed
      if (boxCountRef.current !== builtBoxCount) {
        builtBoxCount = boxCountRef.current;
        buildingsRig.rebuildPitBays(builtBoxCount, maxAnisotropy);
      }

      // Smoothly transition atmosphere & lighting for WeatherMode
      const preset = WEATHER_PRESETS[weatherRef.current] || WEATHER_PRESETS.night;
      _targetColor.setHex(preset.skyHex);
      skyColor.lerp(_targetColor, Math.min(1, delta * 3.2));
      fog.color.copy(skyColor);
      fog.density = THREE.MathUtils.damp(fog.density, preset.fogDensity, 3.2, delta);

      _targetAmbientColor.setHex(preset.ambientHex);
      ambientLight.color.lerp(_targetAmbientColor, delta * 3.2);
      ambientLight.intensity = THREE.MathUtils.damp(ambientLight.intensity, preset.ambientInt, 3.2, delta);

      _targetHemiSky.setHex(preset.hemiSkyHex);
      _targetHemiGround.setHex(preset.hemiGroundHex);
      hemiLight.color.lerp(_targetHemiSky, delta * 3.2);
      hemiLight.groundColor.lerp(_targetHemiGround, delta * 3.2);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, preset.hemiInt, 3.2, delta);

      _targetSunColor.setHex(preset.sunHex);
      sunLight.color.lerp(_targetSunColor, delta * 3.2);
      sunLight.intensity = THREE.MathUtils.damp(sunLight.intensity, preset.sunInt, 3.2, delta);
      sunLight.position.x = THREE.MathUtils.damp(sunLight.position.x, preset.sunPos[0], 2.5, delta);
      sunLight.position.y = THREE.MathUtils.damp(sunLight.position.y, preset.sunPos[1], 2.5, delta);
      sunLight.position.z = THREE.MathUtils.damp(sunLight.position.z, preset.sunPos[2], 2.5, delta);

      renderer.toneMappingExposure = THREE.MathUtils.damp(
        renderer.toneMappingExposure,
        preset.exposure,
        3.2,
        delta
      );

      trackData.floodLightSpots.forEach(spot => {
        spot.intensity = THREE.MathUtils.damp(spot.intensity, preset.floodIntensity, 3.2, delta);
      });
      trackData.floodLightBulbMats.forEach(m => {
        m.emissiveIntensity = preset.floodIntensity > 5 ? 2.4 : 0.4;
      });

      // Group current vehicles by stage & assign non-overlapping pit bays
      const currentList = vehiclesRef.current;
      const activeIds = new Set(currentList.map(v => v.id));
      const stageGroups = new Map<string, CometVehicle[]>();
      const bayAssignments = new Map<string, number>();
      const bayOccupants = new Map<number, string>();
      const totalBays = Math.max(1, buildingsRig.baySlots.length);

      let hasCheckinVehicles = false;

      currentList.forEach(v => {
        const st = v.stage || 'wf_checkin';
        if (st === 'wf_checkin' || st === 'entrada') hasCheckinVehicles = true;

        const gk =
          st === 'entrada'
            ? 'wf_checkin'
            : st === 'diagnostico'
            ? 'wf_diagnostico'
            : st === 'orcamento' || st === 'wf_liberado'
            ? 'wf_orcamento'
            : st === 'execucao'
            ? 'wf_execucao'
            : st === 'finalizacao'
            ? 'wf_testes'
            : st === 'podio' || st === 'wf_cancelado'
            ? 'wf_finalizado'
            : st;
        const arr = stageGroups.get(gk) || [];
        arr.push(v);
        stageGroups.set(gk, arr);
      });

      const execCars = stageGroups.get('wf_execucao') || [];
      const usedBays = new Set<number>();
      // First pass: honor explicit boxSlot if free
      execCars.forEach(v => {
        if (v.boxSlot) {
          const parsed = parseInt(v.boxSlot.replace(/\D/g, ''), 10) - 1;
          if (!isNaN(parsed) && parsed >= 0) {
            const idx = parsed % totalBays;
            if (!usedBays.has(idx)) {
              usedBays.add(idx);
              bayAssignments.set(v.id, idx);
              bayOccupants.set(idx, v.placa);
            }
          }
        }
      });
      // Second pass: assign remaining Execução cars to next free bay
      execCars.forEach(v => {
        if (bayAssignments.has(v.id)) return;
        for (let i = 0; i < totalBays; i++) {
          if (!usedBays.has(i)) {
            usedBays.add(i);
            bayAssignments.set(v.id, i);
            bayOccupants.set(i, v.placa);
            return;
          }
        }
        // Fallback if more cars than bays
        const fallbackIdx = execCars.indexOf(v) % totalBays;
        bayAssignments.set(v.id, fallbackIdx);
      });

      // Remove vehicles no longer present
      vehicleRigs.forEach((rig, id) => {
        if (!activeIds.has(id)) {
          scene.remove(rig.group);
          vehicleFactory.disposeRig(rig);
          vehicleRigs.delete(id);
          collidersDirty = true;
        }
      });

      // Update / Create vehicles and sync HTML HUD badge positions
      const cw = renderer.domElement.clientWidth || width;
      const ch = renderer.domElement.clientHeight || height;

      currentList.forEach(v => {
        let rig = vehicleRigs.get(v.id);
        if (!rig) {
          const initial = computeTargetTransform(
            v,
            stageGroups,
            bayAssignments,
            elapsed,
            0,
            undefined,
            _targetPos
          );
          rig = vehicleFactory.createVehicleRig(v, _targetPos, initial.yaw);
          scene.add(rig.group);
          vehicleRigs.set(v.id, rig);
          collidersDirty = true;
        }

        // Sync paint color if edited in modal
        if (v.corCarro && v.corCarro !== rig.lastColorHex) {
          rig.lastColorHex = v.corCarro;
          rig.bodyMat.color.set(v.corCarro);
        }

        // Headlight cones intensity
        rig.headlightBeamMat.opacity = THREE.MathUtils.damp(
          rig.headlightBeamMat.opacity,
          preset.headlightOpacity,
          3.5,
          delta
        );

        const badgeEl = badgeElsRef.current.get(v.id);
        const isCardHovered = badgeEl?.dataset.cardHover === '1';
        const isSelected = v.id === selectedIdRef.current;
        const isCarHovered = v.id === hoveredVehicleId;
        const isHighlighted = isSelected || isCarHovered || isCardHovered;

        rig.selectionRing.visible = isHighlighted;
        if (isHighlighted) {
          (rig.selectionRing.material as THREE.MeshBasicMaterial).color.setHex(
            isSelected ? 0xf59e0b : 0x38bdf8
          );
          const s = 1 + Math.sin(elapsed * 5) * 0.05;
          rig.selectionRing.scale.set(s, s, 1);
        }

        const isBeingDragged = activeDrag?.isDragging && activeDrag.vehicleId === v.id;
        if (isBeingDragged && activeDrag) {
          rig.currentPos.x = THREE.MathUtils.damp(rig.currentPos.x, activeDrag.currentWorld.x, 18, delta);
          rig.currentPos.y = THREE.MathUtils.damp(rig.currentPos.y, 2.2, 14, delta);
          rig.currentPos.z = THREE.MathUtils.damp(rig.currentPos.z, activeDrag.currentWorld.z, 18, delta);
          rig.group.position.copy(rig.currentPos);
        } else {
          const target = computeTargetTransform(
            v,
            stageGroups,
            bayAssignments,
            elapsed,
            delta,
            rig,
            _targetPos
          );
          rig.currentPos.x = THREE.MathUtils.damp(rig.currentPos.x, _targetPos.x, 6.5, delta);
          rig.currentPos.y = THREE.MathUtils.damp(rig.currentPos.y, _targetPos.y, 9.0, delta);
          rig.currentPos.z = THREE.MathUtils.damp(rig.currentPos.z, _targetPos.z, 6.5, delta);
          rig.group.position.copy(rig.currentPos);

          // Shortest-angle yaw damping
          let angleDiff = target.yaw - rig.currentYaw;
          while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
          while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
          rig.currentYaw += angleDiff * Math.min(1, delta * 7.5);
          rig.group.rotation.y = rig.currentYaw;

          if (target.moving) {
            rig.wheels.forEach(w => {
              w.rotation.x += delta * 14.0;
            });
          }
        }

        // Update floating HTML HUD badge via 3D -> 2D projection (translucent idle, vivid on hover)
        if (badgeEl) {
          _v3Proj.set(rig.currentPos.x, rig.currentPos.y + 2.05, rig.currentPos.z);
          _v3Proj.project(camera);
          if (_v3Proj.z > 1 || _v3Proj.z < -1) {
            badgeEl.style.opacity = '0';
            badgeEl.style.pointerEvents = 'none';
          } else {
            const sx = ((_v3Proj.x + 1) * 0.5) * cw;
            const sy = ((-_v3Proj.y + 1) * 0.5) * ch;
            badgeEl.style.pointerEvents = 'auto';
            badgeEl.style.opacity = isHighlighted ? '1' : '0.32';
            badgeEl.style.zIndex = isHighlighted ? '25' : '10';
            badgeEl.style.backgroundColor = isHighlighted
              ? 'rgba(6, 13, 28, 0.96)'
              : 'rgba(6, 13, 28, 0.42)';
            badgeEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
          }
        }
      });

      // Update buildings, barrier gate, radar, trophy, bay LEDs & drag/focus halo
      const activeHaloSector =
        activeDrag?.isDragging
          ? activeDrag.targetSector
          : focusedSectorRef.current;
      const activeHaloPos =
        activeDrag?.isDragging
          ? activeDrag.highlightPos
          : focusedSectorRef.current?.center || null;
      buildingsRig.updateDynamicElements(
        elapsed,
        delta,
        hasCheckinVehicles,
        activeHaloSector,
        activeHaloPos,
        bayOccupants
      );

      // Process Zoom + / - step queue cleanly
      if (Math.abs(zoomDeltaQueueRef.current) > 0.001) {
        const step = zoomDeltaQueueRef.current;
        zoomDeltaQueueRef.current = 0;
        _v3A.subVectors(camera.position, controls.target);
        const curDist = _v3A.length();
        const nextDist = THREE.MathUtils.clamp(curDist + step, controls.minDistance, controls.maxDistance);
        _v3A.setLength(nextDist);
        camera.position.copy(controls.target).add(_v3A);
      }

      // Camera preset / chase / sector focus choreography
      if (focusPendingRef.current) {
        camera.position.lerp(focusCamPosRef.current, Math.min(1, delta * 4.5));
        controls.target.lerp(focusTargetRef.current, Math.min(1, delta * 5.0));
        if (camera.position.distanceTo(focusCamPosRef.current) < 0.4) {
          focusPendingRef.current = false;
        }
      } else if (cameraModeRef.current === 'chase') {
        const focusRig =
          (selectedIdRef.current && vehicleRigs.get(selectedIdRef.current)) ||
          vehicleRigs.values().next().value;
        if (focusRig) {
          const presetVec = getCameraPresetVectors('chase', focusRig.currentPos, focusRig.currentYaw);
          camera.position.lerp(presetVec.pos, Math.min(1, delta * 4.5));
          controls.target.lerp(presetVec.target, Math.min(1, delta * 6.0));
        }
      } else if (cameraLerpActiveRef.current && cameraModeRef.current !== 'orbit') {
        const presetVec = getCameraPresetVectors(cameraModeRef.current, _v3A.set(0, 0, 0), 0);
        _camDesiredPos.copy(presetVec.pos);
        _camDesiredTarget.copy(presetVec.target);
        camera.position.lerp(_camDesiredPos, Math.min(1, delta * 4.5));
        controls.target.lerp(_camDesiredTarget, Math.min(1, delta * 5.0));
        if (camera.position.distanceTo(_camDesiredPos) < 0.25) {
          cameraLerpActiveRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      scheduleNext();
    };

    scheduleNext();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      vehicleRigs.forEach(rig => vehicleFactory.disposeRig(rig));
      vehicleRigs.clear();
      vehicleFactory.dispose();
      buildingsRig.dispose();
      trackData.dispose();
      arcGeo.dispose();
      arcMat.dispose();
      envRT.dispose();

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  return (
    <div
      className={`${
        isExpandedView
          ? 'fixed inset-0 z-[9999] w-screen h-screen rounded-none'
          : 'relative flex-1 rounded-2xl border h-full min-h-[700px]'
      } overflow-hidden flex flex-col shadow-2xl select-none ${
        isLightMode ? 'bg-slate-900 border-slate-300' : 'bg-[#040914] border-slate-800/90'
      }`}
    >
      {/* 1. TOP ENGINE BAR */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#070d1b] border-b border-slate-800/90 z-20 shrink-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-4 h-4 text-cyan-400" />
            <span className="font-black text-xs sm:text-sm tracking-wider uppercase text-white">
              COMET 3D RACE ENGINE
            </span>
          </div>

          <span className="px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-500/40 text-cyan-300 font-mono font-bold text-[10px] tracking-wider uppercase">
            WEBGL 3D · PBR
          </span>

          {/* 2D / 3D Switcher */}
          <div className="flex items-center bg-[#0d1629] border border-slate-700/80 rounded-lg p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={onSwitchTo2D}
              className="px-2.5 py-1 rounded-md text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              2D Clássica
            </button>
            <button
              type="button"
              className="px-2.5 py-1 rounded-md bg-orange-500 text-slate-950 font-black shadow cursor-default"
            >
              3D Game
            </button>
          </div>

          {/* Dynamic Pit Boxes Selector (5-20) */}
          {onChangeBoxCount && (
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono pl-1">
              <span className="text-slate-400 font-bold">BOXES:</span>
              <select
                value={boxCount}
                onChange={(e) => {
                  onChangeBoxCount(Number(e.target.value));
                  cometAudio.playPitWrenchSound();
                }}
                className="bg-[#0d1629] border border-slate-700 text-amber-400 font-bold rounded-md px-2 py-1 text-[11px] focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                {Array.from({ length: 16 }, (_, i) => i + 5).map(n => (
                  <option key={n} value={n}>
                    {n} BOXES
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Right Controls: +Agendar, Start Simulation, Audio, Expand */}
        <div className="flex items-center gap-2">
          {onNewAgendamento && (
            <button
              type="button"
              onClick={onNewAgendamento}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center gap-1 transition-all cursor-pointer shadow"
              title="Agendar novo veículo no Estacionamento"
            >
              <span>+ AGENDAR</span>
            </button>
          )}

          {onToggleSimulation && (
            <button
              type="button"
              onClick={onToggleSimulation}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wider border flex items-center gap-1.5 transition-all cursor-pointer ${
                isSimulating
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30'
                  : 'bg-[#101a30] border-slate-700 text-slate-200 hover:border-cyan-400/60 hover:text-white'
              }`}
            >
              {isSimulating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isSimulating ? 'PAUSAR SIMULAÇÃO' : 'INICIAR SIMULAÇÃO'}</span>
            </button>
          )}

          {onToggleSound && (
            <button
              type="button"
              onClick={onToggleSound}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                soundEnabled
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/25'
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
              }`}
              title={soundEnabled ? 'Desativar Som' : 'Ativar Som'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          )}

          {onToggleExpandView && (
            <button
              type="button"
              onClick={onToggleExpandView}
              className="p-1.5 rounded-lg border bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer"
              title={isExpandedView ? 'Sair da Tela Única' : 'Expandir Circuito 3D'}
            >
              {isExpandedView ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* 2. REAL-TIME TELEMETRY TICKER SUB-HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-1.5 bg-[#050b16] border-b border-slate-800/70 text-[11px] font-mono z-20 shrink-0">
        <div className="flex items-center gap-2 text-cyan-300 font-semibold truncate">
          <span className="text-cyan-400">◎</span>
          <span className="truncate">{tickerMessage}</span>
        </div>
        <div className="hidden md:block text-slate-400 text-[10px]">
          Arraste carros para mover etapas • Botão direito/scroll: orbitar & zoom 3D
        </div>
      </div>

      {/* 3. 3D WEBGL VIEWPORT + OVERLAY BADGES + FLOATING CONTROL DOCK */}
      <div className="relative flex-1 w-full min-h-[540px] bg-[#040914] overflow-hidden">
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

        {webglError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#060c18] text-slate-200 p-6 z-30 text-center space-y-3">
            <p className="text-sm font-bold text-amber-400">{webglError}</p>
            <button
              type="button"
              onClick={onSwitchTo2D}
              className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-black text-xs uppercase cursor-pointer"
            >
              Abrir Visão 2D Clássica
            </button>
          </div>
        )}

        {/* Floating Projected Vehicle HUD Tags (No backdrop-blur over WebGL!) */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
          {vehicles.map(v => {
            const isSelected = v.id === selectedVehicleId;
            return (
              <div
                key={v.id}
                ref={(el) => {
                  if (el) badgeElsRef.current.set(v.id, el);
                  else badgeElsRef.current.delete(v.id);
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.dataset.cardHover = '1';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.dataset.cardHover = '0';
                }}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedVehicleId(v.id);
                  cometAudio.playPitWrenchSound();
                  setTickerMessage(`Card aberto: OS-${v.osNumber} [${v.placa}] · ${v.modelo}`);
                  onSelectVehicle(v);
                }}
                style={{ opacity: 0, left: 0, top: 0 }}
                className={`pointer-events-auto absolute px-2 py-1 rounded-md border shadow-md cursor-pointer transition-[opacity,background-color,border-color] duration-150 min-w-[106px] max-w-[138px] ${
                  isSelected
                    ? 'border-amber-400 ring-2 ring-amber-400/40'
                    : 'border-cyan-500/50 hover:border-amber-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono leading-tight">
                  <span className="font-black text-white">OS-{v.osNumber}</span>
                  <span className="font-black text-emerald-400">{v.progress}%</span>
                </div>
                <div className="text-[9px] text-cyan-200/90 font-semibold truncate leading-tight mt-0.5">
                  {v.modelo}
                </div>
                <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden mt-1">
                  <div
                    className={`h-full ${
                      v.progress >= 100
                        ? 'bg-emerald-400'
                        : v.stage === 'standby'
                        ? 'bg-rose-500'
                        : 'bg-cyan-400'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, v.progress))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Floating Bottom Camera / Weather / Zoom Dock */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockVisible(prev => !prev)}
            className="px-3 py-1 rounded-t-lg bg-[#091224]/95 border border-b-0 border-slate-700/90 text-slate-300 hover:text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shadow"
          >
            {dockVisible ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
            <span>{dockVisible ? 'Ocultar Controles' : 'Mostrar Controles'}</span>
          </button>

          {dockVisible && (
            <div className="bg-[#081020]/95 border border-slate-700/90 rounded-2xl px-2.5 py-2 shadow-2xl flex flex-wrap lg:flex-nowrap items-center justify-center gap-2 max-w-[96vw]">
              {/* Camera Modes */}
              <div className="flex items-center gap-1 bg-[#0d172c] border border-slate-700/80 rounded-xl p-1 text-[11px] font-bold text-slate-300 shrink-0">
                <span className="px-1.5 text-cyan-400">
                  <Camera className="w-3.5 h-3.5" />
                </span>
                {(
                  [
                    { id: 'isometric', label: 'Isométrica' },
                    { id: 'chase', label: 'Perseguir' },
                    { id: 'topdown', label: 'Aérea' },
                    { id: 'tower', label: 'Torre' }
                  ] as const
                ).map(cam => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => handleSelectCameraMode(cam.id)}
                    className={`px-2 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      cameraMode === cam.id
                        ? 'bg-orange-500 text-slate-950 font-black shadow'
                        : 'hover:text-white hover:bg-slate-800/80'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>

              {/* Weather / Time of Day */}
              <div className="flex items-center gap-1 bg-[#0d172c] border border-slate-700/80 rounded-xl p-1 text-[11px] font-bold text-slate-300 shrink-0">
                <button
                  type="button"
                  onClick={() => setWeather('day')}
                  className={`px-2 py-1 rounded-lg flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                    weather === 'day'
                      ? 'bg-amber-400 text-slate-950 font-black shadow'
                      : 'hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Dia</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWeather('sunset')}
                  className={`px-2 py-1 rounded-lg flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                    weather === 'sunset'
                      ? 'bg-orange-500 text-slate-950 font-black shadow'
                      : 'hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <Sunset className="w-3.5 h-3.5" />
                  <span>Sunset</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWeather('night')}
                  className={`px-2 py-1 rounded-lg flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                    weather === 'night'
                      ? 'bg-cyan-500 text-slate-950 font-black shadow'
                      : 'hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Noite</span>
                </button>
              </div>

              {/* Zoom & Focus Inline */}
              <div className="flex items-center gap-1 bg-[#0d172c] border border-slate-700/80 rounded-xl p-1 text-slate-300 shrink-0">
                <button
                  type="button"
                  onClick={() => handleZoomStep(-8)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 hover:text-cyan-300 transition-colors cursor-pointer"
                  title="Zoom In (+)"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleZoomStep(8)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 hover:text-cyan-300 transition-colors cursor-pointer"
                  title="Zoom Out (-)"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleResetCamera}
                  className="p-1.5 rounded-lg hover:bg-slate-800 hover:text-amber-300 transition-colors cursor-pointer"
                  title="Resetar Câmera (Pista Total)"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleFocusVehicle}
                  className="px-2 py-1 rounded-lg hover:bg-slate-800 hover:text-emerald-300 transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-bold whitespace-nowrap"
                  title="Focar e Perseguir Veículo"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Focar Carro</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. BOTTOM INTERACTIVE AREA BUTTONS BAR (Legend converted into clickable area focus buttons) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#060c18] border-t border-slate-800/90 text-[11px] font-mono z-20 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          {SECTOR_ZONES.map(sec => {
            const count = vehicles.filter(v => matchesSector(v, sec.key)).length;
            const isActive = focusedSectorKey === sec.key;
            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => handleFocusSector(sec)}
                className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 transition-all cursor-pointer font-bold ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-md ring-2 ring-amber-400/40'
                    : 'bg-[#0d1629] border-slate-800 text-slate-200 hover:border-slate-600 hover:bg-slate-800/90'
                }`}
                title={`Focar câmera em ${sec.label}`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: isActive ? '#0f172a' : sec.colorHex }}
                />
                <span>{SECTOR_ICONS[sec.key]}</span>
                <span>{sec.shortLabel}</span>
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-black ${
                    isActive
                      ? 'bg-slate-950 text-amber-400'
                      : 'bg-slate-900 text-cyan-300 border border-slate-700/80'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
          {focusedSectorKey && (
            <button
              type="button"
              onClick={handleResetCamera}
              className="px-2.5 py-1 rounded-lg border border-cyan-500/50 bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 font-black transition-all cursor-pointer"
              title="Restaurar visão da pista completa"
            >
              🗺️ Pista Total
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 text-[10px]">
          <span className="text-cyan-400 font-bold">Three.js WebGL 3D Engine</span>
          <span className="text-slate-600">•</span>
          <span className="text-slate-400">{fpsLabel}</span>
        </div>
      </div>
    </div>
  );
};
