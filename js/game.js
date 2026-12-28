import * as THREE from "../vendor/three.module.js";
import { createAudio } from "./audio.js";
import { createCity } from "./city.js";
import { createDave } from "./ragdoll.js";
import { createFx } from "./fx.js";

const BEST_KEY = "super-dave-cannon-best";
const CANNON_POS = new THREE.Vector3(-14.2, 0.15, 3.6);
const ANGLE_MIN = THREE.MathUtils.degToRad(30);
const ANGLE_MAX = THREE.MathUtils.degToRad(78);
const SWEEP_SPEED = 1.05;
const LAUNCH_SPEED = 47.2;
const STEP = 1 / 120;

const canvas = document.getElementById("scene");
const hud = document.getElementById("hud");
const titleScreen = document.getElementById("title-screen");
const resultScreen = document.getElementById("result-screen");
const aimHint = document.getElementById("aim-hint");
const comic = document.getElementById("comic");
const scoreValue = document.getElementById("score-value");
const bestValue = document.getElementById("best-value");
const roundValue = document.getElementById("round-value");
const muteBtn = document.getElementById("mute-btn");
const restartBtn = document.getElementById("restart-btn");
const startBtn = document.getElementById("start-btn");
const againBtn = document.getElementById("again-btn");

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 220);
camera.position.set(-16, 10, 40);
camera.fov = 56;

const city = createCity(scene);
const dave = createDave(scene);
const audio = createAudio();
const cannon = createCannon(scene);
const fx = createFx(scene);

const state = {
  phase: "title",
  score: 0,
  best: Number(localStorage.getItem(BEST_KEY) || 0),
  round: 1,
  angle: ANGLE_MIN,
  sweepDir: 1,
  flightTime: 0,
  result: null,
  comicTimer: 0,
};

bestValue.textContent = String(state.best);

const clock = new THREE.Clock();
const camTarget = new THREE.Vector3(8, 8, 0);
const camPos = new THREE.Vector3(-16, 10, 40);
let accumulator = 0;
let cannonFocus = false;
let daveFocus = false;
let cameraLock = null;
let frozen = false;

function createCannon(scene) {
  const root = new THREE.Group();
  const carriage = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 0.9, 1.9),
    new THREE.MeshStandardMaterial({ color: 0x1d4f9c, roughness: 0.5 })
  );
  carriage.position.y = 0.95;
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(3.15, 0.22, 1.95),
    new THREE.MeshStandardMaterial({ color: 0xf4f7ff })
  );
  stripe.position.y = 0.95;
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0xc81d2b });
  const wheelL = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.28, 16), wheelMat);
  const wheelR = wheelL.clone();
  wheelL.rotation.z = Math.PI / 2;
  wheelR.rotation.z = Math.PI / 2;
  wheelL.position.set(-0.85, 0.72, 1.05);
  wheelR.position.set(-0.85, 0.72, -1.05);

  const pivot = new THREE.Group();
  pivot.position.set(0.25, 1.45, 0);
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.72, 4.3, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xd7263d, metalness: 0.25, roughness: 0.4, side: THREE.DoubleSide })
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.position.x = 1.9;
  const bore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.62, 4.15, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x1a1014, roughness: 0.9, side: THREE.BackSide })
  );
  bore.rotation.z = Math.PI / 2;
  bore.position.x = 1.88;
  const breech = new THREE.Mesh(
    new THREE.CircleGeometry(0.7, 20),
    new THREE.MeshStandardMaterial({ color: 0x8e1b2c, roughness: 0.55, side: THREE.DoubleSide })
  );
  breech.rotation.y = Math.PI / 2;
  breech.position.x = -0.22;
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 0.28, 20),
    new THREE.MeshStandardMaterial({ color: 0xf4f7ff })
  );
  band.rotation.z = Math.PI / 2;
  band.position.x = 3.45;
  const muzzle = new THREE.Object3D();
  muzzle.position.x = 4.08;
  pivot.add(barrel, bore, breech, band, muzzle);
  root.add(carriage, stripe, wheelL, wheelR, pivot);
  root.position.copy(CANNON_POS);
  scene.add(root);
  return { root, pivot, muzzle };
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function setHud() {
  scoreValue.textContent = String(state.score);
  bestValue.textContent = String(state.best);
  roundValue.textContent = String(state.round);
}

function showTitle() {
  state.phase = "title";
  titleScreen.classList.remove("hidden");
  resultScreen.classList.add("hidden");
  hud.classList.add("hidden");
  aimHint.classList.add("hidden");
  comic.classList.add("hidden");
  dave.resetPose(new THREE.Vector3(-12.2, 2.6, 3.6));
  frameAimCamera();
}

function startRun() {
  audio.unlock();
  audio.ui();
  state.score = 0;
  state.round = 1;
  state.result = null;
  beginAim();
}

