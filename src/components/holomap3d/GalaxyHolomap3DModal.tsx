import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Compass, Home, Lock, Navigation, Rocket, X } from 'lucide-react';
import {
  applyGraphicsPrefsToDocument,
  loadGraphicsPrefs,
  saveGraphicsPrefs,
  type GraphicsHolomap3dQuality,
} from '../../engine/graphicsPreferences';
import {
  classifyShipHullFor3D,
  projectPlanetsTo3D,
  type ProjectedPlanet3D,
} from '../../engine/holomap3dUtils';
import type { CharacterState, GameCatalog, QuickTravelPlanetEntry, StarshipData } from '../../engine/types';
import {
  buildHolotableBaseGroup,
  buildHyperlanesGroup,
  buildPlayerStarshipGroup,
  buildStarfieldPoints,
  disposeObject3D,
  STARFIELD_HIGH_COUNT,
  STARFIELD_LOW_COUNT,
} from './galaxy3dModels';

type CameraPreset = 'galaxy' | 'ship' | 'core' | 'top';
type ShipHullKind = 'starfighter' | 'freighter' | 'capital';

export interface GalaxyHolomap3DModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  entries: QuickTravelPlanetEntry[];
  activeShip: StarshipData | null;
  siegePlanetIds: ReadonlySet<string>;
  initialSelectedPlanetId: string;
  onClose: () => void;
  onTravelPlanet?: (planetId: string) => void;
}

