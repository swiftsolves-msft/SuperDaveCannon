import * as THREE from "../vendor/three.module.js";
import { facadeTexture, helipadTexture, skyTexture } from "./textures.js";

function box(w, h, d, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addCollider(list, name, minX, maxX, minY, maxY, minZ, maxZ, kind = "solid") {
  list.push({ name, minX, maxX, minY, maxY, minZ, maxZ, kind });
}

const LANDING_SCALE = Math.sqrt(7 / 8);

function addRoof(list, spec) {
  const cx = (spec.minX + spec.maxX) / 2;
  const cz = (spec.minZ + spec.maxZ) / 2;
  const halfX = ((spec.maxX - spec.minX) / 2) * LANDING_SCALE;
  const halfZ = ((spec.maxZ - spec.minZ) / 2) * LANDING_SCALE;
  list.push({
    ...spec,
    minX: cx - halfX,
    maxX: cx + halfX,
    minZ: cz - halfZ,
    maxZ: cz + halfZ,
  });
}

function makeLabel(text) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "rgba(8, 16, 32, 0.72)";
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = "#f4f7ff";
  ctx.font = "bold 36px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 256, 50);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(7.2, 1.35, 1);
  return sprite;
}

function buildingMaterial(wall, glass, cols, rows) {
  const map = facadeTexture({ wall, glass, cols, rows });
  map.repeat.set(1, 1);
  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.72,
    metalness: 0.08,
  });
}

export function createCity(scene) {
  const colliders = [];
  const roofs = [];
  const animated = [];

  scene.background = skyTexture();
  scene.fog = new THREE.Fog(0xd7a06a, 55, 140);

  const hemi = new THREE.HemisphereLight(0xffe2b8, 0x1a2744, 1.05);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff1d2, 1.35);
  sun.position.set(-18, 32, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -40;
  sun.shadow.camera.right = 80;
  sun.shadow.camera.top = 40;
  sun.shadow.camera.bottom = -20;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(220, 160),
    new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const street = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 10),
    new THREE.MeshStandardMaterial({ color: 0x2a303b, roughness: 0.9 })
  );
  street.rotation.x = -Math.PI / 2;
  street.position.set(30, 0.02, 6);
  scene.add(street);

  addBackdrop(scene);
  addStadium(scene);
  addFiller(scene);

  // Playable row, left to right.
  addMidrise(scene, colliders, roofs);
  addTruist(scene, colliders, roofs);
  addBofa(scene, colliders, roofs, animated);
  addTryon550(scene, colliders, roofs, animated);
  addObstacles(scene, colliders);

  return {
    colliders,
    roofs,
    helipad: roofs.find((roof) => roof.jackpot),
    update(time) {
      animated.forEach((item) => item(time));
    },
  };
}

function addBackdrop(scene) {
  const pastel = [0xd7c4ea, 0xc5d8ef, 0xf0d3c0, 0xcfe6d8, 0xe7d7ef];
  for (let i = 0; i < 14; i += 1) {
    const w = 4 + (i % 4);
    const h = 8 + ((i * 5) % 11);
    const mesh = box(
      w,
      h,
      4,
      new THREE.MeshStandardMaterial({ color: pastel[i % pastel.length], roughness: 0.9 })
    );
    mesh.position.set(-24 + i * 6.4, h / 2, -26 - (i % 3));
    scene.add(mesh);
  }
}

function addFiller(scene) {
  const colors = [0x8ea0b8, 0x9aa7b5, 0x7f8ea3];
  [[-8, 8, 5], [72, 10, 5.5], [78, 7.5, 4.5]].forEach(([x, h, w], i) => {
    const mesh = box(w, h, 5, new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.85 }));
    mesh.position.set(x, h / 2, -8);
    scene.add(mesh);
  });
}

