import * as THREE from 'three';
import { TrackTheme } from '../data/tracks';

let sharedNoiseTex: THREE.DataTexture | null = null;

/**
 * Builds a single cached, seamless tileable 256x256 multi-octave fBm RGBA noise DataTexture.
 * Replaces expensive per-pixel procedural fBm loops with 2 fast hardware-bilinear texture taps
 * while giving smoother, richer Mario Kart 8 volumetric clouds, surf foam, and magma veins!
 */
function getSharedNoiseTexture(): THREE.DataTexture {
  if (sharedNoiseTex) return sharedNoiseTex;

  const size = 256;
  const data = new Uint8Array(size * size * 4);

  // Periodic value noise helper (tiles seamlessly at any integer period)
  const hash2 = (x: number, y: number, seed: number): number => {
    const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  const tileNoise = (u: number, v: number, period: number, seed: number): number => {
    const x = u * period;
    const y = v * period;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);

    const ix0 = ((x0 % period) + period) % period;
    const iy0 = ((y0 % period) + period) % period;
    const ix1 = (ix0 + 1) % period;
    const iy1 = (iy0 + 1) % period;

    const a = hash2(ix0, iy0, seed);
    const b = hash2(ix1, iy0, seed);
    const c = hash2(ix0, iy1, seed);
    const d = hash2(ix1, iy1, seed);

    return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
  };

  const fbmTile = (u: number, v: number, basePeriod: number, seed: number): number => {
    let val = 0;
    let amp = 0.52;
    let norm = 0;
    let p = basePeriod;
    for (let o = 0; o < 4; o++) {
      val += amp * tileNoise(u, v, p, seed + o * 19.3);
      norm += amp;
      p *= 2;
      amp *= 0.5;
    }
    return val / norm;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      const r = fbmTile(u, v, 4, 1.0); // Smooth macro clouds / magma flow
      const g = fbmTile(u, v, 8, 37.0); // Medium billows / domain warp
      const b = fbmTile(u, v, 16, 91.0); // Fine wisps / sea foam
      const a = Math.abs(r * 2 - 1); // Ridged cracks / highlights

      data[idx] = Math.max(0, Math.min(255, Math.round(r * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      data[idx + 3] = Math.max(0, Math.min(255, Math.round((1 - a) * 255)));
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  sharedNoiseTex = tex;
  return tex;
}

/**
 * Lightweight 64x64 native CubeTexture for crisp hardware sky+sun reflections
 * on car paint, chrome exhausts, alloy rims, gold coins, and Warp Pipes at 60fps!
 */
export function createEnvCubeTexture(theme: TrackTheme): THREE.CubeTexture {
  const size = 64;
  const makeFace = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    draw(ctx);
    return c;
  };

  const skyTop =
    theme === 'bowsers_castle' ? '#2a0808' :
    theme === 'rainbow_road' ? '#080a26' :
    theme === 'koopa_beach' ? '#0ea5e9' : '#1d78e0';
  const horizon =
    theme === 'bowsers_castle' ? '#ea580c' :
    theme === 'rainbow_road' ? '#a855f7' :
    theme === 'koopa_beach' ? '#bae6fd' : '#d8f0ff';
  const ground =
    theme === 'bowsers_castle' ? '#9a3412' :
    theme === 'rainbow_road' ? '#1e1b4b' :
    theme === 'koopa_beach' ? '#0891b2' : '#334155';

  const sideFace = (withSun = false) =>
    makeFace((ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, skyTop);
      g.addColorStop(0.47, horizon);
      g.addColorStop(0.51, '#ffffff');
      g.addColorStop(0.56, ground);
      g.addColorStop(1, '#111827');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      if (withSun) {
        const sg = ctx.createRadialGradient(36, 18, 2, 36, 18, 20);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.35, 'rgba(255,248,210,0.85)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, size, size);
      }
    });

  const topFace = makeFace((ctx) => {
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 44);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, horizon);
    g.addColorStop(1, skyTop);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });

  const bottomFace = makeFace((ctx) => {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, size, size);
  });

  const cube = new THREE.CubeTexture([
    sideFace(true),
    sideFace(false),
    topFace,
    bottomFace,
    sideFace(false),
    sideFace(true),
  ]);
  cube.colorSpace = THREE.SRGBColorSpace;
  cube.needsUpdate = true;
  return cube;
}

