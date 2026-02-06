// Chrome Dino Game - Exact Replica
// Added Error Handling to debug "not starting" issues
window.addEventListener('error', (e) => {
    console.error(e.error);
    alert('Game Error: ' + e.message);
});

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Set canvas to full window size
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// Load sprites
const sprites = {
    dino: new Image(),
    cactusSmall: new Image(),
    cactusLarge: new Image()
};
sprites.dino.src = './assets/dino.png';
sprites.cactusSmall.src = './assets/cactus-small.png';
sprites.cactusLarge.src = './assets/cactus-large.png';

// Game Constants
const GROUND_HEIGHT = 12;
const GROUND_Y = canvas.height - 100;
const GRAVITY = 0.6;
const JUMP_SPEED = -13; // Optimized for 2x scale cacti
const INITIAL_SPEED = 6.6; // Increased by 10%
const MAX_SPEED = 16.5; // Increased by 10%
const ACCELERATION = 0.002;

// Entity dimensions
const DINO_WIDTH = 64;
const DINO_HEIGHT = 94;
const DINO_X = 100;
const CACTUS_WIDTHS = [50, 100, 150];
const CACTUS_HEIGHT = 100;
const CLOUD_WIDTH = 46;
const CLOUD_HEIGHT = 14;

// Game State Variables
let gameRunning = false;
let gameOver = false;
let score = 0;
let highScore = parseInt(localStorage.getItem('geicoRunHighScore')) || 0;
let speed = INITIAL_SPEED;
let frameCount = 0;

// Entity Containers (Declared at top to avoid TDZ issues)
const obstacles = [];
const clouds = [];
const billboards = [];
const burgers = []; // Burgers container
const birds = []; // Birds container

// --- Classes ---

class Cloud {
    constructor() {
        this.x = canvas.width;
        this.y = Math.random() * (GROUND_Y - 100);
        this.w = CLOUD_WIDTH;
        this.h = CLOUD_HEIGHT;
        this.markedForDeletion = false;
    }

    update() {
        this.x -= speed * 0.5;
        if (this.x + this.w < 0) this.markedForDeletion = true;
    }

    draw() {
        ctx.fillStyle = '#d3d3d3';
        ctx.fillRect(this.x, this.y, this.w, this.h);
    }
}

class Billboard {
    constructor() {
        this.x = canvas.width;
        this.y = GROUND_Y - 220; // Higher up
        this.w = 200; // Much wider
        this.h = 100; // Taller
        this.poleH = 150;
        this.markedForDeletion = false;
        // Message is now part of the drawing logic too
        const messages = ['next exit', 'on your right', 'just missed us', "i'm lovin' it"];
        this.message = messages[Math.floor(Math.random() * messages.length)];
    }

    update() {
        this.x -= speed * 0.7; // Slower than obstacles
        if (this.x + this.w < 0) this.markedForDeletion = true;
    }

