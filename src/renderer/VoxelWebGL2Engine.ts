import type {
  GreedyMeshResult,
  LightingConfig,
  LightingMood,
  TelemetryStats,
  Vec3,
} from '@/core/types';

export interface VoxelEngineCallbacks {
  onTelemetry?: (stats: TelemetryStats) => void;
  onError?: (msg: string) => void;
}

interface MoodPalette {
  skyZenith: [number, number, number];
  skyHorizon: [number, number, number];
  skyGround: [number, number, number];
  sunColor: [number, number, number];
  sunIntensity: number;
  sunHaloStrength: number;
  skyAmbient: [number, number, number];
  groundAmbient: [number, number, number];
  ambientIntensity: number;
  fogColor: [number, number, number];
  gridLine: [number, number, number];
  gridMajor: [number, number, number];
  floorTint: [number, number, number];
  floorShadowAlpha: number;
  exposure: number;
}

const SHADOW_MAP_SIZE = 1024;
const CAMERA_FOV_RAD = (42 * Math.PI) / 180;
const CAMERA_NEAR = 0.25;
const CAMERA_FAR = 360.0;
const DEFAULT_YAW = 0.72;
const DEFAULT_PITCH = 0.46;
const DEFAULT_DISTANCE = 42.0;
const MIN_PITCH = -1.48;
const MAX_PITCH = 1.48;
const MIN_DISTANCE = 5.0;
const MAX_DISTANCE = 180.0;

const DEFAULT_LIGHTING: LightingConfig = {
  mood: 'daylight',
  sunAzimuth: 42,
  sunElevation: 52,
  aoStrength: 0.78,
  shadowStrength: 0.68,
  showGrid: true,
  autoRotate: false,
};

const MOOD_PALETTES: Record<LightingMood, MoodPalette> = {
  daylight: {
    skyZenith: [0.24, 0.47, 0.78],
    skyHorizon: [0.76, 0.87, 0.96],
    skyGround: [0.78, 0.83, 0.88],
    sunColor: [1.0, 0.96, 0.89],
    sunIntensity: 2.35,
    sunHaloStrength: 0.45,
    skyAmbient: [0.58, 0.75, 0.96],
    groundAmbient: [0.46, 0.42, 0.38],
    ambientIntensity: 0.72,
    fogColor: [0.76, 0.86, 0.94],
    gridLine: [0.44, 0.54, 0.66],
    gridMajor: [0.25, 0.36, 0.5],
    floorTint: [0.84, 0.88, 0.93],
    floorShadowAlpha: 0.34,
    exposure: 1.02,
  },
  golden: {
    skyZenith: [0.14, 0.19, 0.36],
    skyHorizon: [0.95, 0.61, 0.41],
    skyGround: [0.26, 0.17, 0.24],
    sunColor: [1.0, 0.68, 0.36],
    sunIntensity: 2.65,
    sunHaloStrength: 0.75,
    skyAmbient: [0.84, 0.56, 0.45],
    groundAmbient: [0.36, 0.22, 0.21],
    ambientIntensity: 0.62,
    fogColor: [0.78, 0.48, 0.38],
    gridLine: [0.66, 0.44, 0.38],
    gridMajor: [0.92, 0.62, 0.44],
    floorTint: [0.28, 0.19, 0.23],
    floorShadowAlpha: 0.42,
    exposure: 1.05,
  },
  winterNight: {
    skyZenith: [0.02, 0.04, 0.11],
    skyHorizon: [0.09, 0.18, 0.34],
    skyGround: [0.04, 0.07, 0.14],
    sunColor: [0.62, 0.78, 1.0],
    sunIntensity: 1.15,
    sunHaloStrength: 0.32,
    skyAmbient: [0.16, 0.28, 0.52],
    groundAmbient: [0.09, 0.14, 0.24],
    ambientIntensity: 0.58,
    fogColor: [0.08, 0.15, 0.28],
    gridLine: [0.22, 0.36, 0.56],
    gridMajor: [0.36, 0.56, 0.84],
    floorTint: [0.07, 0.12, 0.22],
    floorShadowAlpha: 0.46,
    exposure: 1.12,
  },
  cyberStudio: {
    skyZenith: [0.03, 0.03, 0.08],
    skyHorizon: [0.1, 0.12, 0.24],
    skyGround: [0.04, 0.05, 0.09],
    sunColor: [0.82, 0.91, 1.0],
    sunIntensity: 1.75,
    sunHaloStrength: 0.25,
    skyAmbient: [0.22, 0.34, 0.58],
    groundAmbient: [0.28, 0.13, 0.34],
    ambientIntensity: 0.56,
    fogColor: [0.08, 0.09, 0.18],
    gridLine: [0.14, 0.52, 0.66],
    gridMajor: [0.22, 0.82, 0.95],
    floorTint: [0.06, 0.07, 0.13],
    floorShadowAlpha: 0.5,
    exposure: 1.08,
  },
};

const SHADER_PRECISION_HEADER = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const SHADOW_VS = `${SHADER_PRECISION_HEADER}
layout(location = 0) in vec3 aPosition;

uniform mat4 uLightSpaceMatrix;

void main() {
  gl_Position = uLightSpaceMatrix * vec4(aPosition, 1.0);
}
`;

const SHADOW_FS = `${SHADER_PRECISION_HEADER}
void main() {
}
`;

const SKY_VS = `${SHADER_PRECISION_HEADER}
out vec2 vNdc;

void main() {
  vec2 pos = vec2(
    float((gl_VertexID & 1) << 2) - 1.0,
    float((gl_VertexID & 2) << 1) - 1.0
  );
  vNdc = pos;
  gl_Position = vec4(pos, 0.9999, 1.0);
}
`;

const SKY_FS = `${SHADER_PRECISION_HEADER}
in vec2 vNdc;

uniform mat4 uInvViewProj;
uniform vec3 uCameraPos;
uniform vec3 uSunDir;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyGround;
uniform vec3 uSunColor;
uniform float uSunHaloStrength;

out vec4 fragColor;

void main() {
  vec4 worldFar = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 rayDir = normalize(worldFar.xyz / worldFar.w - uCameraPos);

  float up = clamp(rayDir.y, -1.0, 1.0);
  vec3 skyCol;
  if (up >= 0.0) {
    float t = pow(up, 0.58);
    skyCol = mix(uSkyHorizon, uSkyZenith, t);
  } else {
    float t = pow(-up, 0.48);
    skyCol = mix(uSkyHorizon, uSkyGround, t);
  }

  // Soft horizon glow band
  float horizonBand = exp(-abs(up) * 7.5) * 0.12;
  skyCol += uSkyHorizon * horizonBand;

  // Directional solar/lunar atmospheric scatter
  float sunDot = max(dot(rayDir, normalize(uSunDir)), 0.0);
  float halo = pow(sunDot, 10.0) * 0.28 * uSunHaloStrength;
  float disc = pow(sunDot, 160.0) * 0.65 * uSunHaloStrength;
  skyCol += uSunColor * (halo + disc);

  // Subtle studio vignette
  float vignette = 1.0 - dot(vNdc * 0.55, vNdc * 0.55) * 0.22;
  skyCol *= clamp(vignette, 0.72, 1.0);

  fragColor = vec4(clamp(skyCol, 0.0, 1.0), 1.0);
}
`;

