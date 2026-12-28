import * as THREE from 'three';

export interface ErythrocyteShaderUniforms {
  uTime: { value: number };
  uShearStress: { value: number };
  uAgglutination: { value: number };
  uHemolysis: { value: number };
  uOxygenation: { value: number };
  uSelected: { value: number };
}

/**
 * Generates a procedural lipid-bilayer micro-bump normal map using CanvasTexture
 * Zero external file dependencies (Zero 404 guarantee).
 */
export function createMembraneNormalTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Neutral normal map base (128, 128, 255)
  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, size, size);

  // Subtle organic lipid-raft dimples
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 3 + Math.random() * 8;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(148, 112, 255, 0.35)');
    grad.addColorStop(0.6, 'rgba(110, 142, 255, 0.25)');
    grad.addColorStop(1, 'rgba(128, 128, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Extends MeshPhysicalMaterial via onBeforeCompile to retain full Studio PBR reflections
 * while adding:
 * 1. Vertex tank-treading wave deformation under fluid shear stress
 * 2. Echinocyte spicule distortion during agglutination / complement attack
 * 3. Fragment subsurface scattering (Fresnel hemoglobin glow + central pallor depth)
 * 4. Complement C5b-9 Membrane Attack Complex (MAC) pore dissolve effect during hemolysis
 */
export function createErythrocyteMaterial(
  normalMap: THREE.Texture,
  isSoftwareGl: boolean,
  useVertexColors = false,
  roughnessMap: THREE.Texture | null = null
): {
  material: THREE.MeshPhysicalMaterial;
  uniforms: ErythrocyteShaderUniforms;
} {
  const uniforms: ErythrocyteShaderUniforms = {
    uTime: { value: 0 },
    uShearStress: { value: 0.35 },
    uAgglutination: { value: 0.0 },
    uHemolysis: { value: 0.0 },
    uOxygenation: { value: 0.92 },
    uSelected: { value: 0.0 }
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c81e2b'),
    roughness: roughnessMap ? 1.0 : 0.28,
    roughnessMap,
    metalness: 0.06,
    clearcoat: isSoftwareGl ? 0.3 : 0.85,
    clearcoatRoughness: 0.22,
    normalMap,
    normalScale: new THREE.Vector2(roughnessMap ? 0.24 : 0.18, roughnessMap ? 0.24 : 0.18),
    vertexColors: useVertexColors,
    side: THREE.DoubleSide
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uShearStress = uniforms.uShearStress;
    shader.uniforms.uAgglutination = uniforms.uAgglutination;
    shader.uniforms.uHemolysis = uniforms.uHemolysis;
    shader.uniforms.uOxygenation = uniforms.uOxygenation;
    shader.uniforms.uSelected = uniforms.uSelected;

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uShearStress;
      uniform float uAgglutination;
      uniform float uHemolysis;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vLocalPos = position;

      // Tank-treading elastic membrane wave under blood shear flow
      float radialDist = length(position.xz);
      float membraneWave = sin(position.x * 4.2 + uTime * 3.4) * cos(position.z * 4.2 - uTime * 2.6);
      transformed.y += membraneWave * 0.035 * uShearStress * smoothstep(0.15, 0.95, radialDist);

      // Elongation along flow axis (X) under high shear rate
      transformed.x *= (1.0 + uShearStress * 0.11);
      transformed.z *= (1.0 - uShearStress * 0.05);

      // Echinocyte spicule crenation when cross-linked by antibodies or complement
      float spicule = sin(position.x * 16.0) * sin(position.y * 16.0) * sin(position.z * 16.0);
      float stressFactor = clamp(uAgglutination * 0.45 + uHemolysis * 0.85, 0.0, 1.0);
      transformed += normal * spicule * 0.065 * stressFactor;
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `
      #include <worldpos_vertex>
      vec4 wsPos = modelMatrix * vec4(transformed, 1.0);
      vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
      vViewDir = normalize(cameraPosition - wsPos.xyz);
      `
    );

    shader.fragmentShader =
      `
      uniform float uTime;
      uniform float uAgglutination;
      uniform float uHemolysis;
      uniform float uOxygenation;
      uniform float uSelected;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3D(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
              mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
              mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>

      // Complement-mediated Hemolysis (MAC pore formation & membrane rupture)
      if (uHemolysis > 0.01) {
        float poreNoise = noise3D(vLocalPos * 5.5 + vec3(uTime * 0.4));
        if (poreNoise < uHemolysis * 0.78) {
          discard;
        }
        float poreEdge = smoothstep(uHemolysis * 0.78, uHemolysis * 0.78 + 0.14, poreNoise);
        diffuseColor.rgb = mix(vec3(1.0, 0.38, 0.12), diffuseColor.rgb, poreEdge);
      }

      // Arterial oxyhemoglobin vs Venous deoxyhemoglobin / Agglutinated dark crimson
      // Defined in linear RGB space (Three.js color_fragment runs in linear space before tone mapping)
      vec3 oxyColor = vec3(0.46, 0.014, 0.018);
      vec3 deoxyColor = vec3(0.11, 0.004, 0.008);
      vec3 clumpedColor = vec3(0.19, 0.006, 0.010);

      vec3 baseHb = mix(deoxyColor, oxyColor, uOxygenation);
      baseHb = mix(baseHb, clumpedColor, uAgglutination * 0.65);

      // Central biconcave pallor attenuation (thinner disc center transmits less hemoglobin density)
      float rNorm = clamp(length(vLocalPos.xz) / 0.95, 0.0, 1.0);
      float pallorMask = smoothstep(0.0, 0.58, rNorm);
      diffuseColor.rgb = mix(baseHb * 0.48, baseHb, pallorMask);
      #ifdef USE_COLOR
        diffuseColor.rgb *= mix(vec3(1.0), vColor.rgb, 0.85);
      #endif

      // Subsurface Scattering (SSS) Fresnel Rim Glow (kept in linear ruby range to avoid pastel peach)
      float fresnel = pow(1.0 - max(0.0, dot(normalize(vViewDir), normalize(vWorldNormal))), 2.8);
      vec3 sssRim = mix(vec3(0.68, 0.032, 0.022), vec3(0.62, 0.14, 0.02), uAgglutination);
      diffuseColor.rgb += sssRim * fresnel * 0.34;

      // Active Selection / Epitope Lock-On Highlight
      if (uSelected > 0.01) {
        diffuseColor.rgb += vec3(0.15, 0.65, 0.95) * fresnel * uSelected * 0.85;
      }
      `
    );

    material.userData.shader = shader;
  };

  return { material, uniforms };
}

