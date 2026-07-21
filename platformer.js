const platformerCanvas = document.querySelector('#platformer-canvas');
const platformerContext = platformerCanvas?.getContext('2d');
const platformerScore = document.querySelector('#platformer-score');
const platformerLives = document.querySelector('#platformer-lives');
const platformerStatus = document.querySelector('#platformer-status');
const platformerStart = document.querySelector('#platformer-start');
const platformerPause = document.querySelector('#platformer-pause');
const platformerRestart = document.querySelector('#platformer-restart');
const platformerControls = document.querySelectorAll('[data-platformer-control]');

const world = { width: 2600, height: 360 };
const physics = { gravity: 0.58, speed: 3.2, jump: -11.5 };
const input = { left: false, right: false, jump: false };
let player;
let platforms;
let stars;
let enemies;
let platformerScoreValue = 0;
let lives = 3;
let platformerState = 'idle';
let cameraX = 0;
let frameId = null;
let lastTime = 0;

function createLevel() {
  platforms = [
    { x: 0, y: 320, w: 620, h: 40 }, { x: 700, y: 320, w: 480, h: 40 },
    { x: 1280, y: 320, w: 540, h: 40 }, { x: 1940, y: 320, w: 660, h: 40 },
    { x: 220, y: 250, w: 150, h: 18 }, { x: 480, y: 195, w: 150, h: 18 },
    { x: 830, y: 245, w: 160, h: 18 }, { x: 1090, y: 185, w: 145, h: 18 },
    { x: 1380, y: 235, w: 150, h: 18 }, { x: 1600, y: 175, w: 165, h: 18 },
    { x: 2040, y: 245, w: 160, h: 18 }, { x: 2320, y: 190, w: 160, h: 18 }
  ];
  stars = [
    { x: 280, y: 215 }, { x: 540, y: 160 }, { x: 880, y: 210 }, { x: 1140, y: 150 },
    { x: 1425, y: 200 }, { x: 1660, y: 140 }, { x: 2080, y: 210 }, { x: 2370, y: 155 }
  ];
  enemies = [
    { x: 520, y: 290, w: 28, h: 30, vx: 1.1, min: 440, max: 600 },
    { x: 920, y: 290, w: 28, h: 30, vx: -1.2, min: 760, max: 1130 },
    { x: 1510, y: 290, w: 28, h: 30, vx: 1.3, min: 1320, max: 1770 },
    { x: 2180, y: 290, w: 28, h: 30, vx: -1.4, min: 1980, max: 2500 }
  ];
}

function resetPlayer() {
  player = { x: 70, y: 270, w: 24, h: 30, vx: 0, vy: 0, grounded: false, jumpLock: false };
  cameraX = 0;
}

function resetPlatformer() {
  stopFrame();
  createLevel();
  resetPlayer();
  platformerScoreValue = 0;
  lives = 3;
  platformerState = 'idle';
  updatePlatformerStatus('Ready');
  drawPlatformer();
}

function startPlatformer() {
  if (platformerState === 'running') return;
  if (platformerState === 'idle' || platformerState === 'over' || platformerState === 'won') resetPlatformer();
  platformerState = 'running';
  platformerPause.disabled = false;
  updatePlatformerStatus('Running');
  ensureFrame();
}

function pausePlatformer() {
  if (platformerState === 'running') {
    platformerState = 'paused';
    platformerPause.textContent = 'Resume';
    updatePlatformerStatus('Paused');
    return;
  }
  if (platformerState === 'paused') {
    platformerState = 'running';
    platformerPause.textContent = 'Pause';
    updatePlatformerStatus('Running');
    ensureFrame();
  }
}

function restartPlatformer() {
  resetPlatformer();
  startPlatformer();
}

function ensureFrame() {
  if (frameId === null) frameId = window.requestAnimationFrame(platformerLoop);
}

function stopFrame() {
  if (frameId !== null) window.cancelAnimationFrame(frameId);
  frameId = null;
  lastTime = 0;
}

