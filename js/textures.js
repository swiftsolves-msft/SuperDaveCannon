import * as THREE from "../vendor/three.module.js";

function canvasTexture(draw, size = 256) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  draw(ctx, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

export function facadeTexture({ wall, glass, cols, rows, lit = 0.35 }) {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, size, size);
    const padX = size * 0.08;
    const padY = size * 0.06;
    const cellW = (size - padX * 2) / cols;
    const cellH = (size - padY * 2) / rows;
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const on = Math.random() < lit;
        ctx.fillStyle = on ? "#f3e2a0" : glass;
        ctx.fillRect(
          padX + x * cellW + cellW * 0.18,
          padY + y * cellH + cellH * 0.2,
          cellW * 0.64,
          cellH * 0.58
        );
      }
    }
  }, 512);
}

export function tracksuitTexture() {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = "#c81d2b";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#1d4f9c";
    ctx.fillRect(0, 0, size * 0.16, size);
    ctx.fillRect(size * 0.84, 0, size * 0.16, size);
    ctx.fillStyle = "#f7f4ea";
    ctx.fillRect(size * 0.16, 0, size * 0.05, size);
    ctx.fillRect(size * 0.79, 0, size * 0.05, size);
    ctx.fillStyle = "#f7f4ea";
    for (let i = 0; i < 18; i += 1) {
      const x = 48 + (i % 6) * 28;
      const y = 36 + Math.floor(i / 6) * 70;
      drawStar(ctx, x, y, 9, 4);
    }
  });
}

export function pantsTexture() {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = "#1d4f9c";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#f7f4ea";
    ctx.fillRect(0, size * 0.46, size, size * 0.08);
    for (let i = 0; i < 10; i += 1) {
      drawStar(ctx, 30 + (i % 5) * 46, 50 + Math.floor(i / 5) * 120, 10, 4);
    }
  });
}

export function helipadTexture() {
  return canvasTexture((ctx, size) => {
    ctx.fillStyle = "#1a1f27";
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "#f0c14b";
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#f4f7ff";
    ctx.font = "bold 150px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("H", size / 2, size / 2 + 8);
  });
}

export function skyTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, "#071428");
  gradient.addColorStop(0.45, "#1b3f78");
  gradient.addColorStop(0.72, "#e08a4a");
  gradient.addColorStop(1, "#f2c48a");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 16, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function drawStar(ctx, x, y, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}