const VOXEL_VS = `${SHADER_PRECISION_HEADER}
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aColor;
layout(location = 3) in float aAo;
layout(location = 4) in float aEmissive;

uniform mat4 uViewProj;

out vec3 vWorldPos;
out vec3 vNormal;
out vec3 vColor;
out float vAo;
out float vEmissive;

void main() {
  vWorldPos = aPosition;
  vNormal = aNormal;
  vColor = aColor;
  vAo = aAo;
  vEmissive = aEmissive;
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}
`;

const VOXEL_FS = `${SHADER_PRECISION_HEADER}
in vec3 vWorldPos;
in vec3 vNormal;
in vec3 vColor;
in float vAo;
in float vEmissive;

uniform mat4 uLightSpaceMatrix;
uniform sampler2D uShadowMap;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uSkyAmbient;
uniform vec3 uGroundAmbient;
uniform float uAmbientIntensity;
uniform vec3 uCameraPos;
uniform vec3 uFogColor;
uniform float uAoStrength;
uniform float uShadowStrength;
uniform float uExposure;

out vec4 fragColor;

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float computeSoftShadow(vec3 worldPos, vec3 normal, vec3 sunDir) {
  float ndotl = dot(normal, sunDir);
  if (ndotl <= 0.0) {
    return 0.0;
  }

  vec3 offsetPos = worldPos + normal * (0.045 * (1.0 - ndotl * 0.65));
  vec4 lightClip = uLightSpaceMatrix * vec4(offsetPos, 1.0);
  vec3 projCoords = lightClip.xyz / lightClip.w;
  projCoords = projCoords * 0.5 + 0.5;

  if (
    projCoords.x < 0.002 || projCoords.x > 0.998 ||
    projCoords.y < 0.002 || projCoords.y > 0.998 ||
    projCoords.z > 1.0
  ) {
    return 1.0;
  }

  float bias = max(0.0032 * (1.0 - ndotl), 0.00075);
  float currentDepth = projCoords.z - bias;
  vec2 texelSize = 1.0 / vec2(textureSize(uShadowMap, 0));

  float litSum = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      vec2 sampleUv = projCoords.xy + vec2(float(x), float(y)) * texelSize;
      float closestDepth = texture(uShadowMap, sampleUv).r;
      litSum += (currentDepth <= closestDepth) ? 1.0 : 0.0;
    }
  }

  float pcfLit = litSum / 9.0;
  return mix(1.0, pcfLit, clamp(uShadowStrength, 0.0, 1.0));
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uSunDir);
  vec3 V = normalize(uCameraPos - vWorldPos);

  // Convert vertex sRGB color to linear space
  vec3 albedo = pow(max(vColor, vec3(0.0)), vec3(2.2));

  // Baked per-vertex Ambient Occlusion
  float aoFactor = mix(1.0, clamp(vAo, 0.0, 1.0), clamp(uAoStrength, 0.0, 1.0));

  // Soft directional PCF shadow
  float shadow = computeSoftShadow(vWorldPos, N, L);

  // Direct sunlight diffuse + subtle satin highlight
  float ndotl = max(dot(N, L), 0.0);
  vec3 halfVec = L + V;
  float halfLen = length(halfVec);
  vec3 H = halfLen > 0.0001 ? halfVec / halfLen : N;
  float spec = pow(max(dot(N, H), 0.0), 36.0) * 0.08 * smoothstep(0.0, 0.08, ndotl);
  vec3 directLight = (albedo * ndotl + vec3(spec)) * uSunColor * uSunIntensity * shadow * mix(1.0, aoFactor, 0.25);

  // Sky / ground hemisphere ambient lighting
  float hemi = N.y * 0.5 + 0.5;
  vec3 hemiColor = mix(uGroundAmbient, uSkyAmbient, hemi);
  vec3 ambientLight = albedo * hemiColor * uAmbientIntensity * aoFactor;

  // Subtle counter-fill so adjacent orthogonal shadow faces stay distinct
  vec3 fillDir = normalize(vec3(-L.x, 0.42, -L.z));
  float fillNdotL = max(dot(N, fillDir), 0.0);
  vec3 fillLight = albedo * uSkyAmbient * (0.14 * fillNdotL * aoFactor);

  // Emissive self-illumination (glows vibrantly even in night/cyber moods)
  float em = clamp(vEmissive, 0.0, 1.0);
  vec3 emissiveLight = albedo * (em * 2.9) + vec3(em * em * 0.32);

  vec3 linearColor = mix(directLight + ambientLight + fillLight, directLight * 0.25 + emissiveLight, em * 0.85);
  if (em > 0.001) {
    linearColor += emissiveLight * 0.25;
  }

  // Gentle aerial perspective far away
  float dist = length(uCameraPos - vWorldPos);
  float fogFactor = smoothstep(95.0, 240.0, dist) * 0.45;
  vec3 fogLinear = pow(max(uFogColor, vec3(0.0)), vec3(2.2));
  linearColor = mix(linearColor, fogLinear, fogFactor);

  // ACES filmic tone mapping + sRGB gamma output
  vec3 mapped = acesToneMap(linearColor * uExposure);
  vec3 srgb = pow(mapped, vec3(1.0 / 2.2));

  fragColor = vec4(srgb, 1.0);
}
`;

const GRID_VS = `${SHADER_PRECISION_HEADER}
layout(location = 0) in vec3 aPosition;

uniform mat4 uViewProj;

out vec3 vWorldPos;

void main() {
  vWorldPos = aPosition;
  gl_Position = uViewProj * vec4(aPosition, 1.0);
}
`;