function frameAimCamera() {
  camTarget.set(8, 8.5, 0);
  camPos.set(-16, 10.2, 40);
}

function beginAim() {
  frameAimCamera();
  state.phase = "aim";
  state.flightTime = 0;
  state.result = null;
  titleScreen.classList.add("hidden");
  resultScreen.classList.add("hidden");
  hud.classList.remove("hidden");
  aimHint.classList.remove("hidden");
  comic.classList.add("hidden");
  dave.loadInBarrel(muzzleWorld(), barrelDir());
  setHud();
}

function muzzleWorld() {
  const pos = new THREE.Vector3();
  cannon.muzzle.getWorldPosition(pos);
  return pos;
}

function barrelDir() {
  return new THREE.Vector3(Math.cos(state.angle), Math.sin(state.angle), -0.04).normalize();
}

function launch() {
  if (state.phase !== "aim") return;
  audio.unlock();
  const origin = muzzleWorld();
  const dir = barrelDir();
  const velocity = dir.clone().multiplyScalar(LAUNCH_SPEED);
  dave.beginLaunch(origin, dir, velocity);
  fx.blast(origin, dir);
  state.phase = "flight";
  state.flightTime = 0;
  aimHint.classList.add("hidden");
  audio.launch();
  audio.whoosh();
}

function finishRound(result) {
  state.phase = "result";
  state.result = result;
  const points = result.points;
  state.score += points;
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem(BEST_KEY, String(state.best));
  }
  setHud();
  document.getElementById("result-kicker").textContent = result.jackpot ? "Jackpot" : result.landed ? "Rooftop landing" : "Crash landing";
  document.getElementById("result-title").textContent = result.title;
  document.getElementById("result-points").textContent = String(points);
  document.getElementById("result-copy").textContent = result.copy;
  resultScreen.classList.add("hidden");
  setTimeout(() => {
    if (state.phase === "result") resultScreen.classList.remove("hidden");
  }, 1400);
  if (result.jackpot) audio.jackpot();
  else if (result.landed) audio.land();
  else audio.crash();
}

function crashCopy(impact) {
  const name = impact?.name || "Uptown";
  if (impact?.kind === "street" || name === "street" || name === "Tryon Street") {
    return {
      title: "Street slapstick",
      copy: "Super Dave missed the roofs and bounced down Tryon Street. The crowd still cheered.",
      comic: "WHUMP",
    };
  }
  if (name === "awning") {
    return { title: "Awning wipeout", copy: "He clipped a red awning and cartwheeled into the alley.", comic: "FWAP" };
  }
  if (name === "ac") {
    return { title: "AC unit encounter", copy: "A rooftop AC unit had other plans for Super Dave.", comic: "CLANG" };
  }
  if (name === "lamp") {
    return { title: "Lamp-post tango", copy: "Dave wrapped the lamp post like a star-spangled ribbon.", comic: "BONK" };
  }
  return {
    title: "Building crash",
    copy: `Super Dave ragdolled into ${name}. Funny, loud, and worth a consolation.`,
    comic: "KRUNCH",
  };
}

function resolveFlight(event) {
  if (event.type === "land") {
    const roof = event.roof;
    finishRound({
      landed: true,
      jackpot: Boolean(roof.jackpot),
      points: roof.points,
      title: roof.jackpot ? "Helipad jackpot" : roof.name,
      copy: roof.quip,
    });
    showComic(roof.jackpot ? "JACKPOT" : "NICE");
    return;
  }
  const info = crashCopy(event.impact);
  finishRound({
    landed: false,
    jackpot: false,
    points: 25,
    title: info.title,
    copy: info.copy,
  });
  showComic(info.comic);
  audio.bonk();
}

function showComic(text) {
  comic.textContent = text;
  comic.classList.remove("hidden");
  state.comicTimer = 1.4;
}

function restartRun() {
  audio.unlock();
  audio.ui();
  state.score = 0;
  state.round = 1;
  beginAim();
}

function nextLaunch() {
  state.round += 1;
  beginAim();
}

function handleAction() {
  if (state.phase === "title") startRun();
  else if (state.phase === "aim") launch();
  else if (state.phase === "result") nextLaunch();
}

function updateCannon(dt) {
  if (state.phase === "title" || state.phase === "aim") {
    state.angle += state.sweepDir * SWEEP_SPEED * dt * 0.55;
    if (state.angle > ANGLE_MAX) {
      state.angle = ANGLE_MAX;
      state.sweepDir = -1;
    } else if (state.angle < ANGLE_MIN) {
      state.angle = ANGLE_MIN;
      state.sweepDir = 1;
    }
  }
  cannon.pivot.rotation.z = state.angle;
}

