import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SITE_NAME } from '../../../defaults/site';
import type { BottleScene, SimInput } from '../types';
import {
  BODY_RADIUS,
  CAP_CENTER,
  DRAWER_TRAVEL,
  MODEL_BASE,
  OPEN_DURATION,
  PEN_ANGLES,
  PEN_COUNT,
  PEN_SPIN,
  STRIPS_ANGLE,
  STRIPS_Y,
  SUGAR_ANGLE,
  SUGAR_Y,
  capPose,
  drawerPose,
  openBounds,
  penPose,
} from './openTimeline';

/** Altura do centro de rotação do modelo. A câmara aponta para perto daqui. */
const PIVOT_Y = 1.95;
const DISPLAY_FONT = '"Space Grotesk", Inter, system-ui, sans-serif';
const TEXT_FONT = 'Inter, system-ui, sans-serif';

function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Canvas 2D indisponível');
  }
  return context;
}

function spacing(ctx: CanvasRenderingContext2D, px: number): void {
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

/** Peça em arco (pega das gavetas, ranhuras): um anel cortado, com a frente virada para +z. */
function arcBand(
  radius: number,
  thickness: number,
  height: number,
  halfAngle: number,
  material: THREE.Material,
): THREE.Mesh {
  const a0 = -Math.PI / 2 - halfAngle;
  const a1 = -Math.PI / 2 + halfAngle;
  const inner = radius - thickness;
  const shape = new THREE.Shape();
  shape.moveTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
  shape.absarc(0, 0, radius, a0, a1, false);
  shape.lineTo(Math.cos(a1) * inner, Math.sin(a1) * inner);
  shape.absarc(0, 0, inner, a1, a0, true);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 28 });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, -height / 2, 0);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  return mesh;
}

/** Cilindro já posicionado. */
function cylinder(
  rTop: number,
  rBottom: number,
  height: number,
  segments: number,
  material: THREE.Material,
  y = 0,
  open = false,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, height, segments, 1, open), material);
  mesh.position.y = y;
  return mesh;
}

function box(w: number, h: number, d: number, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  return mesh;
}

/** Anel deitado (toro no plano horizontal). */
function ring(radius: number, tube: number, material: THREE.Material, y: number, segments = 48): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 12, segments), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

/**
 * Cria o modelo 3D procedural da garrafa SmartCarry dentro do canvas.
 * Devolve null se o WebGL não estiver disponível; o SVG fica como alternativa.
 */