function platformerLoop(timestamp) {
  frameId = null;
  const delta = Math.min((timestamp - (lastTime || timestamp)) / 16.67, 2);
  lastTime = timestamp;
  if (platformerState === 'running') {
    updatePlatformer(delta);
    drawPlatformer();
    ensureFrame();
  }
}

function updatePlatformer(delta) {
  const previousBottom = player.y + player.h;
  const horizontal = Number(input.right) - Number(input.left);
  player.vx = horizontal * physics.speed;
  if (input.jump && player.grounded && !player.jumpLock) {
    player.vy = physics.jump;
    player.grounded = false;
    player.jumpLock = true;
  }
  if (!input.jump) player.jumpLock = false;
  player.vy += physics.gravity * delta;
  player.x = Math.max(0, Math.min(world.width - player.w, player.x + player.vx * delta));
  player.y += player.vy * delta;
  player.grounded = false;

  for (const platform of platforms) {
    const landing = player.vy >= 0 && previousBottom <= platform.y && player.y + player.h >= platform.y;
    const overlaps = player.x + player.w > platform.x && player.x < platform.x + platform.w;
    if (landing && overlaps) {
      player.y = platform.y - player.h;
      player.vy = 0;
      player.grounded = true;
      break;
    }
  }

  for (const enemy of enemies) {
    enemy.x += enemy.vx * delta;
    if (enemy.x <= enemy.min || enemy.x + enemy.w >= enemy.max) enemy.vx *= -1;
  }
  collectStars();
  handleEnemyCollisions(previousBottom);
  if (player.y > world.height + 80) loseLife();
  if (player.x > world.width - 100) winPlatformer();
  cameraX = Math.max(0, Math.min(world.width - platformerCanvas.width, player.x - platformerCanvas.width * 0.38));
}

function collectStars() {
  stars = stars.filter((star) => {
    if (distanceToPlayer(star.x, star.y) < 28) {
      platformerScoreValue += 1;
      updatePlatformerScore();
      return false;
    }
    return true;
  });
}

function distanceToPlayer(x, y) {
  return Math.hypot(player.x + player.w / 2 - x, player.y + player.h / 2 - y);
}

function handleEnemyCollisions(previousBottom) {
  enemies = enemies.filter((enemy) => {
    if (!intersects(player, enemy)) return true;
    if (player.vy > 0 && previousBottom <= enemy.y + 10) {
      player.vy = physics.jump * 0.65;
      platformerScoreValue += 2;
      updatePlatformerScore();
      return false;
    }
    loseLife();
    return true;
  });
}

function intersects(first, second) {
  return first.x < second.x + second.w && first.x + first.w > second.x && first.y < second.y + second.h && first.y + first.h > second.y;
}

function loseLife() {
  lives -= 1;
  updatePlatformerScore();
  if (lives <= 0) {
    platformerState = 'over';
    stopFrame();
    updatePlatformerStatus('Game over');
    return;
  }
  resetPlayer();
}

function winPlatformer() {
  platformerState = 'won';
  stopFrame();
  updatePlatformerStatus('Stage clear');
}

function updatePlatformerScore() {
  platformerScore.textContent = String(platformerScoreValue);
  platformerLives.textContent = String(lives);
}

function updatePlatformerStatus(text) {
  platformerStatus.textContent = text;
  updatePlatformerScore();
}

function drawPlatformer() {
  if (!platformerContext) return;
  platformerContext.clearRect(0, 0, world.height * 2, world.height);
  const gradient = platformerContext.createLinearGradient(0, 0, 0, world.height);
  gradient.addColorStop(0, '#b9dff0'); gradient.addColorStop(1, '#f2f5ef');
  platformerContext.fillStyle = gradient;
  platformerContext.fillRect(0, 0, platformerCanvas.width, platformerCanvas.height);
  platformerContext.save();
  platformerContext.translate(-cameraX, 0);
  drawBackground();
  platforms.forEach(drawPlatform);
  stars.forEach(drawStar);
  enemies.forEach(drawEnemy);
  drawPlayer();
  drawGoal();
  platformerContext.restore();
}

