import * as THREE from "../vendor/three.module.js";
import { pantsTexture, tracksuitTexture } from "./textures.js";

const GRAVITY = 22;
const GROUND_Y = 0;
const SCALE = 1.35;

const BONES = [
  ["pelvis", "chest"],
  ["chest", "neck"],
  ["neck", "head"],
  ["chest", "lShoulder"],
  ["lShoulder", "lElbow"],
  ["lElbow", "lHand"],
  ["chest", "rShoulder"],
  ["rShoulder", "rElbow"],
  ["rElbow", "rHand"],
  ["pelvis", "lHip"],
  ["lHip", "lKnee"],
  ["lKnee", "lFoot"],
  ["pelvis", "rHip"],
  ["rHip", "rKnee"],
  ["rKnee", "rFoot"],
];

function particle(x, y, z, radius) {
  return {
    pos: new THREE.Vector3(x, y, z),
    prev: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(),
    radius,
    pinned: false,
  };
}

export function createDave(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const suit = new THREE.MeshStandardMaterial({ map: tracksuitTexture(), roughness: 0.55 });
  const pants = new THREE.MeshStandardMaterial({ map: pantsTexture(), roughness: 0.55 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xf0c2a0, roughness: 0.6 });
  const helmet = new THREE.MeshStandardMaterial({ color: 0xf4f7ff, roughness: 0.35, metalness: 0.15 });
  const boot = new THREE.MeshStandardMaterial({ color: 0xf7f4ea, roughness: 0.45 });
  const stripe = new THREE.MeshStandardMaterial({ color: 0xc81d2b });

  const meshes = {
    torso: boneMesh(0.28, suit),
    hips: boneMesh(0.24, pants),
    neck: boneMesh(0.1, skin),
    lArmU: boneMesh(0.09, suit),
    lArmL: boneMesh(0.08, suit),
    rArmU: boneMesh(0.09, suit),
    rArmL: boneMesh(0.08, suit),
    lLegU: boneMesh(0.11, pants),
    lLegL: boneMesh(0.1, pants),
    rLegU: boneMesh(0.11, pants),
    rLegL: boneMesh(0.1, pants),
  };
  Object.values(meshes).forEach((mesh) => group.add(mesh));

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28 * SCALE, 16, 12), skin);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.32 * SCALE, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), helmet);
  const helmStripe = new THREE.Mesh(new THREE.TorusGeometry(0.3 * SCALE, 0.04, 8, 20), stripe);
  helmStripe.rotation.x = Math.PI / 2;
  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.08),
    new THREE.MeshStandardMaterial({ color: 0x1d4f9c, emissive: 0x123066 })
  );
  star.position.set(0, 0.22, 0.18);
  const headGroup = new THREE.Group();
  headGroup.add(head, helm, helmStripe, star);
  group.add(headGroup);

  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.09 * SCALE, 10, 8), boot);
  const rHand = lHand.clone();
  const lFoot = new THREE.Mesh(new THREE.BoxGeometry(0.16 * SCALE, 0.1 * SCALE, 0.28 * SCALE), boot);
  const rFoot = lFoot.clone();
  group.add(lHand, rHand, lFoot, rFoot);

  let parts = {};
  let constraints = [];
  let mode = "hidden";
  let impact = null;
  let settle = 0;

  function resetPose(origin) {
    const o = origin || new THREE.Vector3(0, 2, 0);
    const s = SCALE;
    parts = {
      pelvis: particle(o.x, o.y, o.z, 0.2 * s),
      chest: particle(o.x, o.y + 0.42 * s, o.z, 0.22 * s),
      neck: particle(o.x, o.y + 0.7 * s, o.z, 0.12 * s),
      head: particle(o.x, o.y + 0.98 * s, o.z, 0.26 * s),
      lShoulder: particle(o.x - 0.28 * s, o.y + 0.58 * s, o.z, 0.1 * s),
      lElbow: particle(o.x - 0.5 * s, o.y + 0.28 * s, o.z, 0.09 * s),
      lHand: particle(o.x - 0.58 * s, o.y + 0.02 * s, o.z, 0.08 * s),
      rShoulder: particle(o.x + 0.28 * s, o.y + 0.58 * s, o.z, 0.1 * s),
      rElbow: particle(o.x + 0.5 * s, o.y + 0.28 * s, o.z, 0.09 * s),
      rHand: particle(o.x + 0.58 * s, o.y + 0.02 * s, o.z, 0.08 * s),
      lHip: particle(o.x - 0.14 * s, o.y - 0.08 * s, o.z, 0.11 * s),
      lKnee: particle(o.x - 0.16 * s, o.y - 0.48 * s, o.z, 0.1 * s),
      lFoot: particle(o.x - 0.16 * s, o.y - 0.86 * s, o.z + 0.04 * s, 0.09 * s),
      rHip: particle(o.x + 0.14 * s, o.y - 0.08 * s, o.z, 0.11 * s),
      rKnee: particle(o.x + 0.16 * s, o.y - 0.48 * s, o.z, 0.1 * s),
      rFoot: particle(o.x + 0.16 * s, o.y - 0.86 * s, o.z + 0.04 * s, 0.09 * s),
    };
    constraints = [];
    BONES.forEach(([a, b]) => {
      constraints.push({ a, b, rest: parts[a].pos.distanceTo(parts[b].pos) });
    });
    // Keep the torso from folding flat.
    constraints.push({ a: "head", b: "pelvis", rest: parts.head.pos.distanceTo(parts.pelvis.pos) * 0.92 });
    constraints.push({ a: "lHand", b: "rHand", rest: 1.15 * SCALE });
    mode = "ready";
    impact = null;
    settle = 0;
    group.visible = true;
    syncMeshes();
  }

  function hide() {
    mode = "hidden";
    group.visible = false;
  }

  function launch(origin, velocity) {
    resetPose(origin);
    Object.values(parts).forEach((p) => {
      p.vel.copy(velocity);
      p.prev.copy(p.pos);
      p.pinned = false;
    });
    // A little tumble so the flight reads as a ragdoll, not a statue.
    parts.lHand.vel.x -= 1.4;
    parts.rHand.vel.y += 1.1;
    parts.rFoot.vel.z += 0.8;
    parts.head.vel.z -= 0.4;
    mode = "flight";
  }

  function update(dt, world) {
    if (mode === "hidden" || mode === "ready") {
      syncMeshes();
      return null;
    }

    const list = Object.values(parts);
    list.forEach((p) => integrate(p, dt));
    for (let i = 0; i < 7; i += 1) {
      constraints.forEach((c) => satisfy(parts[c.a], parts[c.b], c.rest));
      list.forEach((p) => collideWorld(p, world));
    }
    list.forEach((p) => {
      p.vel.copy(p.pos).sub(p.prev).divideScalar(dt);
    });

    const center = parts.pelvis.pos;
    const vel = velocityOf(parts.pelvis);

    if (mode === "flight") {
      const roofHit = findRoof(center, world.roofs);
      if (roofHit && vel.y < 1.2 && parts.lFoot.pos.y <= roofHit.y + 0.7 && !hitSideFirst(roofHit)) {
        landOn(roofHit);
        syncMeshes();
        return { type: "land", roof: roofHit };
      }
      if (impact && impact.speed > 6) {
        mode = "crash";
        settle = 0;
        syncMeshes();
        return { type: "crash", impact };
      }
      if (center.y < 1.45 && vel.y <= 0.6) {
        mode = "crash";
        impact = { name: "Tryon Street", speed: Math.abs(vel.y) + 4, kind: "street" };
        syncMeshes();
        return { type: "crash", impact };
      }
    }

    if (mode === "crash" || mode === "landed") {
      settle += dt;
      if (mode === "landed") dance(dt);
    }

    syncMeshes();
    return null;
  }

  function hitSideFirst(roof) {
    if (!impact) return false;
    if (impact.kind === "obstacle" || impact.kind === "street") return true;
    return impact.name !== roof.name && impact.speed > 8;
  }

  function landOn(roof) {
    mode = "landed";
    settle = 0;
    const y = roof.y + 0.95 * SCALE;
    const x = THREE.MathUtils.clamp(parts.pelvis.pos.x, roof.minX + 0.3, roof.maxX - 0.3);
    const z = THREE.MathUtils.clamp(parts.pelvis.pos.z, roof.minZ + 0.3, roof.maxZ - 0.3);
    resetPose(new THREE.Vector3(x, y, z));
    mode = "landed";
  }

  function dance(dt) {
    const bounce = Math.sin(settle * 10) * 0.04;
    Object.values(parts).forEach((p) => {
      p.pos.y += bounce * dt * 8;
      p.prev.copy(p.pos);
    });
    parts.lHand.pos.y += Math.sin(settle * 12) * 0.01;
    parts.rHand.pos.y += Math.cos(settle * 12) * 0.01;
  }

  function collideWorld(p, world) {
    if (p.pos.y < GROUND_Y + p.radius) {
      p.pos.y = GROUND_Y + p.radius;
      p.vel.x *= 0.55;
      p.vel.z *= 0.55;
      p.vel.y = Math.abs(p.vel.y) * 0.22;
      noteImpact("street", 8, "street");
    }

    world.colliders.forEach((box) => {
      if (
        p.pos.x < box.minX - p.radius ||
        p.pos.x > box.maxX + p.radius ||
        p.pos.y < box.minY - p.radius ||
        p.pos.y > box.maxY + p.radius ||
        p.pos.z < box.minZ - p.radius ||
        p.pos.z > box.maxZ + p.radius
      ) {
        return;
      }

      const dxMin = p.pos.x - (box.minX - p.radius);
      const dxMax = box.maxX + p.radius - p.pos.x;
      const dyMin = p.pos.y - (box.minY - p.radius);
      const dyMax = box.maxY + p.radius - p.pos.y;
      const dzMin = p.pos.z - (box.minZ - p.radius);
      const dzMax = box.maxZ + p.radius - p.pos.z;
      const min = Math.min(dxMin, dxMax, dyMin, dyMax, dzMin, dzMax);
      const speed = p.vel.length();

      if (min === dyMax) {
        p.pos.y = box.maxY + p.radius;
        p.vel.y = Math.min(p.vel.y, 0) * -0.15;
        p.vel.x *= 0.7;
        p.vel.z *= 0.7;
      } else if (min === dyMin) {
        p.pos.y = box.minY - p.radius;
      } else if (min === dxMin) {
        p.pos.x = box.minX - p.radius;
        p.vel.x = Math.abs(p.vel.x) * 0.25;
        noteImpact(box.name, speed, box.kind);
      } else if (min === dxMax) {
        p.pos.x = box.maxX + p.radius;
        p.vel.x = -Math.abs(p.vel.x) * 0.25;
        noteImpact(box.name, speed, box.kind);
      } else if (min === dzMin) {
        p.pos.z = box.minZ - p.radius;
        noteImpact(box.name, speed, box.kind);
      } else {
        p.pos.z = box.maxZ + p.radius;
        noteImpact(box.name, speed, box.kind);
      }
    });
  }

  function noteImpact(name, speed, kind) {
    if (mode !== "flight") return;
    if (!impact || speed > impact.speed) impact = { name, speed, kind };
  }

  function syncMeshes() {
    if (!parts.pelvis) return;
    placeBone(meshes.torso, parts.pelvis.pos, parts.chest.pos);
    placeBone(meshes.hips, parts.lHip.pos, parts.rHip.pos);
    placeBone(meshes.neck, parts.neck.pos, parts.head.pos);
    placeBone(meshes.lArmU, parts.lShoulder.pos, parts.lElbow.pos);
    placeBone(meshes.lArmL, parts.lElbow.pos, parts.lHand.pos);
    placeBone(meshes.rArmU, parts.rShoulder.pos, parts.rElbow.pos);
    placeBone(meshes.rArmL, parts.rElbow.pos, parts.rHand.pos);
    placeBone(meshes.lLegU, parts.lHip.pos, parts.lKnee.pos);
    placeBone(meshes.lLegL, parts.lKnee.pos, parts.lFoot.pos);
    placeBone(meshes.rLegU, parts.rHip.pos, parts.rKnee.pos);
    placeBone(meshes.rLegL, parts.rKnee.pos, parts.rFoot.pos);
    headGroup.position.copy(parts.head.pos);
    lHand.position.copy(parts.lHand.pos);
    rHand.position.copy(parts.rHand.pos);
    lFoot.position.copy(parts.lFoot.pos);
    rFoot.position.copy(parts.rFoot.pos);
  }

  hide();

  return {
    resetPose,
    hide,
    launch,
    update,
    getMode: () => mode,
    getCenter: () => (parts.pelvis ? parts.pelvis.pos.clone() : new THREE.Vector3()),
    getSettle: () => settle,
  };
}

