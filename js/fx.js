import * as THREE from "../vendor/three.module.js";

export function createFx(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xfff4c8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.82, 16, 12), flashMat);
  flash.visible = false;
  flash.renderOrder = 3;
  group.add(flash);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), coreMat);
  core.visible = false;
  core.renderOrder = 4;
  group.add(core);

  const burstMat = new THREE.MeshBasicMaterial({
    color: 0xff9a3c,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const burst = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.2, 14), burstMat);
  burst.visible = false;
  burst.renderOrder = 3;
  group.add(burst);

  const puffs = [];
  for (let i = 0; i < 54; i += 1) {
    const shade = i % 3 === 0 ? 0xd5d8de : i % 3 === 1 ? 0xf4f6f8 : 0xb7bcc4;
    const mat = new THREE.MeshBasicMaterial({
      color: shade,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), mat);
    mesh.visible = false;
    mesh.renderOrder = 2;
    group.add(mesh);
    puffs.push({
      mesh,
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 1,
      spin: 0,
      grow: 2.4,
    });
  }

  let flashLife = 0;

  function blast(origin, dir) {
    const forward = dir.clone().normalize();
    const side = new THREE.Vector3(-forward.z, 0.15, forward.x).normalize();

    flash.position.copy(origin).addScaledVector(forward, 0.45);
    flash.scale.setScalar(1);
    flash.visible = true;
    flashMat.opacity = 0.72;

    core.position.copy(origin).addScaledVector(forward, 0.2);
    core.scale.setScalar(1);
    core.visible = true;
    coreMat.opacity = 0.8;

    burst.position.copy(origin).addScaledVector(forward, 1.15);
    burst.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), forward);
    burst.scale.setScalar(1);
    burst.visible = true;
    burstMat.opacity = 0.95;
    flashLife = 0.16;

    puffs.forEach((puff, i) => {
      const angle = (i / puffs.length) * Math.PI * 2;
      const radial = 0.7 + (i % 5) * 0.22;
      const spread = side.clone().multiplyScalar(Math.cos(angle) * radial)
        .add(new THREE.Vector3(0, 0.35 + Math.sin(angle) * radial * 0.7, Math.sin(angle) * 0.35))
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.5, Math.random() * 0.4, (Math.random() - 0.5) * 0.5));
      puff.mesh.position.copy(origin)
        .addScaledVector(forward, 0.55 + Math.random() * 0.45)
        .add(spread.clone().multiplyScalar(0.55));
      puff.vel.copy(forward).multiplyScalar(1.4 + Math.random() * 3.2)
        .add(spread.multiplyScalar(2.8 + Math.random() * 2.4));
      puff.vel.y += 1.8 + Math.random() * 2.4;
      puff.life = 1.2 + Math.random() * 0.85;
      puff.maxLife = puff.life;
      puff.spin = (Math.random() - 0.5) * 2.4;
      puff.grow = 1.8 + Math.random() * 1.5;
      puff.mesh.scale.setScalar(0.7 + (i % 6) * 0.12);
      puff.mesh.visible = true;
      puff.mesh.material.opacity = 0.64;
    });
  }

  function update(dt) {
    if (flashLife > 0) {
      flashLife -= dt;
      const t = Math.max(flashLife, 0) / 0.16;
      flashMat.opacity = t;
      coreMat.opacity = Math.min(1, t * 1.3);
      burstMat.opacity = t * 0.92;
      flash.scale.setScalar(1 + (1 - t) * 2.4);
      core.scale.setScalar(1 + (1 - t) * 1.6);
      burst.scale.setScalar(1 + (1 - t) * 1.8);
      if (flashLife <= 0) {
        flash.visible = false;
        core.visible = false;
        burst.visible = false;
      }
    }

    puffs.forEach((puff) => {
      if (puff.life <= 0) return;
      puff.life -= dt;
      puff.vel.y += 0.55 * dt;
      puff.vel.multiplyScalar(0.978);
      puff.mesh.position.addScaledVector(puff.vel, dt);
      puff.mesh.rotation.z += puff.spin * dt;
      const age = 1 - Math.max(puff.life, 0) / puff.maxLife;
      puff.mesh.scale.addScalar(dt * puff.grow);
      puff.mesh.material.opacity = Math.max(0, 0.62 * (1 - age * age));
      if (puff.life <= 0) puff.mesh.visible = false;
    });
  }

  return { blast, update };
}
