import * as THREE from 'three';
import { TrackTheme } from '../data/tracks';
import { markShared } from '../utils/dispose';

let sharedNoiseTex: THREE.DataTexture | null = null;
const envCubeCache = new Map<TrackTheme, THREE.CubeTexture>();

/**
 * Builds a single cached, seamless tileable 256x256 multi-octave fBm RGBA noise DataTexture.
 * Powers volumetric sunlit clouds, underwater caustics, sea foam, magma crust, aurora nebulae,
 * and cascading waterfalls with ultra-fast hardware-bilinear texture lookups!
 */
export function getSharedNoiseTexture(): THREE.DataTexture {
  if (sharedNoiseTex) return sharedNoiseTex;

  const size = 256;
  const data = new Uint8Array(size * size * 4);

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
      const r = fbmTile(u, v, 4, 1.0);   // Smooth macro clouds / magma flow
      const g = fbmTile(u, v, 8, 37.0);  // Medium billows / domain warp
      const b = fbmTile(u, v, 16, 91.0); // Fine wisps / foam / caustics
      const a = 1 - Math.abs(r * 2 - 1); // Ridged cracks / luminous veins

      data[idx] = Math.max(0, Math.min(255, Math.round(r * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      data[idx + 3] = Math.max(0, Math.min(255, Math.round(a * 255)));
    }
  }

  const tex = markShared(new THREE.DataTexture(data, size, size, THREE.RGBAFormat));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  sharedNoiseTex = tex;
  return tex;
}

/**
 * Lightweight 64x64 automotive-grade native CubeTexture with crisp horizon specular band & sun disc
 * for authentic Mario Kart 8 clearcoat paint, chrome exhausts, alloy rims, coins, and Warp Pipes.
 */
export function createEnvCubeTexture(theme: TrackTheme): THREE.CubeTexture {
  const cached = envCubeCache.get(theme);
  if (cached) return cached;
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
    theme === 'bowsers_castle' ? '#1e0506' :
    theme === 'rainbow_road' ? '#050724' :
    theme === 'koopa_beach' || theme === 'pickleball_club' ? '#0284c7' :
    theme === 'dmv_driftway' ? '#475569' :
    theme === 'mega_mart' ? '#2563eb' :
    theme === 'hoa_cul_de_sac' ? '#2482e0' : '#1565d8';
  const horizon =
    theme === 'bowsers_castle' ? '#f97316' :
    theme === 'rainbow_road' ? '#c084fc' :
    theme === 'koopa_beach' || theme === 'pickleball_club' ? '#bae6fd' :
    theme === 'dmv_driftway' ? '#cbd5e1' :
    theme === 'mega_mart' ? '#f1f5f9' :
    theme === 'hoa_cul_de_sac' ? '#e8f6ff' : '#d8f0ff';
  const ground =
    theme === 'bowsers_castle' ? '#7c2d12' :
    theme === 'rainbow_road' ? '#1e1b4b' :
    theme === 'koopa_beach' ? '#0891b2' :
    theme === 'pickleball_club' ? '#15803d' :
    theme === 'dmv_driftway' ? '#334155' :
    theme === 'mega_mart' ? '#475569' :
    theme === 'hoa_cul_de_sac' ? '#2e6b2a' : '#1e293b';

  const sideFace = (withSun = false) =>
    makeFace((ctx) => {
      const g = ctx.createLinearGradient(0, 0, 0, size);
      g.addColorStop(0, skyTop);
      g.addColorStop(0.42, horizon);
      g.addColorStop(0.49, '#ffffff');
      g.addColorStop(0.53, ground);
      g.addColorStop(1, '#090d16');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      if (withSun) {
        const sg = ctx.createRadialGradient(36, 16, 1, 36, 16, 18);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.4, 'rgba(255,246,205,0.9)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(0, 0, size, size);
      }
    });

  const topFace = makeFace((ctx) => {
    const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 42);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, horizon);
    g.addColorStop(1, skyTop);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  });

  const bottomFace = makeFace((ctx) => {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, size, size);
  });

  const cube = markShared(
    new THREE.CubeTexture([
      sideFace(true),
      sideFace(false),
      topFace,
      bottomFace,
      sideFace(false),
      sideFace(true),
    ]),
  );
  cube.colorSpace = THREE.SRGBColorSpace;
  cube.needsUpdate = true;
  envCubeCache.set(theme, cube);
  return cube;
}

