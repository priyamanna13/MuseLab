import * as THREE from 'three';

function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  centerAngle: number,
  letterSpacingRad: number,
  invertBottom = false
) {
  ctx.save();
  const chars = Array.from(text);
  const totalSpan = letterSpacingRad * (chars.length - 1);

  chars.forEach((char, i) => {
    const angle = invertBottom
      ? centerAngle + totalSpan / 2 - i * letterSpacingRad
      : centerAngle - totalSpan / 2 + i * letterSpacingRad;

    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(invertBottom ? angle - Math.PI / 2 : angle + Math.PI / 2);
    ctx.fillText(char, 0, 0);
    ctx.restore();
  });

  ctx.restore();
}

/**
 * Generates the high-resolution (2048x2048) disc surface texture containing:
 *  - Brushed obsidian-metallic surface & concentric hairline tracks
 *  - Calibrated circular timeline degree ticks & 5 etched stage markers
 *  - The central circular CD label ring around the spindle hole with the
 *    original MuseLab logo physically printed in warm ivory (#F4EFE6)
 */
export function createCdBaseTexture(logoImg?: HTMLImageElement): THREE.CanvasTexture {
  const size = 2048;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.495;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base deep graphite-silver metallic radial gradient
  const baseGrad = ctx.createRadialGradient(cx, cy, maxR * 0.14, cx, cy, maxR);
  baseGrad.addColorStop(0.0, '#101010');
  baseGrad.addColorStop(0.18, '#171716');
  baseGrad.addColorStop(0.28, '#232220');
  baseGrad.addColorStop(0.30, '#161615');
  baseGrad.addColorStop(0.45, '#1b1a19');
  baseGrad.addColorStop(0.68, '#201f1d');
  baseGrad.addColorStop(0.88, '#191817');
  baseGrad.addColorStop(0.97, '#272623');
  baseGrad.addColorStop(1.0, '#3a3833');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric groove tone variations strictly OUTSIDE the printed label (r >= 0.468)
  for (let r = maxR * 0.468; r < maxR * 0.985; r += 3.0) {
    const alpha = 0.018 + 0.028 * Math.abs(Math.sin(r * 0.19)) * Math.cos(r * 0.043);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      Math.sin(r * 0.37) > 0
        ? `rgba(244, 239, 230, ${alpha.toFixed(4)})`
        : `rgba(0, 0, 0, ${(alpha * 1.45).toFixed(4)})`;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Distinct professionally printed central circular CD label (r: 0.166 .. 0.465)
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * 0.465, 0, Math.PI * 2);
  ctx.arc(cx, cy, maxR * 0.165, 0, Math.PI * 2, true);
  ctx.closePath();
  const labelGrad = ctx.createRadialGradient(cx, cy, maxR * 0.165, cx, cy, maxR * 0.465);
  labelGrad.addColorStop(0.0, '#141413');
  labelGrad.addColorStop(0.08, '#1e1d1b');
  labelGrad.addColorStop(0.55, '#22211e');
  labelGrad.addColorStop(0.92, '#1d1c19');
  labelGrad.addColorStop(1.0, '#151412');
  ctx.fillStyle = labelGrad;
  ctx.fill();

  // Clip ultra-fine matte print grain inside the central label band
  ctx.clip();
  for (let i = 0; i < 360; i++) {
    const a = (i / 360) * Math.PI * 2;
    const x0 = cx + Math.cos(a) * (maxR * 0.168);
    const y0 = cy + Math.sin(a) * (maxR * 0.168);
    const x1 = cx + Math.cos(a) * (maxR * 0.464);
    const y1 = cy + Math.sin(a) * (maxR * 0.464);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle =
      i % 2 === 0 ? 'rgba(244,239,230,0.011)' : 'rgba(0,0,0,0.018)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  // Precision concentric etched rings framing the printed label & outer sectors
  const etchedRings = [
    { r: 0.166, alpha: 0.42, width: 2.2 },
    { r: 0.184, alpha: 0.16, width: 1.0 },
    { r: 0.448, alpha: 0.18, width: 1.2 },
    { r: 0.465, alpha: 0.46, width: 2.4 },
    { r: 0.64, alpha: 0.16, width: 1.2 },
    { r: 0.80, alpha: 0.16, width: 1.2 },
    { r: 0.935, alpha: 0.22, width: 1.6 },
    { r: 0.975, alpha: 0.32, width: 2.0 }
  ];

  etchedRings.forEach(({ r, alpha, width }) => {
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(232, 227, 217, ${alpha})`;
    ctx.lineWidth = width;
    ctx.stroke();
  });

  // Outer calibrated degree tick marks
  const tickCount = 240;
  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * Math.PI * 2;
    const isMajor = i % 12 === 0;
    const isMid = i % 4 === 0;
    const innerR = maxR * (isMajor ? 0.895 : isMid ? 0.912 : 0.922);
    const outerR = maxR * 0.935;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
    ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
    ctx.strokeStyle = isMajor
      ? 'rgba(244, 239, 230, 0.55)'
      : 'rgba(232, 227, 217, 0.2)';
    ctx.lineWidth = isMajor ? 2.4 : 1.1;
    ctx.stroke();
  }

  // 5 circular timeline sector markers ordered COUNTER-CLOCKWISE on the 3D disc
  // (θ_local = +54°, +126°, +198°, +270°, +342°; canvas y-down => angleDeg = -θ_local).
  // As the disc rotates monotonically CLOCKWISE (discRotZ = -54° -> -126° -> -198° ->
  // -270° -> -342° -> -360°), each exact stage arrives cleanly at 3 o'clock (0°)
  // directly facing its corresponding content panel on the right.
  const stages = [
    { angleDeg: -54, label: '00 — RECORD' },
    { angleDeg: -126, label: '01 — UPLOAD' },
    { angleDeg: -198, label: '02 — TITLE IDEAS' },
    { angleDeg: -270, label: '03 — DESCRIPTION' },
    { angleDeg: -342, label: '04 — HASHTAGS' }
  ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '500 22px "SF Mono", "Menlo", ui-monospace, monospace';

  stages.forEach((stage) => {
    const a = (stage.angleDeg * Math.PI) / 180;
    // Radial sector divider notch
    const notchAngle = a - (36 * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(
      cx + Math.cos(notchAngle) * (maxR * 0.48),
      cy + Math.sin(notchAngle) * (maxR * 0.48)
    );
    ctx.lineTo(
      cx + Math.cos(notchAngle) * (maxR * 0.88),
      cy + Math.sin(notchAngle) * (maxR * 0.88)
    );
    ctx.strokeStyle = 'rgba(232, 227, 217, 0.14)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 10]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active indicator dot
    ctx.beginPath();
    ctx.arc(
      cx + Math.cos(a) * (maxR * 0.72),
      cy + Math.sin(a) * (maxR * 0.72),
      5.5,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = 'rgba(244, 239, 230, 0.72)';
    ctx.fill();

    // Etched curved stage label
    ctx.fillStyle = 'rgba(232, 227, 217, 0.62)';
    drawArcText(ctx, stage.label, cx, cy, maxR * 0.76, a, 0.031, false);
  });

  // Balanced release credit engraved along the lower arc of the central label
  // (opposite the MuseLab logo above the spindle hole)
  ctx.font = '500 17px "SF Mono", "Menlo", ui-monospace, monospace';
  ctx.fillStyle = 'rgba(232, 227, 217, 0.56)';
  drawArcText(
    ctx,
    'MIDNIGHT REVERIE  ·  ELARA',
    cx,
    cy,
    maxR * 0.322,
    Math.PI / 2,
    0.056,
    true
  );

  // Subtle curved technical print along the outer groove collar
  ctx.font = '500 15px "SF Mono", "Menlo", ui-monospace, monospace';
  ctx.fillStyle = 'rgba(232, 227, 217, 0.36)';
  drawArcText(
    ctx,
    'MASTER EDITION  ·  48KHZ / 24-BIT  ·  CIRCULAR RELEASE TIMELINE',
    cx,
    cy,
    maxR * 0.545,
    -Math.PI / 2,
    0.027,
    false
  );

  // Inner clamping ring fine radial serrations (physical pressed CD look)
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (maxR * 0.168), cy + Math.sin(a) * (maxR * 0.168));
    ctx.lineTo(cx + Math.cos(a) * (maxR * 0.186), cy + Math.sin(a) * (maxR * 0.186));
    ctx.strokeStyle = 'rgba(244, 239, 230, 0.11)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Physically printed complete MuseLab logo (emblem + wordmark) centred
  // horizontally strictly INSIDE the central circular label (r: 0.185 .. 0.448)
  // above the spindle hole — preserving original proportions (723:210) with
  // generous breathing room inside the label ring and away from grooves.
  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    const aspect = logoImg.naturalWidth / logoImg.naturalHeight;
    const drawW = maxR * 0.372;
    const drawH = drawW / aspect;
    const centerOffsetY = maxR * 0.308;
    const drawX = cx - drawW / 2;
    const drawY = cy - centerOffsetY - drawH / 2;

    ctx.save();
    // Hard circular clip strictly inside the inner label border
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.446, 0, Math.PI * 2);
    ctx.arc(cx, cy, maxR * 0.186, 0, Math.PI * 2, true);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = 0.96;
    ctx.drawImage(logoImg, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  // Subtle matte-disc micro-grain pass so lighting feels physically printed
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a studio softbox PMREM environment texture so the metallic
 * polycarbonate rim, bevels, and clamping hub catch real photographic glints.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#090909');

  // Key warm-ivory overhead softbox strip
  const keyPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 4.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#f4efe6').multiplyScalar(2.6) })
  );
  keyPanel.position.set(4, 7, 6);
  keyPanel.lookAt(0, 0, 0);
  envScene.add(keyPanel);

  // Subtle secondary cool-slate side strip
  const fillPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#8e96a0').multiplyScalar(1.35) })
  );
  fillPanel.position.set(-8, 1.5, 4);
  fillPanel.lookAt(0, 0, 0);
  envScene.add(fillPanel);

  // Crisp edge rim kicker behind/below
  const rimPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 2.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8e3d9').multiplyScalar(1.8) })
  );
  rimPanel.position.set(0, -6, -5);
  rimPanel.lookAt(0, 0, 0);
  envScene.add(rimPanel);

  const envRT = pmrem.fromScene(envScene, 0.04);
  keyPanel.geometry.dispose();
  (keyPanel.material as THREE.Material).dispose();
  fillPanel.geometry.dispose();
  (fillPanel.material as THREE.Material).dispose();
  rimPanel.geometry.dispose();
  (rimPanel.material as THREE.Material).dispose();
  pmrem.dispose();

  return envRT.texture;
}

/**
 * Generates concentric micro-groove bump map for metallic rim/body depth.
 */
export function createGrooveBumpTexture(): THREE.CanvasTexture {
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let r = size * 0.14; r < size * 0.495; r += 1.5) {
    const shade = Math.round(128 + 42 * Math.sin(r * 2.1));
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}
