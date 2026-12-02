/*
 * Linha temporal da abertura. `e` vai de 0 (fechada) a 1 (aberta).
 * A tampa sobe (o vedante sai do gargalo) e só depois desliza para o lado.
 * As quatro canetas sobem a direito para fora da câmara seca e afastam-se um pouco.
 * No fim, a gaveta do açúcar e o compartimento das tiras-teste saem da base com um clique.
 *
 * Medidas do modelo SmartCarry, com a base da garrafa em y = 0.
 */

export const OPEN_DURATION = 1.3;

/** Raio exterior do corpo. */
export const BODY_RADIUS = 0.92;
/** Deslocamento que põe a base do modelo original (y = -2,27) em y = 0. */
export const MODEL_BASE = 2.27;
/** Topo do corpo, onde assenta a tampa. */
export const BODY_TOP = MODEL_BASE + 1.48;
/** Centro da tampa (do anel luminoso, em baixo, ao vidro do ecrã, em cima). */
export const CAP_CENTER = MODEL_BASE + (1.48 + 2.27) / 2;
/** Altura do eixo das canetas com a garrafa fechada. */
export const PEN_Y = MODEL_BASE - 0.08;
/** Distância de cada caneta ao eixo da garrafa. */
export const PEN_OFFSET = 0.46;
export const PEN_COUNT = 4;
/** Ângulo (à volta do eixo vertical) para onde se afasta cada caneta. */
export const PEN_ANGLES = [Math.PI / 4, (3 * Math.PI) / 4, (-3 * Math.PI) / 4, -Math.PI / 4];
/** Rotação própria de cada caneta no modelo, para o clipe não ficar igual nas duas. */
export const PEN_SPIN = [0.4, -2.4, 1.2, -1.0];
/** Ponta de baixo e de cima de uma caneta, a partir do seu eixo. */
export const PEN_ENDS = [-1.225, 1.34];
/** Altura das duas gavetas da base (açúcar e tiras-teste) e o ângulo para onde saem. */
export const SUGAR_Y = MODEL_BASE - 1.93;
export const STRIPS_Y = MODEL_BASE - 1.93;
export const SUGAR_ANGLE = -0.9;
export const STRIPS_ANGLE = 0.9;
/** Quanto a gaveta e o compartimento saem da base, com a garrafa aberta. */
export const DRAWER_TRAVEL = 1.1;

const RISE = 2.85;
const LIFT = 0.4;
const PEN_RADIUS = 0.16;
const CAP_HALF = (2.27 - 1.48) / 2;

export interface CapPose {
  x: number;
  y: number;
  rz: number;
}

export interface PenPose {
  a: number;
  x: number;
  y: number;
  z: number;
  tilt: number;
}

export interface OpenBounds {
  cx: number;
  cy: number;
  cz: number;
  r: number;
}

function clamp(x: number): number {
  return Math.min(1, Math.max(0, x));
}

function ease(x: number): number {
  return x * x * (3 - 2 * x);
}

function segment(e: number, start: number, end: number): number {
  return ease(clamp((e - start) / (end - start)));
}

/** Sai com um pequeno ressalto no fim, como uma gaveta de mola. */
function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
}

export function capPose(e: number): CapPose {
  const lift = segment(e, 0, 0.2);
  const slide = segment(e, 0.1, 0.42);
  return { x: -2.6 * slide, y: 0.55 * lift + 1.15 * slide, rz: 0.6 * slide };
}

export function penPose(e: number, index: number): PenPose {
  const delay = 0.3 + index * 0.06;
  const up = segment(e, delay, delay + 0.28);
  const fan = segment(e, delay + 0.28, delay + 0.46);
  const a = PEN_ANGLES[index] ?? 0;
  const r = PEN_OFFSET + 0.5 * fan;
  return { a, x: Math.sin(a) * r, z: Math.cos(a) * r, y: PEN_Y + RISE * up + LIFT * fan, tilt: 0.25 * fan };
}

/** Quanto já saíram a gaveta do açúcar e o compartimento das tiras (0 a 1, com ressalto). */
export function drawerPose(e: number): number {
  const x = clamp((e - 0.5) / 0.4);
  return x === 0 ? 0 : easeOutBack(x);
}

function middle(points: number[][], axis: number): number {
  const values = points.map((p) => p[axis] ?? 0);
  return (Math.min(...values) + Math.max(...values)) / 2;
}

/**
 * Esfera que envolve o corpo, a tampa, as canetas e as gavetas no instante `e`.
 * Como o modelo roda livremente, basta a esfera caber na vista.
 */
export function openBounds(e: number): OpenBounds {
  const points: number[][] = [];
  const cap = capPose(e);
  const cos = Math.cos(cap.rz);
  const sin = Math.sin(cap.rz);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const ca = Math.cos(a) * BODY_RADIUS;
    const sa = Math.sin(a) * BODY_RADIUS;
    points.push([ca, 0, sa], [ca, BODY_TOP, sa]);
    for (const ly of [-CAP_HALF, CAP_HALF]) {
      points.push([cap.x + ca * cos - ly * sin, CAP_CENTER + cap.y + ca * sin + ly * cos, sa]);
    }
  }
  for (let i = 0; i < PEN_COUNT; i++) {
    const pen = penPose(e, i);
    const axis = [Math.sin(pen.a) * Math.sin(pen.tilt), Math.cos(pen.tilt), Math.cos(pen.a) * Math.sin(pen.tilt)];
    for (const s of PEN_ENDS) {
      points.push([pen.x + (axis[0] ?? 0) * s, pen.y + (axis[1] ?? 0) * s, pen.z + (axis[2] ?? 0) * s]);
    }
  }
  // Cada gaveta é meio disco da base: sai na direção do seu ângulo.
  const out = drawerPose(e) * DRAWER_TRAVEL;
  for (const [angle, y] of [
    [SUGAR_ANGLE, SUGAR_Y],
    [STRIPS_ANGLE, STRIPS_Y],
  ] as const) {
    const cx0 = Math.sin(angle) * out;
    const cz0 = Math.cos(angle) * out;
    for (const dx of [0, Math.sign(angle) * BODY_RADIUS]) {
      for (const dz of [-BODY_RADIUS, BODY_RADIUS]) {
        for (const dy of [-0.34, 0.34]) {
          points.push([cx0 + dx, y + dy, cz0 + dz]);
        }
      }
    }
  }
  const cx = middle(points, 0);
  const cy = middle(points, 1);
  const cz = middle(points, 2);
  const farthest = Math.max(...points.map((p) => Math.hypot((p[0] ?? 0) - cx, (p[1] ?? 0) - cy, (p[2] ?? 0) - cz)));
  return { cx, cy, cz, r: farthest + PEN_RADIUS };
}
