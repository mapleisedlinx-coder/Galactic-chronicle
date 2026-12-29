import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Compass, Home, Navigation, Rocket, X, Search, Focus } from 'lucide-react';
import { computeAllPlanetsMarketDemand, formatMarketMultiplierPct, formatPlanetServiceLabel, getLoreForPlanet, ensureGalacticTimelineState, ADULT_AGE } from '../../engine/engine';
import { computeGalacticCartographySnapshot, GALACTIC_CARTOGRAPHY } from '../../engine/galaxyTerritories';
import { getReachabilityColors } from '../../engine/atlasPresentation';
import { checkHyperlaneConvoyAccess, checkFrontLineOpAccess, checkProxyEspionageAccess } from '../../engine/ageAndRoleGates';
import { matchesGalaxyMapFilter, type GalaxyMapFilter, type GalaxyMapColorMode } from '../../engine/galaxyMapViewport';
import { buildAtlasChart, buildTravelArc, DEFAULT_ATLAS_LAYERS, type AtlasLayer, type AtlasLayers } from './atlasLayers';
import './atlas.css';
import { WorldWindow } from '../WorldWindow';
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
  buildPlayerStarshipGroup,
  buildStarfieldPoints,
  disposeObject3D,
  STARFIELD_HIGH_COUNT,
  STARFIELD_LOW_COUNT,
} from './galaxy3dModels';

type CameraPreset = 'galaxy' | 'ship' | 'core' | 'top' | 'focus';
type ShipHullKind = 'starfighter' | 'freighter' | 'capital';