function addStadium(scene) {
  const group = new THREE.Group();
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(9.5, 11.5, 3.4, 28, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xc5ced8, side: THREE.DoubleSide, roughness: 0.55 })
  );
  bowl.position.y = 1.7;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(10.2, 0.35, 8, 28),
    new THREE.MeshStandardMaterial({ color: 0x1f4f9c, metalness: 0.3, roughness: 0.4 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 3.4;
  const field = new THREE.Mesh(
    new THREE.CircleGeometry(7.2, 24),
    new THREE.MeshStandardMaterial({ color: 0x2f7a3a })
  );
  field.rotation.x = -Math.PI / 2;
  field.position.y = 0.2;
  group.add(bowl, rim, field);
  group.position.set(76, 0, -18);
  scene.add(group);

  const label = makeLabel("Bank of America Stadium");
  label.position.set(76, 6.8, -12);
  scene.add(label);
}

function addMidrise(scene, colliders, roofs) {
  const w = 5.2;
  const h = 10.6;
  const d = 5.6;
  const x = 23.3;
  const mesh = box(w, h, d, buildingMaterial("#6d7c90", "#243044", 4, 8));
  mesh.position.set(x, h / 2, 0);
  scene.add(mesh);
  const cap = box(w + 0.3, 0.35, d + 0.3, new THREE.MeshStandardMaterial({ color: 0x4d5968 }));
  cap.position.set(x, h + 0.1, 0);
  scene.add(cap);
  const label = makeLabel("Tryon Street");
  label.position.set(x, h + 1.6, 3.4);
  scene.add(label);

  addCollider(colliders, "Tryon Street", x - w / 2, x + w / 2, 0, h, -d / 2, d / 2);
  addRoof(roofs, {
    id: "tryon",
    name: "Tryon Street roof",
    points: 200,
    quip: "Rooftop! Super Dave sticks the Tryon Street landing.",
    minX: x - w / 2 + 0.35,
    maxX: x + w / 2 - 0.35,
    minZ: -d / 2 + 0.35,
    maxZ: d / 2 - 0.35,
    y: h,
    jackpot: false,
  });
}

function addTruist(scene, colliders, roofs) {
  const group = new THREE.Group();
  const x = 34.10;
  const stone = buildingMaterial("#cbb79a", "#3a4658", 5, 10);
  const podium = box(6.0, 3.4, 6.0, stone);
  podium.position.y = 1.7;
  group.add(podium);

  const shaftH = 6.6;
  const shaft = box(4.6, shaftH, 4.6, stone);
  shaft.position.y = 3.4 + shaftH / 2;
  group.add(shaft);

  // Flared Art Deco crown: each stage is wider than the one below.
  const flares = [
    [5.4, 0.7],
    [6.3, 0.7],
    [7.2, 0.75],
    [8.1, 0.8],
  ];
  let y = 3.4 + shaftH;
  flares.forEach(([width, height]) => {
    const stage = box(width, height, width, stone);
    stage.position.y = y + height / 2;
    group.add(stage);
    y += height;
  });

  const crown = box(5.4, 1.15, 5.4, new THREE.MeshStandardMaterial({ color: 0xd9c7a6, roughness: 0.5 }));
  crown.position.y = y + 0.58;
  group.add(crown);
  y += 1.15;

  for (let i = 0; i < 4; i += 1) {
    const rib = box(0.18, 2.4, 0.18, new THREE.MeshStandardMaterial({ color: 0xe8d7b0, metalness: 0.4 }));
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    rib.position.set(Math.cos(angle) * 3.3, y - 0.4, Math.sin(angle) * 3.3);
    group.add(rib);
  }

  group.position.set(x, 0, 0);
  scene.add(group);

  const roofY = y;
  const label = makeLabel("Truist Center");
  label.position.set(x, roofY + 1.8, 4.4);
  scene.add(label);

  addCollider(colliders, "Truist Center", x - 3.0, x + 3.0, 0, 3.4, -3.0, 3.0);
  addCollider(colliders, "Truist Center", x - 2.3, x + 2.3, 3.4, 3.4 + shaftH, -2.3, 2.3);
  addCollider(colliders, "Truist Center", x - 4.05, x + 4.05, 3.4 + shaftH, roofY, -4.05, 4.05);
  addRoof(roofs, {
    id: "truist",
    name: "Truist Center",
    points: 450,
    quip: "Shoulder-pad landing! Truist Center pays out.",
    minX: x - 2.4,
    maxX: x + 2.4,
    minZ: -2.4,
    maxZ: 2.4,
    y: roofY,
    jackpot: false,
  });
}

function addBofa(scene, colliders, roofs, animated) {
  const group = new THREE.Group();
  const x = 46.25;
  const granite = buildingMaterial("#c4a48a", "#4a5564", 5, 12);
  const base = box(6.2, 2.6, 6.2, granite);
  base.position.y = 1.3;
  group.add(base);

  const tiers = [
    [5.5, 4.2],
    [4.9, 3.5],
    [4.3, 2.8],
    [3.7, 2.2],
  ];
  let y = 2.6;
  tiers.forEach(([width, height]) => {
    const tier = box(width, height, width, granite);
    tier.position.y = y + height / 2;
    group.add(tier);
    y += height;
  });

  const crownGlow = new THREE.MeshStandardMaterial({
    color: 0xdfe9ff,
    emissive: 0x9ec4ff,
    emissiveIntensity: 1.1,
    metalness: 0.35,
    roughness: 0.25,
  });
  const crownBase = box(4.2, 0.5, 4.2, crownGlow);
  crownBase.position.y = y + 0.25;
  group.add(crownBase);

  const masts = [];
  for (let ring = 0; ring < 4; ring += 1) {
    const radius = 1.85 - ring * 0.38;
    const count = 14 - ring * 2;
    const height = 2.1 + ring * 0.85;
    for (let i = 0; i < count; i += 1) {
      const mast = box(0.14, height, 0.14, crownGlow);
      const angle = (i / count) * Math.PI * 2;
      mast.position.set(Math.cos(angle) * radius, y + 0.5 + height / 2, Math.sin(angle) * radius);
      group.add(mast);
      masts.push(mast);
    }
  }
  const spire = box(0.16, 3.4, 0.16, crownGlow);
  spire.position.y = y + 3.4;
  group.add(spire);

  group.position.set(x, 0, 0);
  scene.add(group);

  animated.push((time) => {
    const pulse = 0.85 + Math.sin(time * 2.2) * 0.35;
    crownGlow.emissiveIntensity = pulse;
  });

  const roofY = y;
  const label = makeLabel("BofA Corporate Center");
  label.scale.set(8.6, 1.35, 1);
  label.position.set(x, roofY + 5.2, 4.6);
  scene.add(label);

  addCollider(colliders, "Bank of America Corporate Center", x - 3.1, x + 3.1, 0, 2.6, -3.1, 3.1);
  addCollider(colliders, "Bank of America Corporate Center", x - 2.75, x + 2.75, 2.6, 6.8, -2.75, 2.75);
  addCollider(colliders, "Bank of America Corporate Center", x - 2.45, x + 2.45, 6.8, 10.3, -2.45, 2.45);
  addCollider(colliders, "Bank of America Corporate Center", x - 2.15, x + 2.15, 10.3, 13.1, -2.15, 2.15);
  addCollider(colliders, "Bank of America Corporate Center", x - 1.85, x + 1.85, 13.1, roofY, -1.85, 1.85);
  addRoof(roofs, {
    id: "bofa",
    name: "Bank of America Corporate Center",
    points: 750,
    quip: "Crown landing! The tallest roof in Uptown.",
    minX: x - 1.15,
    maxX: x + 1.15,
    minZ: -1.4,
    maxZ: 1.4,
    y: roofY,
    jackpot: false,
  });
}

function addTryon550(scene, colliders, roofs, animated) {
  const group = new THREE.Group();
  const x = 58.78;
  const glass = buildingMaterial("#6f8eaa", "#1c3148", 6, 12);
  const shaftH = 12.2;
  const shaft = box(5.2, shaftH, 5.2, glass);
  shaft.position.y = shaftH / 2;
  group.add(shaft);

  const earMat = new THREE.MeshStandardMaterial({
    color: 0xb9c7d6,
    metalness: 0.45,
    roughness: 0.35,
    emissive: 0x224466,
    emissiveIntensity: 0.35,
  });
  const leftEar = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.4, 4), earMat);
  leftEar.position.set(-2.3, shaftH + 1.7, 0);
  leftEar.rotation.y = Math.PI / 4;
  const rightEar = leftEar.clone();
  rightEar.position.x = 2.3;
  group.add(leftEar, rightEar);

  const bar = box(6.6, 0.55, 1.3, earMat);
  bar.position.set(0, shaftH + 3.15, 0);
  group.add(bar);

  // Open aperture under the handlebar.
  const aperture = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.12, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xf0c14b, emissive: 0x886612, emissiveIntensity: 0.6 })
  );
  aperture.position.set(0, shaftH + 1.7, 3.15);
  group.add(aperture);

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72 * LANDING_SCALE, 0.72 * LANDING_SCALE, 0.12, 24),
    new THREE.MeshStandardMaterial({ map: helipadTexture(), roughness: 0.6 })
  );
  pad.position.set(0, shaftH + 0.08, 0);
  group.add(pad);

  const beacon = new THREE.PointLight(0xffe08a, 1.4, 16);
  beacon.position.set(0, shaftH + 1.2, 0);
  group.add(beacon);

  group.position.set(x, 0, 0);
  scene.add(group);

  animated.push((time) => {
    const hue = (time * 0.08) % 1;
    earMat.emissive.setHSL(hue, 0.55, 0.28);
    beacon.intensity = 1.1 + Math.sin(time * 4) * 0.5;
  });

  const label = makeLabel("550 South Tryon");
  label.position.set(x, shaftH + 5.1, 4.2);
  scene.add(label);

  addCollider(colliders, "550 South Tryon", x - 2.6, x + 2.6, 0, shaftH, -2.6, 2.6);
  addRoof(roofs, {
    id: "tryon550",
    name: "550 South Tryon",
    points: 550,
    quip: "Handlebar roof! 550 South Tryon is a clean landing.",
    minX: x - 2.7,
    maxX: x + 2.7,
    minZ: -2.6,
    maxZ: 2.6,
    y: shaftH,
    jackpot: false,
  });
  addRoof(roofs, {
    id: "helipad",
    name: "Helipad jackpot",
    points: 1000,
    quip: "JACKPOT! Super Dave nails the lit helipad.",
    minX: x - 0.72,
    maxX: x + 0.72,
    minZ: -0.72,
    maxZ: 0.72,
    y: shaftH,
    jackpot: true,
  });
}