const GRID_FS = `${SHADER_PRECISION_HEADER}
in vec3 vWorldPos;

uniform mat4 uLightSpaceMatrix;
uniform sampler2D uShadowMap;
uniform vec3 uSunDir;
uniform vec3 uGridCenter;
uniform vec3 uGridLineColor;
uniform vec3 uGridMajorColor;
uniform vec3 uFloorTint;
uniform float uShadowStrength;
uniform float uFloorShadowAlpha;

out vec4 fragColor;

float gridMask(vec2 coord, float scale, float width) {
  vec2 p = coord / scale;
  vec2 grid = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(0.0001));
  float line = min(grid.x, grid.y);
  return 1.0 - clamp(line / width, 0.0, 1.0);
}

float computeFloorShadow(vec3 worldPos, vec3 sunDir) {
  if (sunDir.y <= 0.02) {
    return 1.0;
  }
  vec4 lightClip = uLightSpaceMatrix * vec4(worldPos + vec3(0.0, 0.03, 0.0), 1.0);
  vec3 projCoords = lightClip.xyz / lightClip.w;
  projCoords = projCoords * 0.5 + 0.5;

  if (
    projCoords.x < 0.002 || projCoords.x > 0.998 ||
    projCoords.y < 0.002 || projCoords.y > 0.998 ||
    projCoords.z > 1.0
  ) {
    return 1.0;
  }

  float currentDepth = projCoords.z - 0.0012;
  vec2 texelSize = 1.0 / vec2(textureSize(uShadowMap, 0));

  float litSum = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float closestDepth = texture(uShadowMap, projCoords.xy + vec2(float(x), float(y)) * texelSize).r;
      litSum += (currentDepth <= closestDepth) ? 1.0 : 0.0;
    }
  }
  return mix(1.0, litSum / 9.0, clamp(uShadowStrength, 0.0, 1.0));
}

void main() {
  vec2 rel = vWorldPos.xz - uGridCenter.xz;
  float dist = length(rel);
  float radialFade = 1.0 - smoothstep(18.0, 48.0, dist);
  if (radialFade <= 0.001) {
    discard;
  }

  float minor = gridMask(vWorldPos.xz, 1.0, 1.05);
  float major = gridMask(vWorldPos.xz, 4.0, 1.35);

  // Subtle origin axis accents
  vec2 axisWidth = max(fwidth(vWorldPos.xz), vec2(0.001));
  float xAxis = 1.0 - clamp(abs(vWorldPos.z) / (axisWidth.y * 1.6), 0.0, 1.0);
  float zAxis = 1.0 - clamp(abs(vWorldPos.x) / (axisWidth.x * 1.6), 0.0, 1.0);

  // Soft shadow cast onto the studio floor
  float floorLit = computeFloorShadow(vWorldPos, normalize(uSunDir));
  float shadowMask = (1.0 - floorLit) * uFloorShadowAlpha;

  vec3 baseColor = uFloorTint * 0.35;
  float baseAlpha = shadowMask * smoothstep(46.0, 16.0, dist);

  vec3 lineColor = mix(uGridLineColor, uGridMajorColor, major);
  lineColor = mix(lineColor, vec3(0.92, 0.36, 0.42), xAxis * 0.72);
  lineColor = mix(lineColor, vec3(0.32, 0.62, 0.96), zAxis * 0.72);

  float lineAlpha = max(minor * 0.28, major * 0.56);
  lineAlpha = max(lineAlpha, max(xAxis, zAxis) * 0.72);
  lineAlpha *= radialFade;

  float outAlpha = clamp(baseAlpha + lineAlpha * (1.0 - baseAlpha * 0.5), 0.0, 0.92);
  if (outAlpha <= 0.004) {
    discard;
  }

  vec3 finalColor = mix(baseColor, lineColor, clamp(lineAlpha / max(outAlpha, 0.001), 0.0, 1.0));
  fragColor = vec4(finalColor, outAlpha);
}
`;

const HOVER_VS = `${SHADER_PRECISION_HEADER}
layout(location = 0) in vec3 aPosition;

uniform mat4 uViewProj;
uniform vec3 uBoxMin;
uniform float uBoxSize;

void main() {
  vec3 worldPos = uBoxMin + aPosition * uBoxSize;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}
`;

const HOVER_FS = `${SHADER_PRECISION_HEADER}
uniform vec4 uColor;

out vec4 fragColor;

void main() {
  fragColor = uColor;
}
`;

const UNIT_CUBE_LINE_VERTS = new Float32Array([
  // Bottom square
  0, 0, 0, 1, 0, 0,
  1, 0, 0, 1, 0, 1,
  1, 0, 1, 0, 0, 1,
  0, 0, 1, 0, 0, 0,
  // Top square
  0, 1, 0, 1, 1, 0,
  1, 1, 0, 1, 1, 1,
  1, 1, 1, 0, 1, 1,
  0, 1, 1, 0, 1, 0,
  // Vertical pillars
  0, 0, 0, 0, 1, 0,
  1, 0, 0, 1, 1, 0,
  1, 0, 1, 1, 1, 1,
  0, 0, 1, 0, 1, 1,
]);

