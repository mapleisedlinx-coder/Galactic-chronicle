import * as THREE from 'three';
import { GALACTIC_CARTOGRAPHY } from '../../engine/galaxyTerritories';
import type { GraphicsHolomap3dQuality } from '../../engine/graphicsPreferences';
import type { ProjectedPlanet3D } from '../../engine/holomap3dUtils';

function createCanvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void,
  maxAnisotropy = 4,
  srgb = true
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.needsUpdate = true;
  return texture;
}

export function createHolotableGridTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  return createCanvasTexture(
    1024,
    (ctx, s) => {
      const c = s / 2;
      ctx.fillStyle = '#07111C';
      ctx.fillRect(0, 0, s, s);

      const radial = ctx.createRadialGradient(c, c, s * 0.02, c, c, s * 0.49);
      radial.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
      radial.addColorStop(0.32, 'rgba(20, 74, 118, 0.16)');
      radial.addColorStop(0.75, 'rgba(10, 26, 46, 0.1)');
      radial.addColorStop(1, 'rgba(5, 10, 18, 0.0)');
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, s, s);

      const rings = [0.09, 0.17, 0.25, 0.33, 0.41, 0.47];
      rings.forEach((r, idx) => {
        ctx.beginPath();
        ctx.arc(c, c, s * r, 0, Math.PI * 2);
        ctx.strokeStyle =
          idx === 1 || idx === 4 ? 'rgba(224, 164, 62, 0.32)' : 'rgba(94, 194, 242, 0.28)';
        ctx.lineWidth = idx === 4 ? 2.5 : 1.5;
        if (idx === 5) ctx.setLineDash([8, 10]);
        else ctx.setLineDash([]);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * s * 0.06, c + Math.sin(a) * s * 0.06);
        ctx.lineTo(c + Math.cos(a) * s * 0.48, c + Math.sin(a) * s * 0.48);
        ctx.strokeStyle = i % 3 === 0 ? 'rgba(94, 194, 242, 0.26)' : 'rgba(94, 194, 242, 0.12)';
        ctx.lineWidth = i % 3 === 0 ? 1.8 : 1;
        ctx.stroke();
      }

      for (let i = 0; i < 72; i += 1) {
        const a = (i / 72) * Math.PI * 2;
        const inner = i % 6 === 0 ? s * 0.452 : s * 0.464;
        const outer = s * 0.478;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * inner, c + Math.sin(a) * inner);
        ctx.lineTo(c + Math.cos(a) * outer, c + Math.sin(a) * outer);
        ctx.strokeStyle = i % 6 === 0 ? 'rgba(240, 188, 92, 0.65)' : 'rgba(148, 197, 248, 0.35)';
        ctx.lineWidth = i % 6 === 0 ? 2 : 1;
        ctx.stroke();
      }

      for (let arm = 0; arm < 2; arm += 1) {
        const offset = arm * Math.PI;
        ctx.beginPath();
        for (let t = 0; t <= 90; t += 1) {
          const u = t / 90;
          const r = s * (0.08 + u * 0.34);
          const theta = offset + u * Math.PI * 1.45;
          const px = c + Math.cos(theta) * r;
          const py = c + Math.sin(theta) * r;
          if (t === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = 'rgba(120, 200, 255, 0.09)';
        ctx.lineWidth = s * 0.055;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    },
    maxAnisotropy,
    true
  );
}

