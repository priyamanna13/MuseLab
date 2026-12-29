import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  createCdBaseTexture,
  createGrooveBumpTexture,
  createStudioEnvironment
} from './cdTextures';
import './GiantCdScene.css';

export interface CdSceneState {
  cameraX: number;
  cameraY: number;
  cameraZ: number;
  lookAtX: number;
  lookAtY: number;
  discX: number;
  discY: number;
  discZ: number;
  discRotX: number;
  discRotY: number;
  discRotZ: number;
  /** 0 = branded obsidian timeline disc, 1 = full Midnight Reverie cover artwork */
  artworkMix: number;
  /** Active timeline arc angle in radians */
  activeAngle: number;
  /** Intensity of the subtle active timeline arc highlight (0..1) */
  sectorGlow: number;
}

export interface GiantCdSceneProps {
  /** Ref holding live animation state driven by GSAP ScrollTrigger */
  stateRef: React.MutableRefObject<CdSceneState>;
  /** Original MuseLab logo asset path */
  logoSrc: string;
  /** Midnight Reverie album cover artwork path */
  artworkSrc: string;
}

const DISC_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec3 vWorldAxisX;
  varying vec3 vWorldAxisY;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vWorldAxisX = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0));
    vWorldAxisY = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const DISC_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform sampler2D uBaseMap;
  uniform sampler2D uArtMap;
  uniform float uArtworkMix;
  uniform float uActiveAngle;
  uniform float uSectorGlow;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying vec3 vWorldAxisX;
  varying vec3 vWorldAxisY;

  const float PI = 3.14159265359;

  void main() {
    vec2 p = vLocalPos.xy;
    float r = length(p);
    float theta = atan(p.y, p.x);

    vec3 baseCol = texture2D(uBaseMap, vUv).rgb;
    vec3 artCol = texture2D(uArtMap, vUv).rgb;

    // Preserve subtle satin-metal central spindle collar even during cover reveal
    float artInnerMask = smoothstep(0.145, 0.215, r);
    float artOuterMask = 1.0 - smoothstep(0.975, 0.996, r);
    // Radial bloom wave as the cover artwork reveals across the disc
    float revealEdge = smoothstep(uArtworkMix * 1.18 - 0.18, uArtworkMix * 1.18, r * 0.92);
    float artBlend = (1.0 - revealEdge) * uArtworkMix * artInnerMask * artOuterMask;
    // Ensure crisp full artwork when uArtworkMix approaches 1.0
    artBlend = mix(artBlend, uArtworkMix * artInnerMask * artOuterMask, smoothstep(0.85, 1.0, uArtworkMix));

    vec3 albedo = mix(baseCol, artCol, clamp(artBlend, 0.0, 1.0));

    // Slightly darken the inner clamping lip for genuine physical recess
    float hubShadow = smoothstep(0.125, 0.21, r);
    albedo *= mix(0.45, 1.0, hubShadow);

    // Subtle concentric CD micro-groove modulation strictly outside the central label (r >= 0.465)
    float grooveZone = smoothstep(0.460, 0.482, r) * (1.0 - smoothstep(0.96, 0.995, r));
    // Matte printed label zone gets softer satin light without metallic groove streaks
    float labelMask = smoothstep(0.165, 0.185, r) * (1.0 - smoothstep(0.455, 0.472, r));
    float fineGroove = 0.5 + 0.5 * sin(r * 520.0);
    float medGroove = 0.5 + 0.5 * sin(r * 115.0 + 0.8);

    // Lighting vectors
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L1 = normalize(vec3(0.55, 0.72, 0.92));   // Warm ivory key softbox
    vec3 L2 = normalize(vec3(-0.78, -0.35, 0.65)); // Cool slate fill kicker

    // NaN-safe anisotropic tangent basis derived directly from disc modelMatrix
    float invR = 1.0 / max(r, 1e-4);
    vec2 localTan = vec2(-p.y, p.x) * invR;
    vec2 localRad = p * invR;
    vec3 T = normalize(vWorldAxisX * localTan.x + vWorldAxisY * localTan.y);
    vec3 B = normalize(vWorldAxisX * localRad.x + vWorldAxisY * localRad.y);

    // Classic optical CD opposing dual-wedge anisotropic reflection bands
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float ndh1 = max(dot(N, H1), 0.0);
    float ndh2 = max(dot(N, H2), 0.0);
    float tbh1 = dot(T, H1);
    float bbh1 = dot(B, H1);
    float aniso1 = exp(-(tbh1 * tbh1) / 0.032 - (bbh1 * bbh1) / 0.55) * ndh1;

    float tbh2 = dot(T, H2);
    float bbh2 = dot(B, H2);
    float aniso2 = exp(-(tbh2 * tbh2) / 0.055 - (bbh2 * bbh2) / 0.72) * ndh2;

    // Diffuse wrap for natural studio falloff
    float diff1 = max(dot(N, L1), 0.0) * 0.72 + 0.28;
    float diff2 = max(dot(N, L2), 0.0) * 0.22;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);

    // Restrained warm-ivory & muted slate diffraction sheen (NO rainbow neon)
    float diffPhase = sin(theta * 2.0 + r * 5.2 - uTime * 0.08) * 0.5 + 0.5;
    vec3 warmSheen = vec3(0.95, 0.91, 0.85);
    vec3 slateSheen = vec3(0.68, 0.71, 0.74);
    vec3 cdTint = mix(slateSheen, warmSheen, diffPhase);

    // Keep metallic reflection subtle on the printed cover artwork so photography shines
    float metalReflectStrength = mix(1.0, 0.34, artBlend);

    vec3 color = albedo * (diff1 * 0.98 + diff2 * 0.55);
    color += cdTint * aniso1 * (0.34 + 0.26 * fineGroove) * grooveZone * metalReflectStrength;
    color += slateSheen * aniso2 * (0.16 + 0.12 * medGroove) * grooveZone * metalReflectStrength;

    // Crisp rim specular on outer bevel and central label border / clamping ring
    float outerHighlight = smoothstep(0.945, 0.992, r);
    float labelEdgeHighlight = exp(-pow((r - 0.465) / 0.008, 2.0));
    float clampHighlight = exp(-pow((r - 0.168) / 0.009, 2.0));
    color += warmSheen * (outerHighlight * 0.28 + labelEdgeHighlight * 0.14 + clampHighlight * 0.16) * (0.45 + 0.55 * fresnel);

    // Subtle matte-satin sheen across the screen-printed central label ink
    float labelSpec = pow(max(dot(N, H1), 0.0), 18.0);
    color += warmSheen * labelSpec * 0.065 * labelMask * (1.0 - artBlend);

    // Subtle soft Fresnel edge veil
    color += warmSheen * fresnel * mix(0.2, 0.1, artBlend);

    // Subtle glowing arc highlighting the active circular timeline stage (Stages 01–05)
    float angleDiff = abs(atan(sin(theta - uActiveAngle), cos(theta - uActiveAngle)));
    float arcMask = smoothstep(0.55, 0.06, angleDiff);
    float arcLine = exp(-pow((r - 0.72) / 0.008, 2.0)) * arcMask;
    float arcOuter = exp(-pow((r - 0.935) / 0.007, 2.0)) * arcMask;
    float timelineGlow = (arcLine * 0.72 + arcOuter * 0.55) * uSectorGlow * (1.0 - artBlend);
    color += vec3(0.96, 0.94, 0.90) * timelineGlow;

    // Subtle radial edge highlight during the cover artwork reveal sweep
    float revealRing = exp(-pow((r * 0.92 - (uArtworkMix * 1.18 - 0.09)) / 0.03, 2.0));
    float revealFlash = sin(uArtworkMix * PI) * revealRing * 0.24;
    color += warmSheen * revealFlash;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function GiantCdScene({ stateRef, logoSrc, artworkSrc }: GiantCdSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // Scene & Camera
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      36,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.05,
      40
    );
    camera.position.set(0, 0, 4.1);

    // Studio softbox environment for true metallic bevels
    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;

    // Studio lighting rig
    const keyLight = new THREE.DirectionalLight('#f4efe6', 2.4);
    keyLight.position.set(3.5, 4.5, 5.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#8b939d', 0.9);
    fillLight.position.set(-4.2, -1.2, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight('#e8e3d9', 1.8, 12);
    rimLight.position.set(0.5, -2.5, 1.8);
    scene.add(rimLight);

    // CD Assembly Group
    const discGroup = new THREE.Group();
    scene.add(discGroup);

    // 1. Hollow physical polycarbonate substrate body with beveled outer & spindle edges
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.124, -0.015),
      new THREE.Vector2(0.130, -0.020),
      new THREE.Vector2(0.986, -0.020),
      new THREE.Vector2(1.000, -0.011),
      new THREE.Vector2(1.003, 0.0),
      new THREE.Vector2(1.000, 0.011),
      new THREE.Vector2(0.986, 0.020),
      new THREE.Vector2(0.130, 0.020),
      new THREE.Vector2(0.124, 0.015),
      new THREE.Vector2(0.122, 0.0),
      new THREE.Vector2(0.124, -0.015)
    ];
    const bodyGeo = new THREE.LatheGeometry(profile, 160);
    bodyGeo.rotateX(Math.PI / 2);

    const grooveBump = createGrooveBumpTexture();
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#2c2b28'),
      metalness: 0.92,
      roughness: 0.24,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
      reflectivity: 0.95,
      bumpMap: grooveBump,
      bumpScale: 0.0025
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    discGroup.add(bodyMesh);

    // 2. Top printable / reflective optical face with planar UV mapping
    const faceGeo = new THREE.RingGeometry(0.129, 0.992, 160, 4);
    const posAttr = faceGeo.attributes.position as THREE.BufferAttribute;
    const uvAttr = faceGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      uvAttr.setXY(i, x * 0.5 + 0.5, y * 0.5 + 0.5);
    }
    uvAttr.needsUpdate = true;

    // Initial base texture (updated immediately once logo image finishes decoding)
    let baseTexture = createCdBaseTexture();
    const artworkLoader = new THREE.TextureLoader();
    const artTexture = artworkLoader.load(artworkSrc);
    artTexture.colorSpace = THREE.SRGBColorSpace;
    artTexture.anisotropy = 8;

    const faceUniforms = {
      uBaseMap: { value: baseTexture },
      uArtMap: { value: artTexture },
      uArtworkMix: { value: 0 },
      uActiveAngle: { value: -Math.PI / 2 },
      uSectorGlow: { value: 0 },
      uTime: { value: 0 }
    };

    const faceMat = new THREE.ShaderMaterial({
      vertexShader: DISC_VERTEX_SHADER,
      fragmentShader: DISC_FRAGMENT_SHADER,
      uniforms: faceUniforms,
      toneMapped: true
    });

    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.z = 0.0206;
    discGroup.add(faceMesh);

    // Load original MuseLab logo onto the central circular CD label texture
    const logoImg = new Image();
    logoImg.crossOrigin = 'anonymous';
    logoImg.onload = () => {
      const newBase = createCdBaseTexture(logoImg);
      faceUniforms.uBaseMap.value = newBase;
      baseTexture.dispose();
      baseTexture = newBase;
    };
    logoImg.src = logoSrc;

    // 3. Clear polycarbonate inner clamping collar ring around the spindle hole
    const hubGeo = new THREE.RingGeometry(0.125, 0.168, 128);
    const hubMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#c9c5bc'),
      metalness: 0.4,
      roughness: 0.12,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08
    });
    const hubMesh = new THREE.Mesh(hubGeo, hubMat);
    hubMesh.position.z = 0.0218;
    discGroup.add(hubMesh);

    // Subtle crisp metallic spindle inner lip ring
    const lipGeo = new THREE.TorusGeometry(0.128, 0.0045, 16, 128);
    const lipMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e8e3d9'),
      metalness: 0.96,
      roughness: 0.18
    });
    const lipMesh = new THREE.Mesh(lipGeo, lipMat);
    lipMesh.position.z = 0.0205;
    discGroup.add(lipMesh);

    // Outer thin polished chamfer ring
    const outerLipGeo = new THREE.TorusGeometry(0.996, 0.0055, 16, 180);
    const outerLipMesh = new THREE.Mesh(outerLipGeo, lipMat);
    outerLipMesh.position.z = 0.011;
    discGroup.add(outerLipMesh);

    // Responsive resize observer
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    // Render loop with velocity-damped smoothing so fast scrolling never
    // triggers jarring oscillation or sudden rotation reversals.
    let rafId = 0;
    const clock = new THREE.Clock();
    const damped: CdSceneState = { ...stateRef.current };
    const vel: Record<keyof CdSceneState, number> = {
      cameraX: 0,
      cameraY: 0,
      cameraZ: 0,
      lookAtX: 0,
      lookAtY: 0,
      discX: 0,
      discY: 0,
      discZ: 0,
      discRotX: 0,
      discRotY: 0,
      discRotZ: 0,
      artworkMix: 0,
      activeAngle: 0,
      sectorGlow: 0
    };

    // Critically damped spring step with optional max velocity cap
    const smoothSpring = (
      key: keyof CdSceneState,
      target: number,
      dt: number,
      omega: number,
      maxVel?: number
    ) => {
      const current = damped[key];
      let v = vel[key];
      const f = 1 + 2 * omega * dt;
      const oo = omega * omega;
      const hoo = dt * oo;
      const hhoo = dt * hoo;
      const detInv = 1 / (f + hhoo);
      const nextVal = (f * current + dt * v + hhoo * target) * detInv;
      let nextVel = (v + hoo * (target - current)) * detInv;
      if (maxVel !== undefined && Math.abs(nextVel) > maxVel) {
        const clampedVel = Math.sign(nextVel) * maxVel;
        damped[key] = current + clampedVel * dt;
        vel[key] = clampedVel;
      } else {
        damped[key] = nextVal;
        vel[key] = nextVel;
      }
    };

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, clock.getDelta()));
      const t = clock.elapsedTime;
      const s = stateRef.current;

      // Smoothly damp camera & disc translation (responsive yet composed)
      smoothSpring('cameraX', s.cameraX, dt, 6.4, 3.4);
      smoothSpring('cameraY', s.cameraY, dt, 6.4, 3.4);
      smoothSpring('cameraZ', s.cameraZ, dt, 6.2, 4.8);
      smoothSpring('lookAtX', s.lookAtX, dt, 6.5);
      smoothSpring('lookAtY', s.lookAtY, dt, 6.5);
      smoothSpring('discX', s.discX, dt, 6.0, 3.2);
      smoothSpring('discY', s.discY, dt, 6.0, 3.2);
      smoothSpring('discZ', s.discZ, dt, 6.0);

      // Calm critically damped perspective tilt (top-down / bottom-up / subtle horizontal)
      smoothSpring('discRotX', s.discRotX, dt, 4.4, 1.35);
      smoothSpring('discRotY', s.discRotY, dt, 4.4, 1.35);
      // Responsive continuous circular rotation so disc never lags behind its text stage
      smoothSpring('discRotZ', s.discRotZ, dt, 7.6, 6.5);

      // Smooth shader uniforms
      smoothSpring('artworkMix', s.artworkMix, dt, 7.2);
      smoothSpring('sectorGlow', s.sectorGlow, dt, 6.5);

      camera.position.set(damped.cameraX, damped.cameraY, damped.cameraZ);
      camera.lookAt(damped.lookAtX, damped.lookAtY, 0);

      discGroup.position.set(damped.discX, damped.discY, damped.discZ);
      discGroup.rotation.set(damped.discRotX, damped.discRotY, damped.discRotZ);

      // Lock the active glowing arc directly to the exact disc sector facing 3 o'clock (0°),
      // guaranteeing mathematically perfect sync even during fast-scroll damping!
      faceUniforms.uArtworkMix.value = damped.artworkMix;
      faceUniforms.uActiveAngle.value = -damped.discRotZ;
      faceUniforms.uSectorGlow.value = damped.sectorGlow;
      faceUniforms.uTime.value = t;

      // Subtle living studio light breath
      rimLight.position.x = Math.sin(t * 0.35) * 1.4;
      rimLight.position.y = -2.2 + Math.cos(t * 0.28) * 0.6;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      bodyGeo.dispose();
      bodyMat.dispose();
      faceGeo.dispose();
      faceMat.dispose();
      hubGeo.dispose();
      hubMat.dispose();
      lipGeo.dispose();
      outerLipGeo.dispose();
      lipMat.dispose();
      grooveBump.dispose();
      baseTexture.dispose();
      artTexture.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [artworkSrc, logoSrc, stateRef]);

  return <div ref={mountRef} className="giant-cd-scene" aria-hidden="true" />;
}

export default GiantCdScene;
