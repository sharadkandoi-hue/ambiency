// import './style.css' // CSS is loaded via link tag in HTML

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// -- Game Constants and Global Variables --
// -- Game Constants and Global Variables --
// -- Configuration --
let GAME_WIDTH = window.innerWidth;
let GAME_HEIGHT = window.innerHeight;
// Dino game ground is usually lower third
let GROUND_Y = GAME_HEIGHT - 100;

// Dino Physics Constants (Tuned for ~50px height)
const GRAVITY = 1.2;
const JUMP_FORCE = -18;
// const SPEED_START = 6;
// const SPEED_MAX = 13;

let gameSpeed = 6;
let score = 0;
let highScore = localStorage.getItem('geicoRunHighScore') || 0;
let isGameOver = false;
let animationId;
let frameCount = 0;

// -- Resize Handling --
function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    GAME_WIDTH = canvas.width;
    GAME_HEIGHT = canvas.height;
    GROUND_Y = GAME_HEIGHT - 100;

    // Update player
    if (player) {
        player.baseY = GROUND_Y - player.h; // Update player's ground reference
        if (player.grounded) {
            player.y = player.baseY;
        } else if (player.y > player.baseY) {
            player.y = player.baseY;
        }
    }
}
window.addEventListener('resize', resize);
// resize(); // Call moved to bottom/end of script to ensure variables exist



// -- Asset Loading --
const assets = {
    geckoRun: new Image(),
    geckoJump: new Image(),
    obstacleCar: new Image(),
    obstacleFire: new Image()
};

assets.geckoRun.src = './assets/gecko-run.png';
assets.geckoJump.src = './assets/gecko-jump.png';
assets.obstacleCar.src = './assets/obstacle-car.png';
assets.obstacleFire.src = './assets/obstacle-fire.png';

// -- Game Classes --

class Player {
    constructor() {
        // Dino dimensions approx 44x47. 
        this.w = 50;
        this.h = 50;
        this.x = 50;
        this.y = GROUND_Y - this.h;
        this.dy = 0;
        this.baseY = GROUND_Y - this.h;
        this.grounded = true;
    }

    animate() {
        // Jump
        if ((keys['Space'] || keys['ArrowUp']) && this.grounded) {
            this.dy = JUMP_FORCE;
            this.grounded = false;
        }

        // Apply Gravity
        this.y += this.dy;

        if (this.y < this.baseY) {
            this.dy += GRAVITY;
            this.grounded = false;
        } else {
            this.dy = 0;
            this.grounded = true;
            this.y = this.baseY;
        }

        this.draw();
    }

    draw() {
        let sprite = (this.grounded) ? assets.geckoRun : assets.geckoJump;
        // If not loaded, fallback red box
        if (sprite.complete && sprite.naturalWidth > 0) {
            ctx.drawImage(sprite, this.x, this.y, this.w, this.h);
        } else {
            ctx.fillStyle = '#535353'; // Dino gray
            ctx.fillRect(this.x, this.y, this.w, this.h);
        }
    }
}

class Obstacle {
    constructor(type) {
        this.w = 40;
        this.h = 40;
        if (type === 'car') { this.w = 60; this.h = 40; } // Car is wider
        this.x = GAME_WIDTH;
        this.y = GROUND_Y - this.h;
        this.type = type;
        this.markedForDeletion = false;
    }

    update() {
        this.x -= gameSpeed;
        if (this.x + this.w < 0) this.markedForDeletion = true;
        this.draw();
    }

    draw() {
        let img = (this.type === 'car') ? assets.obstacleCar : assets.obstacleFire;
        if (img.complete && img.naturalWidth > 0) {
            ctx.drawImage(img, this.x, this.y, this.w, this.h);
        } else {
            ctx.fillStyle = '#535353';
            ctx.fillRect(this.x, this.y, this.w, this.h);
        }
    }
}

class Cloud {
    constructor() {
        this.x = GAME_WIDTH;
        this.y = Math.random() * (GAME_HEIGHT / 2); // Upper half
        this.w = 60;
        this.h = 20;
        this.speed = gameSpeed * 0.2; // Slower than ground
        this.markedForDeletion = false;
    }
    update() {
        this.x -= this.speed;
        if (this.x + this.w < 0) this.markedForDeletion = true;
        this.draw();
    }
    draw() {
        ctx.fillStyle = '#d1d1d1'; // Light gray cloud
        ctx.fillRect(this.x, this.y, this.w, this.h);
        // Add detail if needed, simple rect for now like 8-bit clouds
    }
}