export interface GalaxyHolomap3DModalProps {
  state: CharacterState;
  catalog: GameCatalog;
  entries: QuickTravelPlanetEntry[];
  activeShip: StarshipData | null;
  siegePlanetIds: ReadonlySet<string>;
  initialSelectedPlanetId: string;
  onClose: () => void;
  onReturnTo2D: () => void;
  onSelectPlanet: (id: string) => void;
  filter: GalaxyMapFilter;
  onFilterChange: (filter: GalaxyMapFilter) => void;
  onLaunchHyperlaneConvoy?: (id:string)=>void;
  onLaunchFrontLineOp?: (action:'blockade_run'|'proxy_coup'|'combat_clash',id:string)=>void;
  onLaunchPlanetaryConquest?: (id:string)=>void;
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
  onClose, onReturnTo2D, onSelectPlanet, filter, onFilterChange,
  onTravelPlanet, onLaunchHyperlaneConvoy, onLaunchFrontLineOp, onLaunchPlanetaryConquest,
}) => {
  const labelsRef = useRef<HTMLCanvasElement | null>(null);
  const [layers,setLayers] = useState<AtlasLayers>(DEFAULT_ATLAS_LAYERS);
  const [colorMode,setColorMode] = useState<GalaxyMapColorMode>('faction');
  const [query,setQuery] = useState('');
  const [route,setRoute] = useState('');
  const [front,setFront] = useState('');
  const [details,setDetails] = useState(false);
  const snapshot = useMemo(()=>computeGalacticCartographySnapshot(state,catalog,entries),[state,catalog,entries]);
  const market = useMemo(()=>computeAllPlanetsMarketDemand(state,catalog),[state,catalog]);
  const flipped = useMemo(()=>ensureGalacticTimelineState(state,catalog).planetControlOverrides??{},[state,catalog]);
  const factions = useMemo(()=>new Map(catalog.factions.map(f=>[f.id,f.accentColor])),[catalog]);
  const siegeSet=useMemo(()=>new Set(siegePlanetIds),[siegePlanetIds]);
  const filteredEntries = useMemo(()=>entries.filter(e=>matchesGalaxyMapFilter(e,filter,flipped,siegeSet)),[entries,filter,flipped,siegeSet]);
  const results = useMemo(()=>filteredEntries.filter(e=>[e.planet.name,e.planet.gridCoord,e.planet.region,e.controllerName].some(v=>v?.toLowerCase().includes(query.trim().toLowerCase()))),[filteredEntries,query]);
  const visibleIds = useMemo(()=>new Set(filteredEntries.map(e=>e.planet.id)),[filteredEntries]);
  const presentationRef = useRef({layers,colorMode,visibleIds,query, snapshot,state,activeShip});
  presentationRef.current={layers,colorMode,visibleIds,query,snapshot,state,activeShip};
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
  const select = (id:string,focus=false) => {
    selectedIdRef.current=id; setSelectedId(id); onSelectPlanet(id);
    if(focus){setPreset('focus');presetTriggerRef.current?.('focus');}
  };
  const selectRef = useRef(select); selectRef.current=select;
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
      ).map(p=>({...p,colorHex:colorMode==='market'?(market.get(p.id)?.colorHex??'#E0A43E'):colorMode==='reachability'?getReachabilityColors(p.status).dotFill:(factions.get(p.controllerId)??'#94A3B8')})),
    [entries, siegePlanetIds, state.currentPlanetId, ownedPropertyPlanetIds,colorMode,market,factions]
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

  const selectedEntry=entries.find(e=>e.planet.id===selectedPlanet?.id);
  const selectedMarket=selectedPlanet?market.get(selectedPlanet.id):undefined;
  const selectedSiege=state.activeSieges?.find(s=>s.planetId===selectedPlanet?.id);
  const selectedFront=snapshot.frontLines.find(f=>f.id===front);
  const selectedLane=GALACTIC_CARTOGRAPHY.namedHyperlanes.find(l=>l.id===route);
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
        e.preventDefault();e.stopPropagation();
        onClose();
      } else if (e.key.toLowerCase() === 'h' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLSelectElement)) {
        setDockOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown,true);
    return () => window.removeEventListener('keydown', onKeyDown,true);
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
        // A static, on-demand frame must survive compositor swaps and resizing.
        preserveDrawingBuffer: true,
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
    scene.fog = new THREE.FogExp2('#050911', 0.006);

    // RoomEnvironment lighting on every device (including software GL)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    disposeObject3D(room);
    const envTex = envTarget.texture;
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
      200
    );
    camera.position.set(0, 20, 29);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.target.set(0, 1.4, 0);
    controls.minDistance = 2.4;
    controls.maxDistance = 65;
    controls.minPolarAngle = 0.035;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.update();

    let transitionActive = false;
    let needsRender=true;
    const requestRender=()=>{needsRender=true;};
    controls.addEventListener('change',requestRender);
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

    let atlas=buildAtlasChart(presentationRef.current.snapshot,projectedByIdRef.current,presentationRef.current.state);
    scene.add(atlas.group);
    let hyperlanesGroup = atlas.group;
    let travelArc: THREE.Line | null = null;
    let lastArcId = '';
    let lastLayerRef:AtlasLayers|null=null;
    const updateAtlasVisibility=()=>{
      const {layers,activeShip}=presentationRef.current;
      for (const key of Object.keys(atlas.layers) as Array<keyof typeof atlas.layers>) {atlas.layers[key].visible=layers[key];renderer.domElement.dataset[key+'Visible']=String(atlas.layers[key].visible);}
      shipOrbitAnchor.visible=!!activeShip;
      lastLayerRef=layers;
    };

    const sphereSegs = effectiveHigh ? 14 : 9;
    const planetGeo = new THREE.SphereGeometry(1, sphereSegs, Math.max(7, sphereSegs - 2));
    // Preserve the map palette under all lighting conditions. A baked directional
    // shading gradient retains the spherical appearance without bleaching market colors.
    const normals=planetGeo.getAttribute('normal');
    const shades=new Float32Array(normals.count*3);
    for(let i=0;i<normals.count;i++){const shade=.48+.52*Math.max(0,normals.getX(i)*.25+normals.getY(i)*.65+normals.getZ(i)*.7);shades.fill(shade,i*3,i*3+3);}
    planetGeo.setAttribute('color',new THREE.BufferAttribute(shades,3));
    const planetMat = new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});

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
      selectionRing.visible = presentationRef.current.visibleIds.has(target.id);
      selectionRing.position.set(target.x, target.y, target.z);
      selectionRing.scale.setScalar(target.radius * 1.75);
    };

    const syncData = (
      nextProjected: ProjectedPlanet3D[],
      nextProjectedById: Map<string, ProjectedPlanet3D>,
      nextHome: ProjectedPlanet3D | null
    ) => {
      needsRender=true;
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
      renderer.domElement.dataset.worldCount=String(nextProjected.length);
      renderer.domElement.dataset.visibleWorlds=String(nextProjected.filter(p=>presentationRef.current.visibleIds.has(p.id)).length);
      renderer.domElement.dataset.colorMode=presentationRef.current.colorMode;
      nextProjected.forEach((p, idx) => {
        _vec3A.set(p.x, p.y, p.z);
        _scale.setScalar(presentationRef.current.visibleIds.has(p.id)?p.radius:0);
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
        if (presentationRef.current.visibleIds.has(p.id) && (p.isCurrent || p.isHome || p.isUnderSiege || p.isForceNexus)) {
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
        if (!presentationRef.current.visibleIds.has(p.id) || (!p.isCurrent && !p.isUnderSiege && !p.isForceNexus && !p.isHome && !presentationRef.current.snapshot.frontLinePlanetIds.has(p.id))) continue;
        const color = p.isCurrent
          ? '#F6C453'
          : p.isUnderSiege
            ? '#F87171'
            : p.isHome
              ? '#5EEAD4'
              : presentationRef.current.snapshot.frontLinePlanetIds.has(p.id) ? '#FBBF24' : '#67E8F9';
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
      atlas=buildAtlasChart(presentationRef.current.snapshot,nextProjectedById,presentationRef.current.state);
      hyperlanesGroup = atlas.group;
      scene.add(hyperlanesGroup);
      renderer.domElement.dataset.territories=String(presentationRef.current.snapshot.territories.length);
      renderer.domElement.dataset.frontlines=String(presentationRef.current.snapshot.frontLines.length);
      renderer.domElement.dataset.hyperlaneSegments=String(atlas.layers.hyperlanes.children.length);
      renderer.domElement.dataset.smugglingSegments=String(atlas.layers.smuggling.children.length);
      lastLayerRef=null; lastArcId='';
      if (handlesRef.current) handlesRef.current.hyperlanesGroup = hyperlanesGroup;

      const hp = nextHome ?? { x: 0, y: 1.8, z: 0, radius: 0.28 };
      shipOrbitAnchor.position.set(hp.x, hp.y + 0.18, hp.z);
      orbitRadius = hp.radius + 0.62;
      updateSelectionRing(selectedIdRef.current);
    };

    const setShipHull = (nextHull: ShipHullKind) => {
      if (handlesRef.current && handlesRef.current.shipHullKind === nextHull) return;
      needsRender=true;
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
      needsRender=true;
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
    let pointerCount=0; let multiTouch=false;
    const screenPoint = new THREE.Vector3();
    const pointsOnScreen: {id:string,x:number,y:number,r:number}[]=[];
    const labelHits:{id:string,kind:'lane'|'front',x:number,y:number,w:number,h:number}[]=[];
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
      const hit=hits.find(h=>h.instanceId!==undefined&&presentationRef.current.visibleIds.has(projectedRef.current[h.instanceId]?.id));
      if(hit?.instanceId!==undefined)return projectedRef.current[hit.instanceId]??null;
      // A small screen-space hit radius makes tiny stars usable on touch screens.
      const nearest=pointsOnScreen.map(p=>({...p,d:Math.hypot(p.x-(clientX-rect.left),p.y-(clientY-rect.top))})).filter(p=>p.d<=Math.max(14,p.r)).sort((a,b)=>a.d-b.d)[0];
      return nearest?projectedByIdRef.current.get(nearest.id)??null:null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (pointerCount===0) multiTouch=false;
      pointerCount++;if(pointerCount>1)multiTouch=true;
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      pointerCount=Math.max(0,pointerCount-1);if(multiTouch)return;
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 8) return;
      const rect=renderer.domElement.getBoundingClientRect();
      const lx=e.clientX-rect.left,ly=e.clientY-rect.top;
      const contextual=labelHits.find(p=>lx>=p.x&&lx<=p.x+p.w&&ly>=p.y&&ly<=p.y+p.h);
      if(contextual){if(contextual.kind==='lane')setRoute(contextual.id);else setFront(contextual.id);setDockOpen(true);window.setTimeout(()=>{const el=document.querySelector<HTMLDetailsElement>('[data-testid="atlas3d-route-intel"]');if(el){el.open=true;el.scrollIntoView({block:"nearest"});}},0);return;}
      const hit = pickPlanetAt(e.clientX, e.clientY);
      if (hit) {
        selectRef.current(hit.id);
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

    const clearPointers=()=>{pointerCount=0;multiTouch=false;};
    renderer.domElement.addEventListener('pointercancel',clearPointers);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const moveToPreset = (p: CameraPreset) => {
      const hp = currentPlanetRef.current ?? { x: 0, y: 1.8, z: 0 };
      if (p === 'galaxy') {
        goalTarget.set(0, 1.4, 0);
        goalPos.set(0, 20, 29);
      } else if (p === 'focus') {
        const target=projectedByIdRef.current.get(selectedIdRef.current)??hp;
        goalTarget.set(target.x,target.y,target.z);
        goalPos.set(target.x+2.8,target.y+4.2,target.z+5.3);
      } else if (p === 'ship') {
        goalTarget.set(hp.x, hp.y + 0.25, hp.z);
        goalPos.set(hp.x + 2.6, hp.y + 1.85, hp.z + 3.1);
      } else if (p === 'core') {
        goalTarget.set(0, 1.75, 0);
        goalPos.set(4.8, 5.2, 7.6);
      } else {
        goalTarget.set(0, 1.3, 0);
        goalPos.set(0, 34, 1.6);
      }
      needsRender=true;
      if (isSoftwareGl||matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.reduceMotion==='true') {camera.position.copy(goalPos);controls.target.copy(goalTarget);controls.update();transitionActive=false;}
      else transitionActive = true;
    };
    presetTriggerRef.current = moveToPreset;

    const onResize = () => {
      if (!container || disposed || contextLost) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.fov = computeResponsiveFov(w, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      controls.update();
      needsRender=true;
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    let disposed = false;
    let contextLost=false;
    let paused = typeof document !== 'undefined' && document.hidden;
    let rafId = 0;
    let timeoutId = 0;
    const gl2 = gl instanceof WebGL2RenderingContext ? gl : null;
    let pendingFence:WebGLSync|null=null;
    const releaseFence=()=>{if(pendingFence&&gl2){gl2.deleteSync(pendingFence);pendingFence=null;}};

    const scheduleNext = (cb: () => void, rendered=true) => {
      if (disposed || paused) return;
      if(!rendered){timeoutId=window.setTimeout(()=>{if(!disposed&&!paused)rafId=requestAnimationFrame(cb);},70);return;}
      if (!isSoftwareGl || !gl2 || !gl2.fenceSync) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);pendingFence=sync;
      gl2.flush();
      const poll = () => {
        if (disposed || paused) {
          releaseFence();
          return;
        }
        if (sync && gl2.getSyncParameter(sync, gl2.SYNC_STATUS) === gl2.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 32);
          return;
        }
        releaseFence();
        // Yield briefly on software WebGL so CPU thread never starves UI or browser events
        timeoutId = window.setTimeout(() => {
          if (!disposed && !paused) rafId = requestAnimationFrame(cb);
        }, 60);
      };
      poll();
    };

    const drawLabels=()=>{
      const canvas=labelsRef.current,ctx=canvas?.getContext('2d');if(!canvas||!ctx)return;
      const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;
      const dpr=Math.min(window.devicePixelRatio||1,1.5);
      const aw=Math.round(w*dpr),ah=Math.round(h*dpr);if(canvas.width!==aw||canvas.height!==ah){canvas.width=aw;canvas.height=ah;}
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      pointsOnScreen.length=0;labelHits.length=0;
      const occupied:{x:number,y:number,w:number,h:number}[]=[];
      const project=(p:THREE.Vector3)=>{screenPoint.copy(p).project(camera);return {x:(screenPoint.x+1)*w/2,y:(1-screenPoint.y)*h/2,visible:screenPoint.z>=-1&&screenPoint.z<=1&&Math.abs(screenPoint.x)<=1&&Math.abs(screenPoint.y)<=1}};
      const text=(name:string,x:number,y:number,color:string,important=false,hit?:{id:string,kind:'lane'|'front'})=>{
        ctx.font=(important?'bold ':'')+'11px system-ui';const tw=ctx.measureText(name).width+8;
        const rect={x:Math.max(0,Math.min(w-tw,x+5)),y:Math.max(0,y-14),w:tw,h:15};
        if(rect.x+tw>w||rect.y<0||(!important&&occupied.some(b=>b.x<rect.x+rect.w&&b.x+b.w>rect.x&&b.y<rect.y+rect.h&&b.y+b.h>rect.y)))return;
        ctx.fillStyle='rgba(3,9,18,.83)';ctx.fillRect(rect.x,rect.y,rect.w,rect.h);
        ctx.fillStyle=color;ctx.fillText(name,rect.x+4,rect.y+11);occupied.push(rect);if(hit)labelHits.push({...rect,...hit});
      };
      const prefs=presentationRef.current;
      const ordered=[...projectedRef.current].sort((a,b)=>Number(b.id===selectedIdRef.current)-Number(a.id===selectedIdRef.current)||Number(b.isCurrent)-Number(a.isCurrent)||b.radius-a.radius||a.id.localeCompare(b.id));
      for(const p of ordered){
        if(!prefs.visibleIds.has(p.id))continue;
        const pos=project(new THREE.Vector3(p.x,p.y,p.z));if(!pos.visible)continue;
        pointsOnScreen.push({id:p.id,x:pos.x,y:pos.y,r:14});
        const important=p.id===selectedIdRef.current||p.isCurrent;
        if(important)text(p.name,pos.x,pos.y,'#fff2c6',true);
      }
      if(prefs.layers.labels){
        // Prioritize strategic labels over ordinary worlds, then fill remaining space.
        for(const l of atlas.labels.filter(l=>l.layer!=='grid')){if(!prefs.layers[l.layer])continue;const pos=project(l.position);if(pos.visible)text(l.name,pos.x,pos.y,l.color,false,l.id&&l.kind?{id:l.id,kind:l.kind}:undefined);}
        for(const p of ordered){if(p.id===selectedIdRef.current||p.isCurrent||!prefs.visibleIds.has(p.id))continue;const pos=project(new THREE.Vector3(p.x,p.y,p.z));if(pos.visible)text(p.name,pos.x,pos.y,'#d6e8f7');}
        for(const l of atlas.labels.filter(l=>l.layer==='grid')){if(!prefs.layers.grid)continue;const pos=project(l.position);if(pos.visible)text(l.name,pos.x,pos.y,l.color);}
      }
    };
    const onContextLost=(e:Event)=>{e.preventDefault();setWebglError('3D graphics were interrupted. Switch to the 2D chart to continue.');contextLost=true;paused=true;cancelAnimationFrame(rafId);clearTimeout(timeoutId);releaseFence();};
    renderer.domElement.addEventListener('webglcontextlost',onContextLost);
    const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
    const startMs = performance.now();
    let prevMs = startMs;

    const tick = () => {
      if (disposed || paused) return;
      const nowMs = performance.now();
      const dt = Math.min((nowMs - prevMs) / 1000, 0.05);
      prevMs = nowMs;
      const t = (nowMs - startMs) / 1000;

      const animate=!isSoftwareGl&&qualityRef.current==='high'&&!reducedMotion.matches && document.documentElement.dataset.reduceMotion!=='true';
      const shipAngle = animate?t * 0.62:0;
      shipMesh.position.set(
        Math.cos(shipAngle) * orbitRadius,
        animate?Math.sin(t * 1.4) * 0.08:0,
        Math.sin(shipAngle) * orbitRadius
      );
      shipMesh.rotation.y = -shipAngle;
      shipMesh.rotation.z = 0.14;

      starfield.rotation.y = animate?t * 0.008:0;
      if(lastLayerRef!==presentationRef.current.layers){updateAtlasVisibility();needsRender=true;}
      shipOrbitAnchor.visible=!!presentationRef.current.activeShip;
      const arcId=selectedIdRef.current;
      if(lastArcId!==arcId){
        needsRender=true;
        if(travelArc){scene.remove(travelArc);disposeObject3D(travelArc);travelArc=null;}
        const a=currentPlanetRef.current,b=projectedByIdRef.current.get(arcId);
        if(a&&b&&a.id!==b.id){travelArc=buildTravelArc(a,b);scene.add(travelArc);}
        lastArcId=arcId;
      }
      if(travelArc){const visible=presentationRef.current.colorMode==='reachability' && presentationRef.current.visibleIds.has(arcId);if(visible!==travelArc.visible)needsRender=true;travelArc.visible=visible;}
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

      const changed=controls.update();
      const render=animate||transitionActive||changed||needsRender;
      if(render){renderer.render(scene,camera);drawLabels();needsRender=false;renderer.domElement.dataset.frame=String(Number(renderer.domElement.dataset.frame??'0')+1);renderer.domElement.dataset.frameSize=container.clientWidth+'x'+container.clientHeight;}
      scheduleNext(tick,render);
    };

    const onVisibilityChange = () => {
      const nextPaused = document.hidden||contextLost;
      if (nextPaused === paused) return;
      paused = nextPaused;
      if (paused) {
        cancelAnimationFrame(rafId);
        clearTimeout(timeoutId);releaseFence();
      } else {
        prevMs = performance.now();needsRender=true;
        scheduleNext(tick,false);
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
      clearTimeout(timeoutId);releaseFence();
      resizeObserver.disconnect();
      controls.removeEventListener('start', cancelTransition);
      controls.removeEventListener('change',requestRender);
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
      if(travelArc)disposeObject3D(travelArc);
      renderer.domElement.removeEventListener('webglcontextlost',onContextLost);
      renderer.domElement.removeEventListener('pointercancel',clearPointers);
      envTarget.dispose();
      pmrem.dispose();
      instancedPlanets.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  // Lightweight live sync updates (no WebGL context teardown)
  useEffect(() => {
    handlesRef.current?.syncData(projected, projectedById, currentPlanet);
  }, [projected, projectedById, currentPlanet,visibleIds,snapshot]);

  useEffect(() => {
    handlesRef.current?.setShipHull(hullKind);
  }, [hullKind]);

  useEffect(() => {
    handlesRef.current?.updateSelectionRing(selectedId);
  }, [selectedId]);

  const filterOptions: [GalaxyMapFilter,string][]=[['all','All worlds'],['core','Core & Colonies'],['mid','Mid & Expansion'],['outer','Outer & Wild'],['unknown','Unknown Regions'],['force_nexus','Force Nexus'],['besieged','Sieges'],['flipped','Annexed']];
  const layerNames:Record<AtlasLayer,string>={territories:'Territories',grid:'Regions & grid',hyperlanes:'Hyperlanes & spurs',smuggling:'Smuggling routes',frontlines:'Front lines',labels:'World & route labels'};
  const backTo2D=()=>{onReturnTo2D();};
  const modalUi=(
    <div data-testid="holomap-3d-modal" data-no-swipe="true" role="dialog" aria-modal="true" aria-label="3D Galaxy Holomap" className="atlas3d">
      <header className="atlas3d-header">
        <div className="min-w-0"><strong>Galactic Atlas · 3D</strong><small>{selectedPlanet?.name} · {eraName} · {entries.length} worlds · {snapshot.contestedBordersCount} fronts</small></div>
        <button type="button" onClick={backTo2D} data-testid="holomap-3d-return-2d">2D map</button>
        <button type="button" data-testid="holomap-3d-close-btn" onClick={onClose} aria-label="Close 3D holomap"><X size={18}/></button>
      </header>
      <div className="atlas3d-body">
        <div className="atlas3d-view">
          <div ref={mountRef} className="absolute inset-0" />
          <canvas ref={labelsRef} className="atlas3d-labels" aria-hidden="true"/>
          <div className="atlas3d-hint">{hoverLabel??'Drag to orbit · pinch to zoom · two fingers to pan'}</div>
          <div className="atlas3d-camera" role="group" aria-label="Camera presets">
            {([{id:'galaxy',label:'Galaxy',icon:Compass},{id:'ship',label:'Current',icon:Rocket},{id:'core',label:'Core',icon:Home},{id:'top',label:'Top',icon:Navigation},{id:'focus',label:'Focus',icon:Focus}] as const).map(({id,label,icon:Icon})=><button type="button" key={id} aria-pressed={preset===id} data-testid={'holomap-preset-'+id} onClick={()=>handlePreset(id)}><Icon size={14}/>{label}</button>)}
          </div>
          {webglError&&<div className="atlas3d-fallback"><p>{webglError}</p><button type="button" onClick={backTo2D}>Return to Map</button></div>}
        </div>
        <aside className="atlas3d-dock" data-testid="holomap-3d-dock">
          <button type="button" data-testid="holomap-3d-dock-toggle" aria-expanded={dockOpen} className="atlas3d-toggle" onClick={()=>setDockOpen(v=>!v)}>{dockOpen?<ChevronDown size={16}/>:<ChevronUp size={16}/>} {dockOpen?'Hide controls':'Show controls'} · {selectedPlanet?.name}</button>
          {dockOpen&&<div className="atlas3d-controls">
            <div className="atlas3d-search">
              <label><Search size={15}/> <input placeholder="Search world, sector or faction" aria-label="Search 3D galaxy" data-testid="atlas3d-search" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&results[0]){select(results[0].planet.id,true);setQuery('');}}}/></label>
              <select aria-label="Locate a world in 3D" data-testid="atlas3d-world-select" value={results.some(e=>e.planet.id===selectedId)?selectedId:''} onChange={e=>{if(e.target.value)select(e.target.value,true);}}>
                <option value="">Select a world ({results.length})</option>{results.map(e=><option key={e.planet.id} value={e.planet.id}>{e.planet.name} · {e.planet.gridCoord} · {e.planet.region}</option>)}
              </select>
              {results.length===0&&<p className="atlas3d-note">No worlds match the active search and filter.</p>}
              {query.trim()&&results.length>0&&<div className="atlas3d-results">{results.slice(0,5).map(e=><button key={e.planet.id} type="button" data-testid={'atlas3d-result-'+e.planet.id} onClick={()=>{select(e.planet.id,true);setQuery('');}}>{e.planet.name} <small>{e.planet.gridCoord}</small></button>)}</div>}
            </div>
            <div className="atlas3d-row">
              <select aria-label="Map filter" data-testid="atlas3d-filter" value={filter} onChange={e=>{const next=e.target.value as GalaxyMapFilter;onFilterChange(next);const match=entries.find(e=>e.planet.id===selectedId&&matchesGalaxyMapFilter(e,next,flipped,siegeSet))??entries.find(e=>matchesGalaxyMapFilter(e,next,flipped,siegeSet));if(match)select(match.planet.id);}}>
                {filterOptions.map(([id,label])=><option key={id} value={id}>{label}</option>)}
              </select>
              <select aria-label="Map colour mode" data-testid="atlas3d-mode" value={colorMode} onChange={e=>setColorMode(e.target.value as GalaxyMapColorMode)}><option value="faction">Faction control</option><option value="reachability">Travel reach</option><option value="market">Market demand</option></select>
            </div>
            <details className="atlas3d-details"><summary>Map layers & graphics</summary><div className="atlas3d-layers">{(Object.keys(layers) as AtlasLayer[]).map(id=><button type="button" key={id} data-testid={'atlas3d-layer-'+id} aria-pressed={layers[id]} onClick={()=>setLayers(old=>({...old,[id]:!old[id]}))}>{layerNames[id]}</button>)}</div><div className="atlas3d-row">{(['low','high'] as const).map(mode=><button type="button" key={mode} data-testid={'holomap-dock-quality-'+mode} aria-pressed={quality===mode} onClick={()=>handleQualityChange(mode)}>{mode==='low'?'Battery saver':'High quality'}</button>)}</div><p className="atlas3d-note">Positions use the existing galactic grid; vertical separation is illustrative, not measured distances.</p></details>
            <button type="button" onClick={()=>document.querySelector('[data-testid="atlas3d-world-detail"]')?.scrollIntoView({block:'nearest'})}>Inspect {selectedPlanet?.name} · {selectedPlanet?.canJumpNow?`${selectedPlanet.fare} cr / ${selectedPlanet.actionCost??0} AP`:selectedPlanet?.isCurrent?'Current location':'Travel locked'}</button>
            <details className="atlas3d-details"><summary>Legend · {filteredEntries.length} visible worlds</summary>
              <div className="atlas3d-legend">{(colorMode==='market'?[['#4EBA87','Booming'],['#38BDF8','High demand'],['#E0A43E','Steady'],['#E07A3E','Strained'],['#D65A5A','Depressed']]:colorMode==='reachability'?(['home_base','ship_direct','commercial','insufficient_credits','locked_ship'] as const).map(status=>{const c=getReachabilityColors(status);return [c.dotFill,c.statusText];}):Array.from(new Map(entries.map(e=>[e.controllerId,[factions.get(e.controllerId)??'#94A3B8',e.controllerName]])).values())).map(([color,label])=><span key={label}><i style={{background:color}}/>{label}</span>)}
              <span><i style={{background:'#F6C453'}}/>Current world</span><span><i style={{background:'#5EEAD4'}}/>Property</span><span><i style={{background:'#67E8F9'}}/>Force nexus</span><span><i style={{background:'#F87171'}}/>Siege / warfront</span><span><i style={{background:'#FBBF24'}}/>Contested</span></div>
            </details>
            {selectedPlanet&&selectedEntry&&<section className="atlas3d-world" data-testid="atlas3d-world-detail">
              <h3>{selectedPlanet.name} <small>[{selectedEntry.planet.gridCoord}]</small></h3>
              <p>{selectedPlanet.region} · {selectedPlanet.controllerName}{snapshot.enclaveNameByPlanetId.has(selectedId)?' · '+snapshot.enclaveNameByPlanetId.get(selectedId):''}</p>
              <p>{selectedPlanet.isCurrent?'Current location · ':selectedPlanet.isHome?'Owned property · ':''}{flipped[selectedId]?'Annexed · ':''}{selectedPlanet.isForceNexus?'Force nexus · ':''}{selectedPlanet.isUnderSiege?'Orbital siege · ':''}{snapshot.frontLinePlanetIds.has(selectedId)?'Front line · ':''}{getReachabilityColors(selectedPlanet.status).statusText}</p>
              {selectedMarket&&<p style={{color:selectedMarket.colorHex}}>Market {selectedMarket.tierLabel} ({formatMarketMultiplierPct(selectedMarket.overallMultiplier)}) · {selectedMarket.bestVenueLabel}</p>}
              <p>Living {selectedEntry.planet.cost_of_living.toLocaleString()} cr/yr · Crime {selectedEntry.planet.crime_rate}%</p>
              {selectedSiege&&<p className="text-red-300">Siege: {catalog.factions.find(f=>f.id===selectedSiege.attackerFactionId)?.shortName??selectedSiege.attackerFactionId} ({selectedSiege.warfrontProgress}%) vs {catalog.factions.find(f=>f.id===selectedSiege.defenderFactionId)?.shortName??selectedSiege.defenderFactionId}{selectedSiege.blockadeActive?' · Trade blockade':''}</p>}
              {onTravelPlanet&&!selectedPlanet.isCurrent&&<button type="button" data-testid="holomap-3d-travel-btn" disabled={!selectedPlanet.canJumpNow} className="atlas3d-primary" onClick={()=>{onTravelPlanet(selectedId);onClose();}}>{selectedPlanet.canJumpNow?`Travel (${selectedPlanet.fare} cr · ${selectedPlanet.actionCost??0} AP)`:selectedPlanet.lockReason??'Travel unavailable'}</button>}
              <button type="button" aria-expanded={details} onClick={()=>setDetails(v=>!v)}>{details?'Hide world intelligence':'World intelligence & archive'}</button>
              {details&&<div className="atlas3d-lore"><WorldWindow key={selectedId} planet={selectedEntry.planet} catalog={catalog}/><p>Facilities: {selectedEntry.planet.available_services.map(formatPlanetServiceLabel).join(' · ')}</p>{selectedMarket&&<p>Market drivers: {selectedMarket.drivers.join(' · ')}</p>}{getLoreForPlanet(selectedId,catalog).map(l=><article key={l.id}><strong>{l.title}</strong><p>{l.body}</p></article>)}
                {onLaunchPlanetaryConquest&&state.age>=ADULT_AGE&&selectedPlanet.controllerId!==state.factionId&&<button type="button" onClick={()=>{onClose();onLaunchPlanetaryConquest(selectedId);}}>Launch Planetary Conquest</button>}</div>}
            </section>}
            <details data-testid="atlas3d-route-intel" className="atlas3d-details"><summary>Hyperlane & front-line intelligence</summary>
              <select aria-label="Named hyperlane" data-testid="atlas3d-hyperlane" value={route} onChange={e=>{setRoute(e.target.value);const lane=GALACTIC_CARTOGRAPHY.namedHyperlanes.find(l=>l.id===e.target.value);const id=lane?.planets.find(id=>visibleIds.has(id));if(id)select(id,true);}}><option value="">Choose a hyperlane</option>{GALACTIC_CARTOGRAPHY.namedHyperlanes.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select>
              {selectedLane&&<p style={{color:selectedLane.color}}>{selectedLane.planets.map(id=>entries.find(e=>e.planet.id===id)?.planet.name??id).join(' → ')}</p>}
              {selectedLane&&onLaunchHyperlaneConvoy&&checkHyperlaneConvoyAccess(state).allowed&&<button type="button" onClick={()=>{onClose();onLaunchHyperlaneConvoy(route);}}>Launch trade convoy</button>}
              <select aria-label="Contested front line" data-testid="atlas3d-frontline" value={front} onChange={e=>{setFront(e.target.value);const f=snapshot.frontLines.find(f=>f.id===e.target.value);if(f&&visibleIds.has(f.planetAId))select(f.planetAId,true);}}><option value="">Front lines ({snapshot.frontLines.length})</option>{snapshot.frontLines.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select>
              {selectedFront&&onLaunchFrontLineOp&&checkFrontLineOpAccess(state).allowed&&<div className="atlas3d-row">{([['blockade_run','Run blockade'],['proxy_coup','Proxy coup'],['combat_clash','Engage forces']] as const).filter(([id])=>id!=='proxy_coup'||checkProxyEspionageAccess(state).allowed).map(([id,label])=><button key={id} type="button" onClick={()=>{onClose();onLaunchFrontLineOp(id,selectedFront.planetAId);}}>{label}</button>)}</div>}
            </details>
          </div>}
        </aside>
      </div>
    </div>
  );
  return typeof document!=='undefined'?createPortal(modalUi,document.body):modalUi;
};
export default GalaxyHolomap3DModal;