interface SceneHandles {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  keyLight: THREE.DirectionalLight;
  starfield: THREE.Points;
  projectionCone: THREE.Mesh;
  shipOrbitAnchor: THREE.Group;
  shipMesh: THREE.Group;
  shipHullKind: ShipHullKind;
  markersGroup: THREE.Group;
  ringGeo: THREE.RingGeometry;
  pinLines: THREE.LineSegments;
  hyperlanesGroup: THREE.Group;
  instancedPlanets: THREE.InstancedMesh;
  selectionRing: THREE.Mesh;
  isSoftwareGl: boolean;
  updateSelectionRing: (id: string) => void;
  setQuality: (next: GraphicsHolomap3dQuality) => void;
  syncData: (
    nextProjected: ProjectedPlanet3D[],
    nextProjectedById: Map<string, ProjectedPlanet3D>,
    nextHome: ProjectedPlanet3D | null
  ) => void;
  setShipHull: (hull: ShipHullKind) => void;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

export const GalaxyHolomap3DModal: React.FC<GalaxyHolomap3DModalProps> = ({
  state,
  catalog,
  entries,
  activeShip,
  siegePlanetIds,
  initialSelectedPlanetId,
  onClose,
  onTravelPlanet,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const handlesRef = useRef<SceneHandles | null>(null);
  const presetTriggerRef = useRef<((p: CameraPreset) => void) | null>(null);

  const [quality, setQuality] = useState<GraphicsHolomap3dQuality>(
    () => loadGraphicsPrefs().holomap3dQuality ?? 'high'
  );
  const [dockOpen, setDockOpen] = useState(true);
  const [selectedId, setSelectedId] = useState<string>(
    initialSelectedPlanetId || state.currentPlanetId || 'coruscant'
  );
  const [preset, setPreset] = useState<CameraPreset>('galaxy');
  const [webglError, setWebglError] = useState<string | null>(null);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);

  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  const qualityRef = useRef(quality);
  qualityRef.current = quality;

  const ownedPropertyPlanetIds = useMemo(() => {
    const s = new Set<string>();
    for (const prop of state.realEstate?.properties ?? []) {
      s.add(prop.planetId);
    }
    return s;
  }, [state.realEstate?.properties]);

  const projected = useMemo(
    () =>
      projectPlanetsTo3D(
        entries,
        siegePlanetIds,
        state.currentPlanetId || 'coruscant',
        ownedPropertyPlanetIds
      ),
    [entries, siegePlanetIds, state.currentPlanetId, ownedPropertyPlanetIds]
  );

  const projectedById = useMemo(() => {
    const m = new Map<string, ProjectedPlanet3D>();
    for (const p of projected) m.set(p.id, p);
    return m;
  }, [projected]);

  const projectedRef = useRef(projected);
  projectedRef.current = projected;
  const projectedByIdRef = useRef(projectedById);
  projectedByIdRef.current = projectedById;

  const selectedPlanet = useMemo(
    () =>
      projectedById.get(selectedId) ??
      projected.find((p) => p.isCurrent) ??
      projected[0] ??
      null,
    [projectedById, projected, selectedId]
  );

  const currentPlanet = useMemo(
    () => projected.find((p) => p.isCurrent) ?? projected[0] ?? null,
    [projected]
  );
  const currentPlanetRef = useRef(currentPlanet);
  currentPlanetRef.current = currentPlanet;

  const eraName = useMemo(
    () => catalog.eras.find((e) => e.id === state.eraId)?.name ?? state.eraId,
    [catalog.eras, state.eraId]
  );

  const hullKind = useMemo(
    () => classifyShipHullFor3D(activeShip?.class),
    [activeShip?.class]
  );
  const hullKindRef = useRef(hullKind);
  hullKindRef.current = hullKind;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key.toLowerCase() === 'h' && !(e.target instanceof HTMLInputElement)) {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleQualityChange = (next: GraphicsHolomap3dQuality) => {
    setQuality(next);
    const updated = saveGraphicsPrefs({ ...loadGraphicsPrefs(), holomap3dQuality: next });
    applyGraphicsPrefsToDocument(updated);
    handlesRef.current?.setQuality(next);
  };

  const handlePreset = (next: CameraPreset) => {
    setPreset(next);
    presetTriggerRef.current?.(next);
  };

  // Single WebGL renderer & RoomEnvironment lifecycle per modal open (no teardown on toggles/data updates)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const initialQuality = qualityRef.current;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: initialQuality === 'high',
        powerPreference: initialQuality === 'high' ? 'high-performance' : 'low-power',
      });
    } catch {
      setWebglError('3D WebGL view is unavailable on this device.');
      return undefined;
    }

    const gl = renderer.getContext();
    const isSoftwareGl = detectSoftwareWebGL(gl);
    const effectiveHigh = initialQuality === 'high' && !isSoftwareGl;
    const effectiveQuality: GraphicsHolomap3dQuality = effectiveHigh ? 'high' : 'low';

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(
      isSoftwareGl ? 0.75 : Math.min(window.devicePixelRatio || 1, effectiveHigh ? 2 : 1)
    );
    renderer.shadowMap.enabled = effectiveHigh;
    if (effectiveHigh) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D Galaxy Holomap');
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050911');
    scene.fog = new THREE.FogExp2('#050911', 0.012);

    // RoomEnvironment lighting on every device (including software GL)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const hemi = new THREE.HemisphereLight('#8DC8F8', '#1A1814', 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFE4C4', effectiveHigh ? 2.4 : 1.9);
    keyLight.position.set(14, 22, 16);
    keyLight.castShadow = effectiveHigh;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 55;
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rim = new THREE.DirectionalLight('#5EC2F2', 0.85);
    rim.position.set(-16, 8, -14);
    scene.add(rim);

    const computeResponsiveFov = (w: number, h: number) => {
      const aspect = w / Math.max(1, h);
      return aspect < 1 ? Math.min(70, Math.round(44 / Math.max(0.62, aspect))) : 44;
    };

    const camera = new THREE.PerspectiveCamera(
      computeResponsiveFov(width, height),
      width / Math.max(1, height),
      0.1,
      160
    );
    camera.position.set(0, 12.5, 22.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.target.set(0, 1.4, 0);
    controls.minDistance = 2.4;
    controls.maxDistance = 38;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    let transitionActive = false;
    const goalPos = new THREE.Vector3();
    const goalTarget = new THREE.Vector3();
    const cancelTransition = () => {
      transitionActive = false;
    };
    controls.addEventListener('start', cancelTransition);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const { group: tableGroup, projectionCone } = buildHolotableBaseGroup(maxAniso, effectiveHigh);
    scene.add(tableGroup);

    const starfield = buildStarfieldPoints(effectiveQuality);
    scene.add(starfield);

    let hyperlanesGroup = buildHyperlanesGroup(projectedByIdRef.current);
    scene.add(hyperlanesGroup);

    const sphereSegs = effectiveHigh ? 14 : 9;
    const planetGeo = new THREE.SphereGeometry(1, sphereSegs, Math.max(7, sphereSegs - 2));
    const planetMat = new THREE.MeshStandardMaterial({
      roughness: 0.36,
      metalness: 0.25,
      emissive: '#0B1928',
      emissiveIntensity: 0.45,
    });

    const initialList = projectedRef.current;
    let instancedCapacity = Math.max(1, initialList.length);
    let instancedPlanets = new THREE.InstancedMesh(planetGeo, planetMat, instancedCapacity);
    instancedPlanets.name = 'galaxy_worlds';
    scene.add(instancedPlanets);

    const pinGeo = new THREE.BufferGeometry();
    const pinMat = new THREE.LineBasicMaterial({
      color: '#5EC2F2',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const pinLines = new THREE.LineSegments(pinGeo, pinMat);
    scene.add(pinLines);

    const ringGeo = new THREE.RingGeometry(1.3, 1.55, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const markersGroup = new THREE.Group();
    markersGroup.name = 'markers';
    scene.add(markersGroup);

    const selRingGeo = new THREE.TorusGeometry(1, 0.1, 10, 28);
    selRingGeo.rotateX(Math.PI / 2);
    const selRingMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.92,
    });
    const selectionRing = new THREE.Mesh(selRingGeo, selRingMat);
    scene.add(selectionRing);

    const shipOrbitAnchor = new THREE.Group();
    let shipMesh = buildPlayerStarshipGroup(hullKindRef.current);
    shipMesh.scale.setScalar(0.68);
    shipOrbitAnchor.add(shipMesh);
    scene.add(shipOrbitAnchor);

    let orbitRadius = (currentPlanetRef.current?.radius ?? 0.28) + 0.62;

    const updateSelectionRing = (id: string) => {
      const target = projectedByIdRef.current.get(id) ?? currentPlanetRef.current;
      if (!target) {
        selectionRing.visible = false;
        return;
      }
      selectionRing.visible = true;
      selectionRing.position.set(target.x, target.y, target.z);
      selectionRing.scale.setScalar(target.radius * 1.75);
    };

    const syncData = (
      nextProjected: ProjectedPlanet3D[],
      nextProjectedById: Map<string, ProjectedPlanet3D>,
      nextHome: ProjectedPlanet3D | null
    ) => {
      if (nextProjected.length > instancedCapacity) {
        scene.remove(instancedPlanets);
        instancedPlanets.dispose();
        instancedCapacity = Math.max(1, nextProjected.length);
        instancedPlanets = new THREE.InstancedMesh(planetGeo, planetMat, instancedCapacity);
        instancedPlanets.name = 'galaxy_worlds';
        scene.add(instancedPlanets);
        if (handlesRef.current) handlesRef.current.instancedPlanets = instancedPlanets;
      }
      instancedPlanets.count = nextProjected.length;
      nextProjected.forEach((p, idx) => {
        _vec3A.set(p.x, p.y, p.z);
        _scale.setScalar(p.radius);
        _quat.identity();
        _mat4.compose(_vec3A, _quat, _scale);
        instancedPlanets.setMatrixAt(idx, _mat4);
        _color.set(p.colorHex);
        instancedPlanets.setColorAt(idx, _color);
      });
      instancedPlanets.instanceMatrix.needsUpdate = true;
      if (instancedPlanets.instanceColor) instancedPlanets.instanceColor.needsUpdate = true;
      instancedPlanets.computeBoundingSphere();

      // Update pins
      const pinPositions: number[] = [];
      for (const p of nextProjected) {
        if (p.isCurrent || p.isHome || p.isUnderSiege || p.isForceNexus) {
          pinPositions.push(p.x, 0.72, p.z, p.x, p.y, p.z);
        }
      }
      pinLines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pinPositions, 3));
      pinLines.geometry.computeBoundingSphere();

      // Rebuild lightweight status ring markers
      while (markersGroup.children.length > 0) {
        const child = markersGroup.children[0] as THREE.Mesh;
        markersGroup.remove(child);
        if (child.material instanceof THREE.Material) child.material.dispose();
      }
      for (const p of nextProjected) {
        if (!p.isCurrent && !p.isUnderSiege && !p.isForceNexus && !p.isHome) continue;
        const color = p.isCurrent
          ? '#F6C453'
          : p.isUnderSiege
            ? '#F87171'
            : p.isHome
              ? '#5EEAD4'
              : '#67E8F9';
        const rMat = new THREE.MeshBasicMaterial({
          color,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: p.isCurrent ? 0.95 : 0.7,
          depthWrite: false,
        });
        const rMesh = new THREE.Mesh(ringGeo, rMat);
        rMesh.position.set(p.x, p.y, p.z);
        rMesh.scale.setScalar(p.radius * 1.45);
        markersGroup.add(rMesh);
      }

      // Refresh hyperlane curves for current planet set
      scene.remove(hyperlanesGroup);
      disposeObject3D(hyperlanesGroup);
      hyperlanesGroup = buildHyperlanesGroup(nextProjectedById);
      scene.add(hyperlanesGroup);
      if (handlesRef.current) handlesRef.current.hyperlanesGroup = hyperlanesGroup;

      const hp = nextHome ?? { x: 0, y: 1.8, z: 0, radius: 0.28 };
      shipOrbitAnchor.position.set(hp.x, hp.y + 0.18, hp.z);
      orbitRadius = hp.radius + 0.62;
      updateSelectionRing(selectedIdRef.current);
    };

    const setShipHull = (nextHull: ShipHullKind) => {
      if (handlesRef.current && handlesRef.current.shipHullKind === nextHull) return;
      shipOrbitAnchor.remove(shipMesh);
      disposeObject3D(shipMesh);
      shipMesh = buildPlayerStarshipGroup(nextHull);
      shipMesh.scale.setScalar(0.68);
      shipOrbitAnchor.add(shipMesh);
      if (handlesRef.current) {
        handlesRef.current.shipMesh = shipMesh;
        handlesRef.current.shipHullKind = nextHull;
      }
    };

    const applyQuality = (next: GraphicsHolomap3dQuality) => {
      const high = next === 'high' && !isSoftwareGl;
      renderer.setPixelRatio(
        isSoftwareGl ? 0.75 : Math.min(window.devicePixelRatio || 1, high ? 2 : 1)
      );
      renderer.shadowMap.enabled = high;
      keyLight.castShadow = high;
      keyLight.intensity = high ? 2.4 : 1.9;
      projectionCone.visible = high;
      starfield.geometry.setDrawRange(0, high ? STARFIELD_HIGH_COUNT : STARFIELD_LOW_COUNT);
      const starMat = starfield.material as THREE.PointsMaterial;
      starMat.size = high ? 0.52 : 0.62;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
    };

    handlesRef.current = {
      renderer,
      scene,
      camera,
      controls,
      keyLight,
      starfield,
      projectionCone,
      shipOrbitAnchor,
      shipMesh,
      shipHullKind: hullKindRef.current,
      markersGroup,
      ringGeo,
      pinLines,
      hyperlanesGroup,
      instancedPlanets,
      selectionRing,
      isSoftwareGl,
      updateSelectionRing,
      setQuality: applyQuality,
      syncData,
      setShipHull,
    };

    syncData(projectedRef.current, projectedByIdRef.current, currentPlanetRef.current);

    // Raycasting (tap vs drag safe)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let lastHoverId: string | null = null;

    const pickPlanetAt = (clientX: number, clientY: number): ProjectedPlanet3D | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const mesh = handlesRef.current?.instancedPlanets ?? instancedPlanets;
      const hits = raycaster.intersectObject(mesh, false);
      if (hits.length === 0 || hits[0].instanceId === undefined) return null;
      return projectedRef.current[hits[0].instanceId] ?? null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 8) return;
      const hit = pickPlanetAt(e.clientX, e.clientY);
      if (hit) {
        setSelectedId(hit.id);
        updateSelectionRing(hit.id);
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const hit = pickPlanetAt(e.clientX, e.clientY);
      const nextLabel = hit ? `${hit.name} · ${hit.controllerName}` : null;
      const nextId = hit?.id ?? null;
      if (nextId !== lastHoverId) {
        lastHoverId = nextId;
        setHoverLabel(nextLabel);
        renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const moveToPreset = (p: CameraPreset) => {
      const hp = currentPlanetRef.current ?? { x: 0, y: 1.8, z: 0 };
      if (p === 'galaxy') {
        goalTarget.set(0, 1.4, 0);
        goalPos.set(0, 12.5, 22.5);
      } else if (p === 'ship') {
        goalTarget.set(hp.x, hp.y + 0.25, hp.z);
        goalPos.set(hp.x + 2.6, hp.y + 1.85, hp.z + 3.1);
      } else if (p === 'core') {
        goalTarget.set(0, 1.75, 0);
        goalPos.set(4.8, 5.2, 7.6);
      } else {
        goalTarget.set(0, 1.3, 0);
        goalPos.set(0, 26.5, 1.6);
      }
      transitionActive = true;
    };
    presetTriggerRef.current = moveToPreset;

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.fov = computeResponsiveFov(w, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      controls.update();
      renderer.render(scene, camera);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    let disposed = false;
    let paused = typeof document !== 'undefined' && document.hidden;
    let rafId = 0;
    let timeoutId = 0;
    const gl2 = gl instanceof WebGL2RenderingContext ? gl : null;

    const scheduleNext = (cb: () => void) => {
      if (disposed || paused) return;
      if (!isSoftwareGl || !gl2 || !gl2.fenceSync) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl2.flush();
      const poll = () => {
        if (disposed || paused) {
          if (sync) gl2.deleteSync(sync);
          return;
        }
        if (sync && gl2.getSyncParameter(sync, gl2.SYNC_STATUS) === gl2.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 32);
          return;
        }
        if (sync) gl2.deleteSync(sync);
        // Yield briefly on software WebGL so CPU thread never starves UI or browser events
        timeoutId = window.setTimeout(() => {
          if (!disposed && !paused) rafId = requestAnimationFrame(cb);
        }, 60);
      };
      poll();
    };

    const startMs = performance.now();
    let prevMs = startMs;

    const tick = () => {
      if (disposed || paused) return;
      const nowMs = performance.now();
      const dt = Math.min((nowMs - prevMs) / 1000, 0.05);
      prevMs = nowMs;
      const t = (nowMs - startMs) / 1000;

      const shipAngle = t * 0.62;
      shipMesh.position.set(
        Math.cos(shipAngle) * orbitRadius,
        Math.sin(t * 1.4) * 0.08,
        Math.sin(shipAngle) * orbitRadius
      );
      shipMesh.rotation.y = -shipAngle;
      shipMesh.rotation.z = 0.14;

      starfield.rotation.y = t * 0.008;
      updateSelectionRing(selectedIdRef.current);

      if (transitionActive) {
        const k = 1 - Math.exp(-dt * 6.5);
        camera.position.lerp(goalPos, k);
        controls.target.lerp(goalTarget, k);
        _vec3B.copy(camera.position).sub(goalPos);
        if (_vec3B.lengthSq() < 0.004) {
          camera.position.copy(goalPos);
          controls.target.copy(goalTarget);
          transitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      scheduleNext(tick);
    };

    const onVisibilityChange = () => {
      const nextPaused = document.hidden;
      if (nextPaused === paused) return;
      paused = nextPaused;
      if (paused) {
        cancelAnimationFrame(rafId);
        clearTimeout(timeoutId);
      } else {
        prevMs = performance.now();
        scheduleNext(tick);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    renderer.render(scene, camera);
    scheduleNext(tick);

    return () => {
      disposed = true;
      handlesRef.current = null;
      presetTriggerRef.current = null;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelTransition);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      disposeObject3D(tableGroup);
      disposeObject3D(starfield);
      disposeObject3D(hyperlanesGroup);
      disposeObject3D(shipOrbitAnchor);
      disposeObject3D(markersGroup);
      instancedPlanets.geometry.dispose();
      planetMat.dispose();
      pinLines.geometry.dispose();
      pinMat.dispose();
      ringGeo.dispose();
      selRingGeo.dispose();
      selRingMat.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, []);

  // Lightweight live sync updates (no WebGL context teardown)
  useEffect(() => {
    handlesRef.current?.syncData(projected, projectedById, currentPlanet);
  }, [projected, projectedById, currentPlanet]);

  useEffect(() => {
    handlesRef.current?.setShipHull(hullKind);
  }, [hullKind]);

  useEffect(() => {
    handlesRef.current?.updateSelectionRing(selectedId);
  }, [selectedId]);

  const modalUi = (
    <div
      data-testid="holomap-3d-modal"
      className="fixed inset-0 z-[120] overflow-hidden bg-[#050911] text-[#E6EDF5]"
      role="dialog"
      aria-modal="true"
      aria-label="3D Galaxy Holomap"
    >
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="absolute inset-0" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
          <div className="max-w-sm rounded-xl border border-[#2C3B50] bg-[#0B111A] p-5 space-y-3">
            <p className="text-sm font-semibold text-white">{webglError}</p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-lg bg-[#E0A43E] text-[#0B0F14] text-xs font-bold"
            >
              Return to Map
            </button>
          </div>
        </div>
      )}

      {/* Minimal top-left title badge */}
      <div
        className="pointer-events-none absolute top-3 left-3 max-w-[75vw] rounded-lg border border-[#223144] px-3 py-2"
        style={{ backgroundColor: 'rgba(10, 14, 21, 0.88)' }}
      >
        <div className="font-display text-sm font-bold tracking-wide text-white truncate">
          Galactic Holotable · {eraName}
        </div>
        <div className="font-mono-tabular text-[11px] text-[#9EB0C5] truncate">
          {state.currentYear} ABY/BBY · {activeShip ? activeShip.name : 'Commercial Passage'} ·{' '}
          {currentPlanet?.name ?? 'Unknown Sector'}
        </div>
      </div>

      {/* Top-right close button */}
      <button
        type="button"
        data-testid="holomap-3d-close-btn"
        onClick={onClose}
        aria-label="Close 3D holomap"
        className="absolute top-3 right-3 h-10 w-10 rounded-lg border border-[#2A3B50] text-[#E6EDF5] hover:border-[#E0A43E] hover:text-white flex items-center justify-center"
        style={{ backgroundColor: 'rgba(10, 14, 21, 0.9)' }}
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>

      {/* Mouse hover readout */}
      {hoverLabel && (
        <div
          className="pointer-events-none absolute top-16 left-3 rounded-md border border-[#2A3B50] px-2.5 py-1 font-mono-tabular text-[11px] text-[#DCE6F2]"
          style={{ backgroundColor: 'rgba(10, 14, 21, 0.9)' }}
        >
          {hoverLabel}
        </div>
      )}

      {/* Collapsible bottom-center dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-2xl flex flex-col items-center gap-1.5">
        <button
          type="button"
          data-testid="holomap-3d-dock-toggle"
          onClick={() => setDockOpen((v) => !v)}
          className="min-h-[30px] px-3 rounded-md border border-[#2A3B50] text-[11px] font-semibold text-[#C8D6E5] hover:text-white inline-flex items-center gap-1.5"
          style={{ backgroundColor: 'rgba(10, 14, 21, 0.92)' }}
        >
          {dockOpen ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              Hide Controls
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              Show Controls
            </>
          )}
        </button>

        {dockOpen && (
          <div
            data-testid="holomap-3d-dock"
            className="w-full rounded-xl border border-[#253549] px-2.5 py-2 space-y-1.5"
            style={{ backgroundColor: 'rgba(10, 14, 21, 0.94)' }}
          >
            {/* Row 1: Camera Presets + Quality Toggle */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 min-w-0" role="group" aria-label="Camera presets">
                {(
                  [
                    { id: 'galaxy', label: 'Galaxy', icon: Compass },
                    { id: 'ship', label: 'Ship', icon: Rocket },
                    { id: 'core', label: 'Core', icon: Home },
                    { id: 'top', label: 'Top', icon: Navigation },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    data-testid={`holomap-preset-${id}`}
                    aria-pressed={preset === id}
                    onClick={() => handlePreset(id)}
                    className={`min-h-[30px] px-1.5 sm:px-2.5 rounded-lg border text-[10px] sm:text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${
                      preset === id
                        ? 'border-[#E0A43E] bg-[#261D0F] text-[#FDE68A]'
                        : 'border-[#253549] bg-[#111926] text-[#B8C7D9] hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>

              <div
                className="inline-flex rounded-lg border border-[#253549] overflow-hidden shrink-0"
                role="group"
                aria-label="3D graphics quality"
              >
                {(['low', 'high'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    data-testid={`holomap-dock-quality-${mode}`}
                    aria-pressed={quality === mode}
                    onClick={() => handleQualityChange(mode)}
                    className={`min-h-[30px] px-2 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider ${
                      quality === mode
                        ? 'bg-[#38BDF8] text-[#071019]'
                        : 'bg-[#111926] text-[#9EB0C5] hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2: Selected world readout + Travel action */}
            {selectedPlanet && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1D2A3A] pt-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-display text-sm font-bold text-white truncate">
                      {selectedPlanet.name}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#E0A43E]">
                      {selectedPlanet.region}
                    </span>
                    <span
                      className="font-mono-tabular text-[11px] font-semibold"
                      style={{ color: selectedPlanet.colorHex }}
                    >
                      {selectedPlanet.controllerName}
                    </span>
                  </div>
                  <div className="font-mono-tabular text-[10px] text-[#8FA2B7]">
                    {selectedPlanet.isCurrent
                      ? 'Current Location'
                      : selectedPlanet.isUnderSiege
                        ? 'Orbital Siege Active'
                        : selectedPlanet.isHome
                          ? 'Owned Property'
                          : selectedPlanet.isForceNexus
                            ? 'Force Nexus'
                            : 'Tap any world to inspect'}
                  </div>
                </div>

                {onTravelPlanet && (
                  selectedPlanet.isCurrent ? (
                    <span className="min-h-[36px] px-3 rounded-lg border border-[#E0A43E]/40 bg-[#231B0E] text-[11px] font-semibold text-[#F5C96B] inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Home className="w-3.5 h-3.5" aria-hidden="true" />
                      Current Base
                    </span>
                  ) : selectedPlanet.status === 'locked_ship' ? (
                    <span className="min-h-[36px] px-3 rounded-lg border border-[#5A2930] bg-[#221216] text-[11px] font-semibold text-[#F29BA7] inline-flex items-center gap-1.5 whitespace-normal break-words max-w-full">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      {selectedPlanet.lockReason ?? 'Hyperdrive Locked'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      data-testid="holomap-3d-travel-btn"
                      disabled={!selectedPlanet.canJumpNow}
                      onClick={() => {
                        onTravelPlanet(selectedPlanet.id);
                        onClose();
                      }}
                      className={`min-h-[36px] px-3 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-normal break-words max-w-full ${
                        selectedPlanet.canJumpNow
                          ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                          : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                      {selectedPlanet.canJumpNow
                        ? `Travel (${selectedPlanet.fare} cr · ${selectedPlanet.actionCost ?? 0} AP)`
                        : selectedPlanet.lockReason ?? `Need ${selectedPlanet.fare} cr`}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalUi, document.body) : modalUi;
};

export default GalaxyHolomap3DModal;
