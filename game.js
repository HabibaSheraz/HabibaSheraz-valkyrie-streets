const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const overlay = document.getElementById("overlay");
const startBtn = document.getElementById("startBtn");
const mission = document.getElementById("mission");
const levelText = document.getElementById("levelText");
const scoreText = document.getElementById("scoreText");
const enemyText = document.getElementById("enemyText");
const healthFill = document.getElementById("healthFill");
const staminaFill = document.getElementById("staminaFill");

const W = canvas.width;
const H = canvas.height;
const groundY = 430;
const keys = new Set();
const touchButtons = document.querySelectorAll(".touch-btn");

const levels = [
  {
    name: "Neon Market",
    objective: "Clear the alley fighters.",
    enemies: 5,
    speed: 1.4,
    colorA: "#252735",
    colorB: "#49324a",
    boss: "Rook",
  },
  {
    name: "Rooftop Rail",
    objective: "Break the rooftop ambush.",
    enemies: 7,
    speed: 1.8,
    colorA: "#1d3141",
    colorB: "#304b38",
    boss: "Vex",
  },
  {
    name: "Citadel Gate",
    objective: "Defeat the gate champion.",
    enemies: 9,
    speed: 2.1,
    colorA: "#34252f",
    colorB: "#493a22",
    boss: "Nyra",
  },
];

let state;
let lastTime = 0;
let shake = 0;

function resetGame() {
  state = {
    running: true,
    paused: false,
    won: false,
    levelIndex: 0,
    score: 0,
    enemiesDefeated: 0,
    spawnTimer: 0,
    messageTimer: 0,
    player: {
      x: 150,
      y: groundY,
      w: 36,
      h: 78,
      vx: 0,
      facing: 1,
      health: 100,
      stamina: 100,
      attackCooldown: 0,
      kickCooldown: 0,
      dashCooldown: 0,
      invincible: 0,
      attacking: 0,
    },
    enemies: [],
    particles: [],
  };
  spawnWave();
  overlay.classList.add("hidden");
  updateHud();
}

function spawnWave() {
  const level = levels[state.levelIndex];
  const remaining = level.enemies - state.enemiesDefeated - state.enemies.length;
  const count = Math.min(3, Math.max(0, remaining));
  for (let i = 0; i < count; i++) {
    spawnEnemy(false, i);
  }
  if (remaining <= 0 && state.enemies.length === 0) {
    spawnEnemy(true, 0);
  }
  setMission(`${level.name}: ${level.objective}`);
}

function spawnEnemy(isBoss, index) {
  const level = levels[state.levelIndex];
  const side = Math.random() > 0.5 ? 1 : -1;
  state.enemies.push({
    x: side > 0 ? W + 80 + index * 45 : -80 - index * 45,
    y: groundY,
    w: isBoss ? 52 : 34,
    h: isBoss ? 92 : 68,
    vx: 0,
    health: isBoss ? 140 + state.levelIndex * 40 : 44 + state.levelIndex * 14,
    maxHealth: isBoss ? 140 + state.levelIndex * 40 : 44 + state.levelIndex * 14,
    speed: level.speed * (isBoss ? 0.85 : 1),
    damage: isBoss ? 18 : 9 + state.levelIndex * 2,
    cooldown: 0,
    stun: 0,
    boss: isBoss,
    name: isBoss ? level.boss : "Raider",
  });
}

function setMission(text) {
  mission.textContent = text;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y - a.h < b.y &&
    a.y > b.y - b.h
  );
}

function hitbox(player, reach) {
  return {
    x: player.facing > 0 ? player.x + player.w - 4 : player.x - reach,
    y: player.y,
    w: reach,
    h: 58,
  };
}

function strike(power) {
  const p = state.player;
  const cost = power ? 26 : 10;
  if (p.stamina < cost) return;
  if (power && p.kickCooldown > 0) return;
  if (!power && p.attackCooldown > 0) return;

  p.stamina -= cost;
  p.attacking = power ? 0.28 : 0.18;
  p.attackCooldown = power ? p.attackCooldown : 0.28;
  p.kickCooldown = power ? 0.8 : p.kickCooldown;

  const box = hitbox(p, power ? 88 : 64);
  let connected = false;
  state.enemies.forEach((enemy) => {
    if (rectsOverlap(box, enemy)) {
      const damage = power ? 34 : 18;
      enemy.health -= damage;
      enemy.stun = power ? 0.38 : 0.18;
      enemy.x += p.facing * (power ? 34 : 16);
      connected = true;
      spawnParticles(enemy.x + enemy.w / 2, enemy.y - enemy.h / 2, power ? "#f4b95e" : "#e94f77", 10);
    }
  });
  if (connected) shake = power ? 8 : 4;
}