/**
 * Custom GLSL ShaderMaterial for the surrounding Endothelial Blood Vessel Wall
 * Shows peristaltic pulse waves and subtle endothelial cell borders.
 */
export function createVesselWallMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uFlowSpeed: { value: number };
    uHasEndoMaps: { value: number };
    uEndoNormal: { value: THREE.Texture | null };
    uEndoRoughness: { value: THREE.Texture | null };
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uFlowSpeed: { value: 1.0 },
    uHasEndoMaps: { value: 0.0 },
    uEndoNormal: { value: null as THREE.Texture | null },
    uEndoRoughness: { value: null as THREE.Texture | null },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    vertexShader: `
      uniform float uTime;
      uniform float uFlowSpeed;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float pulse = sin(pos.x * 0.35 - uTime * 2.8 * uFlowSpeed) * 0.18;
        pos.y += normal.y * pulse;
        pos.z += normal.z * pulse;

        vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uFlowSpeed;
      uniform float uHasEndoMaps;
      uniform sampler2D uEndoNormal;
      uniform sampler2D uEndoRoughness;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 surfN = normalize(vWorldNormal);
        float roughSample = 0.45;
        if (uHasEndoMaps > 0.5) {
          vec2 tiledUv = vec2(vUv.x * 4.5, vUv.y * 2.5);
          vec3 nMap = texture2D(uEndoNormal, tiledUv).xyz * 2.0 - 1.0;
          surfN = normalize(surfN + vec3(nMap.x, nMap.y, 0.0) * 0.28);
          roughSample = texture2D(uEndoRoughness, tiledUv).r;
        }
        float rim = 1.0 - abs(dot(viewDir, surfN));
        float striations = sin(vUv.x * 90.0 - uTime * 3.0 * uFlowSpeed) * 0.5 + 0.5;
        float ringWave = sin(vUv.y * 40.0) * 0.5 + 0.5;

        vec3 wallDeep = vec3(0.14, 0.02, 0.04);
        vec3 wallHighlight = vec3(0.52, 0.07, 0.12);
        float detailBoost = uHasEndoMaps > 0.5 ? (1.0 - roughSample) * 0.22 : striations * ringWave * 0.15;
        vec3 col = mix(wallDeep, wallHighlight, rim * 0.7 + detailBoost);

        float alpha = clamp(rim * 0.38 + 0.06, 0.05, 0.42);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  return { material, uniforms };
}