/**
 * AAA Custom GLSL Atmospheric Sky Dome:
 * Supports course themes plus dynamic Weather/Time-of-Day overrides (Sunset, Midnight Neon, Rainstorm).
 */
export function createAtmosphericSkyMaterial(
  theme: TrackTheme,
  weather: 'clear' | 'sunset' | 'night' | 'rain' = 'clear',
): THREE.ShaderMaterial {
  let mode =
    theme === 'mario_circuit' || theme === 'hoa_cul_de_sac' || theme === 'mega_mart' || theme === 'dmv_driftway' ? 0 :
    theme === 'koopa_beach' || theme === 'pickleball_club' ? 1 :
    theme === 'bowsers_castle' ? 2 : 3;
  if (weather === 'night') mode = 3;
  else if (weather === 'sunset' && theme !== 'rainbow_road') mode = 2;

  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uMode: { value: mode },
      uSunDir: {
        value: new THREE.Vector3(
          weather === 'sunset' ? 0.82 : 0.48,
          weather === 'sunset' ? 0.14 : 0.36,
          -0.80,
        ).normalize(),
      },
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
          // Mario Kart 8 Deluxe vivid sunlit Rayleigh/Mie sky dome
          vec3 zenith = (uMode == 0) ? vec3(0.05, 0.33, 0.84) : vec3(0.01, 0.43, 0.86);
          vec3 midSky = (uMode == 0) ? vec3(0.28, 0.67, 0.99) : vec3(0.18, 0.77, 0.99);
          vec3 horizon = (uMode == 0) ? vec3(0.84, 0.94, 1.0) : vec3(0.76, 0.96, 1.0);

          col = mix(horizon, midSky, pow(h, 0.38));
          col = mix(col, zenith, pow(h, 1.12));

          // Radiant sun disc + warm golden Mie atmospheric scatter + soft horizon glow
          float sunDot = max(dot(dir, uSunDir), 0.0);
          col += vec3(1.0, 0.88, 0.62) * pow(sunDot, 4.0) * 0.22;
          col += vec3(1.0, 0.93, 0.74) * pow(sunDot, 18.0) * 0.55;
          col += vec3(1.0, 0.99, 0.92) * smoothstep(0.9955, 0.9990, sunDot) * 1.85;

          if (dir.y > 0.015) {
            // High-altitude silky cirrus wisps
            vec2 cirUv = dir.xz / (dir.y + 0.45) * 0.14 + vec2(uTime * 0.0012, -uTime * 0.0005);
            float cirrus = smoothstep(0.56, 0.86, texture2D(uNoiseTex, cirUv * vec2(1.8, 0.65)).b);
            col = mix(col, vec3(0.96, 0.98, 1.0), cirrus * 0.24 * smoothstep(0.04, 0.32, dir.y));

            // Dramatic Mario Kart 8 sunlit volumetric cumulus deck
            vec2 uv = dir.xz / (dir.y + 0.26) * 0.22 + vec2(uTime * 0.0024, uTime * 0.0008);
            vec4 n1 = texture2D(uNoiseTex, uv);
            vec4 n2 = texture2D(uNoiseTex, uv * 2.15 + vec2(0.18, -0.11));
            float density = n1.r * 0.65 + n1.g * 0.24 + n2.b * 0.15;

            // Directional self-shadowing toward sun for crisp sculpted cumulus ridges & cool blue undersides
            vec2 sunUv = uv + uSunDir.xz * 0.022;
            float sunDensity = texture2D(uNoiseTex, sunUv).r;
            float lit = clamp(0.58 + (density - sunDensity) * 4.4 + sunDot * 0.36, 0.0, 1.0);

            float cloudMask = smoothstep(0.49, 0.70, density);
            cloudMask *= smoothstep(0.015, 0.16, dir.y);

            vec3 cloudShadow = (uMode == 0) ? vec3(0.62, 0.75, 0.92) : vec3(0.60, 0.78, 0.93);
            vec3 cloudBright = vec3(1.0, 0.99, 0.95);
            vec3 cloudCol = mix(cloudShadow, cloudBright, lit);
            // Golden silver-lining scatter around sun
            cloudCol += vec3(1.0, 0.94, 0.74) * pow(sunDot, 5.0) * 0.32;

            col = mix(col, cloudCol, cloudMask * 0.95);
          }
        } else if (uMode == 2) {
          // Bowser's Castle dramatic volcanic sky: crimson-orange magma horizon, billowing ash & lightning!
          vec3 zenith = vec3(0.04, 0.015, 0.035);
          vec3 midSky = vec3(0.32, 0.06, 0.035);
          vec3 horizon = vec3(0.98, 0.36, 0.05);
          col = mix(horizon, midSky, pow(h, 0.42));
          col = mix(col, zenith, pow(h, 1.08));

          if (dir.y > 0.005) {
            vec2 uv = dir.xz / (dir.y + 0.30) * 0.25 + vec2(uTime * 0.0055, -uTime * 0.003);
            vec4 n = texture2D(uNoiseTex, uv);
            float ash = n.r * 0.62 + n.g * 0.38;
            float emberUnder = smoothstep(0.50, 0.80, ash) * pow(1.0 - h, 1.35) * 0.78;
            col = mix(col, vec3(0.09, 0.03, 0.04), smoothstep(0.44, 0.74, ash) * 0.68);
            col += vec3(1.0, 0.42, 0.08) * emberUnder;

            // Subtle periodic volcanic cloud-to-cloud lightning flash!
            float flashWave = pow(max(0.0, sin(uTime * 0.95) * sin(uTime * 3.7 + 1.1)), 16.0);
            float boltSpot = smoothstep(0.72, 0.90, n.a) * smoothstep(0.15, 0.55, dir.y);
            col += vec3(1.0, 0.78, 0.45) * flashWave * boltSpot * 2.4;
          }
        } else {
          // Rainbow Road deep cosmic space + flowing iridescent Aurora Nebula + multi-tier pinpoint stars!
          vec3 zenith = vec3(0.01, 0.012, 0.06);
          vec3 horizon = vec3(0.08, 0.04, 0.22);
          col = mix(horizon, zenith, pow(abs(dir.y), 0.55));

          float lon = atan(dir.z, dir.x);
          float lat = asin(clamp(dir.y, -1.0, 1.0));
          vec2 uv = vec2(lon * 0.16, dir.y * 0.45);
          vec4 n1 = texture2D(uNoiseTex, uv + vec2(uTime * 0.0018, 0.0));
          vec4 n2 = texture2D(uNoiseTex, uv * 1.85 - vec2(0.0, uTime * 0.0014));

          // Swirling cosmic nebula clouds
          col += vec3(0.76, 0.14, 0.62) * smoothstep(0.45, 0.84, n1.r) * 0.54;
          col += vec3(0.10, 0.62, 0.98) * smoothstep(0.46, 0.85, n2.g) * 0.48;
          col += vec3(0.95, 0.62, 0.18) * smoothstep(0.62, 0.90, n1.a * n2.r) * 0.35;

          // Sweeping iridescent Aurora Borealis ribbon across the upper night sky!
          float auroraWave = sin(lon * 2.4 + n1.g * 3.2 + uTime * 0.28) * 0.18 + 0.28;
          float auroraBand = exp(-pow((dir.y - auroraWave) * 7.5, 2.0));
          float auroraCurtain = smoothstep(0.32, 0.78, n2.a);
          vec3 auroraCol = mix(vec3(0.10, 0.95, 0.72), vec3(0.75, 0.22, 1.0), 0.5 + 0.5 * sin(lon * 3.0 + uTime * 0.4));
          col += auroraCol * auroraBand * auroraCurtain * 0.55;

          // Razor-sharp pinpoint twinkling cosmic starfield (2 layers: bright hero stars + dense dust stars)
          vec2 sg = vec2(lon * 36.0, lat * 36.0);
          vec2 cell = floor(sg);
          vec2 f = fract(sg) - 0.5;
          float rnd = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
          if (rnd > 0.80) {
            vec2 off = vec2(fract(rnd * 17.3) - 0.5, fract(rnd * 31.7) - 0.5) * 0.56;
            float d = length(f - off);
            float radius = (rnd > 0.96) ? 0.11 : 0.068;
            float star = smoothstep(radius, radius * 0.15, d);
            float twinkle = 0.62 + 0.38 * sin(uTime * 4.5 + rnd * 95.0);
            vec3 sCol = (rnd > 0.95) ? vec3(1.0, 0.93, 0.60) : (rnd > 0.89) ? vec3(0.62, 0.90, 1.0) : vec3(1.0);
            col += sCol * star * twinkle * (rnd > 0.96 ? 2.4 : 1.55);
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Custom GLSL Iridescent Crystal Glass Rainbow Road Shader (Mario Kart 8 Deluxe style!):
 * Scrolling prismatic spectrum + luminous crystalline hexagonal/diamond grid + traveling aurora light pulses
 * + shimmering Fresnel starlight sparkles + glowing golden edge rails!
 */
export function createRainbowRoadShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uNoiseTex: { value: getSharedNoiseTexture() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uNoiseTex;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      // Vivid Mario Kart rainbow spectrum
      vec3 rainbowPalette(float t) {
        vec3 c = 0.54 + 0.46 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
        return pow(clamp(c, 0.0, 1.0), vec3(0.88));
      }

      void main() {
        float u = vUv.x;
        float v = vUv.y;

        // Smooth scrolling iridescent rainbow ribbons with subtle holographic flow
        float waveShift = sin(v * 0.45 - uTime * 1.4) * 0.055;
        vec3 baseCol = rainbowPalette(u * 0.92 + waveShift);

        // Crisp MK8 translucent glass crystal tile grid + diagonal diamond facets!
        vec2 tileUv = vec2(u * 14.0, v * 3.5);
        vec2 gf = abs(fract(tileUv) - 0.5);
        float gridLine = smoothstep(0.455, 0.495, max(gf.x, gf.y));
        vec2 diagUv = vec2((u * 14.0 + v * 3.5) * 0.5, (u * 14.0 - v * 3.5) * 0.5);
        vec2 df = abs(fract(diagUv) - 0.5);
        float diagLine = smoothstep(0.47, 0.498, max(df.x, df.y));

        // Forward-racing luminous aurora energy wave pulses!
        float pulse = pow(0.5 + 0.5 * sin(v * 0.85 - uTime * 3.6 + sin(u * 6.28) * 0.5), 4.0);

        // Sparkling embedded stardust glints
        vec2 sparkUv = vec2(u * 3.2, v * 0.35 - uTime * 0.06);
        vec4 sn = texture2D(uNoiseTex, sparkUv);
        float sparkle = smoothstep(0.74, 0.87, sn.b) * smoothstep(0.58, 0.82, sn.a);

        // Fresnel holographic glass rim sheen
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - abs(dot(normalize(vWorldNormal), V)), 2.2);

        vec3 col = baseCol * (0.92 + pulse * 0.24);
        col += vec3(1.0, 0.98, 1.0) * (gridLine * 0.30 + diagLine * 0.14);
        col += vec3(1.0, 0.97, 0.86) * sparkle * 1.45;
        col += mix(vec3(0.45, 0.88, 1.0), vec3(1.0, 0.45, 0.95), fract(u + uTime * 0.15)) * fresnel * 0.38;

        // Blazing golden luminous edge strips along both highway borders!
        float edge = smoothstep(0.055, 0.015, u) + smoothstep(0.945, 0.985, u);
        col = mix(col, vec3(1.0, 0.96, 0.65), clamp(edge, 0.0, 1.0));

        // Center racing guide chevrons / subtle starlight lane line
        float centerLine = smoothstep(0.018, 0.004, abs(u - 0.5)) * step(0.42, fract(v * 0.8 - uTime * 0.4));
        col += vec3(1.0, 1.0, 0.95) * centerLine * 0.55;

        gl_FragColor = vec4(col, 0.93);
      }
    `,
  });
}

/**
 * Custom GLSL Tropical Ocean Water Shader (Koopa Troopa Beach):
 * Crystal turquoise shallow lagoon with animated underwater sunlit caustics, deep cobalt ocean,
 * sparkling sun glitter path, Fresnel sky bounce, and multi-wave frothy shoreline surf!
 */
export function createTropicalWaterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.48, 0.36, -0.80).normalize() },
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

        // Crystal-clear shallow emerald-turquoise lagoon -> deep tropical cobalt ocean!
        float depthFactor = smoothstep(230.0, 560.0, distFromCenter);
        vec3 shallowCol = vec3(0.06, 0.86, 0.92);
        vec3 deepCol = vec3(0.015, 0.30, 0.68);
        vec3 waterCol = mix(shallowCol, deepCol, depthFactor);

        // Animated underwater sunlit caustics shimmering in shallow turquoise water!
        vec4 c1 = texture2D(uNoiseTex, p * 0.014 + vec2(uTime * 0.018, uTime * 0.012));
        vec4 c2 = texture2D(uNoiseTex, p * 0.019 - vec2(uTime * 0.014, -uTime * 0.016));
        float caustics = smoothstep(0.56, 0.88, c1.a * c2.a * 1.65) * (1.0 - depthFactor);
        waterCol += vec3(0.45, 0.96, 1.0) * caustics * 0.42;

        // Animated surface wave normal for sun glitter sparkles & Fresnel sky reflection
        float eps = 0.65;
        float w0 = wave(p, uTime);
        float wx = wave(p + vec2(eps, 0.0), uTime);
        float wz = wave(p + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3((w0 - wx) * 0.38, 1.0, (w0 - wz) * 0.38));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 110.0);
        float broadSpec = pow(max(dot(N, H), 0.0), 18.0);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

        waterCol = mix(waterCol, vec3(0.74, 0.95, 1.0), fresnel * 0.48);
        waterCol += vec3(1.0, 0.98, 0.86) * (spec * 1.85 + broadSpec * 0.18);
        waterCol += vec3(0.55, 0.95, 1.0) * smoothstep(0.45, 0.92, w0) * 0.18;

        // Multi-wave frothy white surf lapping right up along the golden sandy island shoreline!
        float shoreBand = smoothstep(325.0, 225.0, distFromCenter) * smoothstep(200.0, 232.0, distFromCenter);
        float foamNoise = c1.b * 0.65 + c2.b * 0.35;
        float surfRipple = sin(distFromCenter * 0.38 - uTime * 2.8 + w0 * 2.5);
        float foam = shoreBand * smoothstep(0.10, 0.78, surfRipple * 0.62 + foamNoise * 0.88);
        waterCol = mix(waterCol, vec3(0.97, 0.99, 1.0), clamp(foam, 0.0, 0.95));

        // Distance aerial sea haze
        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = smoothstep(340.0, 1100.0, camDist);
        waterCol = mix(waterCol, vec3(0.70, 0.92, 1.0), fogAmt);

        gl_FragColor = vec4(waterCol, 1.0);
      }
    `,
  });
}

