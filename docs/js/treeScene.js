import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  createSoftGlowTexture,
  createSnowflakeTexture,
  createGroundShadowTexture,
} from './textures.js';
import {
  createOrnamentFactory,
  MAX_ORNAMENTS,
  ORNAMENT_TYPES,
  CUSTOM_ORNAMENT_META,
} from './ornaments.js';

export const LIGHT_MODES = [
  { id: 'chase', label: '流光' },
  { id: 'twinkle', label: '閃爍' },
  { id: 'glow', label: '柔亮' },
];

export const LIGHT_LEVELS = [
  { id: 'normal', label: '標準', factor: 1.0, active: true },
  { id: 'bright', label: '璀璨', factor: 1.65, active: true },
  { id: 'dim', label: '微光', factor: 0.34, active: false },
];

export const PALETTE_DEFS = {
  classic: {
    id: 'classic',
    label: '經典聖誕',
    foliage: [0x0b5d2b, 0x137333, 0x1e8e3e, 0x34a853, 0x4fc06e, 0x76d691],
    tipFrost: 0xeaf5ff,
    bulbs: [0x4285f4, 0xea4335, 0xfbbc05, 0x34a853],
    baubles: [0x4285f4, 0xea4335, 0xfbbc05, 0x34a853, 0xffffff],
    gifts: [
      [0x4285f4, 0xffffff],
      [0xea4335, 0xfbbc05],
      [0xfbbc05, 0xea4335],
      [0x34a853, 0xffffff],
      [0xffffff, 0x4285f4],
      [0xea4335, 0xffffff],
      [0x4285f4, 0xfbbc05],
    ],
    starColor: 0xffd54f,
    starEmissive: 0xfbbc05,
    starHalo: 0xffe082,
    coreColor: 0x0f572c,
    wireColor: 0xe6d6a8,
    snowMound: 0xf4f9ff,
    baseRing: 0xd0e4ff,
    snowParticle: 0xffffff,
    hemiSky: 0xffffff,
    hemiGround: 0xbfd8f8,
    hemiIntensity: 1.35,
    keyColor: 0xfffaf0,
    keyIntensity: 1.25,
    exposure: 1.08,
  },
  champagne: {
    id: 'champagne',
    label: '香檳星光',
    foliage: [0x2a4538, 0x3a5f4c, 0x547862, 0x8d8864, 0xd4b678, 0xf5dfb0],
    tipFrost: 0xfff4d6,
    bulbs: [0xf7e3b5, 0xe6b85c, 0xe89b65, 0xfff8e7],
    baubles: [0xe6b85c, 0xf5dfb0, 0xd49a52, 0xfff8eb, 0xc7a36b],
    gifts: [
      [0xd4a44e, 0xfff7e6],
      [0xf7ebd2, 0xb88435],
      [0xc7894a, 0xfff3db],
      [0x4c6b58, 0xf5dfb0],
      [0xfff9ee, 0xd4a44e],
      [0xb57b3c, 0xfff6e3],
      [0xe6c88a, 0x7d582b],
    ],
    starColor: 0xfff1c4,
    starEmissive: 0xf0be54,
    starHalo: 0xffe5a8,
    coreColor: 0x243b2f,
    wireColor: 0xf2d28b,
    snowMound: 0xfaf3e6,
    baseRing: 0xe6cfa2,
    snowParticle: 0xfff3d4,
    hemiSky: 0xfffaf0,
    hemiGround: 0xdfd0b4,
    hemiIntensity: 1.32,
    keyColor: 0xffe8bf,
    keyIntensity: 1.35,
    exposure: 1.1,
  },
  aurora: {
    id: 'aurora',
    label: '極光雪夜',
    foliage: [0x09344d, 0x0e5e70, 0x189e9c, 0x2ce0b8, 0x5ce1e6, 0xa892ff],
    tipFrost: 0xdff6ff,
    bulbs: [0x42e8f5, 0x9b8cff, 0x34f5b5, 0x6cb8ff],
    baubles: [0x42e8f5, 0x9b8cff, 0x34f5b5, 0xc9e8ff, 0x6cb8ff],
    gifts: [
      [0x194f7a, 0x5ce1e6],
      [0x4c408e, 0xd4ccff],
      [0x147068, 0x9efff0],
      [0x243e66, 0x9ed4ff],
      [0xc7e6ff, 0x3b78b8],
      [0x5d4ca3, 0x8ef0ff],
      [0x1d687d, 0xe8f9ff],
    ],
    starColor: 0xe6f8ff,
    starEmissive: 0x64dcff,
    starHalo: 0x8fe8ff,
    coreColor: 0x082a42,
    wireColor: 0x8cd9f2,
    snowMound: 0xbfd8f0,
    baseRing: 0x52c7d9,
    snowParticle: 0xdcf4ff,
    hemiSky: 0x98d8ff,
    hemiGround: 0x102845,
    hemiIntensity: 1.1,
    keyColor: 0xd9f2ff,
    keyIntensity: 1.15,
    exposure: 1.12,
  },
};

const PALETTE_KEYS = ['classic', 'champagne', 'aurora'];

/**
 * Porter-Duff source-over alpha blending for transparent objects on an `alpha: true`
 * WebGL canvas. Standard Three.js NormalBlending shrinks opaque framebuffer alpha
 * (creating dark/semi-transparent silhouettes behind overlapping sprites/particles);
 * setting blendSrcAlpha = OneFactor guarantees alpha over opaque meshes stays 1.0.
 */
function applySourceOverAlphaBlending(material) {
  material.blending = THREE.CustomBlending;
  material.blendEquation = THREE.AddEquation;
  material.blendSrc = THREE.SrcAlphaFactor;
  material.blendDst = THREE.OneMinusSrcAlphaFactor;
  material.blendEquationAlpha = THREE.AddEquation;
  material.blendSrcAlpha = THREE.OneFactor;
  material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  return material;
}

/**
 * Computes the scalloped conical radius of the Christmas tree at height t in [0, 1].
 */
function getTreeRadius(t, angle, tiers = 6) {
  const baseRadius = 2.02 * Math.pow(1 - t, 0.92) + 0.04;
  const tierPhase = (t * tiers) % 1;
  const tierFlare = 0.76 + 0.34 * Math.pow(1 - tierPhase, 0.72);
  const boughCount = Math.max(5, Math.round(11 - t * 6));
  const scallop = 1 + 0.085 * Math.sin(angle * boughCount + t * 14);
  return baseRadius * tierFlare * scallop;
}

function buildPaletteColorArray(foliageCount, radialBiases, heights, frostFlags, hexPalette, frostHex) {
  const arr = new Float32Array(foliageCount * 3);
  const pal = hexPalette.map((h) => new THREE.Color(h));
  const frost = new THREE.Color(frostHex);
  const temp = new THREE.Color();

  for (let i = 0; i < foliageCount; i += 1) {
    const mixVal = Math.min(
      0.999,
      Math.max(0, radialBiases[i] * 0.65 + heights[i] * 0.32 + ((frostFlags[i] - 0.5) * 0.22))
    );
    const idx = Math.floor(mixVal * (pal.length - 1));
    const frac = mixVal * (pal.length - 1) - idx;
    temp.copy(pal[idx]).lerp(pal[Math.min(pal.length - 1, idx + 1)], frac);
    if (radialBiases[i] > 0.94 && frostFlags[i] < 0.24) {
      temp.lerp(frost, 0.68);
    }
    arr[i * 3] = temp.r;
    arr[i * 3 + 1] = temp.g;
    arr[i * 3 + 2] = temp.b;
  }
  return arr;
}

