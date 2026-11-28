const TAU = Math.PI * 2;
const STEPS = 28;
const HALF_TURN = Math.PI / 2;

// Each row describes the radius of a clay branch tier from its tip to its curled hem.
const tiers = [
  { start: 0.13, end: 0.336, radius: 0.176, phase: 0.3 },
  { start: 0.24, end: 0.465, radius: 0.246, phase: 1.05 },
  { start: 0.35, end: 0.637, radius: 0.329, phase: 0.55 },
  { start: 0.496, end: 0.829, radius: 0.397, phase: 1.3 },
];
const lights = tiers.flatMap((tier, index) => Array.from({ length: 17 + index * 5 }, (_, bulb) => ({
  tier,
  y: tier.end - (tier.end - tier.start) * (0.06 + ((bulb * 11) % 17) / 34),
  angle: bulb * 2.399963 + index * .85,
  scale: 0.75 + (bulb % 4) * 0.17,
  delay: -((bulb * 1.37 + index) % 6),
  sparkle: (bulb + index) % 6 === 0,
})));

export const treeTiers = [...tiers].reverse();
export type TreeTier = (typeof tiers)[number];

export function radians(angle: number) {
  return angle * TAU / 360;
}

function radiusAt(tier: TreeTier, y: number, azimuth: number) {
  const progress = (y - tier.start) / (tier.end - tier.start);
  if (progress < 0 || progress > 1) return 0;
  const flare = Math.pow(Math.min(progress / 0.86, 1), 1.17);
  const curledHem = Math.sqrt(1 - 0.35 * Math.max(0, (progress - 0.86) / 0.14) ** 2);
  return tier.radius * flare * curledHem * (1 + 0.046 * Math.cos(4 * (azimuth - tier.phase)));
}

function project(tier: TreeTier, y: number, azimuth: number, heading: number) {
  const r = radiusAt(tier, y, azimuth);
  return { x: Math.sin(azimuth + heading) * r, z: Math.cos(azimuth + heading) * r };
}

function edgeAngles(tier: TreeTier, heading: number) {
  let left = -HALF_TURN;
  let right = HALF_TURN;
  const xAt = (angle: number) => project(tier, tier.end, angle - heading, heading).x;
  for (let step = -8; step <= 8; step++) {
    const offset = step * 0.025;
    if (xAt(-HALF_TURN + offset) < xAt(left)) left = -HALF_TURN + offset;
    if (xAt(HALF_TURN + offset) > xAt(right)) right = HALF_TURN + offset;
  }
  return { left, right };
}

function tierAt(y: number) {
  return tiers.find((tier) => y >= tier.start && y <= tier.end);
}

export function treePlacement(x: number, y: number, angle: number) {
  if (y < 0.15 || x < 0.12 || x > 0.88) return null;
  const heading = radians(angle);
  return tiers.some((tier) => contains(tier, x - 0.5, y, heading)) ? { x, y } : null;
}

function contains(tier: TreeTier, x: number, y: number, heading: number) {
  if (y < tier.start || y > tier.end) return false;
  const { left, right } = edgeAngles(tier, heading);
  return x >= project(tier, y, left - heading, heading).x &&
    x <= project(tier, y, right - heading, heading).x;
}

export function projectTreePoint(x: number, y: number, placedRotation: number, angle: number) {
  const height = Math.max(0.15, Math.min(0.829, y));
  const originalHeading = radians(placedRotation);
  const tier = tiers.find((item) => contains(item, x - 0.5, height, originalHeading)) ?? tierAt(height)!;
  const { left, right } = edgeAngles(tier, originalHeading);
  let min = left;
  let max = right;
  // Recover a point on the front surface from the saved screen coordinates.
  for (let iteration = 0; iteration < 18; iteration++) {
    const middle = (min + max) / 2;
    if (project(tier, height, middle - originalHeading, originalHeading).x < x - 0.5) min = middle;
    else max = middle;
  }
  const surfaceAngle = (min + max) / 2 - originalHeading;
  const heading = radians(angle);
  const point = project(tier, height, surfaceAngle, heading);
  const edges = edgeAngles(tier, heading);
  const viewAngle = Math.atan2(Math.sin(surfaceAngle + heading), Math.cos(surfaceAngle + heading));
  const fromEdge = Math.min(viewAngle - edges.left, edges.right - viewAngle);
  const covered = tiers.slice(0, tiers.indexOf(tier)).some((item) => contains(item, point.x, height, heading));
  return {
    left: 0.5 + point.x,
    top: height,
    depth: (1 + point.z / tier.radius) / 2,
    visibility: covered ? 0 : Math.max(0, Math.min(1, (fromEdge + 0.045) / 0.23)),
  };
}

export function tierOutline(tier: TreeTier, heading: number) {
  const { left, right } = edgeAngles(tier, heading);
  const sides = [left, right].map((edge) => Array.from({ length: STEPS + 1 }, (_, index) => {
    const y = tier.start + (tier.end - tier.start) * index / STEPS;
    const { x } = project(tier, y, edge - heading, heading);
    return `${(210 + x * 420).toFixed(2)} ${(y * 560).toFixed(2)}`;
  }));
  const base = Array.from({ length: 19 }, (_, index) => {
    const position = index / 18;
    const extentLeft = project(tier, tier.end, left - heading, heading).x;
    const extentRight = project(tier, tier.end, right - heading, heading).x;
    const x = extentLeft + position * (extentRight - extentLeft);
    const azimuth = Math.asin(2 * position - 1) - heading;
    const swell = Math.sin(position * Math.PI) * (4 + 18 * (0.5 + 0.5 * Math.cos(5 * (azimuth - tier.phase))));
    return `${(210 + x * 420).toFixed(2)} ${(tier.end * 560 + swell).toFixed(2)}`;
  });
  return `M${sides[0].join("L")}L${base.join("L")}L${sides[1].reverse().join("L")}Z`;
}

export function tierHighlights(tier: TreeTier, heading: number) {
  return Array.from({ length: 4 }, (_, index) => {
    const angle = tier.phase + index * HALF_TURN;
    const front = Math.cos(angle + heading);
    if (front <= 0.09) return null;
    const point = (progress: number, offset: number) => {
      const y = tier.start + (tier.end - tier.start) * progress;
      const { x } = project(tier, y, angle + offset, heading);
      return `${210 + x * 420} ${y * 560}`;
    };
    return {
      path: `M${point(0.24, 0)} Q${point(0.72, -.24)} ${point(.91, -.19)} Q${point(.99, 0)} ${point(.91, .18)} Q${point(.65, .18)} ${point(.24, 0)}Z`,
      opacity: front * 0.17,
    };
  });
}

export function projectTreeLights(heading: number) {
  return lights.flatMap((light, index) => {
    const { tier, y, angle } = light;
    const face = Math.cos(angle + heading);
    if (face < 0.02) return [];
    const point = project(tier, y, angle, heading);
    if (tiers.slice(0, tiers.indexOf(tier)).some((item) => contains(item, point.x, y, heading))) return [];
    return [{ ...light, index, x: (0.5 + point.x) * 420, y: y * 560, fade: Math.min(1, face / .32) }];
  });
}