/**
 * Custom GLSL Animated Cascading Waterfall Shader for the Giant Koopa Shell Rock Monument!
 */
export function createWaterfallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uNoiseTex: { value: getSharedNoiseTexture() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uNoiseTex;
      varying vec2 vUv;
      void main() {
        vec2 uv1 = vec2(vUv.x * 1.8, vUv.y * 1.4 + uTime * 1.15);
        vec2 uv2 = vec2(vUv.x * 3.0 + 0.2, vUv.y * 2.2 + uTime * 1.65);
        float n1 = texture2D(uNoiseTex, uv1).r;
        float n2 = texture2D(uNoiseTex, uv2).b;
        float foam = smoothstep(0.42, 0.78, n1 * 0.6 + n2 * 0.55);
        float splashBottom = smoothstep(0.28, 0.0, vUv.y);
        vec3 col = mix(vec3(0.12, 0.76, 0.94), vec3(0.96, 0.99, 1.0), clamp(foam + splashBottom * 0.85, 0.0, 1.0));
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        gl_FragColor = vec4(col, 0.88 * edgeFade);
      }
    `,
  });
}

/**
 * Custom GLSL Molten Magma Lava Shader (Bowser's Castle):
 * 2-tap domain-warped dark volcanic basalt crust plates drifting over pulsing white-hot magma fissures!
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
        vec2 p = vWorldPos.xz * 0.0058;
        vec4 n1 = texture2D(uNoiseTex, p + vec2(uTime * 0.008, -uTime * 0.005));
        vec2 warp = (n1.rg - 0.5) * 0.24;
        vec4 n2 = texture2D(uNoiseTex, p * 1.65 + warp + vec2(-uTime * 0.006, uTime * 0.007));

        vec3 crust = vec3(0.11, 0.03, 0.03);
        vec3 redMagma = vec3(0.92, 0.14, 0.02);
        vec3 orangeGlow = vec3(1.0, 0.56, 0.04);
        vec3 whiteHot = vec3(1.0, 0.96, 0.62);

        float heat = clamp((n2.r * 0.62 + n2.a * 0.48) * 1.28 + sin(uTime * 2.5 + n1.g * 8.0) * 0.08, 0.0, 1.0);
        vec3 col = mix(crust, redMagma, smoothstep(0.36, 0.54, heat));
        col = mix(col, orangeGlow, smoothstep(0.54, 0.72, heat));
        col = mix(col, whiteHot, smoothstep(0.74, 0.91, heat));

        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = smoothstep(220.0, 860.0, camDist);
        col = mix(col, vec3(0.32, 0.08, 0.05), fogAmt);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Custom GLSL Multi-Scale Landscape Terrain Shader (Mario Circuit & Koopa Beach):
 * Eliminates texture tiling completely via harmonic noise scales, blends sunlit cliff rock strata
 * onto steep hills, adds wet shoreline sheen on beaches, and drifts soft cloud shadows across the valley!
 */
export function createTerrainShaderMaterial(
  theme: 'mario_circuit' | 'koopa_beach' | 'hoa_cul_de_sac' | 'mega_mart' | 'pickleball_club' | 'dmv_driftway',
): THREE.ShaderMaterial {
  const mode =
    theme === 'koopa_beach' ? 1.0 :
    theme === 'hoa_cul_de_sac' || theme === 'pickleball_club' ? 2.0 :
    theme === 'mega_mart' || theme === 'dmv_driftway' ? 3.0 : 0.0;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNoiseTex: { value: getSharedNoiseTexture() },
      uTerrainMode: { value: mode },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D uNoiseTex;
      uniform float uTerrainMode;
      varying vec3 vWorldPos;
      varying vec3 vNormal;

      void main() {
        vec3 nrm = normalize(vNormal);
        vec3 sunDir = normalize(vec3(0.45, 0.78, 0.42));
        float ndl = max(dot(nrm, sunDir), 0.0);

        // Two harmonic noise scales (zero visible repetition!) + slow drifting cloud shadow
        vec4 nMacro = texture2D(uNoiseTex, vWorldPos.xz * 0.0042);
        vec4 nMicro = texture2D(uNoiseTex, vWorldPos.xz * 0.036 + nMacro.rg * 0.14);
        vec4 nCloud = texture2D(uNoiseTex, vWorldPos.xz * 0.0018 + vec2(uTime * 0.009, uTime * 0.004));
        float cloudShadow = mix(1.0, 0.80, smoothstep(0.48, 0.76, nCloud.r));

        vec3 baseCol;
        if (uTerrainMode < 0.5) {
          // Mario Circuit: sunlit emerald meadows -> clover ridges -> striated warm sandstone cliff faces!
          float elev = clamp(vWorldPos.y / 55.0, 0.0, 1.0);
          float slope = smoothstep(0.025, 0.125, 1.0 - nrm.y);
          vec3 valleyGrass = vec3(0.14, 0.48, 0.13);
          vec3 sunlitMeadow = vec3(0.29, 0.68, 0.19);
          vec3 goldGrass = vec3(0.46, 0.74, 0.22);
          vec3 grass = mix(valleyGrass, sunlitMeadow, smoothstep(0.22, 0.78, nMacro.r));
          grass = mix(grass, goldGrass, elev * 0.55 + nMicro.g * 0.18);
          grass += (nMicro.b - 0.5) * vec3(0.08, 0.11, 0.05);

          float strata = sin(vWorldPos.y * 0.55 + nMacro.g * 3.5) * 0.5 + 0.5;
          vec3 rockA = vec3(0.56, 0.45, 0.32);
          vec3 rockB = vec3(0.74, 0.62, 0.44);
          vec3 cliffCol = mix(rockA, rockB, strata * 0.65 + nMicro.r * 0.35);

          baseCol = mix(grass, cliffCol, slope);
        } else if (uTerrainMode < 1.5) {
          // Koopa Beach: wet shoreline sand -> sunlit cream wind-rippled dunes -> coastal bluff grass!
          float ripple = sin(vWorldPos.x * 0.65 + vWorldPos.z * 0.4 + nMacro.r * 5.0) * 0.5 + 0.5;
          vec3 wetSand = vec3(0.58, 0.48, 0.34);
          vec3 drySand = vec3(0.95, 0.85, 0.62);
          vec3 brightDune = vec3(0.99, 0.92, 0.74);
          float dry = smoothstep(-0.6, 1.9, vWorldPos.y);
          vec3 sand = mix(wetSand, drySand, dry);
          sand = mix(sand, brightDune, smoothstep(0.3, 0.85, nMacro.r) * 0.45 + ripple * 0.08);
          sand += (nMicro.b - 0.5) * 0.05;
          float bluffGrass = smoothstep(3.2, 6.0, vWorldPos.y) * smoothstep(0.35, 0.65, nMacro.g);
          baseCol = mix(sand, vec3(0.24, 0.62, 0.22), bluffGrass * 0.72);
        } else if (uTerrainMode < 2.5) {
          // HOA Cul-de-Sac: obsessively manicured alternating light/dark mowed suburban lawn stripes!
          float stripeWave = smoothstep(-0.18, 0.18, sin((vWorldPos.x * 0.72 + vWorldPos.z * 0.68) * 0.36));
          float crossStripe = smoothstep(-0.18, 0.18, sin((vWorldPos.x * -0.68 + vWorldPos.z * 0.72) * 0.36));
          float yardFlip = step(0.5, fract(floor(vWorldPos.x / 72.0) * 0.37 + floor(vWorldPos.z / 72.0) * 0.63));
          float mowedStripe = mix(stripeWave, crossStripe, yardFlip);
          vec3 darkTurf = vec3(0.14, 0.50, 0.16);
          vec3 brightTurf = vec3(0.31, 0.72, 0.22);
          vec3 lawn = mix(darkTurf, brightTurf, mowedStripe);
          lawn = mix(lawn, vec3(0.22, 0.60, 0.19), nMacro.g * 0.22);
          lawn += (nMicro.b - 0.5) * vec3(0.06, 0.09, 0.04);
          float hillFade = smoothstep(8.0, 32.0, vWorldPos.y);
          baseCol = mix(lawn, vec3(0.18, 0.44, 0.18), hillFade * 0.55);
        } else {
          // Mega-Mart Sunday Rush: sunlit suburban parking lot concrete + polished warehouse floor + greenbelt rim!
          vec3 lotConcrete = mix(vec3(0.42, 0.45, 0.49), vec3(0.52, 0.55, 0.59), nMacro.r);
          lotConcrete += (nMicro.b - 0.5) * 0.05;
          // Subtle concrete expansion seams
          float seamX = smoothstep(0.95, 0.99, abs(sin(vWorldPos.x * 0.22)));
          float seamZ = smoothstep(0.95, 0.99, abs(sin(vWorldPos.z * 0.22)));
          lotConcrete = mix(lotConcrete, vec3(0.30, 0.33, 0.37), max(seamX, seamZ) * 0.35);
          // Outer suburban lawn greenbelt beyond the parking lot
          float rimDist = length(vWorldPos.xz - vec2(115.0, -30.0));
          float grassRim = smoothstep(260.0, 325.0, rimDist);
          vec3 greenbelt = mix(vec3(0.18, 0.42, 0.21), vec3(0.28, 0.52, 0.25), nMacro.g);
          greenbelt += (nMicro.b - 0.5) * 0.06;
          baseCol = mix(lotConcrete, greenbelt, grassRim);
        }

        // Crisp Nintendo hemisphere + sun lighting + drifting cloud shadows
        vec3 hemi = mix(vec3(0.36, 0.46, 0.42), vec3(0.78, 0.90, 1.0), nrm.y * 0.5 + 0.5);
        vec3 lit = baseCol * (hemi * 0.62 + vec3(1.06, 0.99, 0.88) * ndl * 0.78 * cloudShadow);

        // Atmospheric distance fog matching the track sky
        float camDist = length(cameraPosition - vWorldPos);
        float fogAmt = smoothstep(230.0, 920.0, camDist);
        vec3 fogCol = uTerrainMode > 2.5
          ? vec3(0.84, 0.91, 0.99)
          : uTerrainMode > 1.5
            ? vec3(0.78, 0.91, 1.0)
            : (uTerrainMode > 0.5 ? vec3(0.68, 0.90, 1.0) : vec3(0.58, 0.84, 0.99));
        lit = mix(lit, fogCol, fogAmt);

        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });
}
