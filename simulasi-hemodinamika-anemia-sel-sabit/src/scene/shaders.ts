import * as THREE from 'three';

export interface ErythrocyteShaderUniforms {
  uTime: { value: number };
  uLightDir: { value: THREE.Vector3 };
  uOkabeIto: { value: number };
}

export interface VesselPulseUniforms {
  uPulse: { value: number };
}

/**
 * Applies unified cardiac systolic radial dilation around the vessel centerline (0, curveY, 0)
 * to any arterial wall material (Tunica Media, Cutaway Rims, End-Caps, Adventitial Bands,
 * Upper Translucent Shell, and Instanced Endothelial Adhesion Receptors) with zero gaps or Z-fighting.
 */
export function applyVesselPulseToMaterial(
  material: THREE.Material,
  uniforms: VesselPulseUniforms,
): void {
  if (material.userData._hasVesselPulse) {
    return;
  }
  material.userData._hasVesselPulse = true;

  const prevOnBeforeCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey;

  material.customProgramCacheKey = () => {
    const base = prevCacheKey ? prevCacheKey.call(material) : '';
    return base ? `${base}+vessel-pulse-v2` : `${material.type}-vessel-pulse-v2`;
  };

  material.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) {
      prevOnBeforeCompile.call(material, shader, renderer);
    }
    shader.uniforms.uPulse = uniforms.uPulse;

    if (!shader.vertexShader.includes('uniform float uPulse;')) {
      shader.vertexShader =
        `
        uniform float uPulse;
        ` + shader.vertexShader;
    }

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      #ifndef USE_INSTANCING
        float pulseCurveY = sin(((transformed.x + 13.0) / 26.0) * 6.2831853) * 0.14;
        vec2 pulseRadial = vec2(transformed.y - pulseCurveY, transformed.z);
        float pulseRadialScale = 1.0 + uPulse * 0.028;
        transformed.y = pulseCurveY + pulseRadial.x * pulseRadialScale;
        transformed.z = pulseRadial.y * pulseRadialScale;
      #endif
      `,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `
      vec4 mvPosition = vec4( transformed, 1.0 );
      #ifdef USE_BATCHING
        mvPosition = batchingMatrix * mvPosition;
      #endif
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
        float instPulseCurveY = sin(((mvPosition.x + 13.0) / 26.0) * 6.2831853) * 0.14;
        vec2 instPulseRadial = vec2(mvPosition.y - instPulseCurveY, mvPosition.z);
        float instPulseScale = 1.0 + uPulse * 0.028;
        mvPosition.y = instPulseCurveY + instPulseRadial.x * instPulseScale;
        mvPosition.z = instPulseRadial.y * instPulseScale;
      #endif
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;
      `,
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `
      #if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
        vec4 worldPosition = vec4( transformed, 1.0 );
        #ifdef USE_BATCHING
          worldPosition = batchingMatrix * worldPosition;
        #endif
        #ifdef USE_INSTANCING
          worldPosition = instanceMatrix * worldPosition;
          float wpPulseCurveY = sin(((worldPosition.x + 13.0) / 26.0) * 6.2831853) * 0.14;
          vec2 wpPulseRadial = vec2(worldPosition.y - wpPulseCurveY, worldPosition.z);
          float wpPulseScale = 1.0 + uPulse * 0.028;
          worldPosition.y = wpPulseCurveY + wpPulseRadial.x * wpPulseScale;
          worldPosition.z = wpPulseRadial.y * wpPulseScale;
        #endif
        worldPosition = modelMatrix * worldPosition;
      #endif
      `,
    );
  };
}

/**
 * Extends MeshPhysicalMaterial via onBeforeCompile to render photorealistic
 * microscopic erythrocytes with:
 * - GPU-accelerated smooth vertex morphing from Evans-Fung biconcave disc to rigid crescentic sickle cell
 * - Exact finite-difference Jacobian-transformed normals matching sickle morphing & fiber ridges
 * - Beer-Lambert optical hemoglobin thickness absorption (deep oxblood thick rim, ruby-lit thin dimple)
 * - Organic membrane micro-grain & subtle lipid wetness variation (eliminating plastic/cartoon sheen)
 * - Intracellular deoxy-HbS polymer fiber ridges & realistic echinocyte membrane crenations
 * - Restrained biological Val-6 hydrophobic patch ochre-amber sheen on the inner concave sickle arc
 */
export function createErythrocyteMaterial(
  microBumpMap: THREE.CanvasTexture,
  isSoftwareGl: boolean,
  isLowPowerGpu = false,
): {
  material: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  uniforms: ErythrocyteShaderUniforms;
} {
  const uniforms: ErythrocyteShaderUniforms = {
    uTime: { value: 0 },
    uLightDir: { value: new THREE.Vector3(-0.35, 0.72, 0.60).normalize() },
    uOkabeIto: { value: 0 },
  };

  const material = isLowPowerGpu
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.28,
        metalness: 0.03,
        envMapIntensity: 0.48,
        bumpMap: microBumpMap,
        bumpScale: 0.028,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.36,
        metalness: 0.02,
        envMapIntensity: 0.34,
        clearcoat: isSoftwareGl ? 0.32 : 0.72,
        clearcoatRoughness: 0.28,
        sheen: 0.22,
        sheenRoughness: 0.62,
        sheenColor: new THREE.Color('#6b0b20'),
        bumpMap: microBumpMap,
        bumpScale: 0.032,
      });

  material.customProgramCacheKey = () =>
    isLowPowerGpu
      ? 'erythrocyte-std-lp-v4'
      : isSoftwareGl
        ? 'erythrocyte-phys-sw-v4'
        : 'erythrocyte-phys-hw-v4';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uLightDir = uniforms.uLightDir;
    shader.uniforms.uOkabeIto = uniforms.uOkabeIto;

    shader.vertexShader =
      `
      attribute float aDeform;
      attribute float aOxygen;
      attribute float aStuck;
      attribute float aPhase;

      uniform float uTime;

      varying float vDeform;
      varying float vOxygen;
      varying float vStuck;
      varying float vPhase;
      varying float vRadial;
      varying float vConcaveOffset;
      varying vec3 vLocalPos;

      vec3 deformRBC(vec3 p, float d, float phase, out float crescentBend) {
        vec3 q = p;
        // Subtle organic cell-to-cell micro-asymmetry & hydrodynamic shear flex for healthy discs
        float organicFlex = (1.0 - d) * 0.028 * sin(uTime * 3.4 + phase + p.x * 3.2);
        float membraneUndul = 0.008 * sin(p.x * 11.0 + phase) * cos(p.z * 11.0 - phase);
        q.y += organicFlex + membraneUndul;

        crescentBend = 0.0;
        if (d > 0.005) {
          float x0 = q.x;
          float y0 = q.y;
          float z0 = q.z;

          // 1. Elongate along primary HbS polymer fiber axis (X) & narrow laterally (Z)
          float xElong = x0 * (1.0 + 0.74 * d);
          float tipTaper = mix(1.0, max(0.15, 1.0 - pow(abs(x0) + 1e-4, 1.45) * 0.88), d);
          float zNarrow = z0 * (1.0 - 0.58 * d) * tipTaper;

          // 2. Bend into characteristic crescent / sickle arc
          crescentBend = d * (0.49 * xElong * xElong - 0.26);
          float zCrescent = zNarrow + crescentBend;

          // 3. Flatten biconcave dimple & add rigid longitudinal HbS polymer fiber striations
          float fiberRidge = sin(xElong * 18.0 + phase) * 0.044 * d * tipTaper;
          float twist = sin(xElong * 2.2) * 0.15 * d;
          float ySickle = y0 * (1.0 - 0.28 * d) * tipTaper + fiberRidge + zNarrow * twist;

          // 4. Subtle echinocyte spiky tip accents on severe sickling
          float tipSpike = smoothstep(0.58, 1.0, abs(x0)) * d * 0.16 * sign(x0);

          q = vec3(xElong + tipSpike, ySickle, zCrescent);
        }
        return q;
      }
      ` + shader.vertexShader;

    // Transform normals via 2 tangent-space finite differences (3x deformRBC total, zero mat3 inverse)
    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `
      #include <beginnormal_vertex>
      float dNorm = clamp(aDeform, 0.0, 1.0);
      float crescentBendVal = 0.0;
      vec3 deformedPos = deformRBC(position, dNorm, aPhase, crescentBendVal);
      if (dNorm > 0.005) {
        float eps = 0.01;
        vec3 n0 = normalize(objectNormal);
        vec3 refUp = abs(n0.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 t1 = normalize(cross(refUp, n0));
        vec3 t2 = cross(n0, t1);
        float cb1 = 0.0;
        float cb2 = 0.0;
        vec3 dp1 = deformRBC(position + t1 * eps, dNorm, aPhase, cb1) - deformedPos;
        vec3 dp2 = deformRBC(position + t2 * eps, dNorm, aPhase, cb2) - deformedPos;
        vec3 deformedN = cross(dp1, dp2);
        if (dot(deformedN, deformedN) > 1e-10) {
          objectNormal = normalize(deformedN);
        }
      }
      `,
    );

    // Reuse deformedPos & crescentBendVal computed in beginnormal_vertex (zero redundant morph call)
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vDeform = dNorm;
      vOxygen = clamp(aOxygen, 0.0, 1.0);
      vStuck = clamp(aStuck, 0.0, 1.0);
      vPhase = aPhase;
      vRadial = length(position.xz);

      transformed = deformedPos;
      vConcaveOffset = transformed.z - crescentBendVal;
      vLocalPos = transformed;
      `,
    );

    shader.fragmentShader =
      `
      uniform float uTime;
      uniform vec3 uLightDir;
      uniform float uOkabeIto;

      varying float vDeform;
      varying float vOxygen;
      varying float vStuck;
      varying float vPhase;
      varying float vRadial;
      varying float vConcaveOffset;
      varying vec3 vLocalPos;

      float organicCellNoise(vec3 p) {
        float n1 = sin(p.x * 13.7 + p.y * 9.3 + p.z * 11.1);
        float n2 = cos(p.x * 23.1 - p.z * 19.7 + p.y * 15.3);
        float n3 = sin((p.x + p.y - p.z) * 31.4);
        return 0.5 + 0.5 * (n1 * 0.5 + n2 * 0.32 + n3 * 0.18);
      }
      ` + shader.fragmentShader;

    // Linear-space Beer-Lambert hemoglobin color synthesis (deep realistic arterial blood, zero salmon/plastic blowout)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>

      // Physically calibrated linear-RGB hemoglobin absorption tones
      vec3 oxyCrimson = vec3(0.24, 0.0045, 0.0065);
      vec3 deoxyPlum  = vec3(0.055, 0.0018, 0.0075);
      vec3 sickleCore = vec3(0.095, 0.0022, 0.0065);

      // Subtle per-cell biological maturity tint variation so cells never look cloned
      float cellTint = 0.88 + 0.24 * fract(sin(vPhase * 12.9898) * 43758.5453);
      vec3 baseHb = mix(deoxyPlum, oxyCrimson, smoothstep(0.22, 0.96, vOxygen)) * cellTint;
      baseHb = mix(baseHb, sickleCore, vDeform * 0.64);

      // Beer-Lambert optical thickness: thick torus rim is deeper oxblood, thin biconcave dimple glows deep ruby
      float thinCenter = exp(-vRadial * vRadial * 4.2) * (1.0 - vDeform * 0.80);
      float thickRim = smoothstep(0.22, 0.52, vRadial) * (1.0 - vDeform * 0.5);
      vec3 pallorRuby = vec3(0.46, 0.015, 0.010);
      baseHb *= (1.0 - thickRim * 0.28);
      baseHb = mix(baseHb, pallorRuby, thinCenter * 0.42);

      // Smooth organic membrane cellular grain + HbS polymer fiber striations
      float memGrain = organicCellNoise(vLocalPos * 2.2 + vec3(vPhase));
      float fiberPattern = 0.5 + 0.5 * sin(vLocalPos.x * 28.0 + vLocalPos.z * 9.0 + vPhase);
      baseHb += vec3(0.055, 0.008, 0.003) * fiberPattern * vDeform * 0.68;
      baseHb *= (0.86 + 0.24 * memGrain);

      // Subtle biological Val-6 hydrophobic sticky-patch oxidized ochre tint along the inner concave sickled arc
      float concaveMask = smoothstep(0.02, 0.16, vConcaveOffset) * smoothstep(0.42, 0.90, vDeform);
      float patchPulse = 0.78 + 0.22 * sin(uTime * 2.8 + vPhase);
      vec3 val6Ochre = vec3(0.48, 0.13, 0.014);
      baseHb = mix(baseHb, val6Ochre, concaveMask * (0.28 + 0.44 * vStuck) * patchPulse);

      // Accessible Okabe-Ito colorblind-safe mode: Blue (normal) <-> Orange-Yellow (transition) <-> Vermilion (sickled/stuck)
      if (uOkabeIto > 0.01) {
        vec3 oiNormal = vec3(0.015, 0.155, 0.40);
        vec3 oiTrans  = vec3(0.56, 0.26, 0.01);
        vec3 oiSickle = vec3(0.50, 0.075, 0.008);
        vec3 oiCol = mix(oiNormal, oiTrans, smoothstep(0.14, 0.40, vDeform));
        oiCol = mix(oiCol, oiSickle, clamp(smoothstep(0.38, 0.70, vDeform) * 0.9 + vStuck * 0.35, 0.0, 1.0));
        oiCol *= (0.86 + 0.24 * memGrain);
        baseHb = mix(baseHb, oiCol, clamp(uOkabeIto, 0.0, 1.0));
      }

      diffuseColor.rgb *= baseHb;
      `,
    );

    // Subtle organic membrane roughness variation reusing memGrain (zero duplicate trig noise)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
      #include <roughnessmap_fragment>
      // Deformed sickled membranes lose elasticity and appear slightly drier/rougher along polymer ridges
      roughnessFactor = clamp(roughnessFactor + (memGrain - 0.5) * 0.14 + vDeform * 0.12, 0.24, 0.78);
      `,
    );

    // Restrained biological subsurface scattering & subtle darkfield membrane Fresnel (consistent view space)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      vec3 normV = normalize(vNormal);
      vec3 viewDirV = normalize(vViewPosition);
      vec3 lightDirV = normalize((viewMatrix * vec4(uLightDir, 0.0)).xyz);
      float fresnel = pow(1.0 - clamp(dot(normV, viewDirV), 0.0, 1.0), 3.4);

      // Backlit hemoglobin subsurface scattering through thin biconcave membrane
      float backLight = pow(clamp(dot(-lightDirV, viewDirV), 0.0, 1.0), 3.2);
      float rimTransmit = 0.65 + 0.35 * (1.0 - abs(dot(normV, lightDirV)));
      float centerTranslucency = exp(-vRadial * vRadial * 3.6) * (1.0 - vDeform * 0.72);

      vec3 sssTint = mix(vec3(0.16, 0.005, 0.012), vec3(0.36, 0.014, 0.008), vOxygen);
      vec3 rimTint = mix(vec3(0.34, 0.016, 0.018), vec3(0.68, 0.20, 0.018), vStuck * 0.80 + vDeform * 0.20);
      if (uOkabeIto > 0.01) {
        vec3 oiSss = mix(vec3(0.02, 0.18, 0.46), vec3(0.56, 0.14, 0.01), smoothstep(0.20, 0.60, vDeform));
        vec3 oiRim = mix(vec3(0.10, 0.36, 0.68), vec3(0.76, 0.26, 0.02), clamp(vDeform * 0.9 + vStuck * 0.4, 0.0, 1.0));
        sssTint = mix(sssTint, oiSss, clamp(uOkabeIto, 0.0, 1.0));
        rimTint = mix(rimTint, oiRim, clamp(uOkabeIto, 0.0, 1.0));
      }

      totalEmissiveRadiance += sssTint * (centerTranslucency * 0.15 + backLight * rimTransmit * 0.11);
      totalEmissiveRadiance += rimTint * fresnel * (0.15 + vStuck * 0.26);
      `,
    );
  };

  return { material, uniforms };
}

/**
 * Custom additive GLSL Volumetric Light Shaft (Restrained Endoscopic Tyndall Scattering)
 * calibrated for atmospheric depth without milky white washout.
 */
export function createVolumetricBeamMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: {
    uTime: { value: number };
    uColor: { value: THREE.Color };
    uIntensity: { value: number };
  };
} {
  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color('#991b2e') },
    uIntensity: { value: 0.068 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;

      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 viewDir = normalize(vViewPos);
        float facing = abs(dot(normalize(vNormalView), viewDir));
        float edgeFade = pow(facing, 2.8);

        // Smooth fade at top source and bottom dissipation
        float verticalFade = smoothstep(0.0, 0.36, vUv.y) * smoothstep(1.0, 0.26, vUv.y);

        // Subtle organic Tyndall scattering motes inside plasma beam
        float rayRibs = 0.62 + 0.38 * sin(vUv.x * 25.13 + uTime * 0.45 + vUv.y * 4.5);
        float shimmer = 0.80 + 0.20 * cos(vUv.x * 12.56 - uTime * 0.35 + vUv.y * 9.0);

        float alpha = edgeFade * verticalFade * rayRibs * shimmer * uIntensity;
        vec3 warmShaft = mix(uColor, vec3(0.58, 0.16, 0.03), pow(vUv.y, 1.6) * 0.48);
        gl_FragColor = vec4(warmShaft, alpha);

        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  return { material, uniforms };
}

/**
 * Extends endothelial wall MeshPhysicalMaterial with cardiac systolic arterial pulsing,
 * natural cylindrical cavity AO darkening, and subtle hypoxia/stenosis inflammatory perfusion.
 */
export function createEndotheliumMaterial(
  colorMap: THREE.CanvasTexture,
  bumpMap: THREE.CanvasTexture,
  roughnessMap: THREE.CanvasTexture,
  isLowPowerGpu = false,
): {
  material: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  uniforms: {
    uPulse: { value: number };
    uStenosisGlow: { value: number };
  };
} {
  const uniforms = {
    uPulse: { value: 0 },
    uStenosisGlow: { value: 0 },
  };

  const material = isLowPowerGpu
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: colorMap,
        bumpMap,
        bumpScale: 0.22,
        roughnessMap,
        roughness: 0.48,
        metalness: 0.02,
        envMapIntensity: 0.14,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: colorMap,
        bumpMap,
        bumpScale: 0.24,
        roughnessMap,
        roughness: 0.54,
        metalness: 0.02,
        envMapIntensity: 0.11,
        clearcoat: 0.28,
        clearcoatRoughness: 0.46,
        side: THREE.DoubleSide,
      });

  material.userData._hasVesselPulse = true;
  material.customProgramCacheKey = () =>
    isLowPowerGpu ? 'endothelium-std-lp-v3' : 'endothelium-phys-v3';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPulse = uniforms.uPulse;
    shader.uniforms.uStenosisGlow = uniforms.uStenosisGlow;

    shader.vertexShader =
      `
      uniform float uPulse;
      varying vec3 vWallPos;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float curveY = sin(((transformed.x + 13.0) / 26.0) * 6.2831853) * 0.14;
      vec2 radialVec = vec2(transformed.y - curveY, transformed.z);
      float radialScale = 1.0 + uPulse * 0.028;
      transformed.y = curveY + radialVec.x * radialScale;
      transformed.z = radialVec.y * radialScale;
      vWallPos = transformed;
      `,
    );

    shader.fragmentShader =
      `
      uniform float uStenosisGlow;
      varying vec3 vWallPos;
      ` + shader.fragmentShader;

    // Natural deep lumen shading & micro-capillary depth modulation
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      // Subtle organic tissue darkening along deeper back/lower vessel curvature for grounded 3D depth
      float depthShade = mix(0.68, 1.05, smoothstep(-2.4, 2.2, vWallPos.y + vWallPos.z * 0.35));
      // Subtle axial vascular shading variation
      float axialVar = 0.90 + 0.14 * sin(vWallPos.x * 0.72 + cos(vWallPos.y * 1.4));
      diffuseColor.rgb *= depthShade * axialVar;
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      float distStenosis = abs(vWallPos.x - 1.6);
      float zoneMask = exp(-distStenosis * distStenosis * 0.14);
      vec3 stressTint = mix(vec3(0.14, 0.015, 0.025), vec3(0.52, 0.11, 0.035), uStenosisGlow);
      totalEmissiveRadiance += stressTint * zoneMask * (0.08 + uStenosisGlow * 0.22);
      `,
    );
  };

  return { material, uniforms };
}