    draw() {
        // Billboard pole (clipped at ground level)
        ctx.fillStyle = '#2a2a2a';
        const poleWidth = 8;
        const poleStartY = this.y + this.h;
        const maxPoleHeight = GROUND_Y - poleStartY; // Don't go below ground
        const actualPoleHeight = Math.min(this.poleH, maxPoleHeight);
        if (actualPoleHeight > 0) {
            ctx.fillRect(this.x + this.w / 2 - poleWidth / 2, poleStartY, poleWidth, actualPoleHeight);
        }

        // Frame
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(this.x - 3, this.y - 3, this.w + 6, this.h + 6);

        // Background (White)
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(this.x, this.y, this.w, this.h);

        // --- LEFT SIDE: Brand & Text ---
        // Golden Arches Logo using Bezier Curves
        ctx.fillStyle = '#FFC72C';
        const logoX = this.x + 30;
        const logoY = this.y + 35; // Bottom anchor of logo
        const scale = 0.5;

        ctx.beginPath();
        ctx.moveTo(logoX, logoY);
        // Left Arch
        ctx.bezierCurveTo(logoX - 5 * scale, logoY - 60 * scale, logoX + 25 * scale, logoY - 60 * scale, logoX + 25 * scale, logoY - 10 * scale);
        // Link
        ctx.lineTo(logoX + 25 * scale, logoY - 10 * scale);
        // Right Arch
        ctx.bezierCurveTo(logoX + 25 * scale, logoY - 60 * scale, logoX + 55 * scale, logoY - 60 * scale, logoX + 50 * scale, logoY);
        // Right Arch Inner
        ctx.lineTo(logoX + 40 * scale, logoY);
        ctx.bezierCurveTo(logoX + 45 * scale, logoY - 45 * scale, logoX + 30 * scale, logoY - 45 * scale, logoX + 25 * scale, logoY - 5 * scale);
        // Left Arch Inner
        ctx.bezierCurveTo(logoX + 20 * scale, logoY - 45 * scale, logoX + 5 * scale, logoY - 45 * scale, logoX + 10 * scale, logoY);
        ctx.closePath();
        ctx.fill();

        // Text
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'left';
        ctx.fillText("McDelivery", this.x + 15, this.y + 55);

        // Subtext
        ctx.fillStyle = '#555555';
        ctx.font = '10px Arial';
        ctx.fillText("Get your go-tos", this.x + 15, this.y + 70);

        // --- RIGHT SIDE: Food Items ---

        // 1. Delivery Bag
        const bagX = this.x + 120;
        const bagY = this.y + 15;
        ctx.fillStyle = '#C69C6D';
        ctx.beginPath();
        ctx.moveTo(bagX, bagY + 10);
        ctx.lineTo(bagX + 10, bagY);
        ctx.lineTo(bagX + 20, bagY + 10);
        ctx.lineTo(bagX + 40, bagY + 10);
        ctx.lineTo(bagX + 45, bagY + 80);
        ctx.lineTo(bagX - 5, bagY + 80);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#A67C52';
        ctx.fillRect(bagX + 5, bagY + 12, 30, 2);

        // 2. Fries
        const friesX = this.x + 95;
        const friesY = this.y + 55;
        ctx.fillStyle = '#DA291C'; // Red Box
        ctx.beginPath();
        ctx.moveTo(friesX, friesY);
        ctx.lineTo(friesX + 20, friesY);
        ctx.lineTo(friesX + 18, friesY + 25);
        ctx.lineTo(friesX + 2, friesY + 25);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFC72C'; // Yellow Fries
        ctx.fillRect(friesX + 3, friesY - 10, 3, 12);
        ctx.fillRect(friesX + 7, friesY - 12, 3, 14);
        ctx.fillRect(friesX + 11, friesY - 8, 3, 10);
        ctx.fillRect(friesX + 15, friesY - 11, 3, 13);

        // 3. Burger (Big Mac)
        const bX = this.x + 130;
        const bY = this.y + 50;
        ctx.fillStyle = '#D4A574'; // Top Bun
        ctx.beginPath();
        ctx.arc(bX + 15, bY + 5, 14, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#FFF'; // Sesame
        ctx.fillRect(bX + 10, bY, 2, 2);
        ctx.fillRect(bX + 18, bY + 1, 2, 2);
        ctx.fillStyle = '#4CAF50'; ctx.fillRect(bX + 2, bY + 5, 26, 3); // Lettuce
        ctx.fillStyle = '#6B4423'; ctx.fillRect(bX + 2, bY + 8, 26, 4); // Patty
        ctx.fillStyle = '#FFC72C'; ctx.fillRect(bX + 2, bY + 12, 26, 2); // Cheese
        ctx.fillStyle = '#D4A574'; ctx.fillRect(bX + 2, bY + 14, 26, 3); // Middle Bun
        ctx.fillStyle = '#6B4423'; ctx.fillRect(bX + 2, bY + 17, 26, 4); // Patty 2
        ctx.fillStyle = '#D4A574'; ctx.fillRect(bX + 2, bY + 21, 26, 4); // Bottom Bun
    }
}

class Burger {
    constructor() {
        this.x = canvas.width;
        this.y = GROUND_Y - 150 - Math.random() * 100; // Random height
        this.width = 40;
        this.height = 30;
        this.markedForDeletion = false;
    }

    update() {
        this.x -= speed;
        if (this.x + this.width < 0) this.markedForDeletion = true;
    }

    draw() {
        ctx.fillStyle = '#D4A574'; // Buns
        ctx.fillRect(this.x + 8, this.y, 24, 6);
        ctx.fillRect(this.x + 4, this.y + 6, 32, 4);
        ctx.fillRect(this.x + 4, this.y + 23, 32, 4);
        ctx.fillRect(this.x + 8, this.y + 27, 24, 3);
        ctx.fillStyle = '#FFFFFF'; // Sesame
        ctx.fillRect(this.x + 10, this.y + 2, 2, 2);
        ctx.fillRect(this.x + 18, this.y + 2, 2, 2);
        ctx.fillRect(this.x + 26, this.y + 2, 2, 2);
        ctx.fillStyle = '#4CAF50'; ctx.fillRect(this.x + 2, this.y + 10, 36, 4); // Lettuce
        ctx.fillStyle = '#6B4423'; ctx.fillRect(this.x + 4, this.y + 14, 32, 6); // Patty
        ctx.fillStyle = '#FFC72C'; ctx.fillRect(this.x + 6, this.y + 20, 28, 3); // Cheese
    }
}

class Bird {
    constructor() {
        this.x = canvas.width;
        this.y = GROUND_Y - 180 - Math.random() * 80;
        this.width = 75;
        this.height = 45;
        this.markedForDeletion = false;
        this.wingFrame = 0;
    }