function dash() {
  const p = state.player;
  if (p.stamina < 18 || p.dashCooldown > 0) return;
  p.stamina -= 18;
  p.dashCooldown = 0.7;
  p.invincible = 0.26;
  p.vx = p.facing * 13;
  spawnParticles(p.x, p.y - 28, "#5aa7ff", 12);
}

function spawnParticles(x, y, color, count) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 6,
      life: 0.35 + Math.random() * 0.35,
      color,
    });
  }
}

function update(dt) {
  if (!state) return;
  if (!state.running || state.paused) return;
  const p = state.player;

  p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  p.kickCooldown = Math.max(0, p.kickCooldown - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.invincible = Math.max(0, p.invincible - dt);
  p.attacking = Math.max(0, p.attacking - dt);
  p.stamina = clamp(p.stamina + 18 * dt, 0, 100);

  let move = 0;
  if (keys.has("arrowleft") || keys.has("a")) move -= 1;
  if (keys.has("arrowright") || keys.has("d")) move += 1;
  if (keys.has("arrowup") || keys.has("w")) p.y = clamp(p.y - 180 * dt, groundY - 100, groundY);
  if (keys.has("arrowdown") || keys.has("s")) p.y = clamp(p.y + 180 * dt, groundY - 100, groundY);
  if (move !== 0) p.facing = move;

  p.vx += move * 24;
  p.vx *= 0.78;
  p.x = clamp(p.x + p.vx * dt * 60, 22, W - p.w - 22);

  state.enemies.forEach((enemy) => {
    enemy.cooldown = Math.max(0, enemy.cooldown - dt);
    enemy.stun = Math.max(0, enemy.stun - dt);
    if (enemy.stun > 0) return;
    const dx = p.x - enemy.x;
    const dy = p.y - enemy.y;
    const distance = Math.hypot(dx, dy);
    const dir = Math.sign(dx) || 1;
    if (Math.abs(dx) > 48 || Math.abs(dy) > 16) {
      enemy.x += dir * enemy.speed * dt * 60;
      enemy.y += Math.sign(dy) * enemy.speed * 0.45 * dt * 60;
      enemy.y = clamp(enemy.y, groundY - 100, groundY);
    } else if (enemy.cooldown <= 0 && distance < 82) {
      enemy.cooldown = enemy.boss ? 0.7 : 1.05;
      if (p.invincible <= 0) {
        p.health -= enemy.damage;
        p.invincible = 0.5;
        shake = 7;
        spawnParticles(p.x + p.w / 2, p.y - p.h / 2, "#ff5b57", 8);
      }
    }
  });

  const before = state.enemies.length;
  state.enemies = state.enemies.filter((enemy) => {
    if (enemy.health > 0) return true;
    state.score += enemy.boss ? 400 : 90;
    if (!enemy.boss) state.enemiesDefeated += 1;
    spawnParticles(enemy.x + enemy.w / 2, enemy.y - enemy.h / 2, "#5bd7b4", 18);
    return false;
  });

  if (before !== state.enemies.length && state.enemies.length === 0) {
    const level = levels[state.levelIndex];
    if (state.enemiesDefeated >= level.enemies) {
      if (state.levelIndex === levels.length - 1) {
        state.running = false;
        state.won = true;
        showOverlay("Victory!", "Nova has cleared every district. Final score: " + state.score, "Play Again");
      } else {
        state.levelIndex += 1;
        state.enemiesDefeated = 0;
        p.health = clamp(p.health + 28, 0, 100);
        p.stamina = 100;
        setMission(`Level ${state.levelIndex + 1}: ${levels[state.levelIndex].name}`);
        spawnWave();
      }
    } else {
      spawnWave();
    }
  }

  if (p.health <= 0) {
    state.running = false;
    showOverlay("Mission Failed", "Nova was overwhelmed. Train up and try again.", "Restart");
  }

  state.particles.forEach((particle) => {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += 0.18;
    particle.life -= dt;
  });
  state.particles = state.particles.filter((particle) => particle.life > 0);
  shake = Math.max(0, shake - 30 * dt);
  updateHud();
}

function draw() {
  const level = levels[state?.levelIndex || 0];
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, level.colorA);
  bg.addColorStop(1, level.colorB);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawScene(level);
  if (state) {
    [...state.enemies].sort((a, b) => a.y - b.y).forEach(drawEnemy);
    drawPlayer(state.player);
    state.particles.forEach(drawParticle);
  }

  if (state?.paused) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#f5f1ea";
    ctx.font = "700 46px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("Paused", W / 2, H / 2);
  }
  ctx.restore();
}