function drawBackground() {
  platformerContext.fillStyle = 'rgba(255, 255, 255, .55)';
  for (let x = 80; x < world.width; x += 360) {
    platformerContext.beginPath(); platformerContext.arc(x, 80, 32, 0, Math.PI * 2); platformerContext.arc(x + 38, 92, 24, 0, Math.PI * 2); platformerContext.fill();
  }
}

function drawPlatform(platform) {
  platformerContext.fillStyle = '#547b62';
  platformerContext.fillRect(platform.x, platform.y, platform.w, platform.h);
  platformerContext.fillStyle = '#b8d8c4';
  platformerContext.fillRect(platform.x, platform.y, platform.w, 6);
}

function drawStar(star) {
  platformerContext.fillStyle = '#d85c3a';
  platformerContext.beginPath(); platformerContext.arc(star.x, star.y, 8, 0, Math.PI * 2); platformerContext.fill();
  platformerContext.fillStyle = '#f2f5ef';
  platformerContext.fillRect(star.x - 2, star.y - 5, 4, 10); platformerContext.fillRect(star.x - 5, star.y - 2, 10, 4);
}

function drawEnemy(enemy) {
  platformerContext.fillStyle = '#684d5b';
  platformerContext.fillRect(enemy.x, enemy.y, enemy.w, enemy.h);
  platformerContext.fillStyle = '#f2f5ef';
  platformerContext.fillRect(enemy.x + 6, enemy.y + 7, 4, 4); platformerContext.fillRect(enemy.x + 18, enemy.y + 7, 4, 4);
}

function drawPlayer() {
  platformerContext.fillStyle = '#d85c3a';
  platformerContext.fillRect(player.x, player.y + 7, player.w, player.h - 7);
  platformerContext.fillStyle = '#17211d';
  platformerContext.fillRect(player.x + 4, player.y, player.w - 8, 8);
  platformerContext.fillStyle = '#f2f5ef';
  platformerContext.fillRect(player.x + 6, player.y + 14, 4, 4); platformerContext.fillRect(player.x + 15, player.y + 14, 4, 4);
}

function drawGoal() {
  const goalX = world.width - 74;
  platformerContext.fillStyle = '#17211d';
  platformerContext.fillRect(goalX, 150, 4, 170);
  platformerContext.fillStyle = '#d85c3a';
  platformerContext.beginPath(); platformerContext.moveTo(goalX + 4, 155); platformerContext.lineTo(goalX + 60, 175); platformerContext.lineTo(goalX + 4, 195); platformerContext.fill();
}

function setPlatformerInput(name, pressed) {
  if (name in input) input[name] = pressed;
}

const keyMap = { ArrowLeft: 'left', ArrowRight: 'right', a: 'left', d: 'right', ArrowUp: 'jump', w: 'jump', ' ': 'jump' };
window.addEventListener('keydown', (event) => {
  const name = keyMap[event.key] || keyMap[event.key.toLowerCase()];
  if (name) { event.preventDefault(); setPlatformerInput(name, true); if (platformerState === 'idle') startPlatformer(); }
});
window.addEventListener('keyup', (event) => {
  const name = keyMap[event.key] || keyMap[event.key.toLowerCase()];
  if (name) { event.preventDefault(); setPlatformerInput(name, false); }
});
platformerControls.forEach((button) => {
  const name = button.dataset.platformerControl;
  const press = (event) => { event.preventDefault(); button.classList.add('is-pressed'); setPlatformerInput(name, true); if (platformerState === 'idle') startPlatformer(); };
  const release = (event) => { event.preventDefault(); button.classList.remove('is-pressed'); setPlatformerInput(name, false); };
  button.addEventListener('pointerdown', press); button.addEventListener('pointerup', release); button.addEventListener('pointerleave', release); button.addEventListener('pointercancel', release);
});

platformerStart?.addEventListener('click', startPlatformer);
platformerPause?.addEventListener('click', pausePlatformer);
platformerRestart?.addEventListener('click', restartPlatformer);

resetPlatformer();