export function createBottleScene(
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  initial: SimInput,
  reduceMotion: () => boolean,
): BottleScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 5.8, 9.8);
  camera.lookAt(0, 1.8, 0);

  // Luzes do visualizador SmartCarry: principal quente, contraluz turquesa, enchimento azul e ambiente.
  const key = new THREE.DirectionalLight(0xfff8f0, 2.2);
  key.position.set(5.5, 8.5, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -6, near: 1, far: 30 });
  key.shadow.radius = 4;
  key.shadow.bias = -0.0004;
  const rim = new THREE.DirectionalLight(0x5eead4, 1.4);
  rim.position.set(-6, 4.5, -5);
  const fill = new THREE.DirectionalLight(0xbcd7ff, 0.75);
  fill.position.set(-5, -1.5, 4.5);
  scene.add(key, rim, fill, new THREE.AmbientLight(0xdbeafe, 0.35));

  // Ecrã redondo da tampa: anel na cor do LED (preenche com os dias), nome, temperatura e dias.
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = screenCanvas.height = 1024;
  const screenCtx = context2d(screenCanvas);
  const screenTexture = new THREE.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  screenTexture.anisotropy = 8;
  let daysUnit = initial.daysUnit;
  function drawScreen(temp: number, days: number, color: string): void {
    const c = screenCtx;
    const m = 512;
    c.save();
    c.clearRect(0, 0, 1024, 1024);
    const bg = c.createRadialGradient(m, m, 40, m, m, 512);
    bg.addColorStop(0, '#0F1F29');
    bg.addColorStop(1, '#060D12');
    c.fillStyle = bg;
    c.fillRect(0, 0, 1024, 1024);
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,255,255,.07)';
    c.lineWidth = 30;
    c.beginPath();
    c.arc(m, m, 438, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = 14;
    c.shadowColor = color;
    c.shadowBlur = 30;
    c.beginPath();
    c.arc(m, m, 438, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.max(days, 0.2)) / 28);
    c.stroke();
    c.shadowBlur = 0;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = 'rgba(203,213,225,.7)';
    c.font = `700 34px ${DISPLAY_FONT}`;
    spacing(c, 5);
    c.fillText(SITE_NAME.toUpperCase(), m, 236);
    spacing(c, 0);
    c.fillStyle = '#fff';
    c.font = `700 230px ${DISPLAY_FONT}`;
    c.fillText(`${Math.round(temp)}°C`, m, 470);
    c.fillStyle = 'rgba(226,232,240,.86)';
    c.font = `700 58px ${TEXT_FONT}`;
    c.fillText(`${Math.round(days)}/28 ${daysUnit}`, m, 668);
    c.restore();
    screenTexture.needsUpdate = true;
  }

  // Rótulo do corpo: ícone, nome e "DRY PCM THERMAL · NO ICE".
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 2048;
  labelCanvas.height = 1024;
  const labelCtx = context2d(labelCanvas);
  const labelTexture = new THREE.CanvasTexture(labelCanvas);
  labelTexture.colorSpace = THREE.SRGBColorSpace;
  labelTexture.anisotropy = 8;
  function drawLabel(): void {
    const c = labelCtx;
    const x = 1024;
    const y = 1024 * 0.48;
    c.clearRect(0, 0, 2048, 1024);
    c.strokeStyle = '#0D5B66';
    c.lineWidth = 8;
    c.beginPath();
    c.roundRect(x - 28, y - 120, 56, 56, 16);
    c.stroke();
    c.fillStyle = '#10B981';
    c.beginPath();
    c.arc(x, y - 92, 10, 0, Math.PI * 2);
    c.fill();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let size = 84;
    c.font = `700 ${size}px ${DISPLAY_FONT}`;
    while (c.measureText(SITE_NAME).width > 560 && size > 40) {
      size -= 4;
      c.font = `700 ${size}px ${DISPLAY_FONT}`;
    }
    c.fillStyle = '#14333D';
    c.fillText(SITE_NAME, x, y);
    c.fillStyle = '#0D5B66';
    c.font = `600 30px ${TEXT_FONT}`;
    spacing(c, 3);
    c.fillText('DRY PCM THERMAL · NO ICE', x, y + 72);
    spacing(c, 0);
    c.strokeStyle = 'rgba(20,51,61,.45)';
    c.lineWidth = 5;
    for (let r = 14; r <= 34; r += 10) {
      c.beginPath();
      c.arc(x, y + 250, r, -0.65, 0.65);
      c.stroke();
    }
    labelTexture.needsUpdate = true;
  }
  drawLabel();

  // Materiais do SmartCarry.
  const shell = new THREE.MeshPhysicalMaterial({
    color: 0xf0ede6,
    roughness: 0.36,
    metalness: 0,
    clearcoat: 0.14,
    clearcoatRoughness: 0.42,
  });
  const navy = new THREE.MeshPhysicalMaterial({
    color: 0x102a34,
    roughness: 0.4,
    metalness: 0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.35,
  });
  const teal = new THREE.MeshStandardMaterial({ color: 0x0f6e7a, roughness: 0.38, metalness: 0 });
  const coral = new THREE.MeshPhysicalMaterial({
    color: 0xf26b5b,
    roughness: 0.34,
    metalness: 0,
    clearcoat: 0.18,
    clearcoatRoughness: 0.35,
  });
  const pearl = new THREE.MeshPhysicalMaterial({
    color: 0xc9d2da,
    roughness: 0.4,
    metalness: 0,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
  });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1b262c, roughness: 0.82, metalness: 0 });
  const seal = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, roughness: 0.55, metalness: 0 });
  const pcm = new THREE.MeshStandardMaterial({ color: 0x1b5662, roughness: 0.42, metalness: 0 });
  const buttonMat = new THREE.MeshPhysicalMaterial({
    color: 0xf26b5b,
    roughness: 0.3,
    metalness: 0,
    clearcoat: 0.4,
    emissive: 0xf26b5b,
    emissiveIntensity: 0,
  });
  const R = BODY_RADIUS;

  const pivot = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.add(pivot);
  scene.add(tilt);
  pivot.position.y = PIVOT_Y;
  const stack = new THREE.Group();
  pivot.add(stack);
  // As peças usam as medidas do modelo original; este grupo põe a base em y = 0.
  const bodyG = new THREE.Group();
  bodyG.position.y = MODEL_BASE;
  const pensG = new THREE.Group();
  const capG = new THREE.Group();
  const capPivot = new THREE.Group();
  capPivot.position.y = CAP_CENTER;
  capG.position.y = MODEL_BASE - CAP_CENTER;
  capPivot.add(capG);
  stack.add(bodyG, pensG, capPivot);

  // 01 · Tampa inteligente: ecrã redondo com anel luminoso, aro serrilhado e vedante.
  const capCollar = cylinder(R * 0.99, R, 0.08, 64, pearl, 1.8);
  const capShell = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0, 1.84],
        [R * 0.99, 1.84],
        [R * 0.99, 2.46],
        [R * 0.93, 2.54],
        [R * 0.84, 2.64],
        [R * 0.78, 2.67],
        [0, 2.67],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      72,
    ),
    navy,
  );
  capG.add(capCollar, capShell);
  const knurl = new THREE.BoxGeometry(0.025, 0.34, 0.02);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const rib = new THREE.Mesh(knurl, rubber);
    rib.position.set(Math.sin(a) * R * 0.992, 2.12, Math.cos(a) * R * 0.992);
    rib.rotation.y = a;
    capG.add(rib);
  }
  const screen = new THREE.Mesh(
    new THREE.CircleGeometry(R * 0.705, 72),
    new THREE.MeshBasicMaterial({ map: screenTexture }),
  );
  screen.rotation.x = -Math.PI / 2;
  screen.position.y = 2.68;
  const glass = new THREE.Mesh(
    new THREE.CircleGeometry(R * 0.71, 64),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      opacity: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
    }),
  );
  glass.rotation.x = -Math.PI / 2;
  glass.position.y = 2.688;
  // Luz do LED: tinge a tampa com a cor do estado.
  const ledLight = new THREE.PointLight(0x10b981, 1.2, 3.6, 2);
  ledLight.position.y = 2.82;
  capG.add(
    ring(R * 0.72, 0.022, pearl, 2.675, 72),
    screen,
    glass,
    cylinder(R * 0.76, R * 0.76, 0.24, 48, rubber, 1.66),
    ring(R * 0.77, 0.024, seal, 1.72),
    ledLight,
  );

  // 02 · Corpo térmico seco: casco, forro interior, rótulo e frisos laterais.
  const outer = cylinder(R, R, 2.66, 72, shell, 0.43, true);
  const rim2 = new THREE.Mesh(new THREE.RingGeometry(R * 0.8, R, 64), shell);
  rim2.rotation.x = -Math.PI / 2;
  rim2.position.y = 1.76;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 64), navy);
  floor.rotation.x = Math.PI / 2;
  floor.position.y = -0.9;
  const liner = cylinder(
    R * 0.81,
    R * 0.81,
    2.62,
    64,
    new THREE.MeshStandardMaterial({ color: 0x0b1f27, roughness: 0.6, metalness: 0, side: THREE.BackSide }),
    0.43,
    true,
  );
  const label = cylinder(
    R + 0.004,
    R + 0.004,
    1.9,
    64,
    new THREE.MeshStandardMaterial({
      map: labelTexture,
      transparent: true,
      roughness: 0.4,
      metalness: 0,
      depthWrite: false,
    }),
    0.48,
    true,
  );
  label.rotation.y = Math.PI;
  bodyG.add(
    outer,
    rim2,
    floor,
    liner,
    label,
    box(0.05, 1.95, 0.14, teal, -R + 0.005, 0.43, 0),
    box(0.05, 1.95, 0.14, teal, R - 0.005, 0.43, 0),
    cylinder(R * 1.003, R * 1.003, 0.045, 64, pearl, -0.9),
  );

  // Câmara seca PCM: manga, fundo, anéis e a placa onde encaixam as canetas.
  bodyG.add(
    cylinder(R * 0.77, R * 0.77, 2.25, 48, pcm, 0.34, true),
    cylinder(R * 0.77, R * 0.77, 0.12, 48, navy, -0.78),
    cylinder(R * 0.74, R * 0.74, 0.1, 48, rubber, 1.15),
  );
  for (let i = 0; i < 4; i++) {
    bodyG.add(ring(R * 0.775, 0.018, pearl, -0.35 + i * 0.52));
  }

  // Duas canetas de insulina.
  const glassWindow = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.12,
    metalness: 0,
    transparent: true,
    opacity: 0.72,
  });
  function makePen(bodyColor: number, accentColor: number): THREE.Group {
    const pen = new THREE.Group();
    const barrel = new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      roughness: 0.28,
      metalness: 0.1,
      clearcoat: 0.25,
    });
    const accent = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.3, metalness: 0.5 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.148, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), accent);
    dome.position.y = 1.19;
    pen.add(
      cylinder(0.145, 0.138, 1.18, 32, barrel, -0.45),
      cylinder(0.125, 0.125, 0.16, 24, accent, -1.1),
      cylinder(0.095, 0.095, 0.05, 24, coral, -1.2),
      cylinder(0.152, 0.152, 0.08, 32, pearl, 0.16),
      cylinder(0.138, 0.138, 0.42, 32, glassWindow, 0.4),
      cylinder(0.115, 0.115, 0.07, 24, coral, 0.3),
      cylinder(0.148, 0.152, 0.62, 32, barrel, 0.88),
      dome,
      box(0.035, 0.48, 0.05, pearl, 0.165, 0.9, 0),
    );
    return pen;
  }
  const penColors: [number, number][] = [
    [0x0f6e7a, 0xd1d8df],
    [0xcbd5e1, 0x0f6e7a],
  ];
  const pens: THREE.Group[] = [];
  for (let i = 0; i < PEN_COUNT; i++) {
    const holder = new THREE.Group();
    holder.rotation.order = 'YXZ';
    const [bodyColor, accentColor] = penColors[i] ?? [0x0f6e7a, 0xd1d8df];
    const pen = makePen(bodyColor, accentColor);
    // Com a garrafa fechada, cada caneta fica rodada como no modelo original.
    pen.rotation.y = (PEN_SPIN[i] ?? 0) - (PEN_ANGLES[i] ?? 0);
    holder.add(pen);
    pensG.add(holder);
    pens.push(holder);
  }

  // 03 · Módulo do açúcar: anel da base e gaveta Quick-Click com pastilhas de glicose.
  const sugarBand = cylinder(R, R, 0.84, 64, shell, -1.33);
  const sugarSlot = arcBand(R + 0.006, 0.04, 0.52, 0.47, rubber);
  sugarSlot.position.y = -1.33;
  sugarSlot.rotation.y = SUGAR_ANGLE;
  bodyG.add(sugarBand, sugarSlot);
  const drawer = new THREE.Group();
  drawer.position.y = -1.33;
  drawer.rotation.y = SUGAR_ANGLE;
  bodyG.add(drawer);
  drawer.add(
    box(0.76, 0.09, 0.86, coral, 0, -0.2, 0.4),
    box(0.06, 0.28, 0.86, coral, -0.35, -0.06, 0.4),
    box(0.06, 0.28, 0.86, coral, 0.35, -0.06, 0.4),
    box(0.76, 0.3, 0.06, coral, 0, -0.05, -0.03),
    arcBand(R + 0.018, 0.075, 0.46, 0.43, coral),
    arcBand(R + 0.05, 0.04, 0.065, 0.19, shell),
  );
  const tabletA = new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.65, metalness: 0 });
  const tabletB = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.62, metalness: 0 });
  const tabletGeo = new THREE.CylinderGeometry(0.135, 0.135, 0.085, 28);
  const scoreGeo = new THREE.BoxGeometry(0.19, 0.015, 0.018);
  [
    [-0.17, -0.11, 0.22],
    [0.17, -0.11, 0.22],
    [-0.17, -0.11, 0.54],
    [0.17, -0.11, 0.54],
    [-0.17, -0.01, 0.22],
    [0.17, -0.01, 0.22],
    [-0.17, -0.01, 0.54],
    [0.17, -0.01, 0.54],
  ].forEach(([x = 0, y = 0, z = 0], i) => {
    const tablet = new THREE.Group();
    tablet.add(new THREE.Mesh(tabletGeo, i % 2 === 0 ? tabletA : tabletB));
    const score = new THREE.Mesh(scoreGeo, coral);
    score.position.y = 0.042;
    tablet.add(score);
    tablet.position.set(x, y, z);
    drawer.add(tablet);
  });

  // 04 · Mini-depósito das tiras-teste: botão Quick-Release, base e compartimento estanque.
  const button = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.2, 6, 20), buttonMat);
  const BUTTON_Z = R + 0.012;
  button.rotation.z = Math.PI / 2;
  button.position.set(0, -1.76, BUTTON_Z);
  const foot = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0, -2.72],
        [R * 0.86, -2.72],
        [R * 0.95, -2.65],
        [R, -2.52],
        [R, -1.78],
        [0, -1.78],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      64,
    ),
    navy,
  );
  bodyG.add(
    cylinder(R * 1.003, R * 1.003, 0.05, 64, pearl, -1.76),
    button,
    ring(R * 0.84, 0.028, seal, -1.71, 64),
    foot,
    cylinder(R * 0.84, R * 0.84, 0.03, 48, rubber, -2.725),
  );
  const strips = new THREE.Group();
  strips.position.y = -2.24;
  strips.rotation.y = STRIPS_ANGLE;
  bodyG.add(strips);
  const stripsGrip = arcBand(R + 0.015, 0.075, 0.58, 0.42, pearl);
  stripsGrip.position.y = -0.03;
  const knob = cylinder(0.1, 0.1, 0.03, 24, seal);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0, -0.03, R + 0.025);
  strips.add(box(0.68, 0.56, 0.72, teal, 0, -0.05, 0.34), stripsGrip, knob);
  const stripsLid = new THREE.Group();
  stripsLid.position.set(0, 0.24, 0.02);
  stripsLid.add(box(0.7, 0.08, 0.72, pearl, 0, 0.04, 0.34), box(0.62, 0.03, 0.62, seal, 0, -0.005, 0.34));
  strips.add(stripsLid);
  const stripStack = new THREE.Group();
  stripStack.position.set(0, 0.14, 0.34);
  strips.add(stripStack);
  const stripWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0 });
  const stripBlue = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0 });
  const stripGold = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.25, metalness: 0.85 });
  const stripDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0 });
  const STRIP_COUNT = 10;
  for (let i = 0; i < STRIP_COUNT; i++) {
    const offset = i - (STRIP_COUNT - 1) / 2;
    const strip = new THREE.Group();
    strip.add(
      box(0.016, 0.56, 0.17, stripWhite),
      box(0.018, 0.16, 0.172, stripBlue, 0, 0.1),
      box(0.018, 0.06, 0.12, stripDark, 0, 0.27),
      box(0.019, 0.11, 0.155, stripGold, 0, -0.21),
    );
    strip.position.set(offset * 0.052, 0.04, 0);
    strip.rotation.z = offset * -0.014;
    stripStack.add(strip);
  }

  // Sombras só nas peças grandes, como no visualizador.
  for (const mesh of [outer, capShell, capCollar, sugarBand, foot, button]) {
    mesh.castShadow = true;
  }
  for (const mesh of [outer, capShell, sugarBand, foot]) {
    mesh.receiveShadow = true;
  }
  drawer.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
    }
  });

  // Estado: abertura e enquadramento.
  let open = 0;
  let wantOpen = false;
  let fit = 2.4;
  let goHome = true;
  let dragging = false;
  let idle = 0;
  let vyaw = 0;
  let vpitch = 0;
  const smooth = (x: number) => x * x * (3 - 2 * x);

  function toggleOpen(): void {
    wantOpen = !wantOpen;
    goHome = true;
    vyaw = vpitch = 0;
    idle = 0;
    navigator.vibrate?.(25);
  }

  function slideOut(group: THREE.Group, angle: number, y: number, out: number): void {
    group.position.set(Math.sin(angle) * out, y - MODEL_BASE, Math.cos(angle) * out);
  }

  function layout(dt: number): void {
    open = Math.min(1, Math.max(0, open + ((wantOpen ? 1 : -1) * dt) / OPEN_DURATION));
    const c = capPose(open);
    capPivot.position.set(c.x, CAP_CENTER + c.y, 0);
    capPivot.rotation.z = c.rz;
    pens.forEach((holder, i) => {
      const p = penPose(open, i);
      holder.position.set(p.x, p.y, p.z);
      holder.rotation.set(p.tilt, p.a, 0);
    });
    // Gaveta do açúcar e compartimento das tiras: saem com um clique; a tampa das tiras abre e as tiras sobem.
    const d = drawerPose(open);
    slideOut(drawer, SUGAR_ANGLE, SUGAR_Y, d * DRAWER_TRAVEL);
    slideOut(strips, STRIPS_ANGLE, STRIPS_Y, d * DRAWER_TRAVEL);
    const shown = Math.max(0, d);
    stripsLid.rotation.x = -shown * 1.3;
    stripStack.position.y = 0.14 + shown * 0.14;
    // Botão Quick-Release: carrega e brilha quando as gavetas saltam.
    const press = Math.max(0, 1 - Math.abs(open - 0.5) / 0.08);
    button.position.z = BUTTON_Z - press * 0.04;
    buttonMat.emissiveIntensity = press * 0.9;
    const b = openBounds(open);
    stack.position.set(-b.cx, -b.cy, -b.cz);
    pivot.scale.setScalar(Math.min(1, fit / b.r));
    stage.style.setProperty('--open', smooth(open).toFixed(3));
  }

  // Valores do ecrã e do LED: tendem para o alvo em cada frame.
  const ledTarget = new THREE.Color(initial.color);
  const ledColor = new THREE.Color(initial.color);
  let tShow = initial.temp;
  let dShow = initial.days;
  let tGoal = initial.temp;
  let dGoal = initial.days;
  let lastKey = '';

  // As fontes da página podem chegar depois: redesenha o rótulo e o ecrã quando estiverem prontas.
  document.fonts?.ready.then(() => {
    drawLabel();
    lastKey = '';
  });

  // Rotação livre nos 3 eixos, por quaternion (sem limites de ângulo).
  const euler = new THREE.Euler();
  const delta = new THREE.Quaternion();
  const q = new THREE.Quaternion().setFromEuler(euler.set(0, -1.5, 0));
  const home = new THREE.Quaternion().setFromEuler(euler.set(0.15, 0.55, 0));
  let px = 0;
  let py = 0;
  let tx = 0;
  let ty = 0;
  let lastX = 0;
  let lastY = 0;
  function spin(pitch: number, yaw: number): void {
    q.premultiply(delta.setFromEuler(euler.set(pitch, yaw, 0)));
  }

  const controller = new AbortController();
  const { signal } = controller;
  let lastDir = 0;
  let flips: number[] = [];
  let lastShake = 0;
  let travel = 0;

  canvas.addEventListener(
    'pointerdown',
    (e) => {
      dragging = true;
      goHome = false;
      lastX = e.clientX;
      lastY = e.clientY;
      vyaw = vpitch = 0;
      canvas.setPointerCapture(e.pointerId);
    },
    { signal },
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      const r = canvas.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width - 0.5;
      py = (e.clientY - r.top) / r.height - 0.5;
      if (!dragging) {
        return;
      }
      const mx = e.clientX - lastX;
      const my = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      spin(my * 0.01, mx * 0.01);
      vyaw = mx * 0.6;
      vpitch = my * 0.6;
      idle = 0;
      // Agitar: 2 inversões de direção (eixo dominante) em menos de 0,9 s abrem ou fecham a garrafa.
      // Só conta a inversão se o traço anterior tiver 14 px ou mais, para um arrasto lento não disparar.
      if (Math.hypot(mx, my) > 2) {
        const dir = Math.abs(mx) > Math.abs(my) ? Math.sign(mx) : 2 * Math.sign(my);
        const now = performance.now();
        if (lastDir !== 0 && dir === -lastDir) {
          if (travel >= 14) {
            flips = flips.filter((t0) => now - t0 < 900);
            flips.push(now);
            if (flips.length >= 2 && now - lastShake > 900) {
              lastShake = now;
              flips = [];
              dragging = false;
              toggleOpen();
            }
          }
          travel = 0;
        }
        travel += Math.hypot(mx, my);
        lastDir = dir;
      }
    },
    { signal },
  );
  const release = () => {
    dragging = false;
  };
  canvas.addEventListener('pointerup', release, { signal });
  canvas.addEventListener('pointercancel', release, { signal });
  canvas.addEventListener(
    'pointerleave',
    () => {
      px = py = 0;
    },
    { signal },
  );
  canvas.addEventListener(
    'dblclick',
    () => {
      goHome = true;
      vyaw = vpitch = 0;
    },
    { signal },
  );
  canvas.addEventListener(
    'keydown',
    (e) => {
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [0, -0.3],
        ArrowRight: [0, 0.3],
        ArrowUp: [-0.3, 0],
        ArrowDown: [0.3, 0],
      };
      const move = moves[e.key];
      if (move) {
        e.preventDefault();
        goHome = false;
        idle = 0;
        spin(move[0], move[1]);
      }
    },
    { signal },
  );

  let sizedW = 0;
  let sizedH = 0;
  function resize(): void {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h || (w === sizedW && h === sizedH)) {
      return;
    }
    sizedW = w;
    sizedH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? 36 : 28;
    camera.updateProjectionMatrix();
    const halfH = camera.position.distanceTo(new THREE.Vector3(0, PIVOT_Y, 0)) * Math.tan((camera.fov * Math.PI) / 360);
    fit = 0.86 * Math.min(halfH, halfH * camera.aspect);
    // O modelo fica dentro dos anéis (largura min(w, 1,3·h)) e longe das etiquetas TEMP e DIAS:
    // raio máximo = 32 % da largura dos anéis.
    fit = Math.min(fit, (halfH * 0.32 * Math.min(w, 1.3 * h)) / (h / 2));
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  resize();

  // Lê a posição em cada frame em vez de usar um IntersectionObserver: com o canvas a nascer em
  // display:none, o observador ficava preso em "invisível" e o modelo deixava de reagir.
  function inView(): boolean {
    const r = canvas.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }

  let last = performance.now();
  let elapsed = 0;
  renderer.setAnimationLoop(() => {
    const now = performance.now();
    if (document.hidden || !inView()) {
      last = now;
      return;
    }
    // Garante o tamanho mesmo que o ResizeObserver não tenha avisado a tempo.
    resize();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    elapsed += dt;
    const k = (s: number) => 1 - Math.exp(-s * dt);

    if (goHome) {
      q.slerp(home, k(3));
    } else if (!dragging) {
      spin(vpitch * dt, vyaw * dt);
      const friction = Math.exp(-3 * dt);
      vyaw *= friction;
      vpitch *= friction;
      idle += dt;
      if (!reduceMotion() && idle > 2.5) {
        spin(0, 0.25 * dt);
      }
    }
    q.normalize();
    pivot.quaternion.copy(q);
    layout(dt);
    tx += (px - tx) * k(4);
    ty += (py - ty) * k(4);
    tilt.rotation.x = 0.1 + ty * 0.12;
    tilt.rotation.z = -tx * 0.06;
    tilt.position.y = reduceMotion() ? 0 : Math.sin(elapsed * 1.1) * 0.05;

    tShow += (tGoal - tShow) * k(9);
    dShow += (dGoal - dShow) * k(9);
    ledColor.lerp(ledTarget, k(6));
    const key2 = `${Math.round(tShow)}|${Math.round(dShow)}|${ledColor.getHexString()}|${daysUnit}`;
    if (key2 !== lastKey) {
      lastKey = key2;
      drawScreen(tShow, dShow, `#${ledColor.getHexString()}`);
    }
    const pulse = reduceMotion() ? 1 : 0.85 + 0.15 * Math.sin(elapsed * 2.2);
    ledLight.color.copy(ledColor);
    ledLight.intensity = 1.2 * pulse;

    renderer.render(scene, camera);
  });

  return {
    setSim(sim) {
      tGoal = sim.temp;
      dGoal = sim.days;
      daysUnit = sim.daysUnit;
      ledTarget.set(sim.color);
    },
    dispose() {
      controller.abort();
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      // ponytail: liberta só as geometrias; materiais e texturas ficam para o GC, porque o modelo só desaparece ao sair da página.
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