function drawScene(level) {
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  for (let i = 0; i < 7; i++) {
    const x = i * 155 + 20;
    const h = 120 + ((i * 47) % 130);
    ctx.fillRect(x, groundY - h - 45, 90, h);
  }
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fillRect(0, groundY, W, H - groundY);
  ctx.strokeStyle = "rgba(244,185,94,0.4)";
  ctx.lineWidth = 2;
  for (let x = -80; x < W + 80; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, groundY + 30);
    ctx.lineTo(x + 60, H);
    ctx.stroke();
  }
  ctx.fillStyle = "#f5f1ea";
  ctx.font = "700 22px Segoe UI";
  ctx.textAlign = "left";
  ctx.fillText(level.name, 28, 42);
}

function drawPlayer(p) {
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y);
  ctx.scale(p.facing, 1);
  ctx.globalAlpha = p.invincible > 0 && Math.floor(performance.now() / 80) % 2 ? 0.45 : 1;

  ctx.fillStyle = "#1b1f28";
  ctx.fillRect(-11, -62, 22, 44);
  ctx.fillStyle = "#e94f77";
  ctx.fillRect(-17, -70, 34, 28);
  ctx.fillStyle = "#f4c7a1";
  ctx.beginPath();
  ctx.arc(0, -86, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a1828";
  ctx.fillRect(-18, -103, 36, 16);
  ctx.fillStyle = "#121317";
  ctx.fillRect(-11, -18, 9, 18);
  ctx.fillRect(4, -18, 9, 18);
  ctx.fillStyle = "#5aa7ff";
  ctx.fillRect(7, -58, 38 + (p.attacking > 0 ? 18 : 0), 8);
  ctx.restore();
}

function drawEnemy(enemy) {
  ctx.save();
  ctx.translate(enemy.x + enemy.w / 2, enemy.y);
  const hp = enemy.health / enemy.maxHealth;
  ctx.fillStyle = enemy.boss ? "#f4b95e" : "#5bd7b4";
  ctx.fillRect(-enemy.w / 2, -enemy.h + 16, enemy.w, enemy.h - 16);
  ctx.fillStyle = "#17181d";
  ctx.fillRect(-enemy.w / 2 + 4, -enemy.h + 24, enemy.w - 8, enemy.h - 28);
  ctx.fillStyle = "#caa37b";
  ctx.beginPath();
  ctx.arc(0, -enemy.h - 1, enemy.boss ? 17 : 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#111319";
  ctx.fillRect(-enemy.w / 2, -enemy.h - 28, enemy.w, 6);
  ctx.fillStyle = enemy.boss ? "#ff5b57" : "#f4b95e";
  ctx.fillRect(-enemy.w / 2, -enemy.h - 28, enemy.w * hp, 6);
  ctx.restore();
}

function drawParticle(particle) {
  ctx.globalAlpha = clamp(particle.life * 2, 0, 1);
  ctx.fillStyle = particle.color;
  ctx.fillRect(particle.x, particle.y, 5, 5);
  ctx.globalAlpha = 1;
}

function showOverlay(title, text, buttonText) {
  overlay.querySelector("h1").textContent = title;
  overlay.querySelector("p").textContent = text;
  startBtn.textContent = buttonText;
  overlay.classList.remove("hidden");
}

function updateHud() {
  if (!state) return;
  levelText.textContent = String(state.levelIndex + 1);
  scoreText.textContent = String(state.score);
  enemyText.textContent = String(state.enemies.length);
  healthFill.style.width = `${clamp(state.player.health, 0, 100)}%`;
  staminaFill.style.width = `${clamp(state.player.stamina, 0, 100)}%`;
}

function loop(time) {
  const dt = Math.min(0.033, (time - lastTime) / 1000 || 0);
  lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

startBtn.addEventListener("click", resetGame);

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  keys.add(key);
  if (!state?.running) return;
  if (key === "j") strike(false);
  if (key === "k") dash();
  if (key === "l") strike(true);
  if (key === "p") {
    state.paused = !state.paused;
    setMission(state.paused ? "Paused." : `${levels[state.levelIndex].name}: ${levels[state.levelIndex].objective}`);
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

touchButtons.forEach((button) => {
  const key = button.dataset.touchKey;
  const action = button.dataset.touchAction;

  const press = (event) => {
    event.preventDefault();
    button.setPointerCapture?.(event.pointerId);
    button.classList.add("active");
    if (key) keys.add(key);
    if (!state?.running || !action) return;
    if (action === "strike") strike(false);
    if (action === "dash") dash();
    if (action === "kick") strike(true);
  };

  const release = (event) => {
    event.preventDefault();
    button.releasePointerCapture?.(event.pointerId);
    button.classList.remove("active");
    if (key) keys.delete(key);
  };

  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("pointerleave", release);
});

healthFill.style.width = "100%";
staminaFill.style.width = "100%";
requestAnimationFrame(loop);