class Background {
    constructor() {
        this.clouds = [];
        this.cloudTimer = 0;
    }

    update() {
        // Manage Clouds
        this.cloudTimer--;
        if (this.cloudTimer <= 0) {
            this.clouds.push(new Cloud());
            this.cloudTimer = Math.random() * 200 + 100;
        }
        this.clouds.forEach(c => c.update());
        this.clouds = this.clouds.filter(c => !c.markedForDeletion);

        this.draw();
    }

    draw() {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

        // Ground Line
        ctx.strokeStyle = '#535353';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, GROUND_Y);
        ctx.lineTo(GAME_WIDTH, GROUND_Y);
        ctx.stroke();
    }
}

// -- Game State --
let player = new Player();
let obstacles = [];
let background = new Background();
let keys = {};
let spawnTimer = 0;
let initialSpawnTimer = 200;

document.addEventListener('keydown', e => keys[e.code] = true);
document.addEventListener('keyup', e => keys[e.code] = false);

// -- Functions --

function spawnObstacle() {
    spawnTimer--;
    if (spawnTimer <= 0) {
        let type = Math.random() < 0.5 ? 'car' : 'fire';
        obstacles.push(new Obstacle(type));

        // Random intervals
        let randomFactor = Math.random() * 60 + 50;
        spawnTimer = randomFactor * (6 / gameSpeed);
        if (spawnTimer < 40) spawnTimer = 40;
    }
}

export function startGame() {
    if (animationId) cancelAnimationFrame(animationId);

    // Reset Variables
    isGameOver = false;
    score = 0;
    gameSpeed = 5;
    spawnTimer = initialSpawnTimer;
    obstacles = [];
    player = new Player();

    // Hide/Show UI
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('game-over-screen').classList.add('hidden');
    document.getElementById('score-display').classList.remove('hidden');

    animate();
}

function updateScore() {
    score++;
    document.getElementById('score').innerText = Math.floor(score / 10);
    // Increase speed more noticeably every 500 points (approx 10s)
    if (score % 500 === 0) {
        gameSpeed += 1;
    }
    gameSpeed += 0.0005; // Constant slow acceleration
    if (gameSpeed > 20) gameSpeed = 20; // Cap max speed
}

function checkCollision(originalPlayer, obstacle) {
    // Basic rectangle collision
    // Hitbox adjustments (make hitbox slightly smaller than sprite)
    const p = {
        x: originalPlayer.x + 10,
        y: originalPlayer.y + 10,
        w: originalPlayer.w - 20,
        h: originalPlayer.h - 10
    };
    const o = {
        x: obstacle.x + 5,
        y: obstacle.y + 5,
        w: obstacle.w - 10,
        h: obstacle.h - 10
    };

    return (
        p.x < o.x + o.w &&
        p.x + p.w > o.x &&
        p.y < o.y + o.h &&
        p.y + p.h > o.y
    );
}

function gameOver() {
    isGameOver = true;
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('geicoRunHighScore', highScore);
    }
    document.getElementById('final-score').innerText = Math.floor(score / 10);
    document.getElementById('game-over-screen').classList.remove('hidden');
}

function animate() {
    if (isGameOver) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    background.update();

    player.animate();

    spawnObstacle();

    obstacles.forEach(o => {
        o.update();
        if (checkCollision(player, o)) {
            gameOver();
        }
    });

    obstacles = obstacles.filter(o => !o.markedForDeletion);

    updateScore();

    animationId = requestAnimationFrame(animate);
}

// Global Start Listener
document.addEventListener('keydown', (e) => {
    if ((e.code === 'Space' || e.code === 'ArrowUp') && isGameOver) {
        // Prevent restarting immediately if game just ended? 
        // Optional delay logic could go here
    }
});

// Bind UI buttons
document.getElementById('restart-btn').addEventListener('click', startGame);

// Initial draw (Title screen background)
function initialDraw() {
    ctx.fillStyle = '#87CEEB'; // Sky blue
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    // Draw floor
    ctx.fillStyle = '#555';
    ctx.fillRect(0, GROUND_Y, GAME_WIDTH, GAME_HEIGHT - GROUND_Y);
}
initialDraw();

// Expose to window for HTML button if needed
window.startGame = startGame;
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !animationId && !isGameOver) {
        startGame();
    }
});

resize();
