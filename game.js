"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const scoreEl = document.getElementById("score");
const livesEl = document.getElementById("lives");
const statusEl = document.getElementById("status");
const highEl = document.getElementById("high");

const keys = {};
window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) {
    e.preventDefault();
  }
  keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === "r") resetGame();
});
window.addEventListener("keyup", (e) => {
  keys[e.key.toLowerCase()] = false;
});

// ---------- Sound (Web Audio, no asset files) ----------
let audio = null;
function act() {
  if (!audio) audio = new AudioContext();
  return audio;
}

function tone(freq, dur, type = "square", vol = 0.12, delay = 0) {
  const a = act();
  const start = a.currentTime + delay;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
  osc.connect(gain);
  gain.connect(a.destination);
  osc.start(start);
  osc.stop(start + dur);
}

function noise(dur, vol = 0.2) {
  const a = act();
  const buffer = a.createBuffer(1, Math.floor(dur * a.sampleRate), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buffer;
  const gain = a.createGain();
  gain.gain.setValueAtTime(vol, a.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
  src.connect(gain);
  gain.connect(a.destination);
  src.start();
}

function shootSound() {
  tone(700, 0.1, "square", 0.07);
  tone(400, 0.12, "square", 0.05, 0.05);
}

function explodeSound(radius) {
  const dur = radius >= 50 ? 0.5 : radius >= 25 ? 0.3 : 0.2;
  noise(dur, radius >= 50 ? 0.22 : 0.16);
}

function shipExplodeSound() {
  noise(0.8, 0.28);
  tone(150, 0.4, "sawtooth", 0.12);
}

function gameOverSound() {
  tone(220, 0.25, "triangle", 0.14);
  tone(170, 0.25, "triangle", 0.14, 0.25);
  tone(120, 0.4, "triangle", 0.14, 0.5);
}

// ---------- Game state ----------
let ship, bullets, asteroids;
let score = 0;
let lives = 3;
let gameOver = false;
let lastShot = 0;
let high = Number(localStorage.getItem("asteroids_high") || 0);
let hyperspaceCooldown = 0;

function resetGame() {
  score = 0;
  lives = 3;
  gameOver = false;
  statusEl.textContent = "";
  hyperspaceCooldown = 0;
  ship = {
    x: W / 2,
    y: H / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: 12,
    invuln: 2, // seconds of invulnerability after spawn
  };
  bullets = [];
  asteroids = [];
  spawnAsteroids(10, 60);
  updateHUD();
}

function spawnAsteroids(count, radius) {
  for (let i = 0; i < count; i++) {
    let x, y;
    // keep asteroids away from the ship's starting area
    do {
      x = Math.random() * W;
      y = Math.random() * H;
    } while (Math.hypot(x - W / 2, y - H / 2) < 150);

    const speed = 40 + Math.random() * 80;
    const dir = Math.random() * Math.PI * 2;
    const verts = [];
    const n = 8 + Math.floor(Math.random() * 5);
    for (let j = 0; j < n; j++) {
      const r = radius * (0.7 + Math.random() * 0.3);
      const a = (j / n) * Math.PI * 2;
      verts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    asteroids.push({
      x, y,
      vx: Math.cos(dir) * speed,
      vy: Math.sin(dir) * speed,
      radius,
      verts,
    });
  }
}

function destroyAsteroid(index) {
  const a = asteroids[index];
  asteroids.splice(index, 1);
  explodeSound(a.radius);
  score += a.radius >= 50 ? 20 : a.radius >= 25 ? 50 : 100;

  if (a.radius >= 50) {
    spawnSplit(a, 25);
  } else if (a.radius >= 25) {
    spawnSplit(a, 12);
  }
  updateHUD();
}

function spawnSplit(parent, childRadius) {
  for (let i = 0; i < 2; i++) {
    const dir = Math.random() * Math.PI * 2;
    const speed = 60 + Math.random() * 60;
    const verts = [];
    const n = 8 + Math.floor(Math.random() * 4);
    for (let j = 0; j < n; j++) {
      const r = childRadius * (0.7 + Math.random() * 0.3);
      const a = (j / n) * Math.PI * 2;
      verts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    asteroids.push({
      x: parent.x,
      y: parent.y,
      vx: Math.cos(dir) * speed,
      vy: Math.sin(dir) * speed,
      radius: childRadius,
      verts,
    });
  }
}

function wrap(obj) {
  if (obj.x < 0) obj.x += W;
  if (obj.x >= W) obj.x -= W;
  if (obj.y < 0) obj.y += H;
  if (obj.y >= H) obj.y -= H;
}

function shipAlive() {
  return !gameOver && lives > 0;
}

function killShip() {
  shipExplodeSound();
  lives--;
  updateHUD();
  if (lives <= 0) {
    gameOver = true;
    gameOverSound();
    statusEl.textContent = "GAME OVER — press R to restart";
    if (score > high) {
      high = score;
      localStorage.setItem("asteroids_high", String(high));
      highEl.textContent = high;
    }
  } else {
    ship.x = W / 2;
    ship.y = H / 2;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.invuln = 2;
  }
}

function updateHUD() {
  scoreEl.textContent = score;
  livesEl.textContent = lives;
  highEl.textContent = high;
}

// ---------- Update ----------
function update(dt) {
  if (shipAlive()) {
    // rotation
    const rot = 3.2; // rad/s
    if (keys["arrowleft"] || keys["a"]) ship.angle -= rot * dt;
    if (keys["arrowright"] || keys["d"]) ship.angle += rot * dt;

    // thrust
    const accel = 260; // px/s^2
    if (keys["arrowup"] || keys["w"]) {
      ship.vx += Math.cos(ship.angle) * accel * dt;
      ship.vy += Math.sin(ship.angle) * accel * dt;
    }

    // gentle drag so the ship doesn't run away forever
    ship.vx *= 0.995;
    ship.vy *= 0.995;

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    wrap(ship);

    // shooting
    if (keys[" "] && performance.now() - lastShot > 250) {
      lastShot = performance.now();
      shootSound();
      bullets.push({
        x: ship.x + Math.cos(ship.angle) * ship.radius,
        y: ship.y + Math.sin(ship.angle) * ship.radius,
        vx: Math.cos(ship.angle) * 420 + ship.vx,
        vy: Math.sin(ship.angle) * 420 + ship.vy,
        life: 1.2,
      });
    }

    // hyperspace: teleport to a random spot, with a classic malfunction risk
    if (keys["h"] && hyperspaceCooldown <= 0) {
      hyperspaceCooldown = 2;
      if (Math.random() < 0.15) {
        statusEl.textContent = "Hyperspace malfunction!";
        killShip();
      } else {
        tone(600, 0.3, "sawtooth", 0.1);
        ship.x = Math.random() * W;
        ship.y = Math.random() * H;
        ship.vx = 0;
        ship.vy = 0;
        ship.invuln = 2;
      }
    }
    if (hyperspaceCooldown > 0) hyperspaceCooldown -= dt;

    if (ship.invuln > 0) ship.invuln -= dt;
  }

  // bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    wrap(b);
    b.life -= dt;
    if (b.life <= 0) bullets.splice(i, 1);
  }

  // asteroids
  for (const a of asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    wrap(a);
  }

  // bullet vs asteroid collisions
  outer:
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    for (let j = asteroids.length - 1; j >= 0; j--) {
      const a = asteroids[j];
      if (Math.hypot(b.x - a.x, b.y - a.y) < a.radius) {
        bullets.splice(i, 1);
        destroyAsteroid(j);
        continue outer;
      }
    }
  }

  // ship vs asteroid collisions
  if (shipAlive() && ship.invuln <= 0) {
    for (const a of asteroids) {
      if (Math.hypot(ship.x - a.x, ship.y - a.y) < a.radius + ship.radius) {
        killShip();
        break;
      }
    }
  }

  // new wave when cleared
  if (asteroids.length === 0 && shipAlive()) {
    spawnAsteroids(10, 60);
  }
}

// ---------- Draw ----------
function drawShip() {
  if (!shipAlive()) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.strokeStyle = ship.invuln > 0 ? "#7dd3fc" : "#f8f8f2";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(ship.radius, 0);
  ctx.lineTo(-ship.radius * 0.8, ship.radius * 0.6);
  ctx.lineTo(-ship.radius * 0.8, -ship.radius * 0.6);
  ctx.closePath();
  ctx.stroke();

  // thruster flame
  if (keys["arrowup"] || keys["w"]) {
    ctx.strokeStyle = "#f7c66b";
    ctx.beginPath();
    ctx.moveTo(-ship.radius * 0.8, ship.radius * 0.3);
    ctx.lineTo(-ship.radius * 1.6, 0);
    ctx.lineTo(-ship.radius * 0.8, -ship.radius * 0.3);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBullets() {
  ctx.fillStyle = "#ffd34d";
  for (const b of bullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAsteroids() {
  ctx.strokeStyle = "#9aa0b4";
  ctx.lineWidth = 1.2;
  for (const a of asteroids) {
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i++) {
      const v = a.verts[i];
      if (i === 0) ctx.moveTo(a.x + v.x, a.y + v.y);
      else ctx.lineTo(a.x + v.x, a.y + v.y);
    }
    ctx.closePath();
    ctx.stroke();
  }
}

// ---------- Main loop ----------
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  update(dt);

  ctx.clearRect(0, 0, W, H);
  drawAsteroids();
  drawBullets();
  drawShip();

  requestAnimationFrame(loop);
}

resetGame();
requestAnimationFrame(loop);