function addObstacles(scene, colliders) {
  const awningMat = new THREE.MeshStandardMaterial({ color: 0xc81d2b, roughness: 0.7 });
  const acMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.3, roughness: 0.5 });
  const specs = [
    { x: 34.10, y: 5.2, z: 3.45, w: 1.6, h: 0.25, d: 0.9, mat: awningMat, name: "awning" },
    { x: 34.96, y: 7.0, z: 3.35, w: 0.9, h: 0.8, d: 0.8, mat: acMat, name: "ac" },
    { x: 46.25, y: 6.4, z: 3.55, w: 1.6, h: 0.25, d: 0.9, mat: awningMat, name: "awning" },
    { x: 47.08, y: 8.0, z: 3.45, w: 0.9, h: 0.8, d: 0.8, mat: acMat, name: "ac" },
    { x: 58.78, y: 6.0, z: 3.05, w: 1.5, h: 0.25, d: 0.9, mat: awningMat, name: "awning" },
    { x: 57.97, y: 5.4, z: 2.95, w: 0.9, h: 0.8, d: 0.8, mat: acMat, name: "ac" },
  ];
  specs.forEach((spec) => {
    const mesh = box(spec.w, spec.h, spec.d, spec.mat);
    mesh.position.set(spec.x, spec.y, spec.z);
    scene.add(mesh);
    addCollider(
      colliders,
      spec.name,
      spec.x - spec.w / 2,
      spec.x + spec.w / 2,
      spec.y - spec.h / 2,
      spec.y + spec.h / 2,
      spec.z - spec.d / 2,
      spec.z + spec.d / 2,
      "obstacle"
    );
  });

  const lamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x222831 })
  );
  lamp.position.set(12.4, 1.6, 5.2);
  scene.add(lamp);
  addCollider(colliders, "lamp", 12.2, 12.6, 0, 3.2, 5.0, 5.4, "obstacle");
}