function updateCamera(dt) {
  if (cameraLock) {
    camPos.set(cameraLock.px, cameraLock.py, cameraLock.pz);
    camTarget.set(cameraLock.tx, cameraLock.ty, cameraLock.tz);
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
    return;
  }
  if (cannonFocus) {
    const muzzle = muzzleWorld();
    camPos.set(muzzle.x + 3.4, muzzle.y + 1.6, muzzle.z + 6.2);
    camTarget.copy(muzzle);
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
    return;
  }
  if (daveFocus) {
    const center = dave.getCenter();
    camPos.set(center.x - 3.6, center.y + 0.5, center.z + 3.8);
    camTarget.copy(center);
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
    return;
  }
  const holdingBlast = state.phase === "flight" && state.flightTime < 0.55;
  if ((state.phase === "flight" || state.phase === "result") && !holdingBlast) {
    const center = dave.getCenter();
    camTarget.lerp(new THREE.Vector3(center.x + 1.4, Math.max(center.y + 0.6, 5), 0), 1 - Math.pow(0.0008, dt));
    camPos.lerp(new THREE.Vector3(center.x - 8, Math.max(center.y + 3.2, 7), 16), 1 - Math.pow(0.0015, dt));
  } else {
    camTarget.lerp(new THREE.Vector3(8, 8.5, 0), 1 - Math.pow(0.0002, dt));
    camPos.lerp(new THREE.Vector3(-16, 10.2, 40), 1 - Math.pow(0.0002, dt));
  }
  camera.position.copy(camPos);
  camera.lookAt(camTarget);
}

function updateComic(dt) {
  if (state.comicTimer <= 0) return;
  state.comicTimer -= dt;
  const center = dave.getCenter();
  const projected = center.clone().project(camera);
  const x = (projected.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-projected.y * 0.5 + 0.5) * window.innerHeight;
  comic.style.left = `${x}px`;
  comic.style.top = `${y}px`;
  if (state.comicTimer <= 0) comic.classList.add("hidden");
}

function tick() {
  const dt = frozen ? 0 : Math.min(clock.getDelta(), 0.033);
  const time = clock.elapsedTime;
  if (!frozen) {
    updateCannon(dt);
    city.update(time);
    fx.update(dt);
  }

  if (state.phase === "aim" || state.phase === "title") {
    if (state.phase === "title") dave.resetPose(new THREE.Vector3(-12.2, 2.6, 3.6));
    else dave.loadInBarrel(muzzleWorld(), barrelDir());
  }

  if (!frozen) accumulator += dt;
  while (!frozen && accumulator >= STEP) {
    if (state.phase === "flight") {
      state.flightTime += STEP;
      const event = dave.update(STEP, city);
      if (event) resolveFlight(event);
      else if (state.flightTime > 9) {
        resolveFlight({ type: "crash", impact: { name: "Tryon Street", kind: "street", speed: 8 } });
      }
    } else if (state.phase === "result") {
      dave.update(STEP, city);
    }
    accumulator -= STEP;
  }

  updateCamera(dt);
  updateComic(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

function toggleMute() {
  const next = !audio.isMuted();
  audio.setMuted(next);
  muteBtn.textContent = next ? "Sound off" : "Sound on";
  muteBtn.setAttribute("aria-pressed", String(next));
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
    handleAction();
  } else if (event.key === "r" || event.key === "R") {
    restartRun();
  } else if (event.key === "m" || event.key === "M") {
    toggleMute();
  }
});

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  handleAction();
});

startBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  startRun();
});
againBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  nextLaunch();
});
restartBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  restartRun();
});
muteBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleMute();
});

resize();
showTitle();
setHud();
tick();

window.__SUPER_DAVE__ = {
  getState: () => ({
    phase: state.phase,
    score: state.score,
    best: state.best,
    round: state.round,
    angleDeg: THREE.MathUtils.radToDeg(state.angle),
    result: state.result,
    dave: dave.getCenter().toArray(),
    mode: dave.getMode(),
    panic: dave.getPanic(),
  }),
  focusCannon() {
    cameraLock = null;
    cannonFocus = true;
    daveFocus = false;
  },
  focusDave() {
    cameraLock = null;
    daveFocus = true;
    cannonFocus = false;
  },
  clearFocus() {
    cameraLock = null;
    cannonFocus = false;
    daveFocus = false;
  },
  setCamera(px, py, pz, tx, ty, tz) {
    cannonFocus = false;
    daveFocus = false;
    cameraLock = { px, py, pz, tx, ty, tz };
  },
  freeze(on = true) {
    frozen = Boolean(on);
    if (!frozen) clock.getDelta();
  },
  start: startRun,
  launch,
  restart: restartRun,
  next: nextLaunch,
  setAngle(deg) {
    state.angle = THREE.MathUtils.degToRad(deg);
    cannon.pivot.rotation.z = state.angle;
  },
  launchAt(deg) {
    if (state.phase === "title") startRun();
    if (state.phase === "result") nextLaunch();
    state.angle = THREE.MathUtils.degToRad(deg);
    cannon.pivot.rotation.z = state.angle;
    launch();
  },
};
