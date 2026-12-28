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
  let flightVel = new THREE.Vector3();
  let flightTime = 0;
  let emergeTime = 0;
  let emergeFrom = new THREE.Vector3();
  let emergeDir = new THREE.Vector3(1, 0, 0);
  let launchVel = new THREE.Vector3();
  let physicsPelvis = new THREE.Vector3();
  let panic = false;
  let panicHold = 0;
  let barrelDir = new THREE.Vector3(1, 0, 0);
  let barrelMuzzle = new THREE.Vector3();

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
    panic = false;
    flightTime = 0;
    group.visible = true;
    syncMeshes();
  }

  function basisFromDir(dir) {
    const forward = dir.clone().normalize();
    const helper = Math.abs(forward.y) > 0.92 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(forward, helper).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    return { forward, right, up };
  }

  function placePart(name, pos, radius) {
    parts[name] = particle(pos.x, pos.y, pos.z, radius);
  }

  function loadInBarrel(muzzle, dir) {
    const s = SCALE;
    const { forward, right, up } = basisFromDir(dir);
    barrelDir.copy(forward);
    barrelMuzzle.copy(muzzle);
    const head = muzzle.clone().addScaledVector(forward, 0.08);
    const at = (back, side, lift) => head.clone()
      .addScaledVector(forward, -back)
      .addScaledVector(right, side)
      .addScaledVector(up, lift);

    parts = {};
    placePart("head", head, 0.26 * s);
    placePart("neck", at(0.26 * s, 0, 0), 0.12 * s);
    placePart("chest", at(0.52 * s, 0, 0), 0.2 * s);
    placePart("pelvis", at(0.92 * s, 0, 0), 0.18 * s);
    placePart("lShoulder", at(0.40 * s, -0.15 * s, 0), 0.09 * s);
    placePart("lElbow", at(0.62 * s, -0.13 * s, -0.02 * s), 0.08 * s);
    placePart("lHand", at(0.82 * s, -0.10 * s, -0.02 * s), 0.07 * s);
    placePart("rShoulder", at(0.40 * s, 0.15 * s, 0), 0.09 * s);
    placePart("rElbow", at(0.62 * s, 0.13 * s, -0.02 * s), 0.08 * s);
    placePart("rHand", at(0.82 * s, 0.10 * s, -0.02 * s), 0.07 * s);
    placePart("lHip", at(1.02 * s, -0.09 * s, 0), 0.1 * s);
    placePart("lKnee", at(1.34 * s, -0.08 * s, 0), 0.09 * s);
    placePart("lFoot", at(1.64 * s, -0.08 * s, 0), 0.08 * s);
    placePart("rHip", at(1.02 * s, 0.09 * s, 0), 0.1 * s);
    placePart("rKnee", at(1.34 * s, 0.08 * s, 0), 0.09 * s);
    placePart("rFoot", at(1.64 * s, 0.08 * s, 0), 0.08 * s);
    rebuildConstraints();
    mode = "loaded";
    impact = null;
    settle = 0;
    panic = false;
    group.visible = true;
    syncMeshes();
  }

  function rebuildConstraints() {
    constraints = [];
    BONES.forEach(([a, b]) => {
      constraints.push({ a, b, rest: parts[a].pos.distanceTo(parts[b].pos) });
    });
    constraints.push({ a: "head", b: "pelvis", rest: parts.head.pos.distanceTo(parts.pelvis.pos) * 0.92 });
    constraints.push({ a: "lHand", b: "rHand", rest: 1.15 * SCALE });
  }

  function beginLaunch(muzzle, dir, velocity) {
    loadInBarrel(muzzle, dir);
    emergeFrom.copy(parts.pelvis.pos);
    emergeDir.copy(dir).normalize();
    launchVel.copy(velocity);
    flightVel.copy(velocity);
    physicsPelvis.copy(muzzle);
    emergeTime = 0;
    flightTime = 0;
    panic = false;
    panicHold = 0;
    mode = "emerge";
  }

  function snapshotPose() {
    const snap = {};
    Object.keys(parts).forEach((name) => snap[name] = parts[name].pos.clone());
    return snap;
  }

  function blendPose(from, to, t) {
    Object.keys(parts).forEach((name) => {
      parts[name].pos.copy(from[name]).lerp(to[name], t);
      parts[name].prev.copy(parts[name].pos);
      parts[name].vel.copy(flightVel);
    });
  }

  function applyTuckedPose(pelvis, dir) {
    const s = SCALE;
    const { forward, right, up } = basisFromDir(dir);
    const at = (along, side, lift) => pelvis.clone()
      .addScaledVector(forward, along)
      .addScaledVector(right, side)
      .addScaledVector(up, lift);
    parts.pelvis.pos.copy(pelvis);
    parts.chest.pos.copy(at(0.40 * s, 0, 0));
    parts.neck.pos.copy(at(0.66 * s, 0, 0));
    parts.head.pos.copy(at(0.92 * s, 0, 0));
    parts.lShoulder.pos.copy(at(0.52 * s, -0.15 * s, 0));
    parts.lElbow.pos.copy(at(0.30 * s, -0.13 * s, -0.02 * s));
    parts.lHand.pos.copy(at(0.10 * s, -0.10 * s, -0.02 * s));
    parts.rShoulder.pos.copy(at(0.52 * s, 0.15 * s, 0));
    parts.rElbow.pos.copy(at(0.30 * s, 0.13 * s, -0.02 * s));
    parts.rHand.pos.copy(at(0.10 * s, 0.10 * s, -0.02 * s));
    parts.lHip.pos.copy(at(-0.10 * s, -0.09 * s, 0));
    parts.lKnee.pos.copy(at(-0.42 * s, -0.08 * s, 0));
    parts.lFoot.pos.copy(at(-0.72 * s, -0.08 * s, 0));
    parts.rHip.pos.copy(at(-0.10 * s, 0.09 * s, 0));
    parts.rKnee.pos.copy(at(-0.42 * s, 0.08 * s, 0));
    parts.rFoot.pos.copy(at(-0.72 * s, 0.08 * s, 0));
    Object.values(parts).forEach((p) => {
      p.prev.copy(p.pos);
      p.vel.copy(flightVel);
    });
  }

  function applyPose(pelvis, dir, time, waving) {
    const s = SCALE;
    const { forward, right, up } = basisFromDir(dir);
    const at = (along, side, lift) => pelvis.clone()
      .addScaledVector(forward, along)
      .addScaledVector(right, side)
      .addScaledVector(up, lift);

    const sway = Math.sin(time * 8.4);
    const kick = Math.sin(time * 11.5);
    const twist = Math.sin(time * 5.2) * 0.08 * s;
    parts.pelvis.pos.copy(pelvis);
    parts.chest.pos.copy(at(0.42 * s, twist, 0.04 * s));
    parts.neck.pos.copy(at(0.70 * s, twist + sway * 0.05 * s, 0.05 * s));
    parts.head.pos.copy(at(0.98 * s, twist + sway * 0.06 * s, 0.06 * s));

    if (waving) {
      const wave = Math.sin(time * 22);
      const waveB = Math.sin(time * 22 + 1.7);
      const upWorld = new THREE.Vector3(0, 1, 0);
      const sideWorld = new THREE.Vector3(0, 0, 1);
      parts.chest.pos.copy(pelvis).addScaledVector(upWorld, 0.42 * s);
      parts.neck.pos.copy(pelvis).addScaledVector(upWorld, 0.70 * s);
      parts.head.pos.copy(pelvis).addScaledVector(upWorld, 0.98 * s).addScaledVector(sideWorld, wave * 0.04 * s);
      parts.lShoulder.pos.copy(pelvis).addScaledVector(upWorld, 0.62 * s).addScaledVector(sideWorld, -0.28 * s);
      parts.lElbow.pos.copy(pelvis).addScaledVector(upWorld, 1.12 * s + wave * 0.16 * s).addScaledVector(sideWorld, -0.72 * s + wave * 0.28 * s);
      parts.lHand.pos.copy(pelvis).addScaledVector(upWorld, 1.62 * s + wave * 0.36 * s).addScaledVector(sideWorld, -0.95 * s + wave * 0.42 * s);
      parts.rShoulder.pos.copy(pelvis).addScaledVector(upWorld, 0.62 * s).addScaledVector(sideWorld, 0.28 * s);
      parts.rElbow.pos.copy(pelvis).addScaledVector(upWorld, 1.12 * s + waveB * 0.16 * s).addScaledVector(sideWorld, 0.72 * s + waveB * 0.28 * s);
      parts.rHand.pos.copy(pelvis).addScaledVector(upWorld, 1.62 * s + waveB * 0.36 * s).addScaledVector(sideWorld, 0.95 * s + waveB * 0.42 * s);
      parts.lHip.pos.copy(pelvis).addScaledVector(upWorld, -0.08 * s).addScaledVector(sideWorld, -0.14 * s);
      parts.lKnee.pos.copy(pelvis).addScaledVector(upWorld, -0.46 * s).addScaledVector(sideWorld, -0.16 * s).addScaledVector(forward, kick * 0.08 * s);
      parts.lFoot.pos.copy(pelvis).addScaledVector(upWorld, -0.84 * s).addScaledVector(sideWorld, -0.16 * s).addScaledVector(forward, kick * 0.12 * s);
      parts.rHip.pos.copy(pelvis).addScaledVector(upWorld, -0.08 * s).addScaledVector(sideWorld, 0.14 * s);
      parts.rKnee.pos.copy(pelvis).addScaledVector(upWorld, -0.46 * s).addScaledVector(sideWorld, 0.16 * s).addScaledVector(forward, -kick * 0.08 * s);
      parts.rFoot.pos.copy(pelvis).addScaledVector(upWorld, -0.84 * s).addScaledVector(sideWorld, 0.16 * s).addScaledVector(forward, -kick * 0.12 * s);
    } else {
      parts.lShoulder.pos.copy(at(0.48 * s, -0.34 * s, 0.08 * s));
      parts.lElbow.pos.copy(at(0.02 * s + sway * 0.18 * s, -0.78 * s, 0.28 * s + sway * 0.16 * s));
      parts.lHand.pos.copy(at(-0.42 * s + sway * 0.26 * s, -1.02 * s, 0.38 * s + sway * 0.22 * s));
      parts.rShoulder.pos.copy(at(0.48 * s, 0.34 * s, 0.08 * s));
      parts.rElbow.pos.copy(at(0.02 * s - sway * 0.18 * s, 0.78 * s, 0.28 * s - sway * 0.16 * s));
      parts.rHand.pos.copy(at(-0.42 * s - sway * 0.26 * s, 1.02 * s, 0.38 * s - sway * 0.22 * s));
    }

    if (!waving) {
      parts.lHip.pos.copy(at(-0.08 * s, -0.16 * s, 0));
      parts.lKnee.pos.copy(at(-0.38 * s + kick * 0.16 * s, -0.20 * s, -0.08 * s + kick * 0.06 * s));
      parts.lFoot.pos.copy(at(-0.70 * s + kick * 0.24 * s, -0.22 * s, -0.04 * s + kick * 0.10 * s));
      parts.rHip.pos.copy(at(-0.08 * s, 0.16 * s, 0));
      parts.rKnee.pos.copy(at(-0.38 * s - kick * 0.16 * s, 0.20 * s, -0.08 * s - kick * 0.06 * s));
      parts.rFoot.pos.copy(at(-0.70 * s - kick * 0.24 * s, 0.22 * s, -0.04 * s - kick * 0.10 * s));
    }

    Object.values(parts).forEach((p) => {
      p.prev.copy(p.pos);
      p.vel.copy(flightVel);
    });
  }

  function integrateFlight(dt) {
    flightVel.y -= GRAVITY * dt;
    flightVel.multiplyScalar(0.999);
    physicsPelvis.addScaledVector(flightVel, dt);
  }

  function predictHit(world) {
    const p = physicsPelvis.clone();
    const v = flightVel.clone();
    const dt = 1 / 120;
    for (let i = 0; i < 720; i += 1) {
      v.y -= GRAVITY * dt;
      v.multiplyScalar(0.999);
      p.addScaledVector(v, dt);
      if (v.y < 1.6) {
        for (const roof of world.roofs) {
          if (
            p.x >= roof.minX && p.x <= roof.maxX &&
            p.z >= roof.minZ && p.z <= roof.maxZ &&
            p.y <= roof.y + 1.95 && p.y >= roof.y + 0.2
          ) {
            return true;
          }
        }
      }
      for (const box of world.colliders) {
        if (box.kind === "obstacle") continue;
        if (
          p.x >= box.minX && p.x <= box.maxX &&
          p.z >= box.minZ && p.z <= box.maxZ &&
          p.y >= box.minY && p.y <= box.maxY - 0.15
        ) {
          return false;
        }
      }
      if (p.y < 0.55) return false;
    }
    return false;
  }

  function updatePanic(world) {
    if (!world) return panic;
    const miss = !predictHit(world);
    if (miss === panic) {
      panicHold = 0;
      return panic;
    }
    panicHold += 1;
    if (panicHold >= 6) {
      panic = miss;
      panicHold = 0;
    }
    return panic;
  }

  function nearImpact(world) {
    const p = physicsPelvis;
    if (p.y < 2.3 && flightVel.y < 0) return true;
    for (const roof of world.roofs) {
      if (
        p.x >= roof.minX && p.x <= roof.maxX &&
        p.z >= roof.minZ && p.z <= roof.maxZ &&
        p.y <= roof.y + 0.9 && p.y >= roof.y - 0.2 &&
        flightVel.y < 0.4
      ) {
        return true;
      }
    }
    for (const box of world.colliders) {
      if (
        p.x >= box.minX - 0.35 && p.x <= box.maxX + 0.35 &&
        p.y >= box.minY - 0.2 && p.y <= box.maxY + 0.35 &&
        p.z >= box.minZ - 0.35 && p.z <= box.maxZ + 0.35
      ) {
        return true;
      }
    }
    return false;
  }

  function enterRagdoll() {
    rebuildConstraints();
    Object.values(parts).forEach((p) => {
      p.vel.copy(flightVel);
      p.prev.copy(p.pos).addScaledVector(flightVel, -1 / 120);
      p.pinned = false;
    });
    parts.lHand.vel.y += panic ? 2.4 : 0.6;
    parts.rHand.vel.y += panic ? 2.1 : 0.4;
    mode = "flight";
  }

  function hide() {
    mode = "hidden";
    group.visible = false;
  }

  function launch(origin, velocity) {
    beginLaunch(origin, velocity.clone().normalize(), velocity);
  }

  function update(dt, world) {
    if (mode === "hidden" || mode === "ready" || mode === "loaded") {
      syncMeshes();
      return null;
    }

    if (mode === "emerge") {
      emergeTime += dt;
      integrateFlight(dt);
      const duration = 0.38;
      const t = Math.min(emergeTime / duration, 1);
      const eased = Math.pow(t, 1.55);
      const visualPelvis = emergeFrom.clone().lerp(physicsPelvis, eased);
      const face = emergeDir.clone().lerp(
        flightVel.lengthSq() > 0.01 ? flightVel.clone().normalize() : emergeDir,
        eased
      ).normalize();
      applyTuckedPose(visualPelvis, face);
      const tucked = snapshotPose();
      applyPose(visualPelvis, face, emergeTime, false);
      const flying = snapshotPose();
      const unfold = THREE.MathUtils.clamp((t - 0.28) / 0.72, 0, 1);
      blendPose(tucked, flying, unfold * unfold * (3 - 2 * unfold));
      syncMeshes();
      if (t >= 1) {
        flightTime = 0;
        panic = world ? !predictHit(world) : false;
        panicHold = 0;
        mode = "air";
      }
      return null;
    }

    if (mode === "air") {
      flightTime += dt;
      integrateFlight(dt);
      updatePanic(world);
      const face = flightVel.lengthSq() > 0.01 ? flightVel : emergeDir;
      applyPose(physicsPelvis, face, flightTime, panic);
      syncMeshes();
      if (world) {
        const roofHit = flightVel.y < 1.4 ? findRoof(physicsPelvis, world.roofs) : null;
        const clippedSide = world.colliders.some((box) => (
          box.kind !== "obstacle" &&
          physicsPelvis.x >= box.minX && physicsPelvis.x <= box.maxX &&
          physicsPelvis.z >= box.minZ && physicsPelvis.z <= box.maxZ &&
          physicsPelvis.y >= box.minY && physicsPelvis.y <= box.maxY - 0.05
        ));
        if (roofHit && !clippedSide) {
          landOn(roofHit);
          syncMeshes();
          return { type: "land", roof: roofHit };
        }
        if (nearImpact(world)) enterRagdoll();
      }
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
      if (roofHit && vel.y < 1.2 && parts.lFoot.pos.y <= roofHit.y + 1.15 && !hitSideFirst(roofHit)) {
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
    loadInBarrel,
    beginLaunch,
    hide,
    launch,
    update,
    getMode: () => mode,
    getPanic: () => panic,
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
      center.z >= roof.minZ &&
      center.z <= roof.maxZ &&
      center.y <= roof.y + 1.85 &&
      center.y >= roof.y + 0.2
    ) {
      if (!best || roof.jackpot || roof.y > best.y) best = roof;
    }
  });
  return best;
}