function boneMesh(radius, material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * SCALE, radius * SCALE, 1, 8), material);
  mesh.castShadow = true;
  return mesh;
}

function placeBone(mesh, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(dir.length(), 0.001);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}

function integrate(p, dt) {
  if (p.pinned) return;
  p.vel.y -= GRAVITY * dt;
  p.vel.multiplyScalar(0.999);
  p.prev.copy(p.pos);
  p.pos.addScaledVector(p.vel, dt);
}

function satisfy(a, b, rest) {
  const delta = new THREE.Vector3().subVectors(b.pos, a.pos);
  const dist = delta.length() || 0.0001;
  const diff = ((dist - rest) / dist) * 0.5;
  const correction = delta.multiplyScalar(diff);
  if (!a.pinned) a.pos.add(correction);
  if (!b.pinned) b.pos.sub(correction);
}

function velocityOf(p) {
  return p.vel.clone();
}

function findRoof(center, roofs) {
  let best = null;
  roofs.forEach((roof) => {
    if (
      center.x >= roof.minX &&
      center.x <= roof.maxX &&
      center.z >= roof.minZ - 0.45 &&
      center.z <= roof.maxZ + 0.45 &&
      center.y <= roof.y + 1.85 &&
      center.y >= roof.y + 0.35
    ) {
      if (!best || roof.jackpot || roof.y > best.y) best = roof;
    }
  });
  return best;
}