    update() {
        this.x -= speed * 1.1;
        this.wingFrame++;
        if (this.x + this.width < 0) this.markedForDeletion = true;
    }

    draw() {
        // Bird pixel art
        const wingUp = Math.floor(this.wingFrame / 10) % 2 === 0;
        ctx.fillStyle = '#696969'; // Body
        ctx.fillRect(this.x + 22, this.y + 18, 30, 12);
        ctx.fillRect(this.x + 15, this.y + 15, 15, 15); // Head
        ctx.fillStyle = '#FFA500'; // Beak
        ctx.fillRect(this.x + 9, this.y + 21, 6, 6);
        ctx.fillStyle = '#FFFFFF'; // Eye
        ctx.fillRect(this.x + 18, this.y + 18, 4, 4);
        ctx.fillStyle = '#000000';
        ctx.fillRect(this.x + 19, this.y + 19, 2, 2);

        ctx.fillStyle = '#696969'; // Wings
        if (wingUp) {
            ctx.fillRect(this.x + 30, this.y + 3, 22, 15);
            ctx.fillRect(this.x + 30, this.y + 30, 22, 9);
        } else {
            ctx.fillRect(this.x + 30, this.y + 12, 22, 9);
            ctx.fillRect(this.x + 30, this.y + 21, 22, 15);
        }
        ctx.fillRect(this.x + 52, this.y + 21, 15, 6); // Tail
    }
}

// --- Player Object ---

const dino = {
    x: DINO_X,
    y: GROUND_Y - DINO_HEIGHT,
    width: DINO_WIDTH,
    height: DINO_HEIGHT,
    velocityY: 0,
    jumping: false,
    grounded: true,
    animFrame: 0,

    jump() {
        if (!this.jumping && gameRunning) {
            this.velocityY = JUMP_SPEED;
            this.jumping = true;
        }
    },

    update() {
        if (this.jumping) {
            this.y += this.velocityY;
            this.velocityY += GRAVITY;

            if (this.y >= GROUND_Y - this.height) {
                this.y = GROUND_Y - this.height;
                this.velocityY = 0;
                this.jumping = false;
                this.grounded = true;
            }
        }
    },

    draw() {
        if (this.grounded) this.animFrame++;
        const legOffset = this.grounded ? (Math.floor(this.animFrame / 5) % 2) * 4 : 0;

        ctx.fillStyle = '#FFC72C'; // Legs
        ctx.fillRect(this.x + 24, this.y + 72 + legOffset, 12, 22);
        ctx.fillRect(this.x + 46, this.y + 72 - legOffset, 12, 22);
        ctx.fillStyle = '#DA291C'; // Stripes
        ctx.fillRect(this.x + 24, this.y + 80 + legOffset, 12, 4);
        ctx.fillRect(this.x + 46, this.y + 80 - legOffset, 12, 4);

        ctx.fillStyle = '#DA291C'; // Body
        ctx.fillRect(this.x + 20, this.y + 40, 48, 32);
        ctx.fillStyle = '#ffffff'; // White stripes
        ctx.fillRect(this.x + 20, this.y + 48, 48, 6);
        ctx.fillRect(this.x + 20, this.y + 60, 48, 6);

        ctx.fillStyle = '#DA291C'; // Arms
        ctx.fillRect(this.x + 12, this.y + 44, 8, 20);
        ctx.fillRect(this.x + 68, this.y + 44, 8, 20);

        ctx.fillStyle = '#ffffff'; // Collar
        ctx.fillRect(this.x + 32, this.y + 32, 24, 8);
        ctx.fillStyle = '#FFE5CC'; // Face
        ctx.fillRect(this.x + 28, this.y + 12, 32, 24);
        ctx.fillStyle = '#DA291C'; // Hair
        ctx.fillRect(this.x + 28, this.y + 4, 32, 8);
        ctx.fillRect(this.x + 24, this.y + 12, 4, 16);
        ctx.fillRect(this.x + 60, this.y + 12, 4, 16);

        ctx.fillStyle = '#000000'; // Eyes
        ctx.fillRect(this.x + 36, this.y + 20, 4, 4);
        ctx.fillRect(this.x + 48, this.y + 20, 4, 4);
        ctx.fillStyle = '#DA291C'; // Smile
        ctx.fillRect(this.x + 34, this.y + 28, 20, 4);

        ctx.fillStyle = '#FFC72C'; // Shoes
        ctx.fillRect(this.x + 20, this.y + 90 + legOffset, 16, 4);
        ctx.fillRect(this.x + 42, this.y + 90 - legOffset, 16, 4);
    }
};

// --- Helper Functions ---

function createObstacle() {
    const width = CACTUS_WIDTHS[Math.floor(Math.random() * CACTUS_WIDTHS.length)];
    obstacles.push({
        x: canvas.width,
        y: GROUND_Y - CACTUS_HEIGHT,
        width: width,
        height: CACTUS_HEIGHT
    });
}

function checkBurgerCollection(burger) {
    const ronaldBox = {
        x: dino.x + 12,
        y: dino.y + 8,
        width: 40,
        height: 78
    };
    return ronaldBox.x < burger.x + burger.width &&
        ronaldBox.x + ronaldBox.width > burger.x &&
        ronaldBox.y < burger.y + burger.height &&
        ronaldBox.y + ronaldBox.height > burger.y;
}

// --- update & draw functions ---

function updateObstacles() {
    if (frameCount % 100 === 0) createObstacle();
    for (let i = obstacles.length - 1; i >= 0; i--) {
        obstacles[i].x -= speed;
        if (obstacles[i].x + obstacles[i].width < 0) {
            obstacles.splice(i, 1);
            score += 10;
        }
    }
}

function drawObstacles() {
    ctx.fillStyle = '#535353';
    obstacles.forEach(obs => {
        // Draw cactus logic
        if (obs.width === 50) {
            ctx.fillRect(obs.x, obs.y + 10, 16, obs.height - 10);
            ctx.fillRect(obs.x - 8, obs.y + 36, 8, 20);
            ctx.fillRect(obs.x + 16, obs.y + 44, 8, 16);
        } else if (obs.width === 100) {
            ctx.fillRect(obs.x, obs.y + 10, 20, obs.height - 10);
            ctx.fillRect(obs.x + 40, obs.y + 24, 20, obs.height - 24);
            ctx.fillRect(obs.x - 8, obs.y + 36, 8, 20);
            ctx.fillRect(obs.x + 60, obs.y + 50, 8, 16);
        } else {
            ctx.fillRect(obs.x, obs.y + 10, 20, obs.height - 10);
            ctx.fillRect(obs.x + 40, obs.y + 24, 20, obs.height - 24);
            ctx.fillRect(obs.x + 80, obs.y + 36, 20, obs.height - 36);
            ctx.fillRect(obs.x - 8, obs.y + 36, 8, 20);
            ctx.fillRect(obs.x + 100, obs.y + 56, 8, 16);
        }
    });
}

function updateClouds() {
    if (frameCount % 200 === 0) clouds.push(new Cloud());
    for (let i = clouds.length - 1; i >= 0; i--) {
        clouds[i].update();
        if (clouds[i].markedForDeletion) clouds.splice(i, 1);
    }
}

function drawClouds() {
    clouds.forEach(c => c.draw());
}

function updateBillboards() {
    if (frameCount % 300 === 0) billboards.push(new Billboard());
    for (let i = billboards.length - 1; i >= 0; i--) {
        billboards[i].update();
        if (billboards[i].markedForDeletion) billboards.splice(i, 1);
    }
}

function drawBillboards() {
    billboards.forEach(b => b.draw());
}

function updateBurgers() {
    if (score > 100 && frameCount % 400 === 0) burgers.push(new Burger());
    for (let i = burgers.length - 1; i >= 0; i--) {
        burgers[i].update();
        if (checkBurgerCollection(burgers[i])) {
            score += 2;
            burgers.splice(i, 1);
        } else if (burgers[i].markedForDeletion) {
            burgers.splice(i, 1);
        }
    }
}

function drawBurgers() {
    burgers.forEach(b => b.draw());
}

function updateBirds() {
    if (score > 100 && frameCount % 200 === 0) birds.push(new Bird());
    for (let i = birds.length - 1; i >= 0; i--) {
        birds[i].update();
        if (birds[i].markedForDeletion) birds.splice(i, 1);
    }
}

function drawBirds() {
    birds.forEach(b => b.draw());
}

function drawGround() {
    ctx.strokeStyle = '#535353';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(canvas.width, GROUND_Y);
    ctx.stroke();

    ctx.fillStyle = '#535353';
    for (let i = 0; i < canvas.width; i += 20) {
        const offset = (frameCount * speed / 2) % 20;
        ctx.fillRect(i - offset, GROUND_Y + 2, 10, 2);
    }
}

function drawScore() {
    ctx.fillStyle = '#535353';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'right';

    ctx.fillStyle = '#DA291C';
    ctx.fillText('HIGH: ' + Math.floor(highScore).toString().padStart(5, '0'), canvas.width - 20, 35);

    ctx.fillStyle = '#535353';
    ctx.fillText('SCORE: ' + Math.floor(score).toString().padStart(5, '0'), canvas.width - 20, 70);
}

function checkCollision() {
    const ronaldBox = {
        x: dino.x + 12,
        y: dino.y + 8,
        width: 40,
        height: 78
    };

    // Birds
    for (let bird of birds) {
        const birdBox = { x: bird.x + 10, y: bird.y + 8, width: 35, height: 20 };
        if (ronaldBox.x < birdBox.x + birdBox.width &&
            ronaldBox.x + ronaldBox.width > birdBox.x &&
            ronaldBox.y < birdBox.y + birdBox.height &&
            ronaldBox.y + ronaldBox.height > birdBox.y) return true;
    }

    // Cactus/Obstacles
    for (let obs of obstacles) {
        let obstacleBox;
        if (obs.width === 50) obstacleBox = { x: obs.x + 2, y: obs.y + 15, width: 20, height: 85 };
        else if (obs.width === 100) obstacleBox = { x: obs.x + 2, y: obs.y + 15, width: 56, height: 85 };
        else obstacleBox = { x: obs.x + 2, y: obs.y + 20, width: 96, height: 80 };

        if (ronaldBox.x < obstacleBox.x + obstacleBox.width &&
            ronaldBox.x + ronaldBox.width > obstacleBox.x &&
            ronaldBox.y < obstacleBox.y + obstacleBox.height &&
            ronaldBox.y + ronaldBox.height > obstacleBox.y) return true;
    }
    return false;
}

// --- Game Logic ---

function gameLoop() {
    try {
        if (!gameRunning) return;

        // Clear
        ctx.fillStyle = '#f7f7f7';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Update
        dino.update();
        updateClouds();
        updateBillboards();
        updateObstacles();
        updateBurgers();
        updateBirds();

        // Collision
        if (checkCollision()) {
            endGame();
            return;
        }

        // Draw
        drawClouds();
        drawBillboards();
        drawGround();
        drawObstacles();
        drawBurgers();
        drawBirds();
        dino.draw();
        drawScore();

        // Difficult
        if (speed < MAX_SPEED) speed += ACCELERATION;
        score += 0.1;
        frameCount++;

        requestAnimationFrame(gameLoop);
    } catch (e) {
        console.error("Game Loop Error", e);
        alert(e.message);
        gameRunning = false;
    }
}

function startGame() {
    gameRunning = true;
    gameOver = false;
    score = 0;
    speed = INITIAL_SPEED;
    frameCount = 0;

    // Reset arrays
    obstacles.length = 0;
    clouds.length = 0;
    billboards.length = 0;
    burgers.length = 0;
    birds.length = 0;

    dino.y = GROUND_Y - DINO_HEIGHT;
    dino.velocityY = 0;
    dino.jumping = false;

    // UI
    const startScreen = document.getElementById('start-screen');
    if (startScreen) startScreen.style.display = 'none';
    const gameOverScreen = document.getElementById('game-over-screen');
    if (gameOverScreen) gameOverScreen.style.display = 'none';

    gameLoop();
}

function endGame() {
    gameRunning = false;
    gameOver = true;
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('geicoRunHighScore', Math.floor(highScore));
    }
    const finalScoreEl = document.getElementById('final-score');
    if (finalScoreEl) finalScoreEl.textContent = Math.floor(score);
    const gameOverScreen = document.getElementById('game-over-screen');
    if (gameOverScreen) gameOverScreen.style.display = 'block';
}

// Listeners
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        e.preventDefault();
        // If "Start Screen" is visible or Game Over
        if (!gameRunning && !gameOver) startGame();
        else if (gameOver) startGame(); // Allow restart from game over with space
        else if (gameRunning) dino.jump();
    }
});

const restartBtn = document.getElementById('restart-btn');
if (restartBtn) restartBtn.addEventListener('click', startGame);

window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});

// Init
ctx.fillStyle = '#535353';
ctx.font = '30px monospace';
ctx.textAlign = 'center';
ctx.fillText('Press SPACE to start', canvas.width / 2, canvas.height / 2);