/**
 * Custom GLSL Atmospheric Rayleigh/Mie Sky Dome using pre-baked seamless fBm noise texture:
 * Directional sun-lit cumulus clouds (Mario Circuit / Koopa Beach), volcanic ash glow (Bowser's Castle),
 * and deep cosmic nebula + twinkling stars (Rainbow Road) — ultra-fast 2-tap GPU shader!
 */
export function createAtmosphericSkyMaterial(theme: TrackTheme): THREE.ShaderMaterial {
  const mode =
    theme === 'mario_circuit' ? 0 :
    theme === 'koopa_beach' ? 1 :
    theme === 'bowsers_castle' ? 2 : 3;

  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uMode: { value: mode },
      uSunDir: { value: new THREE.Vector3(0.52, 0.42, -0.74).normalize() },
      uNoiseTex: { value: getSharedNoiseTexture() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform int uMode;
      uniform vec3 uSunDir;
      uniform sampler2D uNoiseTex;
      varying vec3 vWorldDir;

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = vec3(0.0);

        if (uMode == 0 || uMode == 1) {
          // Mario Kart 8 vivid Rayleigh/Mie daytime sky gradient
          vec3 zenith = (uMode == 0) ? vec3(0.07, 0.38, 0.86) : vec3(0.03, 0.46, 0.86);
          vec3 midSky = (uMode == 0) ? vec3(0.35, 0.70, 0.98) : vec3(0.24, 0.78, 0.98);
          vec3 horizon = (uMode == 0) ? vec3(0.84, 0.94, 1.0) : vec3(0.75, 0.96, 1.0);

          col = mix(horizon, midSky, pow(h, 0.42));
          col = mix(col, zenith, pow(h, 1.15));

          // Radiant sun disc + warm Mie atmospheric scatter halo
          float sunDot = max(dot(dir, uSunDir), 0.0);
          col += vec3(1.0, 0.92, 0.70) * pow(sunDot, 10.0) * 0.42;
          col += vec3(1.0, 0.99, 0.90) * smoothstep(0.996, 0.999, sunDot) * 1.45;

          // Sun-lit volumetric-look cumulus cloud deck (2 fast hardware texture taps!)
          if (dir.y > 0.02) {
            vec2 uv = dir.xz / (dir.y + 0.28) * 0.24 + vec2(uTime * 0.0025, uTime * 0.0008);
            vec4 n1 = texture2D(uNoiseTex, uv);
            vec4 n2 = texture2D(uNoiseTex, uv * 2.15 + vec2(0.18, -0.11));
            float density = n1.r * 0.68 + n1.g * 0.22 + n2.b * 0.14;

            // Directional self-shadowing: sample slightly toward sun for bright tops & blue-grey bellies
            vec2 sunUv = uv + uSunDir.xz * 0.018;
            float sunDensity = texture2D(uNoiseTex, sunUv).r;
            float lit = clamp(0.62 + (density - sunDensity) * 3.8 + sunDot * 0.35, 0.0, 1.0);

            float cloudMask = smoothstep(0.50, 0.72, density);
            cloudMask *= smoothstep(0.02, 0.17, dir.y);

            vec3 cloudShadow = vec3(0.66, 0.78, 0.93);
            vec3 cloudBright = vec3(1.0, 0.99, 0.96);
            vec3 cloudCol = mix(cloudShadow, cloudBright, lit);
            // Warm silver-lining near sun
            cloudCol += vec3(1.0, 0.95, 0.80) * pow(sunDot, 6.0) * 0.22;

            col = mix(col, cloudCol, cloudMask * 0.94);
          }
        } else if (uMode == 2) {
          // Bowser's Castle dramatic volcanic sky with molten orange horizon & drifting ash smoke
          vec3 zenith = vec3(0.06, 0.02, 0.04);
          vec3 midSky = vec3(0.36, 0.07, 0.04);
          vec3 horizon = vec3(0.95, 0.34, 0.06);
          col = mix(horizon, midSky, pow(h, 0.45));
          col = mix(col, zenith, pow(h, 1.1));

          if (dir.y > 0.01) {
            vec2 uv = dir.xz / (dir.y + 0.34) * 0.26 + vec2(uTime * 0.005, -uTime * 0.003);
            vec4 n = texture2D(uNoiseTex, uv);
            float ash = n.r * 0.65 + n.g * 0.35;
            float emberGlow = smoothstep(0.56, 0.82, ash) * (1.0 - h) * 0.65;
            col = mix(col, vec3(0.11, 0.04, 0.05), smoothstep(0.46, 0.76, ash) * 0.58);
            col += vec3(1.0, 0.40, 0.08) * emberGlow;
          }
        } else {
          // Rainbow Road deep cosmic nebula + sparkling multi-color stars
          vec3 zenith = vec3(0.015, 0.02, 0.08);
          vec3 horizon = vec3(0.10, 0.06, 0.26);
          col = mix(horizon, zenith, pow(abs(dir.y), 0.55));

          vec2 uv = vec2(atan(dir.z, dir.x) * 0.16, dir.y * 0.45);
          vec4 n1 = texture2D(uNoiseTex, uv + vec2(uTime * 0.0015, 0.0));
          vec4 n2 = texture2D(uNoiseTex, uv * 1.8 - vec2(0.0, uTime * 0.0012));
          col += vec3(0.68, 0.14, 0.58) * smoothstep(0.46, 0.82, n1.r) * 0.48;
          col += vec3(0.12, 0.56, 0.94) * smoothstep(0.48, 0.84, n2.g) * 0.42;

          // Razor-sharp pinpoint twinkling cosmic starfield (1-tap cell hash, zero loops!)
          vec2 sg = vec2(atan(dir.z, dir.x) * 32.0, asin(clamp(dir.y, -1.0, 1.0)) * 32.0);
          vec2 cell = floor(sg);
          vec2 f = fract(sg) - 0.5;
          float rnd = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
          if (rnd > 0.84) {
            vec2 off = vec2(fract(rnd * 17.3) - 0.5, fract(rnd * 31.7) - 0.5) * 0.55;
            float d = length(f - off);
            float star = smoothstep(0.085, 0.015, d);
            float twinkle = 0.65 + 0.35 * sin(uTime * 4.5 + rnd * 90.0);
            vec3 sCol = (rnd > 0.95) ? vec3(1.0, 0.93, 0.62) : (rnd > 0.90) ? vec3(0.68, 0.90, 1.0) : vec3(1.0);
            col += sCol * star * twinkle * 1.85;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Custom GLSL Tropical Ocean Water Shader (Koopa Troopa Beach):
 * Animated turquoise-to-cobalt depth gradient, sparkling sun specular waves, Fresnel sky bounce,
 * and textured organic foaming surf waves lapping along the island shoreline!
 */
export function createTropicalWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.52, 0.42, -0.74).normalize() },
      uIslandCenter: { value: new THREE.Vector2(110, -15) },
      uNoiseTex: { value: getSharedNoiseTexture() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec2 uIslandCenter;
      uniform sampler2D uNoiseTex;
      varying vec3 vWorldPos;

      float wave(vec2 p, float t) {
        return sin(p.x * 0.14 + t * 1.6) * cos(p.y * 0.12 - t * 1.3) * 0.5
             + sin((p.x + p.y) * 0.24 - t * 2.2) * 0.3
             + cos((p.x - p.y * 1.3) * 0.38 + t * 2.8) * 0.2;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float distFromCenter = length(p - uIslandCenter);

        // Shallow turquoise lagoon near beach -> rich deep tropical cobalt ocean far away
        float depthFactor = smoothstep(300.0, 620.0, distFromCenter);
        vec3 shallowCol = vec3(0.08, 0.82, 0.90);
        vec3 deepCol = vec3(0.02, 0.33, 0.68);
        vec3 waterCol = mix(shallowCol, deepCol, depthFactor);

        // Animated surface normal + subtle noise caustics
        float eps = 0.65;
        float w0 = wave(p, uTime);
        float wx = wave(p + vec2(eps, 0.0), uTime);
        float wz = wave(p + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3((w0 - wx) * 0.36, 1.0, (w0 - wz) * 0.36));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

        waterCol = mix(waterCol, vec3(0.75, 0.94, 1.0), fresnel * 0.45);
        waterCol += vec3(1.0, 0.98, 0.86) * spec * 1.5;
        waterCol += vec3(0.55, 0.94, 1.0) * smoothstep(0.45, 0.92, w0) * 0.18;

        // Textured foaming surf waves lapping along the island shoreline!
        float shoreBand = smoothstep(365.0, 305.0, distFromCenter) * smoothstep(285.0, 312.0, distFromCenter);
        float foamNoise = texture2D(uNoiseTex, p * 0.012 + vec2(uTime * 0.015, -uTime * 0.01)).b;
        float surfRipple = sin(distFromCenter * 0.42 - uTime * 2.8 + w0 * 2.6);
        float foam = shoreBand * smoothstep(0.15, 0.82, surfRipple * 0.65 + foamNoise * 0.85);
        waterCol = mix(waterCol, vec3(0.96, 0.99, 1.0), clamp(foam, 0.0, 0.94));

        // Distance aerial haze
        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = smoothstep(340.0, 1100.0, camDist);
        waterCol = mix(waterCol, vec3(0.68, 0.91, 1.0), fogAmt);

        gl_FragColor = vec4(waterCol, 1.0);
      }
    `,
  });
}

/**
 * Custom GLSL Molten Magma Lava Shader (Bowser's Castle):
 * 2-tap domain-warped dark cooled basalt crust plates drifting over pulsing incandescent fissures!
 */
export function createMoltenLavaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNoiseTex: { value: getSharedNoiseTexture() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uNoiseTex;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz * 0.0055;
        vec4 n1 = texture2D(uNoiseTex, p + vec2(uTime * 0.008, -uTime * 0.005));
        vec2 warp = (n1.rg - 0.5) * 0.22;
        vec4 n2 = texture2D(uNoiseTex, p * 1.6 + warp + vec2(-uTime * 0.006, uTime * 0.007));

        // Cooled dark basalt crust vs incandescent magma fissures
        vec3 crust = vec3(0.13, 0.035, 0.035);
        vec3 redMagma = vec3(0.90, 0.14, 0.02);
        vec3 orangeGlow = vec3(1.0, 0.54, 0.04);
        vec3 whiteHot = vec3(1.0, 0.95, 0.58);

        float heat = clamp((n2.r * 0.65 + n2.a * 0.45) * 1.25 + sin(uTime * 2.4 + n1.g * 8.0) * 0.07, 0.0, 1.0);
        vec3 col = mix(crust, redMagma, smoothstep(0.38, 0.56, heat));
        col = mix(col, orangeGlow, smoothstep(0.56, 0.74, heat));
        col = mix(col, whiteHot, smoothstep(0.76, 0.92, heat));

        // Volcanic red horizon haze
        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = smoothstep(220.0, 860.0, camDist);
        col = mix(col, vec3(0.32, 0.08, 0.05), fogAmt);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