export function createContactShadowTexture(maxAnisotropy = 2): THREE.CanvasTexture {
  return createCanvasTexture(
    256,
    (ctx, s) => {
      const c = s / 2;
      const g = ctx.createRadialGradient(c, c, s * 0.08, c, c, s * 0.49);
      g.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
      g.addColorStop(0.55, 'rgba(0, 0, 0, 0.42)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    },
    maxAnisotropy,
    true
  );
}

export function createBrushedMetalTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  return createCanvasTexture(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#202833';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        const shade = 28 + Math.floor((Math.sin(y * 0.47) * 0.5 + 0.5) * 14);
        ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 14})`;
        ctx.fillRect(0, y, s, 1);
      }
      ctx.strokeStyle = 'rgba(10, 14, 20, 0.45)';
      ctx.lineWidth = 2;
      for (let x = 0; x < s; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, s);
        ctx.stroke();
      }
    },
    maxAnisotropy,
    true
  );
}

export function createStarSpriteTexture(): THREE.CanvasTexture {
  return createCanvasTexture(
    64,
    (ctx, s) => {
      const c = s / 2;
      const g = ctx.createRadialGradient(c, c, 0, c, c, c);
      g.addColorStop(0, 'rgba(255, 255, 255, 1)');
      g.addColorStop(0.28, 'rgba(210, 234, 255, 0.72)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    },
    1,
    true
  );
}

/**
 * Grounded composite holoprojector war table centered on XZ with bottom at y = 0.
 * Returns the optional projection cone so the viewer can toggle it off on low/software GL.
 */
export function buildHolotableBaseGroup(
  maxAnisotropy = 4,
  enableProjectionCone = true
): { group: THREE.Group; projectionCone: THREE.Mesh } {
  const group = new THREE.Group();
  group.name = 'holotable_base';

  const metalTex = createBrushedMetalTexture(maxAnisotropy);
  metalTex.wrapS = THREE.RepeatWrapping;
  metalTex.wrapT = THREE.RepeatWrapping;
  metalTex.repeat.set(3, 1);

  const gridTex = createHolotableGridTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture(maxAnisotropy);

  const hullMat = new THREE.MeshStandardMaterial({
    color: '#1C2430',
    map: metalTex,
    roughness: 0.48,
    metalness: 0.78,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: '#0D131B',
    roughness: 0.76,
    metalness: 0.32,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#C9963B',
    roughness: 0.34,
    metalness: 0.88,
  });
  const gridMat = new THREE.MeshStandardMaterial({
    map: gridTex,
    emissive: '#38BDF8',
    emissiveMap: gridTex,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.2,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const shadowGeo = new THREE.PlaneGeometry(31, 31);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.005;
  group.add(shadowMesh);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 13.0, 0.42, 8), darkRecessMat);
  plinth.position.y = 0.21;
  plinth.receiveShadow = true;
  group.add(plinth);

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(11.3, 11.9, 0.26, 48), hullMat);
  deck.position.y = 0.55;
  deck.receiveShadow = true;
  deck.castShadow = true;
  group.add(deck);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(11.05, 0.14, 12, 64), brassMat);
  bezel.rotation.x = Math.PI / 2;
  bezel.position.y = 0.69;
  group.add(bezel);

  const dial = new THREE.Mesh(new THREE.CircleGeometry(10.95, 64), gridMat);
  dial.rotation.x = -Math.PI / 2;
  dial.position.y = 0.705;
  dial.receiveShadow = true;
  group.add(dial);

  for (let i = 0; i < 4; i += 1) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.5, 2.2), hullMat);
    strut.position.set(Math.cos(angle) * 11.8, 0.36, Math.sin(angle) * 11.8);
    strut.rotation.y = -angle + Math.PI / 2;
    strut.castShadow = true;
    strut.receiveShadow = true;
    group.add(strut);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.4), brassMat);
    cap.position.set(Math.cos(angle) * 11.35, 0.66, Math.sin(angle) * 11.35);
    cap.rotation.y = -angle + Math.PI / 2;
    group.add(cap);
  }

  const lensHousing = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 0.22, 24), darkRecessMat);
  lensHousing.position.y = 0.79;
  group.add(lensHousing);

  const lensCoreMat = new THREE.MeshStandardMaterial({
    color: '#67E8F9',
    emissive: '#38BDF8',
    emissiveIntensity: 1.5,
    roughness: 0.12,
    metalness: 0.1,
  });
  const lensDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.88, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    lensCoreMat
  );
  lensDome.position.y = 0.86;
  group.add(lensDome);

  // Subtle single-sided holo cone toggled off on low/software GL to prevent fill-rate overdraw
  const coneGeo = new THREE.CylinderGeometry(9.2, 0.9, 1.15, 24, 1, true);
  const coneMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0.05,
    side: THREE.FrontSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const projectionCone = new THREE.Mesh(coneGeo, coneMat);
  projectionCone.position.y = 1.42;
  projectionCone.visible = enableProjectionCone;
  group.add(projectionCone);

  return { group, projectionCone };
}

/**
 * Composite procedural player starship reflecting hull class:
 * starfighter (swept X-foil), freighter (twin-mandible saucer), or capital (wedge cruiser).
 */
export function buildPlayerStarshipGroup(
  hullKind: 'starfighter' | 'freighter' | 'capital'
): THREE.Group {
  const ship = new THREE.Group();
  ship.name = `player_ship_${hullKind}`;

  const hullMat = new THREE.MeshStandardMaterial({
    color: hullKind === 'capital' ? '#9BA7B4' : hullKind === 'freighter' ? '#C7CBD0' : '#DCE2E8',
    roughness: 0.42,
    metalness: 0.62,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: '#2A3442',
    roughness: 0.6,
    metalness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: hullKind === 'capital' ? '#E0A43E' : hullKind === 'freighter' ? '#D97742' : '#E05A47',
    roughness: 0.36,
    metalness: 0.45,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#112233',
    emissive: '#38BDF8',
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.9,
  });
  const engineGlowMat = new THREE.MeshBasicMaterial({
    color: hullKind === 'capital' ? '#7DD3FC' : '#FBBF24',
  });

  if (hullKind === 'starfighter') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.62), hullMat);
    ship.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.32, 4), hullMat);
    nose.rotation.x = Math.PI / 2;
    nose.rotation.z = Math.PI / 4;
    nose.position.set(0, 0, 0.46);
    ship.add(nose);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.22), canopyMat);
    canopy.position.set(0, 0.08, 0.06);
    ship.add(canopy);
    const angles = [0.34, -0.34, Math.PI - 0.34, -Math.PI + 0.34];
    angles.forEach((ang) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.028, 0.22), hullMat);
      const sx = Math.cos(ang);
      const sy = Math.sin(ang);
      wing.position.set(sx * 0.24, sy * 0.24, -0.1);
      wing.rotation.z = ang;
      ship.add(wing);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.05), accentMat);
      stripe.position.set(sx * 0.28, sy * 0.28, -0.06);
      stripe.rotation.z = ang;
      ship.add(stripe);

      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8), darkMetalMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(sx * 0.43, sy * 0.43, 0.02);
      ship.add(tip);

      const glow = new THREE.Mesh(new THREE.CircleGeometry(0.036, 12), engineGlowMat);
      glow.rotation.y = Math.PI;
      glow.position.set(sx * 0.13, sy * 0.12, -0.32);
      ship.add(glow);
    });
  } else if (hullKind === 'freighter') {
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.4, 0.1, 20), hullMat);
    ship.add(saucer);
    const hullCap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.05, 16), darkMetalMat);
    hullCap.position.y = 0.065;
    ship.add(hullCap);
    [-0.17, 0.17].forEach((mx) => {
      const mand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.42), hullMat);
      mand.position.set(mx, 0, 0.42);
      ship.add(mand);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.12), accentMat);
      trim.position.set(mx, 0, 0.56);
      ship.add(trim);
    });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.36, 10), hullMat);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(0.32, 0.02, 0.08);
    ship.add(tube);
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), canopyMat);
    cockpit.position.set(0.49, 0.02, 0.16);
    ship.add(cockpit);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.02, 0.04, 12), accentMat);
    dish.position.set(-0.16, 0.11, 0.08);
    dish.rotation.x = 0.35;
    ship.add(dish);
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.03), engineGlowMat);
    vent.position.set(0, 0, -0.39);
    ship.add(vent);
  } else {
    const lowerHull = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.05, 4), hullMat);
    lowerHull.scale.set(1.25, 1, 0.32);
    lowerHull.rotation.x = Math.PI / 2;
    lowerHull.rotation.z = Math.PI / 4;
    ship.add(lowerHull);
    const upperSpine = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.62), darkMetalMat);
    upperSpine.position.set(0, 0.06, -0.14);
    ship.add(upperSpine);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), hullMat);
    neck.position.set(0, 0.15, -0.26);
    ship.add(neck);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.12), hullMat);
    bridge.position.set(0, 0.24, -0.28);
    ship.add(bridge);
    const bridgeWindow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.02), canopyMat);
    bridgeWindow.position.set(0, 0.245, -0.215);
    ship.add(bridgeWindow);
    [-0.1, 0.1].forEach((dx) => {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), accentMat);
      dome.position.set(dx, 0.295, -0.28);
      ship.add(dome);
    });
    [-0.14, 0, 0.14].forEach((ex) => {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.06, 12), darkMetalMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(ex, 0.01, -0.49);
      ship.add(nozzle);
      const glow = new THREE.Mesh(new THREE.CircleGeometry(0.036, 12), engineGlowMat);
      glow.rotation.y = Math.PI;
      glow.position.set(ex, 0.01, -0.525);
      ship.add(glow);
    });
  }

  return ship;
}

/**
 * Curved 3D arcs connecting real named hyperlanes from galactic_territories.json.
 */
export function buildHyperlanesGroup(projectedById: Map<string, ProjectedPlanet3D>): THREE.Group {
  const group = new THREE.Group();
  group.name = 'hyperlanes';

  for (const lane of GALACTIC_CARTOGRAPHY.namedHyperlanes) {
    const mat = new THREE.LineBasicMaterial({
      color: lane.color || '#5EC2F2',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    for (let i = 0; i < lane.planets.length - 1; i += 1) {
      const a = projectedById.get(lane.planets[i]);
      const b = projectedById.get(lane.planets[i + 1]);
      if (!a || !b) continue;
      const start = new THREE.Vector3(a.x, a.y, a.z);
      const end = new THREE.Vector3(b.x, b.y, b.z);
      const dist = start.distanceTo(end);
      const mid = start.clone().lerp(end, 0.5);
      mid.y += Math.min(1.15, dist * 0.14);

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const pts = curve.getPoints(12);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(geo, mat);
      group.add(line);
    }
  }

  return group;
}

export const STARFIELD_HIGH_COUNT = 1400;
export const STARFIELD_LOW_COUNT = 450;

export function buildStarfieldPoints(quality: GraphicsHolomap3dQuality): THREE.Points {
  const count = STARFIELD_HIGH_COUNT;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const palette = [
    new THREE.Color('#DCEBFF'),
    new THREE.Color('#FFF4DE'),
    new THREE.Color('#9EC5FE'),
    new THREE.Color('#FDE6B8'),
  ];

  for (let i = 0; i < count; i += 1) {
    const u = Math.sin(i * 12.9898) * 43758.5453;
    const v = Math.sin(i * 78.233) * 24634.6345;
    const w = Math.sin(i * 39.425) * 19283.1234;
    const fu = u - Math.floor(u);
    const fv = v - Math.floor(v);
    const fw = w - Math.floor(w);

    const theta = fu * Math.PI * 2;
    const phi = Math.acos(2 * fv - 1);
    const r = 46 + fw * 42;
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi) * 0.8 + 8;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const c = palette[i % palette.length];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setDrawRange(0, quality === 'high' ? STARFIELD_HIGH_COUNT : STARFIELD_LOW_COUNT);

  const sprite = createStarSpriteTexture();
  const mat = new THREE.PointsMaterial({
    size: quality === 'high' ? 0.52 : 0.62,
    map: sprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'starfield';
  return points;
}

export function disposeObject3D(root: THREE.Object3D): void {
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  const seenTex = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const anyObj = obj as THREE.Mesh & THREE.Line & THREE.Points;
    if (anyObj.geometry && !seenGeos.has(anyObj.geometry)) {
      seenGeos.add(anyObj.geometry);
      anyObj.geometry.dispose();
    }
    const mat = anyObj.material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      if (seenMats.has(m)) continue;
      seenMats.add(m);
      const texMat = m as THREE.MeshStandardMaterial;
      [texMat.map, texMat.roughnessMap, texMat.bumpMap, texMat.emissiveMap, texMat.alphaMap].forEach(
        (tex) => {
          if (tex && !seenTex.has(tex)) {
            seenTex.add(tex);
            tex.dispose();
          }
        }
      );
      m.dispose();
    }
  });
}