const UNIT_CUBE_TRI_VERTS = new Float32Array([
  // -Z
  0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0,
  // +Z
  0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 1,
  // -X
  0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0,
  // +X
  1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1,
  // -Y
  0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1,
  // +Y
  0, 1, 0, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0,
]);

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function parseHexColor(hex?: string): [number, number, number] {
  if (!hex) {
    return [0.22, 0.74, 0.97];
  }
  const clean = hex.trim().replace(/^#/, '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  } else if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  }
  return [0.22, 0.74, 0.97];
}

function mat4Perspective(
  out: Float32Array,
  fovy: number,
  aspect: number,
  near: number,
  far: number
): Float32Array {
  const f = 1.0 / Math.tan(fovy * 0.5);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

function mat4Ortho(
  out: Float32Array,
  left: number,
  right: number,
  bottom: number,
  top: number,
  near: number,
  far: number
): Float32Array {
  const lr = 1.0 / (left - right);
  const bt = 1.0 / (bottom - top);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = -2 * lr;
  out[5] = -2 * bt;
  out[10] = 2 * nf;
  out[12] = (left + right) * lr;
  out[13] = (top + bottom) * bt;
  out[14] = (far + near) * nf;
  out[15] = 1;
  return out;
}

function mat4LookAt(
  out: Float32Array,
  eyeX: number,
  eyeY: number,
  eyeZ: number,
  centerX: number,
  centerY: number,
  centerZ: number,
  upX: number,
  upY: number,
  upZ: number
): Float32Array {
  let zx = eyeX - centerX;
  let zy = eyeY - centerY;
  let zz = eyeZ - centerZ;
  let zLen = Math.hypot(zx, zy, zz);
  if (zLen < 1e-6) {
    zz = 1;
    zLen = 1;
  }
  zx /= zLen;
  zy /= zLen;
  zz /= zLen;

  let xx = upY * zz - upZ * zy;
  let xy = upZ * zx - upX * zz;
  let xz = upX * zy - upY * zx;
  let xLen = Math.hypot(xx, xy, xz);
  if (xLen < 1e-6) {
    xx = 1;
    xy = 0;
    xz = 0;
  } else {
    xx /= xLen;
    xy /= xLen;
    xz /= xLen;
  }

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  out[0] = xx;
  out[1] = yx;
  out[2] = zx;
  out[3] = 0;
  out[4] = xy;
  out[5] = yy;
  out[6] = zy;
  out[7] = 0;
  out[8] = xz;
  out[9] = yz;
  out[10] = zz;
  out[11] = 0;
  out[12] = -(xx * eyeX + xy * eyeY + xz * eyeZ);
  out[13] = -(yx * eyeX + yy * eyeY + yz * eyeZ);
  out[14] = -(zx * eyeX + zy * eyeY + zz * eyeZ);
  out[15] = 1;
  return out;
}

function mat4Multiply(out: Float32Array, a: Float32Array, b: Float32Array): Float32Array {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

  let b0 = b[0], b1 = b[1], b2 = b[2], b3 = b[3];
  out[0] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
  out[1] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
  out[2] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
  out[3] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

  b0 = b[4]; b1 = b[5]; b2 = b[6]; b3 = b[7];
  out[4] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
  out[5] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
  out[6] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
  out[7] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

  b0 = b[8]; b1 = b[9]; b2 = b[10]; b3 = b[11];
  out[8] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
  out[9] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
  out[10] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
  out[11] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;

  b0 = b[12]; b1 = b[13]; b2 = b[14]; b3 = b[15];
  out[12] = b0 * a00 + b1 * a10 + b2 * a20 + b3 * a30;
  out[13] = b0 * a01 + b1 * a11 + b2 * a21 + b3 * a31;
  out[14] = b0 * a02 + b1 * a12 + b2 * a22 + b3 * a32;
  out[15] = b0 * a03 + b1 * a13 + b2 * a23 + b3 * a33;
  return out;
}

function mat4Invert(out: Float32Array, a: Float32Array): boolean {
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;

  let det =
    b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (Math.abs(det) < 1e-12) {
    return false;
  }
  det = 1.0 / det;

  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return true;
}

export class VoxelWebGL2Engine {
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: VoxelEngineCallbacks;
  private gl: WebGL2RenderingContext | null = null;
  private disposed = false;
  private contextLost = false;
  private rafId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

  // Shader programs
  private shadowProgram: WebGLProgram | null = null;
  private skyProgram: WebGLProgram | null = null;
  private voxelProgram: WebGLProgram | null = null;
  private gridProgram: WebGLProgram | null = null;
  private hoverProgram: WebGLProgram | null = null;

  // Shadow FBO resources
  private shadowFbo: WebGLFramebuffer | null = null;
  private shadowTex: WebGLTexture | null = null;

  // Geometry VAOs & Buffers
  private skyVao: WebGLVertexArrayObject | null = null;

  private voxelVao: WebGLVertexArrayObject | null = null;
  private posBuffer: WebGLBuffer | null = null;
  private normBuffer: WebGLBuffer | null = null;
  private colorBuffer: WebGLBuffer | null = null;
  private aoBuffer: WebGLBuffer | null = null;
  private emissiveBuffer: WebGLBuffer | null = null;
  private indexBuffer: WebGLBuffer | null = null;
  private indexCount = 0;

  private gridVao: WebGLVertexArrayObject | null = null;
  private gridBuffer: WebGLBuffer | null = null;

  private hoverLineVao: WebGLVertexArrayObject | null = null;
  private hoverLineBuffer: WebGLBuffer | null = null;
  private hoverFillVao: WebGLVertexArrayObject | null = null;
  private hoverFillBuffer: WebGLBuffer | null = null;

  // Cached uniform locations
  private shadowUniforms = {
    uLightSpaceMatrix: null as WebGLUniformLocation | null,
  };
  private skyUniforms = {
    uInvViewProj: null as WebGLUniformLocation | null,
    uCameraPos: null as WebGLUniformLocation | null,
    uSunDir: null as WebGLUniformLocation | null,
    uSkyZenith: null as WebGLUniformLocation | null,
    uSkyHorizon: null as WebGLUniformLocation | null,
    uSkyGround: null as WebGLUniformLocation | null,
    uSunColor: null as WebGLUniformLocation | null,
    uSunHaloStrength: null as WebGLUniformLocation | null,
  };
  private voxelUniforms = {
    uViewProj: null as WebGLUniformLocation | null,
    uLightSpaceMatrix: null as WebGLUniformLocation | null,
    uShadowMap: null as WebGLUniformLocation | null,
    uSunDir: null as WebGLUniformLocation | null,
    uSunColor: null as WebGLUniformLocation | null,
    uSunIntensity: null as WebGLUniformLocation | null,
    uSkyAmbient: null as WebGLUniformLocation | null,
    uGroundAmbient: null as WebGLUniformLocation | null,
    uAmbientIntensity: null as WebGLUniformLocation | null,
    uCameraPos: null as WebGLUniformLocation | null,
    uFogColor: null as WebGLUniformLocation | null,
    uAoStrength: null as WebGLUniformLocation | null,
    uShadowStrength: null as WebGLUniformLocation | null,
    uExposure: null as WebGLUniformLocation | null,
  };
  private gridUniforms = {
    uViewProj: null as WebGLUniformLocation | null,
    uLightSpaceMatrix: null as WebGLUniformLocation | null,
    uShadowMap: null as WebGLUniformLocation | null,
    uSunDir: null as WebGLUniformLocation | null,
    uGridCenter: null as WebGLUniformLocation | null,
    uGridLineColor: null as WebGLUniformLocation | null,
    uGridMajorColor: null as WebGLUniformLocation | null,
    uFloorTint: null as WebGLUniformLocation | null,
    uShadowStrength: null as WebGLUniformLocation | null,
    uFloorShadowAlpha: null as WebGLUniformLocation | null,
  };
  private hoverUniforms = {
    uViewProj: null as WebGLUniformLocation | null,
    uBoxMin: null as WebGLUniformLocation | null,
    uBoxSize: null as WebGLUniformLocation | null,
    uColor: null as WebGLUniformLocation | null,
  };

  // Scene & camera state
  private lastMesh: GreedyMeshResult | null = null;
  private lighting: LightingConfig = { ...DEFAULT_LIGHTING };
  private defaultCenter: Vec3 = { x: 0, y: 8, z: 0 };
  private meshCenter: Vec3 = { x: 0, y: 8, z: 0 };
  private meshRadius = 20;
  private floorY = -0.003;
  private hasInitialCenter = false;

  private target: Vec3 = { x: 0, y: 8, z: 0 };
  private yaw = DEFAULT_YAW;
  private pitch = DEFAULT_PITCH;
  private distance = DEFAULT_DISTANCE;

  private hoverVoxel: Vec3 | null = null;
  private hoverColor: [number, number, number] = [0.22, 0.74, 0.97];

  // Reusable scratch matrices
  private readonly viewMat = new Float32Array(16);
  private readonly projMat = new Float32Array(16);
  private readonly viewProjMat = new Float32Array(16);
  private readonly invViewProjMat = new Float32Array(16);
  private readonly lightViewMat = new Float32Array(16);
  private readonly lightProjMat = new Float32Array(16);
  private readonly lightSpaceMat = new Float32Array(16);
  private readonly eyePos: [number, number, number] = [0, 12, 32];
  private readonly sunDir: [number, number, number] = [0.5, 0.75, 0.42];

  // Backing store and telemetry tracking
  private cssHeight = 1;
  private pixelWidth = 1;
  private pixelHeight = 1;
  private lastFrameTime = 0;
  private telemetryAccumMs = 0;
  private telemetryFrames = 0;
  private smoothedFrameMs = 16.67;

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    this.callbacks.onError?.('WebGL2 graphics context was lost.');
  };

  private readonly handleContextRestored = (): void => {
    this.contextLost = false;
    if (this.initializeResources() && this.lastMesh) {
      this.setMesh(this.lastMesh, this.meshCenter);
    }
  };

  constructor(canvas: HTMLCanvasElement, callbacks: VoxelEngineCallbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    const gl = canvas.getContext('webgl2', {
      preserveDrawingBuffer: true,
      antialias: true,
      alpha: false,
      premultipliedAlpha: false,
    });

    if (!gl) {
      this.callbacks.onError?.(
        'WebGL2 is unavailable in this browser or hardware configuration.'
      );
      return;
    }

    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    if (!this.initializeResources()) {
      return;
    }

    this.syncCanvasSize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.syncCanvasSize();
      });
      this.resizeObserver.observe(this.canvas);
    }

    this.lastFrameTime = performance.now();
    this.startLoop();
  }

  public setMesh(mesh: GreedyMeshResult, center?: Vec3): void {
    this.lastMesh = mesh;
    const gl = this.gl;
    if (!gl || this.disposed) {
      return;
    }

    const pos = mesh.positions;
    const norm = mesh.normals;
    const col = mesh.colors;
    const ao = mesh.ao;
    const em = mesh.emissive;
    const indices = mesh.indices;

    this.indexCount = indices.length;

    gl.bindVertexArray(this.voxelVao);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, norm, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.colorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.aoBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, ao, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.emissiveBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, em, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    gl.bindVertexArray(null);

    if (pos.length >= 3) {
      let minX = Infinity;
      let minY = Infinity;
      let minZ = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let maxZ = -Infinity;

      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i];
        const y = pos[i + 1];
        const z = pos[i + 2];
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;
      }

      const computedCenter: Vec3 = {
        x: (minX + maxX) * 0.5,
        y: (minY + maxY) * 0.5,
        z: (minZ + maxZ) * 0.5,
      };
      const dx = maxX - minX;
      const dy = maxY - minY;
      const dz = maxZ - minZ;

      this.meshCenter = center ? { ...center } : computedCenter;
      this.meshRadius = clamp(Math.hypot(dx, dy, dz) * 0.52, 10, 110);
      this.floorY = Math.min(0, Math.floor(minY)) - 0.003;
      this.defaultCenter = { ...this.meshCenter };

      if (!this.hasInitialCenter) {
        this.target = { ...this.meshCenter };
        this.distance = clamp(this.meshRadius * 2.35, 22, 68);
        this.hasInitialCenter = true;
      }
    } else if (center) {
      this.meshCenter = { ...center };
      this.defaultCenter = { ...center };
      this.floorY = -0.003;
    }

    this.updateFloorGridGeometry();
  }

  public setLighting(lighting: LightingConfig): void {
    this.lighting = { ...lighting };
  }

  public setHoverVoxel(pos: Vec3 | null, color?: string): void {
    this.hoverVoxel = pos ? { x: pos.x, y: pos.y, z: pos.z } : null;
    if (color !== undefined) {
      this.hoverColor = parseHexColor(color);
    }
  }

  public orbit(deltaYaw: number, deltaPitch: number): void {
    this.yaw += deltaYaw;
    this.pitch = clamp(this.pitch + deltaPitch, MIN_PITCH, MAX_PITCH);
  }

  public pan(dx: number, dy: number): void {
    const viewHeight = Math.max(240, this.cssHeight);
    const worldPerPixel =
      (2 * this.distance * Math.tan(CAMERA_FOV_RAD * 0.5)) / viewHeight;

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const sinP = Math.sin(this.pitch);
    const cosP = Math.cos(this.pitch);

    // Camera local right vector
    const rightX = cosY;
    const rightY = 0;
    const rightZ = -sinY;

    // Camera local up vector (orthogonal to view direction and right)
    const upX = -sinP * sinY;
    const upY = cosP;
    const upZ = -sinP * cosY;

    const moveX = -dx * worldPerPixel;
    const moveY = dy * worldPerPixel;

    this.target.x += rightX * moveX + upX * moveY;
    this.target.y += rightY * moveX + upY * moveY;
    this.target.z += rightZ * moveX + upZ * moveY;
  }

  public zoom(delta: number): void {
    const clampedDelta = clamp(delta, -400, 400);
    const factor = Math.exp(clampedDelta * 0.0015);
    this.distance = clamp(this.distance * factor, MIN_DISTANCE, MAX_DISTANCE);
  }

  public resetCamera(center?: Vec3): void {
    const targetCenter = center ?? this.defaultCenter;
    this.target = { x: targetCenter.x, y: targetCenter.y, z: targetCenter.z };
    this.yaw = DEFAULT_YAW;
    this.pitch = DEFAULT_PITCH;
    this.distance = clamp(this.meshRadius * 2.35, 22, 68);
    this.hasInitialCenter = true;
  }

  public screenToRay(
    clientX: number,
    clientY: number
  ): { origin: Vec3; dir: Vec3 } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return null;
    }

    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;

    const aspect = rect.width / rect.height;
    this.updateCameraMatrices(aspect);

    if (!mat4Invert(this.invViewProjMat, this.viewProjMat)) {
      return null;
    }

    const nearWorld = this.unprojectNdc(ndcX, ndcY, -1.0);
    const farWorld = this.unprojectNdc(ndcX, ndcY, 1.0);
    if (!nearWorld || !farWorld) {
      return null;
    }

    const dx = farWorld.x - nearWorld.x;
    const dy = farWorld.y - nearWorld.y;
    const dz = farWorld.z - nearWorld.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-7) {
      return null;
    }

    return {
      origin: { x: this.eyePos[0], y: this.eyePos[1], z: this.eyePos[2] },
      dir: { x: dx / len, y: dy / len, z: dz / len },
    };
  }

  public renderToBlob(): Promise<Blob> {
    if (!this.disposed && this.gl && !this.contextLost) {
      this.renderFrame(performance.now());
    }
    return new Promise<Blob>((resolve, reject) => {
      this.canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to encode WebGL2 canvas snapshot to PNG blob.'));
        }
      }, 'image/png');
    });
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored
    );

    const gl = this.gl;
    if (gl) {
      gl.deleteFramebuffer(this.shadowFbo);
      gl.deleteTexture(this.shadowTex);

      gl.deleteVertexArray(this.skyVao);
      gl.deleteVertexArray(this.voxelVao);
      gl.deleteVertexArray(this.gridVao);
      gl.deleteVertexArray(this.hoverLineVao);
      gl.deleteVertexArray(this.hoverFillVao);

      gl.deleteBuffer(this.posBuffer);
      gl.deleteBuffer(this.normBuffer);
      gl.deleteBuffer(this.colorBuffer);
      gl.deleteBuffer(this.aoBuffer);
      gl.deleteBuffer(this.emissiveBuffer);
      gl.deleteBuffer(this.indexBuffer);
      gl.deleteBuffer(this.gridBuffer);
      gl.deleteBuffer(this.hoverLineBuffer);
      gl.deleteBuffer(this.hoverFillBuffer);

      gl.deleteProgram(this.shadowProgram);
      gl.deleteProgram(this.skyProgram);
      gl.deleteProgram(this.voxelProgram);
      gl.deleteProgram(this.gridProgram);
      gl.deleteProgram(this.hoverProgram);
    }

    this.gl = null;
  }

  private initializeResources(): boolean {
    const gl = this.gl;
    if (!gl) {
      return false;
    }

    this.shadowProgram = this.createProgram(SHADOW_VS, SHADOW_FS, 'Shadow');
    this.skyProgram = this.createProgram(SKY_VS, SKY_FS, 'SkyBackdrop');
    this.voxelProgram = this.createProgram(VOXEL_VS, VOXEL_FS, 'VoxelLit');
    this.gridProgram = this.createProgram(GRID_VS, GRID_FS, 'FloorGrid');
    this.hoverProgram = this.createProgram(HOVER_VS, HOVER_FS, 'HoverCursor');

    if (
      !this.shadowProgram ||
      !this.skyProgram ||
      !this.voxelProgram ||
      !this.gridProgram ||
      !this.hoverProgram
    ) {
      return false;
    }

    // Lookup uniform locations
    this.shadowUniforms.uLightSpaceMatrix = gl.getUniformLocation(
      this.shadowProgram,
      'uLightSpaceMatrix'
    );

    this.skyUniforms = {
      uInvViewProj: gl.getUniformLocation(this.skyProgram, 'uInvViewProj'),
      uCameraPos: gl.getUniformLocation(this.skyProgram, 'uCameraPos'),
      uSunDir: gl.getUniformLocation(this.skyProgram, 'uSunDir'),
      uSkyZenith: gl.getUniformLocation(this.skyProgram, 'uSkyZenith'),
      uSkyHorizon: gl.getUniformLocation(this.skyProgram, 'uSkyHorizon'),
      uSkyGround: gl.getUniformLocation(this.skyProgram, 'uSkyGround'),
      uSunColor: gl.getUniformLocation(this.skyProgram, 'uSunColor'),
      uSunHaloStrength: gl.getUniformLocation(
        this.skyProgram,
        'uSunHaloStrength'
      ),
    };

    this.voxelUniforms = {
      uViewProj: gl.getUniformLocation(this.voxelProgram, 'uViewProj'),
      uLightSpaceMatrix: gl.getUniformLocation(
        this.voxelProgram,
        'uLightSpaceMatrix'
      ),
      uShadowMap: gl.getUniformLocation(this.voxelProgram, 'uShadowMap'),
      uSunDir: gl.getUniformLocation(this.voxelProgram, 'uSunDir'),
      uSunColor: gl.getUniformLocation(this.voxelProgram, 'uSunColor'),
      uSunIntensity: gl.getUniformLocation(this.voxelProgram, 'uSunIntensity'),
      uSkyAmbient: gl.getUniformLocation(this.voxelProgram, 'uSkyAmbient'),
      uGroundAmbient: gl.getUniformLocation(
        this.voxelProgram,
        'uGroundAmbient'
      ),
      uAmbientIntensity: gl.getUniformLocation(
        this.voxelProgram,
        'uAmbientIntensity'
      ),
      uCameraPos: gl.getUniformLocation(this.voxelProgram, 'uCameraPos'),
      uFogColor: gl.getUniformLocation(this.voxelProgram, 'uFogColor'),
      uAoStrength: gl.getUniformLocation(this.voxelProgram, 'uAoStrength'),
      uShadowStrength: gl.getUniformLocation(
        this.voxelProgram,
        'uShadowStrength'
      ),
      uExposure: gl.getUniformLocation(this.voxelProgram, 'uExposure'),
    };

    this.gridUniforms = {
      uViewProj: gl.getUniformLocation(this.gridProgram, 'uViewProj'),
      uLightSpaceMatrix: gl.getUniformLocation(
        this.gridProgram,
        'uLightSpaceMatrix'
      ),
      uShadowMap: gl.getUniformLocation(this.gridProgram, 'uShadowMap'),
      uSunDir: gl.getUniformLocation(this.gridProgram, 'uSunDir'),
      uGridCenter: gl.getUniformLocation(this.gridProgram, 'uGridCenter'),
      uGridLineColor: gl.getUniformLocation(this.gridProgram, 'uGridLineColor'),
      uGridMajorColor: gl.getUniformLocation(
        this.gridProgram,
        'uGridMajorColor'
      ),
      uFloorTint: gl.getUniformLocation(this.gridProgram, 'uFloorTint'),
      uShadowStrength: gl.getUniformLocation(
        this.gridProgram,
        'uShadowStrength'
      ),
      uFloorShadowAlpha: gl.getUniformLocation(
        this.gridProgram,
        'uFloorShadowAlpha'
      ),
    };

    this.hoverUniforms = {
      uViewProj: gl.getUniformLocation(this.hoverProgram, 'uViewProj'),
      uBoxMin: gl.getUniformLocation(this.hoverProgram, 'uBoxMin'),
      uBoxSize: gl.getUniformLocation(this.hoverProgram, 'uBoxSize'),
      uColor: gl.getUniformLocation(this.hoverProgram, 'uColor'),
    };

    // Create 1024x1024 DEPTH_COMPONENT24 shadow map FBO
    this.shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.DEPTH_COMPONENT24,
      SHADOW_MAP_SIZE,
      SHADOW_MAP_SIZE,
      0,
      gl.DEPTH_COMPONENT,
      gl.UNSIGNED_INT,
      null
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.NONE);

    this.shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.TEXTURE_2D,
      this.shadowTex,
      0
    );
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);

    const fboStatus = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);

    if (fboStatus !== gl.FRAMEBUFFER_COMPLETE) {
      this.callbacks.onError?.(
        `Shadow framebuffer initialization failed (status: 0x${fboStatus.toString(16)}).`
      );
      return false;
    }

    // Empty VAO for full-screen procedural sky triangle
    this.skyVao = gl.createVertexArray();

    // Main voxel mesh VAO & VBOs
    this.voxelVao = gl.createVertexArray();
    gl.bindVertexArray(this.voxelVao);

    this.posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);

    this.normBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.normBuffer);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);

    this.colorBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.colorBuffer);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);

    this.aoBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.aoBuffer);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 0, 0);

    this.emissiveBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.emissiveBuffer);
    gl.enableVertexAttribArray(4);
    gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 0, 0);

    this.indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);

    gl.bindVertexArray(null);

    // Floor grid quad VAO
    this.gridVao = gl.createVertexArray();
    gl.bindVertexArray(this.gridVao);
    this.gridBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.gridBuffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    this.updateFloorGridGeometry();

    // Hover wireframe VAO
    this.hoverLineVao = gl.createVertexArray();
    gl.bindVertexArray(this.hoverLineVao);
    this.hoverLineBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.hoverLineBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, UNIT_CUBE_LINE_VERTS, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // Hover translucent fill VAO
    this.hoverFillVao = gl.createVertexArray();
    gl.bindVertexArray(this.hoverFillVao);
    this.hoverFillBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.hoverFillBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, UNIT_CUBE_TRI_VERTS, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    return true;
  }

  private updateFloorGridGeometry(): void {
    const gl = this.gl;
    if (!gl || !this.gridBuffer) {
      return;
    }
    const cx = Math.round(this.meshCenter.x);
    const cz = Math.round(this.meshCenter.z);
    const halfSpan = Math.max(56, Math.ceil(this.meshRadius * 2.6));
    const y = this.floorY;

    const verts = new Float32Array([
      cx - halfSpan, y, cz - halfSpan,
      cx + halfSpan, y, cz - halfSpan,
      cx + halfSpan, y, cz + halfSpan,
      cx - halfSpan, y, cz - halfSpan,
      cx + halfSpan, y, cz + halfSpan,
      cx - halfSpan, y, cz + halfSpan,
    ]);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.gridBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  private createShader(type: number, source: string, label: string): WebGLShader | null {
    const gl = this.gl;
    if (!gl) {
      return null;
    }
    const shader = gl.createShader(type);
    if (!shader) {
      this.callbacks.onError?.(`Failed to allocate ${label} shader.`);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader) ?? 'Unknown shader compilation error.';
      gl.deleteShader(shader);
      this.callbacks.onError?.(`${label} shader compile failed: ${log}`);
      return null;
    }
    return shader;
  }

  private createProgram(vsSource: string, fsSource: string, label: string): WebGLProgram | null {
    const gl = this.gl;
    if (!gl) {
      return null;
    }
    const vs = this.createShader(gl.VERTEX_SHADER, vsSource, `${label} VS`);
    if (!vs) {
      return null;
    }
    const fs = this.createShader(gl.FRAGMENT_SHADER, fsSource, `${label} FS`);
    if (!fs) {
      gl.deleteShader(vs);
      return null;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      this.callbacks.onError?.(`Failed to allocate ${label} program.`);
      return null;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program) ?? 'Unknown program link error.';
      gl.deleteProgram(program);
      this.callbacks.onError?.(`${label} program link failed: ${log}`);
      return null;
    }
    return program;
  }

  private syncCanvasSize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, this.canvas.clientWidth || this.canvas.width || 1);
    const height = Math.max(1, this.canvas.clientHeight || this.canvas.height || 1);
    const backingW = Math.max(1, Math.round(width * dpr));
    const backingH = Math.max(1, Math.round(height * dpr));

    this.cssHeight = height;

    if (this.canvas.width !== backingW || this.canvas.height !== backingH) {
      this.canvas.width = backingW;
      this.canvas.height = backingH;
    }
    this.pixelWidth = this.canvas.width;
    this.pixelHeight = this.canvas.height;
  }

  private updateSunDirection(): void {
    const azRad = (this.lighting.sunAzimuth * Math.PI) / 180;
    const elRad = (clamp(this.lighting.sunElevation, 5, 89) * Math.PI) / 180;
    const cosEl = Math.cos(elRad);
    this.sunDir[0] = cosEl * Math.sin(azRad);
    this.sunDir[1] = Math.sin(elRad);
    this.sunDir[2] = cosEl * Math.cos(azRad);
  }

  private updateCameraMatrices(aspect: number): void {
    const cosP = Math.cos(this.pitch);
    this.eyePos[0] = this.target.x + this.distance * cosP * Math.sin(this.yaw);
    this.eyePos[1] = this.target.y + this.distance * Math.sin(this.pitch);
    this.eyePos[2] = this.target.z + this.distance * cosP * Math.cos(this.yaw);

    mat4LookAt(
      this.viewMat,
      this.eyePos[0],
      this.eyePos[1],
      this.eyePos[2],
      this.target.x,
      this.target.y,
      this.target.z,
      0,
      1,
      0
    );

    mat4Perspective(
      this.projMat,
      CAMERA_FOV_RAD,
      Math.max(0.01, aspect),
      CAMERA_NEAR,
      CAMERA_FAR
    );

    mat4Multiply(this.viewProjMat, this.projMat, this.viewMat);
  }

  private updateLightSpaceMatrix(): void {
    const r = Math.max(this.meshRadius * 1.25, 18.0);
    const focusX = this.meshCenter.x;
    const focusY = Math.max(this.meshCenter.y * 0.65, this.floorY + 2.0);
    const focusZ = this.meshCenter.z;

    const lightDist = r * 2.6;
    const lightEyeX = focusX + this.sunDir[0] * lightDist;
    const lightEyeY = focusY + this.sunDir[1] * lightDist;
    const lightEyeZ = focusZ + this.sunDir[2] * lightDist;

    const upX = 0;
    const upY = Math.abs(this.sunDir[1]) > 0.98 ? 0 : 1;
    const upZ = Math.abs(this.sunDir[1]) > 0.98 ? 1 : 0;

    mat4LookAt(
      this.lightViewMat,
      lightEyeX,
      lightEyeY,
      lightEyeZ,
      focusX,
      focusY,
      focusZ,
      upX,
      upY,
      upZ
    );

    mat4Ortho(
      this.lightProjMat,
      -r,
      r,
      -r,
      r,
      0.5,
      lightDist * 2.2
    );

    mat4Multiply(this.lightSpaceMat, this.lightProjMat, this.lightViewMat);
  }

  private unprojectNdc(ndcX: number, ndcY: number, ndcZ: number): Vec3 | null {
    const m = this.invViewProjMat;
    const x = m[0] * ndcX + m[4] * ndcY + m[8] * ndcZ + m[12];
    const y = m[1] * ndcX + m[5] * ndcY + m[9] * ndcZ + m[13];
    const z = m[2] * ndcX + m[6] * ndcY + m[10] * ndcZ + m[14];
    const w = m[3] * ndcX + m[7] * ndcY + m[11] * ndcZ + m[15];
    if (Math.abs(w) < 1e-8) {
      return null;
    }
    return { x: x / w, y: y / w, z: z / w };
  }

  private startLoop(): void {
    const tick = (now: number): void => {
      if (this.disposed) {
        return;
      }

      const rawDtMs = Math.max(0.1, now - this.lastFrameTime);
      this.lastFrameTime = now;
      const dtSec = Math.min(rawDtMs / 1000, 0.05);

      if (this.lighting.autoRotate) {
        this.yaw += dtSec * 0.34;
      }

      if (!this.contextLost) {
        this.renderFrame(now);
      }

      this.smoothedFrameMs = this.smoothedFrameMs * 0.88 + rawDtMs * 0.12;
      this.telemetryAccumMs += rawDtMs;
      this.telemetryFrames += 1;

      if (this.telemetryAccumMs >= 250) {
        const fps = Math.round((this.telemetryFrames * 1000) / this.telemetryAccumMs);
        this.callbacks.onTelemetry?.({
          fps,
          frameMs: Number(this.smoothedFrameMs.toFixed(1)),
          width: this.pixelWidth,
          height: this.pixelHeight,
        });
        this.telemetryAccumMs = 0;
        this.telemetryFrames = 0;
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private renderFrame(nowMs: number): void {
    const gl = this.gl;
    if (!gl || this.disposed || this.contextLost) {
      return;
    }

    this.syncCanvasSize();
    if (this.pixelWidth <= 0 || this.pixelHeight <= 0) {
      return;
    }

    const aspect = this.pixelWidth / this.pixelHeight;
    this.updateSunDirection();
    this.updateCameraMatrices(aspect);
    this.updateLightSpaceMatrix();
    mat4Invert(this.invViewProjMat, this.viewProjMat);

    const palette = MOOD_PALETTES[this.lighting.mood] ?? MOOD_PALETTES.daylight;

    // -------------------------------------------------------------------------
    // Pass 1: Directional Shadow Map Depth Pass (1024x1024 DEPTH_COMPONENT24)
    // -------------------------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
    gl.viewport(0, 0, SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    gl.colorMask(false, false, false, false);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.clearDepth(1.0);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    if (this.indexCount > 0 && this.shadowProgram) {
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 3.0);

      gl.useProgram(this.shadowProgram);
      gl.uniformMatrix4fv(
        this.shadowUniforms.uLightSpaceMatrix,
        false,
        this.lightSpaceMat
      );
      gl.bindVertexArray(this.voxelVao);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(null);

      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // -------------------------------------------------------------------------
    // Pass 2: Sky / Studio Gradient Backdrop
    // -------------------------------------------------------------------------
    gl.viewport(0, 0, this.pixelWidth, this.pixelHeight);
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);

    if (this.skyProgram) {
      gl.useProgram(this.skyProgram);
      gl.uniformMatrix4fv(
        this.skyUniforms.uInvViewProj,
        false,
        this.invViewProjMat
      );
      gl.uniform3fv(this.skyUniforms.uCameraPos, this.eyePos);
      gl.uniform3fv(this.skyUniforms.uSunDir, this.sunDir);
      gl.uniform3fv(this.skyUniforms.uSkyZenith, palette.skyZenith);
      gl.uniform3fv(this.skyUniforms.uSkyHorizon, palette.skyHorizon);
      gl.uniform3fv(this.skyUniforms.uSkyGround, palette.skyGround);
      gl.uniform3fv(this.skyUniforms.uSunColor, palette.sunColor);
      gl.uniform1f(
        this.skyUniforms.uSunHaloStrength,
        palette.sunHaloStrength
      );
      gl.bindVertexArray(this.skyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    }

    // Clear depth after sky backdrop before 3D geometry
    gl.depthMask(true);
    gl.clearDepth(1.0);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);

    // Bind shadow texture once on unit 0 for voxel & floor passes
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);

    // -------------------------------------------------------------------------
    // Pass 3: Main Shadow-Mapped Voxel Mesh Pass
    // -------------------------------------------------------------------------
    if (this.indexCount > 0 && this.voxelProgram) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.frontFace(gl.CCW);

      gl.useProgram(this.voxelProgram);
      gl.uniformMatrix4fv(this.voxelUniforms.uViewProj, false, this.viewProjMat);
      gl.uniformMatrix4fv(
        this.voxelUniforms.uLightSpaceMatrix,
        false,
        this.lightSpaceMat
      );
      gl.uniform1i(this.voxelUniforms.uShadowMap, 0);
      gl.uniform3fv(this.voxelUniforms.uSunDir, this.sunDir);
      gl.uniform3fv(this.voxelUniforms.uSunColor, palette.sunColor);
      gl.uniform1f(this.voxelUniforms.uSunIntensity, palette.sunIntensity);
      gl.uniform3fv(this.voxelUniforms.uSkyAmbient, palette.skyAmbient);
      gl.uniform3fv(this.voxelUniforms.uGroundAmbient, palette.groundAmbient);
      gl.uniform1f(
        this.voxelUniforms.uAmbientIntensity,
        palette.ambientIntensity
      );
      gl.uniform3fv(this.voxelUniforms.uCameraPos, this.eyePos);
      gl.uniform3fv(this.voxelUniforms.uFogColor, palette.fogColor);
      gl.uniform1f(this.voxelUniforms.uAoStrength, this.lighting.aoStrength);
      gl.uniform1f(
        this.voxelUniforms.uShadowStrength,
        this.lighting.shadowStrength
      );
      gl.uniform1f(this.voxelUniforms.uExposure, palette.exposure);

      gl.bindVertexArray(this.voxelVao);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_INT, 0);
      gl.bindVertexArray(null);
      gl.disable(gl.CULL_FACE);
    }

    // -------------------------------------------------------------------------
    // Pass 4: Crisp Procedural 3D Floor Grid + Ground Contact Shadow
    // -------------------------------------------------------------------------
    if (this.lighting.showGrid && this.gridProgram) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);

      gl.useProgram(this.gridProgram);
      gl.uniformMatrix4fv(this.gridUniforms.uViewProj, false, this.viewProjMat);
      gl.uniformMatrix4fv(
        this.gridUniforms.uLightSpaceMatrix,
        false,
        this.lightSpaceMat
      );
      gl.uniform1i(this.gridUniforms.uShadowMap, 0);
      gl.uniform3fv(this.gridUniforms.uSunDir, this.sunDir);
      gl.uniform3f(
        this.gridUniforms.uGridCenter,
        this.meshCenter.x,
        this.floorY,
        this.meshCenter.z
      );
      gl.uniform3fv(this.gridUniforms.uGridLineColor, palette.gridLine);
      gl.uniform3fv(this.gridUniforms.uGridMajorColor, palette.gridMajor);
      gl.uniform3fv(this.gridUniforms.uFloorTint, palette.floorTint);
      gl.uniform1f(
        this.gridUniforms.uShadowStrength,
        this.lighting.shadowStrength
      );
      gl.uniform1f(
        this.gridUniforms.uFloorShadowAlpha,
        palette.floorShadowAlpha
      );

      gl.bindVertexArray(this.gridVao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.bindVertexArray(null);
    }

    gl.bindTexture(gl.TEXTURE_2D, null);

    // -------------------------------------------------------------------------
    // Pass 5: Glowing Hover Voxel Cursor Box
    // -------------------------------------------------------------------------
    if (this.hoverVoxel && this.hoverProgram) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);

      const pulse = 0.84 + 0.16 * Math.sin(nowMs * 0.0065);
      const pad = 0.018;
      const boxSize = 1.0 + pad * 2.0;

      gl.useProgram(this.hoverProgram);
      gl.uniformMatrix4fv(
        this.hoverUniforms.uViewProj,
        false,
        this.viewProjMat
      );
      gl.uniform3f(
        this.hoverUniforms.uBoxMin,
        this.hoverVoxel.x - pad,
        this.hoverVoxel.y - pad,
        this.hoverVoxel.z - pad
      );
      gl.uniform1f(this.hoverUniforms.uBoxSize, boxSize);

      // Soft tinted translucent volume preview
      gl.uniform4f(
        this.hoverUniforms.uColor,
        this.hoverColor[0],
        this.hoverColor[1],
        this.hoverColor[2],
        0.18 * pulse
      );
      gl.bindVertexArray(this.hoverFillVao);
      gl.drawArrays(gl.TRIANGLES, 0, 36);

      // Crisp luminous wireframe outline
      const glowR = Math.min(1.0, this.hoverColor[0] * 0.72 + 0.35);
      const glowG = Math.min(1.0, this.hoverColor[1] * 0.72 + 0.35);
      const glowB = Math.min(1.0, this.hoverColor[2] * 0.72 + 0.35);
      gl.uniform4f(
        this.hoverUniforms.uColor,
        glowR,
        glowG,
        glowB,
        0.96 * pulse
      );
      gl.bindVertexArray(this.hoverLineVao);
      gl.drawArrays(gl.LINES, 0, 24);
      gl.bindVertexArray(null);
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }
}
