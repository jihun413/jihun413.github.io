const canvas = document.querySelector('#snake-canvas');
const context = canvas?.getContext('2d');
const scoreElement = document.querySelector('#score');
const highScoreElement = document.querySelector('#high-score');
const statusElement = document.querySelector('#game-status');
const startButton = document.querySelector('#start-game');
const pauseButton = document.querySelector('#pause-game');
const restartButton = document.querySelector('#restart-game');
const directionButtons = document.querySelectorAll('[data-direction]');

const gridSize = 20;
const cellSize = canvas ? canvas.width / gridSize : 20;
const directions = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};
const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' };

let snake;
let food;
let direction;
let nextDirection;
let score;
let highScore = Number(localStorage.getItem('snake-high-score')) || 0;
let gameState = 'idle';
let timerId = null;
let touchStart = null;

function resetGame() {
  stopTimer();
  snake = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
  direction = 'right';
  nextDirection = 'right';
  score = 0;
  gameState = 'idle';
  food = createFood();
  updateStatus('Ready');
  draw();
}

function createFood() {
  const openCells = [];
  for (let y = 0; y < gridSize; y += 1) {
    for (let x = 0; x < gridSize; x += 1) {
      if (!snake?.some((segment) => segment.x === x && segment.y === y)) openCells.push({ x, y });
    }
  }
  return openCells[Math.floor(Math.random() * openCells.length)] || { x: 0, y: 0 };
}

function getSpeed() {
  return Math.max(65, 145 - Math.floor(score / 3) * 8);
}

function startGame() {
  if (gameState === 'running') return;
  if (gameState === 'idle' || gameState === 'over') resetGame();
  gameState = 'running';
  updateStatus('Running');
  pauseButton.disabled = false;
  scheduleTick();
}

function pauseGame() {
  if (gameState === 'running') {
    gameState = 'paused';
    stopTimer();
    updateStatus('Paused');
    pauseButton.textContent = 'Resume';
    return;
  }
  if (gameState === 'paused') {
    gameState = 'running';
    updateStatus('Running');
    pauseButton.textContent = 'Pause';
    scheduleTick();
  }
}

function restartGame() {
  resetGame();
  startGame();
}

function scheduleTick() {
  stopTimer();
  timerId = window.setTimeout(() => {
    timerId = null;
    step();
    if (gameState === 'running') scheduleTick();
  }, getSpeed());
}

function stopTimer() {
  if (timerId !== null) {
    window.clearTimeout(timerId);
    timerId = null;
  }
}

function setDirection(name) {
  if (!directions[name] || gameState === 'over') return;
  if (opposite[nextDirection] === name) return;
  nextDirection = name;
  if (gameState === 'idle') startGame();
}

function step() {
  direction = nextDirection;
  const head = snake[0];
  const nextHead = { x: head.x + directions[direction].x, y: head.y + directions[direction].y };
  const ateFood = nextHead.x === food.x && nextHead.y === food.y;
  const bodyToCheck = ateFood ? snake : snake.slice(0, -1);
  const hitWall = nextHead.x < 0 || nextHead.x >= gridSize || nextHead.y < 0 || nextHead.y >= gridSize;
  const hitSelf = bodyToCheck.some((segment) => segment.x === nextHead.x && segment.y === nextHead.y);

  if (hitWall || hitSelf) {
    endGame();
    return;
  }

  snake.unshift(nextHead);
  if (ateFood) {
    score += 1;
    highScore = Math.max(highScore, score);
    localStorage.setItem('snake-high-score', String(highScore));
    food = createFood();
  } else {
    snake.pop();
  }
  updateScore();
  draw();
}

function endGame() {
  stopTimer();
  gameState = 'over';
  pauseButton.disabled = true;
  pauseButton.textContent = 'Pause';
  updateStatus('Game over');
  draw(true);
}

function updateScore() {
  scoreElement.textContent = String(score);
  highScoreElement.textContent = String(highScore);
}

function updateStatus(text) {
  statusElement.textContent = text;
  updateScore();
}

function draw(gameOver = false) {
  if (!context) return;
  context.fillStyle = '#17211d';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = 'rgba(242, 245, 239, 0.08)';
  for (let index = 1; index < gridSize; index += 1) {
    const position = index * cellSize;
    context.beginPath();
    context.moveTo(position, 0); context.lineTo(position, canvas.height);
    context.moveTo(0, position); context.lineTo(canvas.width, position);
    context.stroke();
  }
  context.fillStyle = '#d85c3a';
  context.fillRect(food.x * cellSize + 3, food.y * cellSize + 3, cellSize - 6, cellSize - 6);
  snake.forEach((segment, index) => {
    context.fillStyle = index === 0 ? '#b8d8c4' : '#75aa88';
    context.fillRect(segment.x * cellSize + 2, segment.y * cellSize + 2, cellSize - 4, cellSize - 4);
  });
  if (gameOver) {
    context.fillStyle = 'rgba(23, 33, 29, .76)';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = '#f2f5ef';
    context.font = '700 24px Arial';
    context.textAlign = 'center';
    context.fillText('GAME OVER', canvas.width / 2, canvas.height / 2);
  }
}

startButton?.addEventListener('click', startGame);
pauseButton?.addEventListener('click', pauseGame);
restartButton?.addEventListener('click', restartGame);
directionButtons.forEach((button) => button.addEventListener('click', () => setDirection(button.dataset.direction)));
window.addEventListener('keydown', (event) => {
  const keyMap = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', a: 'left', s: 'down', d: 'right' };
  const name = keyMap[event.key] || keyMap[event.key.toLowerCase()];
  if (name) { event.preventDefault(); setDirection(name); }
  if (event.key === ' ' && gameState !== 'idle') { event.preventDefault(); pauseGame(); }
});
canvas?.addEventListener('touchstart', (event) => {
  const [touch] = event.changedTouches;
  touchStart = { x: touch.clientX, y: touch.clientY };
}, { passive: true });
canvas?.addEventListener('touchend', (event) => {
  if (!touchStart) return;
  const [touch] = event.changedTouches;
  const dx = touch.clientX - touchStart.x;
  const dy = touch.clientY - touchStart.y;
  touchStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
  setDirection(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
}, { passive: true });

resetGame();