export function createTreeScene(canvas, options = {}) {
  const isCompact =
    window.innerWidth < 768 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  const reducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motionScale = reducedMotion ? 0.25 : 1.0;

  const scene = new THREE.Scene();

  const initialWidth = canvas.clientWidth || 640;
  const initialHeight = canvas.clientHeight || 520;

  const camera = new THREE.PerspectiveCamera(42, initialWidth / initialHeight, 0.1, 60);
  const defaultCamPos = new THREE.Vector3(0, 2.55, 8.8);
  const defaultTarget = new THREE.Vector3(0, 2.25, 0);
  camera.position.copy(defaultCamPos);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isCompact,
    alpha: true,
    powerPreference: 'high-performance',
  });
  // Cap DPR at 1.5 to prevent HiDPI fragment overdraw frame drops
  const maxDpr = 1.5;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(initialWidth, initialHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = PALETTE_DEFS.classic.exposure;

  // Lighting
  const hemiLight = new THREE.HemisphereLight(
    PALETTE_DEFS.classic.hemiSky,
    PALETTE_DEFS.classic.hemiGround,
    PALETTE_DEFS.classic.hemiIntensity
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(
    PALETTE_DEFS.classic.keyColor,
    PALETTE_DEFS.classic.keyIntensity
  );
  keyLight.position.set(4.5, 7.5, 5.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xbce0ff, 0.72);
  rimLight.position.set(-5, 4, -4.5);
  scene.add(rimLight);

  const starPointLight = new THREE.PointLight(0xffd54f, 1.55, 6.5, 1.5);
  starPointLight.position.set(0, 4.9, 0);
  scene.add(starPointLight);

  // OrbitControls: smooth left/right drag + zoom
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(defaultTarget);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.minDistance = 6.2;
  controls.maxDistance = 13.4;
  controls.minPolarAngle = Math.PI * 0.25;
  controls.maxPolarAngle = Math.PI * 0.505;
  controls.rotateSpeed = 0.75;
  controls.zoomSpeed = 0.7;
  controls.autoRotate = !reducedMotion;
  controls.autoRotateSpeed = 0.65;

  const treeGroup = new THREE.Group();
  scene.add(treeGroup);

  // Disposables registry
  const disposableTextures = [];
  const trackTexture = (tex) => {
    disposableTextures.push(tex);
    return tex;
  };

  const glowTexture = trackTexture(
    createSoftGlowTexture({
      innerColor: 'rgba(255,255,255,1)',
      midColor: 'rgba(255,255,255,0.48)',
      outerColor: 'rgba(255,255,255,0)',
      size: 128,
    })
  );
  const starHaloTexture = trackTexture(
    createSoftGlowTexture({
      innerColor: 'rgba(255,248,200,0.95)',
      midColor: 'rgba(255,212,92,0.45)',
      outerColor: 'rgba(255,212,92,0)',
      size: 256,
    })
  );
  const snowTexture = trackTexture(createSnowflakeTexture(64));
  const shadowTexture = trackTexture(createGroundShadowTexture(256));

  // =====================================================
  // 1. Snow Mound, Ground Shadow & Trunk
  // =====================================================
  const shadowMat = applySourceOverAlphaBlending(
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    })
  );
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.6), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.02;
  shadowPlane.renderOrder = 0;
  treeGroup.add(shadowPlane);

  const snowGeo = new THREE.SphereGeometry(2.65, 36, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
  snowGeo.scale(1, 0.14, 1);
  const snowMat = new THREE.MeshStandardMaterial({
    color: PALETTE_DEFS.classic.snowMound,
    roughness: 0.9,
    metalness: 0.02,
  });
  const snowMound = new THREE.Mesh(snowGeo, snowMat);
  snowMound.position.y = -0.01;
  treeGroup.add(snowMound);

  const ringGeo = new THREE.TorusGeometry(2.58, 0.028, 12, 72);
  const ringMat = applySourceOverAlphaBlending(
    new THREE.MeshStandardMaterial({
      color: PALETTE_DEFS.classic.baseRing,
      roughness: 0.55,
      metalness: 0.15,
      transparent: true,
      opacity: 0.85,
    })
  );
  const baseRing = new THREE.Mesh(ringGeo, ringMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.02;
  baseRing.renderOrder = 0;
  treeGroup.add(baseRing);

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x7c5333,
    roughness: 0.88,
    metalness: 0.02,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.27, 0.95, 16), trunkMat);
  trunk.position.y = 0.55;
  treeGroup.add(trunk);

  // Soft, lit inner core with depthWrite: false & renderOrder: 0 so foliage ALWAYS draws over it
  const coreMat = applySourceOverAlphaBlending(
    new THREE.MeshStandardMaterial({
      color: PALETTE_DEFS.classic.coreColor,
      emissive: PALETTE_DEFS.classic.coreColor,
      emissiveIntensity: 0.42,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  const innerCore = new THREE.Mesh(new THREE.ConeGeometry(1.18, 3.45, 20, 1), coreMat);
  innerCore.position.y = 2.58;
  innerCore.renderOrder = 0;
  treeGroup.add(innerCore);

  // =====================================================
  // 2. Morphable Particle Tree + Swirling Galaxy
  // =====================================================
  const foliageCount = isCompact ? 2400 : 4600;
  const treePositions = new Float32Array(foliageCount * 3);
  const galaxyPositions = new Float32Array(foliageCount * 3);
  const sizes = new Float32Array(foliageCount);
  const phases = new Float32Array(foliageCount);
  const randoms = new Float32Array(foliageCount);

  const radialBiases = new Float32Array(foliageCount);
  const heights = new Float32Array(foliageCount);
  const frostFlags = new Float32Array(foliageCount);

  const treeBaseY = 0.85;
  const treeHeight = 3.92;
  const galaxyCenterY = 2.55;

  for (let i = 0; i < foliageCount; i += 1) {
    const u = Math.random();
    const t = 1 - Math.pow(u, 0.62);
    const angle = Math.random() * Math.PI * 2;
    const maxR = getTreeRadius(t, angle, 6);

    const radialBias =
      Math.random() < 0.72 ? 0.68 + Math.random() * 0.36 : 0.25 + Math.random() * 0.52;
    const r = maxR * radialBias;
    const droop = radialBias > 0.82 ? -0.09 * (radialBias - 0.82) * (1 - t) * 4 : 0;
    const y = treeBaseY + t * treeHeight + droop + (Math.random() - 0.5) * 0.08;

    treePositions[i * 3] = Math.cos(angle) * r;
    treePositions[i * 3 + 1] = y;
    treePositions[i * 3 + 2] = Math.sin(angle) * r;

    // Swirling 3-arm spiral galaxy coordinates + delicate outer halo stars
    const rand = Math.random();
    if (rand < 0.82) {
      const arm = i % 3;
      const dist = 0.45 + Math.pow(Math.random(), 0.72) * 3.85;
      const spinAngle = dist * 1.15 + (arm * Math.PI * 2) / 3 + (Math.random() - 0.5) * 0.68;
      const thickness = (Math.random() - 0.5) * (0.45 + dist * 0.24);
      // Tilt the galaxy slightly so it frames dramatically in 3D
      const gx = Math.cos(spinAngle) * dist;
      const gz = Math.sin(spinAngle) * dist;
      const tilt = 0.32;
      galaxyPositions[i * 3] = gx;
      galaxyPositions[i * 3 + 1] = galaxyCenterY + thickness + gz * Math.sin(tilt);
      galaxyPositions[i * 3 + 2] = gz * Math.cos(tilt);
    } else {
      // Soft spherical halo dust around the galaxy
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const rad = 2.0 + Math.random() * 2.5;
      galaxyPositions[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      galaxyPositions[i * 3 + 1] = galaxyCenterY + rad * Math.cos(phi) * 0.68;
      galaxyPositions[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
    }

    radialBiases[i] = radialBias;
    heights[i] = t;
    frostFlags[i] = Math.random();
    sizes[i] = (isCompact ? 9.4 : 8.2) + Math.random() * 8.2 + (1 - t) * 2.0;
    phases[i] = Math.random() * Math.PI * 2;
    randoms[i] = Math.random();
  }

  const colorsClassic = buildPaletteColorArray(
    foliageCount,
    radialBiases,
    heights,
    frostFlags,
    PALETTE_DEFS.classic.foliage,
    PALETTE_DEFS.classic.tipFrost
  );
  const colorsChampagne = buildPaletteColorArray(
    foliageCount,
    radialBiases,
    heights,
    frostFlags,
    PALETTE_DEFS.champagne.foliage,
    PALETTE_DEFS.champagne.tipFrost
  );
  const colorsAurora = buildPaletteColorArray(
    foliageCount,
    radialBiases,
    heights,
    frostFlags,
    PALETTE_DEFS.aurora.foliage,
    PALETTE_DEFS.aurora.tipFrost
  );

  const foliageGeo = new THREE.BufferGeometry();
  foliageGeo.setAttribute('position', new THREE.BufferAttribute(treePositions, 3));
  foliageGeo.setAttribute('aGalaxyPos', new THREE.BufferAttribute(galaxyPositions, 3));
  foliageGeo.setAttribute('aColorClassic', new THREE.BufferAttribute(colorsClassic, 3));
  foliageGeo.setAttribute('aColorChampagne', new THREE.BufferAttribute(colorsChampagne, 3));
  foliageGeo.setAttribute('aColorAurora', new THREE.BufferAttribute(colorsAurora, 3));
  foliageGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  foliageGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  foliageGeo.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));

  const foliageMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uWClassic: { value: 1 },
      uWChampagne: { value: 0 },
      uWAurora: { value: 0 },
      uMotionScale: { value: motionScale },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, maxDpr) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aGalaxyPos;
      attribute vec3 aColorClassic;
      attribute vec3 aColorChampagne;
      attribute vec3 aColorAurora;
      attribute float aSize;
      attribute float aPhase;
      attribute float aRandom;

      varying vec3 vColor;
      varying float vAlpha;

      uniform float uTime;
      uniform float uMorph;
      uniform float uWClassic;
      uniform float uWChampagne;
      uniform float uWAurora;
      uniform float uMotionScale;
      uniform float uPixelRatio;

      void main() {
        vColor =
          aColorClassic * uWClassic +
          aColorChampagne * uWChampagne +
          aColorAurora * uWAurora;

        // Slight per-particle stagger so expanding/gathering flows organically
        float stagger = aRandom * 0.24;
        float m = clamp((uMorph - stagger) / (1.0 - 0.24), 0.0, 1.0);
        float eased = m * m * (3.0 - 2.0 * m);

        vec3 pos = mix(position, aGalaxyPos, eased);

        // Swirling spiral drift during transition & gentle orbit in galaxy mode
        float swirl = sin(eased * 3.14159265) * 1.15 * uMotionScale;
        float orbit = eased * uTime * (0.14 + aRandom * 0.08) * uMotionScale;
        float rotAngle = swirl + orbit;
        float cs = cos(rotAngle);
        float sn = sin(rotAngle);
        vec2 xz = vec2(pos.x * cs - pos.z * sn, pos.x * sn + pos.z * cs);
        pos.x = xz.x;
        pos.z = xz.y;

        // Gentle breeze sway when in tree form
        float swayAmt = (1.0 - eased) * clamp((pos.y - 0.85) / 4.0, 0.0, 1.0) * uMotionScale;
        pos.x += sin(uTime * 0.9 + pos.y * 1.15 + aPhase * 0.25) * 0.018 * swayAmt;
        pos.z += cos(uTime * 0.75 + pos.y * 0.9 + aPhase * 0.2) * 0.014 * swayAmt;

        // Subtle shimmer
        float shimmer = sin(uTime * 1.9 + aPhase) * uMotionScale;
        float sizeScale = mix(1.0, 1.16, eased) * (1.0 + 0.14 * shimmer);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = min(38.0, aSize * sizeScale * uPixelRatio * (8.2 / max(1.5, -mvPosition.z)));
        gl_Position = projectionMatrix * mvPosition;
        vAlpha = mix(0.88, 0.94, eased) + 0.1 * shimmer;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float dist = length(uv);
        if (dist > 0.5) discard;

        float edge = smoothstep(0.5, 0.16, dist);
        float core = smoothstep(0.28, 0.0, dist) * 0.24;
        vec3 finalColor = clamp(vColor + vec3(core), 0.0, 1.0);
        gl_FragColor = vec4(finalColor, edge * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  applySourceOverAlphaBlending(foliageMat);

  const foliagePoints = new THREE.Points(foliageGeo, foliageMat);
  foliagePoints.renderOrder = 2;
  treeGroup.add(foliagePoints);

  // =====================================================
  // 3. Spiral Light String & Bulbs (Morphable + Recolorable)
  // =====================================================
  const spiralPoints = [];
  const spiralSteps = 140;
  const spiralTurns = 5.4;
  for (let i = 0; i <= spiralSteps; i += 1) {
    const t = i / spiralSteps;
    const clampedT = 0.03 + t * 0.92;
    const angle = t * Math.PI * 2 * spiralTurns;
    const r = getTreeRadius(clampedT, angle, 6) + 0.095;
    const y = treeBaseY + clampedT * treeHeight;
    spiralPoints.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }

  const spiralCurve = new THREE.CatmullRomCurve3(spiralPoints);
  const wireMat = applySourceOverAlphaBlending(
    new THREE.MeshStandardMaterial({
      color: PALETTE_DEFS.classic.wireColor,
      roughness: 0.45,
      metalness: 0.55,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    })
  );
  const spiralWire = new THREE.Mesh(
    new THREE.TubeGeometry(spiralCurve, isCompact ? 110 : 170, 0.016, 6, false),
    wireMat
  );
  spiralWire.renderOrder = 1;
  treeGroup.add(spiralWire);

  const bulbCount = isCompact ? 46 : 64;
  const bulbGeo = new THREE.SphereGeometry(0.068, 12, 10);
  const bulbs = [];

  // Single batched Points draw call for all bulb halos (64 sprites -> 1 draw call!)
  const haloPositions = new Float32Array(bulbCount * 3);
  const haloColors = new Float32Array(bulbCount * 3);
  const haloSizes = new Float32Array(bulbCount);
  const haloOpacities = new Float32Array(bulbCount);

  for (let i = 0; i < bulbCount; i += 1) {
    const u = (i + 0.5) / bulbCount;
    const treePos = spiralCurve.getPointAt(u);
    const hexColor = PALETTE_DEFS.classic.bulbs[i % 4];
    const colObj = new THREE.Color(hexColor);

    // Scattered galaxy lantern target for each bulb
    const gAngle = u * Math.PI * 6 + i * 0.45;
    const gDist = 1.2 + Math.pow((i % 16) / 15, 0.8) * 2.95;
    const gY = galaxyCenterY + Math.sin(gAngle * 2.0 + i) * 1.15;
    const galaxyPos = new THREE.Vector3(Math.cos(gAngle) * gDist, gY, Math.sin(gAngle) * gDist);

    const mat = new THREE.MeshStandardMaterial({
      color: hexColor,
      emissive: hexColor,
      emissiveIntensity: 1.0,
      roughness: 0.2,
      metalness: 0.08,
    });

    const bulbMesh = new THREE.Mesh(bulbGeo, mat);
    bulbMesh.position.copy(treePos);
    bulbMesh.renderOrder = 3;
    treeGroup.add(bulbMesh);

    haloPositions[i * 3] = treePos.x;
    haloPositions[i * 3 + 1] = treePos.y;
    haloPositions[i * 3 + 2] = treePos.z;
    haloColors[i * 3] = colObj.r;
    haloColors[i * 3 + 1] = colObj.g;
    haloColors[i * 3 + 2] = colObj.b;
    haloSizes[i] = 0.36;
    haloOpacities[i] = 0.65;

    bulbs.push({
      mesh: bulbMesh,
      material: mat,
      treePos,
      galaxyPos,
      targetColor: colObj,
      index: i,
      phase: (i / bulbCount) * Math.PI * 2,
    });
  }

  const bulbHalosGeo = new THREE.BufferGeometry();
  bulbHalosGeo.setAttribute('position', new THREE.BufferAttribute(haloPositions, 3));
  bulbHalosGeo.setAttribute('aColor', new THREE.BufferAttribute(haloColors, 3));
  bulbHalosGeo.setAttribute('aSize', new THREE.BufferAttribute(haloSizes, 1));
  bulbHalosGeo.setAttribute('aOpacity', new THREE.BufferAttribute(haloOpacities, 1));

  const bulbHalosMat = applySourceOverAlphaBlending(
    new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: glowTexture },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, maxDpr) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aOpacity;
        varying vec3 vColor;
        varying float vOpacity;
        uniform float uPixelRatio;

        void main() {
          vColor = aColor;
          vOpacity = aOpacity;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = min(96.0, aSize * uPixelRatio * (460.0 / max(1.5, -mvPosition.z)));
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        varying vec3 vColor;
        varying float vOpacity;

        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float alpha = tex.a * vOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(vColor * tex.rgb, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
    })
  );
  const bulbHalosPoints = new THREE.Points(bulbHalosGeo, bulbHalosMat);
  bulbHalosPoints.renderOrder = 4;
  treeGroup.add(bulbHalosPoints);

  // Glossy baubles nestled into the tree
  const baubleCount = isCompact ? 20 : 28;
  const baubleGeo = new THREE.SphereGeometry(0.115, 16, 14);
  const baubles = [];
  for (let i = 0; i < baubleCount; i += 1) {
    const t = 0.08 + (i / baubleCount) * 0.78;
    const angle = i * 2.39996;
    const r = getTreeRadius(t, angle, 6) * 0.94;
    const y = treeBaseY + t * treeHeight + 0.04;
    const color = PALETTE_DEFS.classic.baubles[i % 5];

    const mat = applySourceOverAlphaBlending(
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.18,
        metalness: 0.52,
        transparent: true,
        opacity: 1,
      })
    );
    const mesh = new THREE.Mesh(baubleGeo, mat);
    const baseScale = 0.85 + (1 - t) * 0.35;
    mesh.scale.setScalar(baseScale);
    mesh.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    mesh.renderOrder = 1;
    treeGroup.add(mesh);
    baubles.push({
      mesh,
      material: mat,
      baseScale,
      targetColor: new THREE.Color(color),
      index: i,
    });
  }

  // =====================================================
  // 4. Glowing Top Star + Halo + Orbiting Sparkles
  // =====================================================
  const starShape = new THREE.Shape();
  const outerR = 0.42;
  const innerR = 0.18;
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.032,
    bevelSegments: 2,
  });
  starGeo.center();

  const starMat = new THREE.MeshStandardMaterial({
    color: PALETTE_DEFS.classic.starColor,
    emissive: PALETTE_DEFS.classic.starEmissive,
    emissiveIntensity: 1.5,
    roughness: 0.24,
    metalness: 0.15,
  });
  const starTreeY = treeBaseY + treeHeight + 0.18;
  const starGroup = new THREE.Group();
  starGroup.position.y = starTreeY;
  const starMesh = new THREE.Mesh(starGeo, starMat);
  starMesh.renderOrder = 3;
  starGroup.add(starMesh);

  const starHaloInnerMat = applySourceOverAlphaBlending(
    new THREE.SpriteMaterial({
      map: starHaloTexture,
      color: PALETTE_DEFS.classic.starHalo,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
  );
  const starHaloInner = new THREE.Sprite(starHaloInnerMat);
  starHaloInner.scale.set(1.55, 1.55, 1);
  starHaloInner.renderOrder = 4;
  starGroup.add(starHaloInner);

  const starHaloOuterMat = applySourceOverAlphaBlending(
    new THREE.SpriteMaterial({
      map: glowTexture,
      color: PALETTE_DEFS.classic.starHalo,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    })
  );
  const starHaloOuter = new THREE.Sprite(starHaloOuterMat);
  starHaloOuter.scale.set(2.4, 2.4, 1);
  starHaloOuter.renderOrder = 4;
  starGroup.add(starHaloOuter);

  const sparkleGroup = new THREE.Group();
  const sparkleGeo = new THREE.OctahedronGeometry(0.036, 0);
  const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0 });
  const sparkleItems = [];
  for (let i = 0; i < 6; i += 1) {
    const sp = new THREE.Mesh(sparkleGeo, sparkleMat);
    const angle = (i / 6) * Math.PI * 2;
    const rad = 0.56 + (i % 2) * 0.16;
    const yOff = ((i % 3) - 1) * 0.18;
    sp.position.set(Math.cos(angle) * rad, yOff, Math.sin(angle) * rad);
    sparkleGroup.add(sp);
    sparkleItems.push({ mesh: sp, angle, rad, yOff, speed: 0.7 + (i % 3) * 0.25 });
  }
  starGroup.add(sparkleGroup);
  treeGroup.add(starGroup);

  // =====================================================
  // 5. Gifts Under the Tree
  // =====================================================
  const gifts = [];
  const createGiftBox = ({ w, h, d, boxColor, ribbonColor, x, z, rotY }) => {
    const gift = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({
      color: boxColor,
      roughness: 0.45,
      metalness: 0.08,
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: ribbonColor,
      roughness: 0.3,
      metalness: 0.28,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
    body.position.y = h / 2;
    gift.add(body);

    const lidH = Math.min(0.11, h * 0.26);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, lidH, d + 0.04), bodyMat);
    lid.position.y = h - lidH * 0.42;
    gift.add(lid);

    const ribW = Math.min(0.095, Math.min(w, d) * 0.22);
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.052, h + 0.025, ribW), ribMat);
    rib1.position.y = h / 2 + 0.005;
    gift.add(rib1);

    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(ribW, h + 0.025, d + 0.052), ribMat);
    rib2.position.y = h / 2 + 0.005;
    gift.add(rib2);

    const bowY = h + 0.045;
    const loopGeo = new THREE.TorusGeometry(0.068, 0.018, 8, 16);
    const leftLoop = new THREE.Mesh(loopGeo, ribMat);
    leftLoop.position.set(-0.052, bowY, 0);
    leftLoop.rotation.set(0.35, 0.25, -0.55);
    gift.add(leftLoop);

    const rightLoop = new THREE.Mesh(loopGeo, ribMat);
    rightLoop.position.set(0.052, bowY, 0);
    rightLoop.rotation.set(0.35, -0.25, 0.55);
    gift.add(rightLoop);

    const distSq = x * x + z * z;
    const moundHeight = Math.max(
      0.0,
      0.14 * 2.65 * Math.sqrt(Math.max(0, 1 - distSq / (2.65 * 2.65)))
    );
    gift.position.set(x, moundHeight - 0.03, z);
    gift.rotation.y = rotY;
    gifts.push({
      group: gift,
      bodyMat,
      ribMat,
      targetBody: new THREE.Color(boxColor),
      targetRibbon: new THREE.Color(ribbonColor),
    });
    return gift;
  };

  const giftLayout = [
    { w: 0.68, h: 0.54, d: 0.58, x: -1.12, z: 1.15, rotY: 0.42 },
    { w: 0.58, h: 0.68, d: 0.54, x: 0.92, z: 1.32, rotY: -0.35 },
    { w: 0.52, h: 0.4, d: 0.52, x: 0.06, z: 1.62, rotY: 0.18 },
    { w: 0.64, h: 0.46, d: 0.58, x: 1.48, z: -0.38, rotY: 0.85 },
    { w: 0.56, h: 0.58, d: 0.52, x: -1.52, z: -0.18, rotY: -0.62 },
    { w: 0.5, h: 0.42, d: 0.48, x: -0.86, z: -1.28, rotY: 0.55 },
    { w: 0.6, h: 0.48, d: 0.54, x: 0.78, z: -1.32, rotY: -0.78 },
  ];

  giftLayout.forEach((spec, idx) => {
    const [boxColor, ribbonColor] = PALETTE_DEFS.classic.gifts[idx];
    treeGroup.add(createGiftBox({ ...spec, boxColor, ribbonColor }));
  });

  // =====================================================
  // 5b. Interactive Hung Ornaments + Raycast Hit Cone
  // =====================================================
  const ornamentFactory = createOrnamentFactory();
  const hungOrnaments = [];
  let ornamentColorSeq = 0;
  let selectedOrnament = ORNAMENT_TYPES[0].id;
  let customTopperGroup = null;
  let customTopperActive = false;

  const replaceCustomTopper = () => {
    if (customTopperGroup) {
      starGroup.remove(customTopperGroup);
      customTopperGroup = null;
    }
    if (!ornamentFactory.hasCustomAsset()) {
      customTopperActive = false;
      starMesh.visible = true;
      return false;
    }
    customTopperGroup = ornamentFactory.buildCustomTopper();
    customTopperGroup.renderOrder = 3;
    customTopperGroup.traverse((child) => {
      if (child.isMesh) child.renderOrder = 3;
    });
    starGroup.add(customTopperGroup);
    starMesh.visible = false;
    customTopperActive = true;
    return true;
  };

  const restoreStarTopper = () => {
    if (customTopperGroup) {
      starGroup.remove(customTopperGroup);
      customTopperGroup = null;
    }
    starMesh.visible = true;
    customTopperActive = false;
    return true;
  };

  const hitConeGeo = new THREE.ConeGeometry(2.08, treeHeight, 24, 1);
  const hitConeMat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
  });
  const hitCone = new THREE.Mesh(hitConeGeo, hitConeMat);
  hitCone.position.y = treeBaseY + treeHeight / 2;
  treeGroup.add(hitCone);

  // Subtle glowing 3D snap ring shown while pinching to hang an ornament
  const snapRingGeo = new THREE.TorusGeometry(0.18, 0.022, 10, 28);
  const snapRingMat = applySourceOverAlphaBlending(
    new THREE.MeshBasicMaterial({
      color: 0x34a853,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    })
  );
  const snapRing = new THREE.Mesh(snapRingGeo, snapRingMat);
  snapRing.visible = false;
  snapRing.renderOrder = 5;
  treeGroup.add(snapRing);

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const outwardTarget = new THREE.Vector3();
  const snapWorldPlane = new THREE.Plane();
  const snapPlaneNormal = new THREE.Vector3();
  const snapHitFallback = new THREE.Vector3();
  let pinchPreviewActive = false;

  /**
   * Maps normalized mirrored coordinates [0,1]x[0,1] to a valid surface point
   * on the tree silhouette. If the ray misses slightly outside the cone, it
   * snaps smoothly to the nearest valid tree height & branch facing the camera.
   */
  const resolveSnapLocalPoint = (normX, normY) => {
    const cx = Math.max(0.02, Math.min(0.98, normX));
    const cy = Math.max(0.02, Math.min(0.98, normY));
    pointerNdc.x = cx * 2 - 1;
    pointerNdc.y = -(cy * 2 - 1);
    raycaster.setFromCamera(pointerNdc, camera);

    const hits = raycaster.intersectObject(hitCone, false);
    if (hits.length > 0) {
      return treeGroup.worldToLocal(hits[0].point.clone());
    }

    // Forgiving snap: intersect camera-facing vertical plane through tree center
    camera.getWorldDirection(snapPlaneNormal);
    snapPlaneNormal.y = 0;
    if (snapPlaneNormal.lengthSq() < 0.0001) {
      snapPlaneNormal.set(0, 0, -1);
    } else {
      snapPlaneNormal.normalize();
    }
    snapWorldPlane.setFromNormalAndCoplanarPoint(snapPlaneNormal, defaultTarget);
    const hitOk = raycaster.ray.intersectPlane(snapWorldPlane, snapHitFallback);
    if (!hitOk) {
      return new THREE.Vector3(0, treeBaseY + treeHeight * 0.45, 1.0);
    }
    const localPt = treeGroup.worldToLocal(snapHitFallback.clone());
    const t = Math.min(0.88, Math.max(0.1, (localPt.y - treeBaseY) / treeHeight));
    const camLocal = treeGroup.worldToLocal(camera.position.clone());
    const camAngle = Math.atan2(camLocal.z, camLocal.x);
    const sideAngle = Math.atan2(localPt.z, localPt.x);
    // Blend lightly toward the ray's horizontal offset while keeping it on the facing front side
    const maxOffset = Math.max(-0.95, Math.min(0.95, (cx - 0.5) * 2.1));
    const angle = Number.isFinite(sideAngle) ? camAngle - maxOffset : camAngle;
    const r = getTreeRadius(t, angle, 6) + 0.13;
    return new THREE.Vector3(Math.cos(angle) * r, treeBaseY + t * treeHeight, Math.sin(angle) * r);
  };

  const easeOutBack = (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };

  const attachOrnamentAtLocalPoint = (localPt, typeId, initialDelay = 0) => {
    if (hungOrnaments.length >= MAX_ORNAMENTS) {
      return { ok: false, reason: 'full', count: hungOrnaments.length, max: MAX_ORNAMENTS };
    }
    let useType = typeId || selectedOrnament || 'bauble';
    if (useType === 'custom' && !ornamentFactory.hasCustomAsset()) {
      useType = 'bauble';
    }
    const mesh = ornamentFactory.create(useType, currentPaletteId, ornamentColorSeq);
    ornamentColorSeq += 1;

    // Normalize slightly outward so ornament rests cleanly on the pine silhouette
    const t = Math.min(0.9, Math.max(0.08, (localPt.y - treeBaseY) / treeHeight));
    const angle = Math.atan2(localPt.z, localPt.x);
    const surfR = getTreeRadius(t, angle, 6) + 0.13;
    const pos = new THREE.Vector3(
      Math.cos(angle) * surfR,
      treeBaseY + t * treeHeight,
      Math.sin(angle) * surfR
    );

    mesh.position.copy(pos);
    // Face ornament outward from tree center axis
    outwardTarget.set(pos.x * 2, pos.y, pos.z * 2);
    mesh.lookAt(outwardTarget);

    const baseScale = 0.96 + (1 - t) * 0.24;
    mesh.scale.setScalar(0.001);
    treeGroup.add(mesh);

    // Floating galaxy counterpart
    const gAngle = angle + (Math.random() - 0.5) * 0.6;
    const gDist = 1.85 + Math.random() * 2.15;
    const galaxyPos = new THREE.Vector3(
      Math.cos(gAngle) * gDist,
      galaxyCenterY + (Math.random() - 0.5) * 1.9,
      Math.sin(gAngle) * gDist
    );

    hungOrnaments.push({
      mesh,
      type: useType,
      treePos: pos,
      galaxyPos,
      scaleProgress: -initialDelay,
      baseScale,
    });

    return {
      ok: true,
      type: useType,
      count: hungOrnaments.length,
      max: MAX_ORNAMENTS,
    };
  };

  /**
   * Randomly scatters chosen ornament types across 360° of the tree while
   * enforcing minimum 3D spacing so decorations look balanced and natural.
   */
  const autoDecorateImpl = ({ types, replace = true, minCount = 6, maxCount = 16 } = {}) => {
    const validSet = new Set(ORNAMENT_TYPES.map((o) => o.id));
    if (ornamentFactory.hasCustomAsset()) {
      validSet.add(CUSTOM_ORNAMENT_META.id);
    }
    const pool = Array.isArray(types) ? types.filter((t) => validSet.has(t)) : [];
    if (pool.length === 0) {
      return { ok: false, reason: 'no_types', added: 0, count: hungOrnaments.length, max: MAX_ORNAMENTS };
    }

    if (replace) {
      while (hungOrnaments.length > 0) {
        const item = hungOrnaments.pop();
        treeGroup.remove(item.mesh);
      }
    }

    const available = MAX_ORNAMENTS - hungOrnaments.length;
    if (available <= 0) {
      return { ok: false, reason: 'full', added: 0, count: hungOrnaments.length, max: MAX_ORNAMENTS };
    }

    const safeMax = Math.max(1, Math.min(MAX_ORNAMENTS, Math.round(maxCount)));
    const safeMin = Math.max(1, Math.min(safeMax, Math.round(minCount)));
    const targetRaw =
      safeMin + Math.floor(Math.random() * (safeMax - safeMin + 1));
    const toPlace = Math.min(available, targetRaw);

    let added = 0;
    const minDistLevels = [0.78, 0.64, 0.52, 0.42];

    for (let k = 0; k < toPlace; k += 1) {
      let chosenPos = null;

      for (let dIdx = 0; dIdx < minDistLevels.length && !chosenPos; dIdx += 1) {
        const minDist = minDistLevels[dIdx];
        for (let attempt = 0; attempt < 42; attempt += 1) {
          // Slightly bias vertical distribution toward wider lower/middle tiers
          const t = 0.13 + Math.pow(Math.random(), 0.78) * 0.72;
          const angle = Math.random() * Math.PI * 2;
          const r = getTreeRadius(t, angle, 6) + 0.13;
          const candidate = new THREE.Vector3(
            Math.cos(angle) * r,
            treeBaseY + t * treeHeight,
            Math.sin(angle) * r
          );

          let spaced = true;
          for (let j = 0; j < hungOrnaments.length; j += 1) {
            if (candidate.distanceTo(hungOrnaments[j].treePos) < minDist) {
              spaced = false;
              break;
            }
          }
          if (spaced) {
            chosenPos = candidate;
            break;
          }
        }
      }

      if (!chosenPos) break;
      const pickType = pool[Math.floor(Math.random() * pool.length)];
      const delay = reducedMotion ? 0 : added * 0.14;
      const res = attachOrnamentAtLocalPoint(chosenPos, pickType, delay);
      if (res.ok) added += 1;
    }

    return {
      ok: added > 0,
      added,
      count: hungOrnaments.length,
      max: MAX_ORNAMENTS,
    };
  };

  const hangOrnamentAutoImpl = (typeId) => {
    if (hungOrnaments.length >= MAX_ORNAMENTS) {
      return { ok: false, reason: 'full', count: hungOrnaments.length, max: MAX_ORNAMENTS };
    }
    const useType = typeId || selectedOrnament || 'bauble';

    // Bias slightly toward the viewer's facing hemisphere for immediate visual delight
    const camAngle = Math.atan2(camera.position.z, camera.position.x);
    let chosenPos = null;
    let bestScore = -1;

    for (let attempt = 0; attempt < 26; attempt += 1) {
      const idx = hungOrnaments.length + attempt;
      const t = 0.14 + ((idx * 0.293 + 0.17) % 0.72);
      const spread = attempt < 10 ? (Math.random() - 0.5) * 2.1 : idx * 2.39996;
      const angle = camAngle + spread;
      const r = getTreeRadius(t, angle, 6) + 0.13;
      const candidate = new THREE.Vector3(
        Math.cos(angle) * r,
        treeBaseY + t * treeHeight,
        Math.sin(angle) * r
      );

      let minDist = 99;
      for (let j = 0; j < hungOrnaments.length; j += 1) {
        minDist = Math.min(minDist, candidate.distanceTo(hungOrnaments[j].treePos));
      }
      if (minDist > bestScore) {
        bestScore = minDist;
        chosenPos = candidate;
      }
      if (minDist > 0.58) break;
    }

    return attachOrnamentAtLocalPoint(chosenPos || new THREE.Vector3(0, 2.2, 1.2), useType);
  };

  // Distinguish quick tap/click from drag-to-rotate so mobile touch feels natural
  let tapStart = null;
  const onPointerDown = (evt) => {
    tapStart = {
      x: evt.clientX,
      y: evt.clientY,
      time: performance.now(),
      pointerId: evt.pointerId,
    };
  };
  const onPointerUp = (evt) => {
    if (!tapStart || evt.pointerId !== tapStart.pointerId) return;
    const dx = evt.clientX - tapStart.x;
    const dy = evt.clientY - tapStart.y;
    const elapsedMs = performance.now() - tapStart.time;
    tapStart = null;

    // Ignore drags (let OrbitControls handle rotation)
    if (Math.hypot(dx, dy) > 10 || elapsedMs > 420) return;
    if (formation !== 'gather' || !selectedOrnament) return;

    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((evt.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((evt.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(hitCone, false);
    if (hits.length > 0) {
      const localPt = treeGroup.worldToLocal(hits[0].point.clone());
      const result = attachOrnamentAtLocalPoint(localPt, selectedOrnament);
      if (typeof options.onOrnamentChange === 'function') {
        options.onOrnamentChange(result);
      }
    }
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);

  // =====================================================
  // 6. Controlled GPU-Driven 3D Snowfall (supports open-palm wind & height boost)
  // =====================================================
  const snowCount = isCompact ? 150 : 260;
  const snowPos = new Float32Array(snowCount * 3);
  const snowSpeeds = new Float32Array(snowCount);
  const snowDrifts = new Float32Array(snowCount);
  const snowSeeds = new Float32Array(snowCount);

  for (let i = 0; i < snowCount; i += 1) {
    snowPos[i * 3] = (Math.random() - 0.5) * 12;
    snowPos[i * 3 + 1] = Math.random() * 7.8;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 11;
    snowSpeeds[i] = 0.28 + Math.random() * 0.48;
    snowDrifts[i] = Math.random() * Math.PI * 2;
    snowSeeds[i] = i / snowCount; // Evenly distributed visibility threshold
  }

  const snowfallGeo = new THREE.BufferGeometry();
  snowfallGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  snowfallGeo.setAttribute('aSpeed', new THREE.BufferAttribute(snowSpeeds, 1));
  snowfallGeo.setAttribute('aDrift', new THREE.BufferAttribute(snowDrifts, 1));
  snowfallGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeeds, 1));

  const snowfallMat = applySourceOverAlphaBlending(
    new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: snowTexture },
        uColor: { value: new THREE.Color(PALETTE_DEFS.classic.snowParticle) },
        uTime: { value: 0 },
        uFallOffset: { value: 0 },
        uWindOffset: { value: 0 },
        uActiveRatio: { value: 0.65 },
        uSnowBoost: { value: 0 },
        uOpacity: { value: 0.86 },
        uSpeedScale: { value: reducedMotion ? 0.32 : 1.0 },
        uPointSize: { value: isCompact ? 0.16 : 0.14 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, maxDpr) },
      },
      vertexShader: /* glsl */ `
        attribute float aSpeed;
        attribute float aDrift;
        attribute float aSeed;
        uniform float uTime;
        uniform float uFallOffset;
        uniform float uWindOffset;
        uniform float uActiveRatio;
        uniform float uSnowBoost;
        uniform float uSpeedScale;
        uniform float uPointSize;
        uniform float uPixelRatio;
        varying float vSeedFade;

        void main() {
          vec3 pos = position;
          float fall = uFallOffset * aSpeed * uSpeedScale;
          pos.y = mod(pos.y - fall, 7.8) - 0.1;
          float windX = uWindOffset * (0.65 + aSpeed * 0.85);
          pos.x = mod(pos.x + windX + sin(uTime * 0.65 * uSpeedScale + aDrift) * 0.24 + 6.0, 12.0) - 6.0;
          vSeedFade = smoothstep(uActiveRatio + 0.06, uActiveRatio - 0.08, aSeed);
          float boostSize = 1.0 + uSnowBoost * 0.35;
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = min(34.0, uPointSize * boostSize * uPixelRatio * (520.0 / max(1.5, -mvPosition.z)));
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vSeedFade;

        void main() {
          vec4 tex = texture2D(uMap, gl_PointCoord);
          float alpha = tex.a * uOpacity * vSeedFade;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(uColor * tex.rgb, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
    })
  );
  const snowfall = new THREE.Points(snowfallGeo, snowfallMat);
  snowfall.renderOrder = 4;
  scene.add(snowfall);

  // =====================================================
  // Dynamic Scene State & Smooth Targets
  // =====================================================
  let lightModeIndex = 0;
  let lightLevelIndex = 0;
  let snowEnabled = true;
  let snowOpacity = 0.86;
  let targetSnowBoost = 0;
  let currentSnowBoost = 0;
  let targetWindX = 0;
  let currentWindX = 0;
  let snowFallOffset = 0;
  let snowWindOffset = 0;

  let formation = 'gather'; // 'gather' | 'galaxy'
  let morphCurrent = 0;
  let morphTarget = 0;

  let currentBrightness = LIGHT_LEVELS[0].factor;
  let targetBrightness = LIGHT_LEVELS[0].factor;

  let currentPaletteId = 'classic';
  const paletteWeights = { classic: 1, champagne: 0, aurora: 0 };
  const targetPaletteColors = {
    starColor: new THREE.Color(PALETTE_DEFS.classic.starColor),
    starEmissive: new THREE.Color(PALETTE_DEFS.classic.starEmissive),
    starHalo: new THREE.Color(PALETTE_DEFS.classic.starHalo),
    coreColor: new THREE.Color(PALETTE_DEFS.classic.coreColor),
    wireColor: new THREE.Color(PALETTE_DEFS.classic.wireColor),
    snowMound: new THREE.Color(PALETTE_DEFS.classic.snowMound),
    baseRing: new THREE.Color(PALETTE_DEFS.classic.baseRing),
    snowParticle: new THREE.Color(PALETTE_DEFS.classic.snowParticle),
    hemiSky: new THREE.Color(PALETTE_DEFS.classic.hemiSky),
    hemiGround: new THREE.Color(PALETTE_DEFS.classic.hemiGround),
    keyColor: new THREE.Color(PALETTE_DEFS.classic.keyColor),
  };

  let userWantsAutoRotate = !reducedMotion;
  let resumeAutoRotateTimer = null;
  let isResettingView = false;
  let isUserDragging = false;
  let isGestureActive = false;
  let isPaused = false;
  let rafId = null;

  const scheduleAutoRotateResume = (delayMs = 2400) => {
    if (resumeAutoRotateTimer) {
      window.clearTimeout(resumeAutoRotateTimer);
      resumeAutoRotateTimer = null;
    }
    if (!userWantsAutoRotate || isUserDragging || isGestureActive) return;
    resumeAutoRotateTimer = window.setTimeout(() => {
      if (userWantsAutoRotate && !isUserDragging && !isGestureActive) {
        controls.autoRotate = true;
      }
    }, delayMs);
  };

  controls.addEventListener('start', () => {
    isUserDragging = true;
    isResettingView = false;
    controls.autoRotate = false;
    if (resumeAutoRotateTimer) {
      window.clearTimeout(resumeAutoRotateTimer);
      resumeAutoRotateTimer = null;
    }
  });

  controls.addEventListener('end', () => {
    isUserDragging = false;
    scheduleAutoRotateResume(2400);
  });

  // Resize handling
  const updateSize = () => {
    const parent = canvas.parentElement;
    const width = (parent ? parent.clientWidth : window.innerWidth) || 320;
    const height = (parent ? parent.clientHeight : 420) || 320;
    camera.aspect = width / height;

    if (width < 520) {
      defaultCamPos.set(0, 2.55, 9.8);
      controls.minDistance = 6.8;
    } else {
      defaultCamPos.set(0, 2.55, 8.9);
      controls.minDistance = 6.2;
    }

    camera.updateProjectionMatrix();
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    foliageMat.uniforms.uPixelRatio.value = dpr;
    bulbHalosMat.uniforms.uPixelRatio.value = dpr;
    snowfallMat.uniforms.uPixelRatio.value = dpr;
  };

  updateSize();
  camera.position.copy(defaultCamPos);
  controls.update();

  const resizeObserver = new ResizeObserver(updateSize);
  if (canvas.parentElement) {
    resizeObserver.observe(canvas.parentElement);
  }
  window.addEventListener('resize', updateSize);

  const handleVisibility = () => {
    isPaused = document.hidden;
    if (!isPaused) {
      clock.getDelta();
    }
  };
  document.addEventListener('visibilitychange', handleVisibility);

  // Helper to apply target palette (smoothly lerped inside animation loop)
  const applyPaletteTarget = (paletteId) => {
    const def = PALETTE_DEFS[paletteId];
    if (!def) return currentPaletteId;
    currentPaletteId = paletteId;

    targetPaletteColors.starColor.setHex(def.starColor);
    targetPaletteColors.starEmissive.setHex(def.starEmissive);
    targetPaletteColors.starHalo.setHex(def.starHalo);
    targetPaletteColors.coreColor.setHex(def.coreColor);
    targetPaletteColors.wireColor.setHex(def.wireColor);
    targetPaletteColors.snowMound.setHex(def.snowMound);
    targetPaletteColors.baseRing.setHex(def.baseRing);
    targetPaletteColors.snowParticle.setHex(def.snowParticle);
    targetPaletteColors.hemiSky.setHex(def.hemiSky);
    targetPaletteColors.hemiGround.setHex(def.hemiGround);
    targetPaletteColors.keyColor.setHex(def.keyColor);

    bulbs.forEach((b, idx) => {
      b.targetColor.setHex(def.bulbs[idx % def.bulbs.length]);
    });
    baubles.forEach((b, idx) => {
      b.targetColor.setHex(def.baubles[idx % def.baubles.length]);
    });
    gifts.forEach((g, idx) => {
      const [bodyHex, ribHex] = def.gifts[idx % def.gifts.length];
      g.targetBody.setHex(bodyHex);
      g.targetRibbon.setHex(ribHex);
    });
    return currentPaletteId;
  };

  // =====================================================
  // Animation Loop (All transitions smoothly damped)
  // =====================================================
  const clock = new THREE.Clock();
  const tempPos = new THREE.Vector3();
  let elapsed = 0;

  const animate = () => {
    rafId = window.requestAnimationFrame(animate);
    if (isPaused) return;

    const delta = Math.min(clock.getDelta(), 0.05);
    elapsed += delta;

    // Frame-rate independent smooth damping factors
    const morphRate = 1 - Math.exp(-delta * (reducedMotion ? 6.0 : 2.6));
    const colorRate = 1 - Math.exp(-delta * (reducedMotion ? 8.0 : 3.2));
    const lightRate = 1 - Math.exp(-delta * 4.2);

    // 1. Morph tree <-> galaxy
    morphCurrent += (morphTarget - morphCurrent) * morphRate;
    if (Math.abs(morphTarget - morphCurrent) < 0.001) {
      morphCurrent = morphTarget;
    }
    foliageMat.uniforms.uTime.value = elapsed;
    foliageMat.uniforms.uMorph.value = morphCurrent;

    // 2. Smooth palette color weights in shader
    PALETTE_KEYS.forEach((key) => {
      const goal = key === currentPaletteId ? 1 : 0;
      paletteWeights[key] += (goal - paletteWeights[key]) * colorRate;
    });
    foliageMat.uniforms.uWClassic.value = paletteWeights.classic;
    foliageMat.uniforms.uWChampagne.value = paletteWeights.champagne;
    foliageMat.uniforms.uWAurora.value = paletteWeights.aurora;

    // Smooth material & light colors
    const def = PALETTE_DEFS[currentPaletteId];
    starMat.color.lerp(targetPaletteColors.starColor, colorRate);
    starMat.emissive.lerp(targetPaletteColors.starEmissive, colorRate);
    starHaloInnerMat.color.lerp(targetPaletteColors.starHalo, colorRate);
    starHaloOuterMat.color.lerp(targetPaletteColors.starHalo, colorRate);
    starPointLight.color.lerp(targetPaletteColors.starColor, colorRate);
    coreMat.color.lerp(targetPaletteColors.coreColor, colorRate);
    coreMat.emissive.lerp(targetPaletteColors.coreColor, colorRate);
    wireMat.color.lerp(targetPaletteColors.wireColor, colorRate);
    snowMat.color.lerp(targetPaletteColors.snowMound, colorRate);
    ringMat.color.lerp(targetPaletteColors.baseRing, colorRate);
    snowfallMat.uniforms.uColor.value.lerp(targetPaletteColors.snowParticle, colorRate);
    hemiLight.color.lerp(targetPaletteColors.hemiSky, colorRate);
    hemiLight.groundColor.lerp(targetPaletteColors.hemiGround, colorRate);
    hemiLight.intensity += (def.hemiIntensity - hemiLight.intensity) * colorRate;
    keyLight.color.lerp(targetPaletteColors.keyColor, colorRate);
    keyLight.intensity += (def.keyIntensity - keyLight.intensity) * colorRate;
    renderer.toneMappingExposure += (def.exposure - renderer.toneMappingExposure) * colorRate;

    // Fade inner core & wire gracefully during galaxy mode
    const treePresence = Math.max(0, 1 - morphCurrent * 1.45);
    coreMat.opacity = 0.62 * treePresence;
    innerCore.visible = coreMat.opacity > 0.01;
    innerCore.scale.setScalar(0.88 + 0.12 * treePresence);

    wireMat.opacity = 0.85 * treePresence;
    spiralWire.visible = wireMat.opacity > 0.01;

    shadowMat.opacity = 0.48 + 0.52 * treePresence;

    baubles.forEach((b) => {
      b.material.color.lerp(b.targetColor, colorRate);
      b.material.opacity = treePresence;
      b.mesh.visible = treePresence > 0.02;
      b.mesh.scale.setScalar(b.baseScale * Math.max(0.01, treePresence));
    });

    gifts.forEach((g) => {
      g.bodyMat.color.lerp(g.targetBody, colorRate);
      g.ribMat.color.lerp(g.targetRibbon, colorRate);
    });

    // Update user-hung 3D ornaments (staggered pop-in animation + galaxy float)
    const ornEase = morphCurrent * morphCurrent * (3 - 2 * morphCurrent);
    for (let i = 0; i < hungOrnaments.length; i += 1) {
      const o = hungOrnaments[i];
      if (o.scaleProgress < 1) {
        o.scaleProgress = Math.min(1, o.scaleProgress + delta * (reducedMotion ? 8.0 : 4.2));
      }
      if (o.scaleProgress <= 0) {
        o.mesh.visible = false;
        continue;
      }
      o.mesh.visible = true;
      const pop = easeOutBack(o.scaleProgress);
      o.mesh.scale.setScalar(o.baseScale * Math.max(0.01, pop) * (1 - ornEase * 0.2));

      tempPos.lerpVectors(o.treePos, o.galaxyPos, ornEase);
      if (ornEase > 0.01) {
        const orbitA = elapsed * 0.16 * motionScale * ornEase;
        const cs = Math.cos(orbitA);
        const sn = Math.sin(orbitA);
        const nx = tempPos.x * cs - tempPos.z * sn;
        const nz = tempPos.x * sn + tempPos.z * cs;
        tempPos.x = nx;
        tempPos.z = nz;
      }
      o.mesh.position.copy(tempPos);
    }

    // 3. Smooth brightness control
    currentBrightness += (targetBrightness - currentBrightness) * lightRate;

    // Star topper (or custom photo topper) smoothly glides to galaxy heart when expanded
    const targetStarY = THREE.MathUtils.lerp(starTreeY, galaxyCenterY, morphCurrent);
    starGroup.position.y = targetStarY;
    const topperSpin = elapsed * (0.55 * motionScale + 0.08);
    starMesh.rotation.y = topperSpin;
    if (customTopperGroup) {
      customTopperGroup.rotation.y = topperSpin;
    }

    const starPulse = 1 + 0.08 * Math.sin(elapsed * 2.4) * motionScale;
    const starScale = THREE.MathUtils.lerp(1.0, 1.24, morphCurrent);
    starMat.emissiveIntensity = (1.28 + 0.2 * Math.sin(elapsed * 2.4) * motionScale) * currentBrightness;

    const haloScaleFactor = (0.72 + 0.42 * currentBrightness) * starScale;
    starHaloInner.scale.set(1.55 * starPulse * haloScaleFactor, 1.55 * starPulse * haloScaleFactor, 1);
    starHaloOuter.scale.set(2.35 * haloScaleFactor, 2.35 * haloScaleFactor, 1);
    starHaloInnerMat.opacity = Math.min(1, 0.35 + 0.55 * currentBrightness);
    starHaloOuterMat.opacity = Math.min(0.85, 0.14 + 0.3 * currentBrightness);
    starPointLight.intensity = 1.5 * currentBrightness;

    sparkleItems.forEach((item) => {
      const a = item.angle + elapsed * item.speed * (0.4 + 0.6 * motionScale);
      const rad = item.rad * (1 + morphCurrent * 0.55);
      item.mesh.position.set(
        Math.cos(a) * rad,
        item.yOff + Math.sin(elapsed * 2.2 + item.angle) * 0.06 * motionScale,
        Math.sin(a) * rad
      );
      const s = 0.72 + 0.36 * Math.sin(elapsed * 3.8 + item.angle * 2) * motionScale;
      item.mesh.scale.setScalar(s * (0.55 + 0.45 * Math.min(1.4, currentBrightness)));
    });

    // 4. Spiral four-color lights (mode + brightness + galaxy drift + single batched halo update)
    const modeId = LIGHT_MODES[lightModeIndex].id;
    const bulbEase = morphCurrent * morphCurrent * (3 - 2 * morphCurrent);
    const haloPosAttr = bulbHalosGeo.getAttribute('position');
    const haloColAttr = bulbHalosGeo.getAttribute('aColor');
    const haloSizeAttr = bulbHalosGeo.getAttribute('aSize');
    const haloOpAttr = bulbHalosGeo.getAttribute('aOpacity');

    for (let i = 0; i < bulbs.length; i += 1) {
      const b = bulbs[i];
      b.material.color.lerp(b.targetColor, colorRate);
      b.material.emissive.lerp(b.targetColor, colorRate);

      // Drift bulb positions softly when morphed into galaxy
      tempPos.lerpVectors(b.treePos, b.galaxyPos, bulbEase);
      if (bulbEase > 0.01) {
        const orbitA = elapsed * 0.16 * motionScale * bulbEase;
        const cs = Math.cos(orbitA);
        const sn = Math.sin(orbitA);
        const nx = tempPos.x * cs - tempPos.z * sn;
        const nz = tempPos.x * sn + tempPos.z * cs;
        tempPos.x = nx;
        tempPos.z = nz;
      }
      b.mesh.position.copy(tempPos);

      let modeIntensity = 1.0;
      if (modeId === 'chase') {
        const wave = 0.5 + 0.5 * Math.sin(elapsed * (3.6 * (0.45 + 0.55 * motionScale)) - b.index * 0.42);
        modeIntensity = 0.45 + 1.1 * Math.pow(wave, 2);
      } else if (modeId === 'twinkle') {
        const speed = (2.8 + (b.index % 5) * 0.6) * (0.4 + 0.6 * motionScale);
        const tw = 0.5 + 0.5 * Math.sin(elapsed * speed + b.phase * 4);
        modeIntensity = 0.35 + 1.25 * tw;
      } else {
        modeIntensity = 0.94 + 0.18 * Math.sin(elapsed * 1.4 + b.phase) * motionScale;
      }

      const finalIntensity = modeIntensity * currentBrightness;
      b.material.emissiveIntensity = finalIntensity;

      haloPosAttr.array[i * 3] = tempPos.x;
      haloPosAttr.array[i * 3 + 1] = tempPos.y;
      haloPosAttr.array[i * 3 + 2] = tempPos.z;
      haloColAttr.array[i * 3] = b.material.color.r;
      haloColAttr.array[i * 3 + 1] = b.material.color.g;
      haloColAttr.array[i * 3 + 2] = b.material.color.b;
      haloSizeAttr.array[i] = Math.min(0.68, 0.18 + 0.2 * (finalIntensity / 1.35));
      haloOpAttr.array[i] = Math.min(0.92, 0.12 + 0.48 * (finalIntensity / 1.45));
    }
    haloPosAttr.needsUpdate = true;
    haloColAttr.needsUpdate = true;
    haloSizeAttr.needsUpdate = true;
    haloOpAttr.needsUpdate = true;

    // 5. Controlled GPU-driven 3D snowfall with smooth wind & height-boost response
    const windRate = 1 - Math.exp(-delta * 3.8);
    currentSnowBoost += (targetSnowBoost - currentSnowBoost) * windRate;
    currentWindX += (targetWindX - currentWindX) * windRate;
    if (Math.abs(targetSnowBoost - currentSnowBoost) < 0.002) currentSnowBoost = targetSnowBoost;
    if (Math.abs(targetWindX - currentWindX) < 0.002) currentWindX = targetWindX;

    snowFallOffset += delta * (1.0 + currentSnowBoost * 2.1);
    snowWindOffset += delta * currentWindX * (reducedMotion ? 0.35 : 1.35);

    const targetSnowOpacity = snowEnabled ? Math.min(0.96, 0.82 + currentSnowBoost * 0.14) : currentSnowBoost * 0.72;
    snowOpacity += (targetSnowOpacity - snowOpacity) * lightRate;
    snowfallMat.uniforms.uOpacity.value = snowOpacity;
    snowfallMat.uniforms.uTime.value = elapsed;
    snowfallMat.uniforms.uFallOffset.value = snowFallOffset;
    snowfallMat.uniforms.uWindOffset.value = snowWindOffset;
    snowfallMat.uniforms.uSnowBoost.value = currentSnowBoost;
    snowfallMat.uniforms.uActiveRatio.value = Math.min(1.0, (snowEnabled ? 0.65 : 0.25) + currentSnowBoost * 0.35);
    snowfall.visible = snowOpacity > 0.01;

    // Gentle pulse on 3D pinch snap ring
    if (pinchPreviewActive && snapRing.visible) {
      const pulse = 1 + 0.16 * Math.sin(elapsed * 8.0);
      snapRing.scale.setScalar(pulse);
    }

    // 6. Optional frame-synced callback (e.g., smooth wrist-knob coasting deceleration)
    if (typeof options.onFrame === 'function' && !isUserDragging) {
      options.onFrame(delta);
    }

    // 7. Smooth camera view reset (temporarily pause autoRotate so camera doesn't fight it)
    if (isResettingView) {
      controls.autoRotate = false;
      camera.position.lerp(defaultCamPos, 0.09);
      controls.target.lerp(defaultTarget, 0.09);
      if (camera.position.distanceTo(defaultCamPos) < 0.04) {
        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultTarget);
        isResettingView = false;
        controls.autoRotate = userWantsAutoRotate && !isGestureActive;
      }
    }

    controls.update();
    renderer.render(scene, camera);
  };

  animate();

  if (typeof options.onReady === 'function') {
    options.onReady();
  }

  return {
    getState() {
      return {
        snowEnabled,
        lightLevel: LIGHT_LEVELS[lightLevelIndex],
        lightMode: LIGHT_MODES[lightModeIndex],
        formation,
        palette: currentPaletteId,
        autoRotate: userWantsAutoRotate,
        selectedOrnament,
        ornamentCount: hungOrnaments.length,
        maxOrnaments: MAX_ORNAMENTS,
        hasCustomAsset: ornamentFactory.hasCustomAsset(),
        customTopperActive,
      };
    },
    rotateBy(deltaRadians) {
      if (!deltaRadians || isUserDragging) return;
      isResettingView = false;
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), deltaRadians);
      camera.position.copy(controls.target).add(offset);
    },
    setGestureControlActive(active) {
      const next = Boolean(active);
      if (next === isGestureActive) return isGestureActive;
      isGestureActive = next;
      if (isGestureActive) {
        controls.autoRotate = false;
        if (resumeAutoRotateTimer) {
          window.clearTimeout(resumeAutoRotateTimer);
          resumeAutoRotateTimer = null;
        }
      } else {
        scheduleAutoRotateResume(2200);
      }
      return isGestureActive;
    },
    isUserDragging() {
      return isUserDragging;
    },
    setSelectedOrnament(typeId) {
      if (
        ORNAMENT_TYPES.some((o) => o.id === typeId) ||
        (typeId === CUSTOM_ORNAMENT_META.id && ornamentFactory.hasCustomAsset())
      ) {
        selectedOrnament = typeId;
      }
      return selectedOrnament;
    },
    setCustomImageAsset(asset) {
      ornamentFactory.setCustomAsset(asset);
      if (asset) {
        selectedOrnament = CUSTOM_ORNAMENT_META.id;
        // Refresh existing custom topper if one is already mounted
        if (customTopperActive) {
          replaceCustomTopper();
        }
      } else {
        if (selectedOrnament === CUSTOM_ORNAMENT_META.id) {
          selectedOrnament = ORNAMENT_TYPES[0].id;
        }
        restoreStarTopper();
      }
      return ornamentFactory.hasCustomAsset();
    },
    setCustomTopper() {
      return replaceCustomTopper();
    },
    resetTopperToStar() {
      return restoreStarTopper();
    },
    autoDecorate(opts) {
      if (formation === 'galaxy') {
        formation = 'gather';
        morphTarget = 0;
      }
      return autoDecorateImpl(opts);
    },
    hangOrnamentAuto(typeId) {
      if (formation === 'galaxy') {
        formation = 'gather';
        morphTarget = 0;
      }
      return hangOrnamentAutoImpl(typeId);
    },
    hangOrnamentAt(worldPoint, typeId) {
      if (formation === 'galaxy') {
        formation = 'gather';
        morphTarget = 0;
      }
      const localPt = treeGroup.worldToLocal(worldPoint.clone());
      return attachOrnamentAtLocalPoint(localPt, typeId);
    },
    setPinchPreview(active, normX = 0.5, normY = 0.5) {
      pinchPreviewActive = Boolean(active);
      if (!pinchPreviewActive) {
        snapRing.visible = false;
        return;
      }
      const localPt = resolveSnapLocalPoint(normX, normY);
      const t = Math.min(0.9, Math.max(0.08, (localPt.y - treeBaseY) / treeHeight));
      const angle = Math.atan2(localPt.z, localPt.x);
      const surfR = getTreeRadius(t, angle, 6) + 0.16;
      snapRing.position.set(Math.cos(angle) * surfR, treeBaseY + t * treeHeight, Math.sin(angle) * surfR);
      outwardTarget.set(snapRing.position.x * 2, snapRing.position.y, snapRing.position.z * 2);
      snapRing.lookAt(outwardTarget);
      snapRing.visible = true;
    },
    hangOrnamentFromNormalized(normX, normY, typeId) {
      if (formation === 'galaxy') {
        formation = 'gather';
        morphTarget = 0;
      }
      const localPt = resolveSnapLocalPoint(normX, normY);
      snapRing.visible = false;
      pinchPreviewActive = false;
      return attachOrnamentAtLocalPoint(localPt, typeId);
    },
    setWindState(snowBoost = 0, windX = 0) {
      targetSnowBoost = Math.max(0, Math.min(1, Number(snowBoost) || 0));
      targetWindX = Math.max(-2.2, Math.min(2.2, Number(windX) || 0));
    },
    clearOrnaments() {
      const removed = hungOrnaments.length;
      while (hungOrnaments.length > 0) {
        const item = hungOrnaments.pop();
        treeGroup.remove(item.mesh);
      }
      return removed;
    },
    renderSnapshotNow() {
      renderer.render(scene, camera);
      return renderer.domElement;
    },
    setSnowEnabled(enabled) {
      snowEnabled = Boolean(enabled);
      return snowEnabled;
    },
    toggleSnow() {
      snowEnabled = !snowEnabled;
      return snowEnabled;
    },
    setLightLevel(levelId) {
      const idx = LIGHT_LEVELS.findIndex((l) => l.id === levelId);
      if (idx !== -1) {
        lightLevelIndex = idx;
        targetBrightness = LIGHT_LEVELS[idx].factor;
      }
      return LIGHT_LEVELS[lightLevelIndex];
    },
    cycleLightLevel() {
      lightLevelIndex = (lightLevelIndex + 1) % LIGHT_LEVELS.length;
      targetBrightness = LIGHT_LEVELS[lightLevelIndex].factor;
      return LIGHT_LEVELS[lightLevelIndex];
    },
    cycleLightMode() {
      lightModeIndex = (lightModeIndex + 1) % LIGHT_MODES.length;
      return LIGHT_MODES[lightModeIndex];
    },
    setFormation(next) {
      formation = next === 'galaxy' ? 'galaxy' : 'gather';
      morphTarget = formation === 'galaxy' ? 1 : 0;
      return formation;
    },
    setPalette(paletteId) {
      return applyPaletteTarget(paletteId);
    },
    setAutoRotate(enabled) {
      userWantsAutoRotate = Boolean(enabled);
      if (resumeAutoRotateTimer) {
        window.clearTimeout(resumeAutoRotateTimer);
        resumeAutoRotateTimer = null;
      }
      controls.autoRotate = userWantsAutoRotate;
      return userWantsAutoRotate;
    },
    isAutoRotating() {
      return userWantsAutoRotate;
    },
    resetView() {
      isResettingView = true;
    },
    resetScene() {
      snowEnabled = true;
      lightLevelIndex = 0;
      targetBrightness = LIGHT_LEVELS[0].factor;
      lightModeIndex = 0;
      formation = 'gather';
      morphTarget = 0;
      applyPaletteTarget('classic');
      userWantsAutoRotate = !reducedMotion;
      isResettingView = true;
      return this.getState();
    },
    dispose() {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (resumeAutoRotateTimer) window.clearTimeout(resumeAutoRotateTimer);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateSize);
      document.removeEventListener('visibilitychange', handleVisibility);
      ornamentFactory.dispose();
      controls.dispose();
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      disposableTextures.forEach((tex) => tex.dispose());
      renderer.dispose();
    },
  };
}
