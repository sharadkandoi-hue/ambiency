// Chrome Dino Game - Enhanced Edition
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

// Sound System (using Web Audio API)
const sounds = {
    jump: createSound(200, 0.1, 'sine'),
    collect: createSound(440, 0.15, 'square'),
    gameOver: createSound(100, 0.3, 'sawtooth'),
    milestone: createSound(660, 0.2, 'triangle')
};

function createSound(frequency, duration, type = 'sine') {
    return () => {
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();

            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);

            oscillator.frequency.value = frequency;
            oscillator.type = type;

            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);

            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + duration);
        } catch (e) {
            console.log('Sound disabled:', e);
        }
    };
}

// Helper function for rounded rectangles
function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.fill();
}

// Load sprites
const sprites = {
    dino: new Image(),
    cactusSmall: new Image(),
    cactusLarge: new Image(),
    ronaldFrames: [
        new Image(),
        new Image(),
        new Image()
    ]
};
sprites.dino.src = './assets/dino.png';
sprites.cactusSmall.src = './assets/cactus-small.png';
sprites.cactusLarge.src = './assets/cactus-large.png';
sprites.ronaldFrames[0].src = './ronald_frame1.png';
sprites.ronaldFrames[1].src = './ronald_frame2.png';
sprites.ronaldFrames[2].src = './ronald_frame3.png';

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
let gamePaused = false;
let score = 0;
let highScore = parseInt(localStorage.getItem('geicoRunHighScore')) || 0;
let speed = INITIAL_SPEED;
let frameCount = 0;
let lastMilestone = 0;

// Visual Effects
let screenShakeAmount = 0;
let particles = [];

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
        // Shadow under billboard
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
        ctx.beginPath();
        ctx.ellipse(this.x + this.w / 2, GROUND_Y + 5, 30, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Billboard pole with metallic gradient (clipped at ground level)
        const poleWidth = 8;
        const poleStartY = this.y + this.h;
        const maxPoleHeight = GROUND_Y - poleStartY; // Don't go below ground
        const actualPoleHeight = Math.min(this.poleH, maxPoleHeight);
        if (actualPoleHeight > 0) {
            const poleGradient = ctx.createLinearGradient(this.x + this.w / 2 - poleWidth / 2, poleStartY, this.x + this.w / 2 + poleWidth / 2, poleStartY);
            poleGradient.addColorStop(0, '#1a1a1a');
            poleGradient.addColorStop(0.5, '#3a3a3a');
            poleGradient.addColorStop(1, '#1a1a1a');
            ctx.fillStyle = poleGradient;
            roundRect(ctx, this.x + this.w / 2 - poleWidth / 2, poleStartY, poleWidth, actualPoleHeight, 2);
        }

        // Frame with shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.fillRect(this.x + 2, this.y + 2, this.w + 6, this.h + 6);
        ctx.fillStyle = '#1a1a1a';
        roundRect(ctx, this.x - 3, this.y - 3, this.w + 6, this.h + 6, 8);

        // Background with subtle gradient
        const bgGradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.h);
        bgGradient.addColorStop(0, '#FFFFFF');
        bgGradient.addColorStop(1, '#F5F5F5');
        ctx.fillStyle = bgGradient;
        roundRect(ctx, this.x, this.y, this.w, this.h, 6);

        // --- LEFT SIDE: Brand & Text ---
        // Golden Arches Logo with glow
        ctx.shadowColor = '#FFC72C';
        ctx.shadowBlur = 8;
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
        ctx.shadowBlur = 0;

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
        if (!this.jumping && gameRunning && !gamePaused) {
            this.velocityY = JUMP_SPEED;
            this.jumping = true;
            sounds.jump();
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
        // Track animation frame
        if (this.grounded) this.animFrame++;

        // Determine which animation frame to use (cycle through 3 frames)
        const frameIndex = Math.floor(this.animFrame / 8) % 3;
        const currentSprite = sprites.ronaldFrames[frameIndex];

        // Use the animated sprites if they're loaded
        if (currentSprite && currentSprite.complete && currentSprite.naturalHeight !== 0) {
            const spriteWidth = 88;
            const spriteHeight = 98;

            // Create a temporary canvas to remove white background
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = currentSprite.width;
            tempCanvas.height = currentSprite.height;
            const tempCtx = tempCanvas.getContext('2d');

            // Draw the sprite
            tempCtx.drawImage(currentSprite, 0, 0);

            // Get and modify pixel data to remove white background
            const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
            const data = imageData.data;

            for (let i = 0; i < data.length; i += 4) {
                // If pixel is very light (white or light gray), make transparent
                if (data[i] > 200 && data[i + 1] > 200 && data[i + 2] > 200) {
                    data[i + 3] = 0;
                }
            }

            tempCtx.putImageData(imageData, 0, 0);

            // Draw processed sprite to main canvas
            ctx.drawImage(tempCanvas, this.x, this.y, spriteWidth, spriteHeight);
        } else {
            // Fallback rendering
            const legOffset = (Math.floor(this.animFrame / 5) % 2) * 4;
            ctx.fillStyle = '#FFC107';
            roundRect(ctx, this.x + 22, this.y + 92 + legOffset, 18, 6, 3);
            roundRect(ctx, this.x + 44, this.y + 92 - legOffset, 18, 6, 3);
            ctx.fillStyle = '#FFD54F';
            roundRect(ctx, this.x + 24, this.y + 72 + legOffset, 14, 22, 4);
            roundRect(ctx, this.x + 46, this.y + 72 - legOffset, 14, 22, 4);
            ctx.fillStyle = '#DA291C';
            roundRect(ctx, this.x + 24, this.y + 79 + legOffset, 14, 5, 2);
            roundRect(ctx, this.x + 46, this.y + 79 - legOffset, 14, 5, 2);
            roundRect(ctx, this.x + 20, this.y + 40, 48, 32, 6);
            ctx.fillStyle = '#ffffff';
            roundRect(ctx, this.x + 20, this.y + 48, 48, 7, 2);
            roundRect(ctx, this.x + 20, this.y + 60, 48, 7, 2);
            ctx.fillStyle = '#DA291C';
            roundRect(ctx, this.x + 10, this.y + 44, 10, 22, 4);
            roundRect(ctx, this.x + 68, this.y + 44, 10, 22, 4);
            ctx.fillStyle = '#ffffff';
            roundRect(ctx, this.x + 8, this.y + 62, 10, 8, 3);
            roundRect(ctx, this.x + 70, this.y + 62, 10, 8, 3);
            roundRect(ctx, this.x + 30, this.y + 34, 28, 8, 3);
            ctx.fillStyle = '#FFCC99';
            roundRect(ctx, this.x + 26, this.y + 10, 36, 28, 8);
            ctx.fillStyle = '#DA291C';
            roundRect(ctx, this.x + 26, this.y + 2, 36, 10, 5);
            roundRect(ctx, this.x + 22, this.y + 10, 6, 18, 3);
            roundRect(ctx, this.x + 60, this.y + 10, 6, 18, 3);
            ctx.fillStyle = '#000000';
            roundRect(ctx, this.x + 34, this.y + 18, 6, 6, 2);
            roundRect(ctx, this.x + 48, this.y + 18, 6, 6, 2);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(this.x + 36, this.y + 19, 3, 3);
            ctx.fillRect(this.x + 50, this.y + 19, 3, 3);
        }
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

// Particle class for visual effects
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 6;
        this.vy = (Math.random() - 0.5) * 6 - 3;
        this.life = 1.0;
        this.color = color;
        this.size = Math.random() * 4 + 2;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.3; // gravity
        this.life -= 0.03;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.restore();
    }
}


function createParticles(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color));
    }
}

function screenShake(amount = 10) {
    screenShakeAmount = amount;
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
    obstacles.forEach(obs => {
        // Shadow under cactus
        ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
        ctx.beginPath();
        ctx.ellipse(obs.x + obs.width / 2, obs.y + obs.height + 5, obs.width * 0.4, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Green gradient for cactus
        const cactusGradient = ctx.createLinearGradient(obs.x, obs.y, obs.x + 20, obs.y);
        cactusGradient.addColorStop(0, '#2d5016');
        cactusGradient.addColorStop(0.5, '#4a7c2c');
        cactusGradient.addColorStop(1, '#3d6624');
        ctx.fillStyle = cactusGradient;

        // Draw cactus based on size
        if (obs.width === 50) {
            // Small cactus
            roundRect(ctx, obs.x, obs.y + 10, 16, obs.height - 10, 3);
            roundRect(ctx, obs.x - 8, obs.y + 36, 8, 20, 2);
            roundRect(ctx, obs.x + 16, obs.y + 44, 8, 16, 2);

            // Add spikes
            ctx.fillStyle = '#5a9c3c';
            for (let i = 0; i < 6; i++) {
                ctx.fillRect(obs.x - 2, obs.y + 15 + i * 12, 3, 2);
                ctx.fillRect(obs.x + 15, obs.y + 15 + i * 12, 3, 2);
            }
        } else if (obs.width === 100) {
            // Medium cactus
            roundRect(ctx, obs.x, obs.y + 10, 20, obs.height - 10, 4);
            roundRect(ctx, obs.x + 40, obs.y + 24, 20, obs.height - 24, 4);
            roundRect(ctx, obs.x - 8, obs.y + 36, 8, 20, 2);
            roundRect(ctx, obs.x + 60, obs.y + 50, 8, 16, 2);

            // Add spikes
            ctx.fillStyle = '#5a9c3c';
            for (let i = 0; i < 8; i++) {
                ctx.fillRect(obs.x - 2, obs.y + 15 + i * 10, 3, 2);
                ctx.fillRect(obs.x + 19, obs.y + 15 + i * 10, 3, 2);
            }
        } else {
            // Large cactus
            roundRect(ctx, obs.x, obs.y + 10, 20, obs.height - 10, 4);
            roundRect(ctx, obs.x + 40, obs.y + 24, 20, obs.height - 24, 4);
            roundRect(ctx, obs.x + 80, obs.y + 36, 20, obs.height - 36, 4);
            roundRect(ctx, obs.x - 8, obs.y + 36, 8, 20, 2);
            roundRect(ctx, obs.x + 100, obs.y + 56, 8, 16, 2);

            // Add spikes
            ctx.fillStyle = '#5a9c3c';
            for (let i = 0; i < 8; i++) {
                ctx.fillRect(obs.x - 2, obs.y + 15 + i * 10, 3, 2);
                ctx.fillRect(obs.x + 19, obs.y + 15 + i * 10, 3, 2);
                if (i < 6) {
                    ctx.fillRect(obs.x + 38, obs.y + 28 + i * 10, 3, 2);
                    ctx.fillRect(obs.x + 59, obs.y + 28 + i * 10, 3, 2);
                }
            }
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
            sounds.collect();
            createParticles(burgers[i].x + burgers[i].width / 2, burgers[i].y + burgers[i].height / 2, '#FFC72C', 15);
            burgers.splice(i, 1);
        } else if (burgers[i].markedForDeletion) {
            burgers.splice(i, 1);
        }
    }
}

function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        particles[i].update();
        if (particles[i].life <= 0) {
            particles.splice(i, 1);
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
    // Ground line with gradient
    const lineGradient = ctx.createLinearGradient(0, GROUND_Y, 0, GROUND_Y + 10);
    lineGradient.addColorStop(0, '#535353');
    lineGradient.addColorStop(1, '#3a3a3a');
    ctx.strokeStyle = lineGradient;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(canvas.width, GROUND_Y);
    ctx.stroke();

    // Moving ground texture
    for (let i = 0; i < canvas.width; i += 20) {
        const offset = (frameCount * speed / 2) % 20;
        const groundGradient = ctx.createLinearGradient(i - offset, GROUND_Y + 2, i - offset + 10, GROUND_Y + 2);
        groundGradient.addColorStop(0, '#535353');
        groundGradient.addColorStop(0.5, '#6a6a6a');
        groundGradient.addColorStop(1, '#535353');
        ctx.fillStyle = groundGradient;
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

        if (gamePaused) {
            // Draw pause screen
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 48px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);
            ctx.font = '24px Arial';
            ctx.fillText('Press ESC or P to resume', canvas.width / 2, canvas.height / 2 + 50);
            requestAnimationFrame(gameLoop);
            return;
        }

        // Screen shake effect
        if (screenShakeAmount > 0) {
            ctx.save();
            ctx.translate(
                (Math.random() - 0.5) * screenShakeAmount,
                (Math.random() - 0.5) * screenShakeAmount
            );
            screenShakeAmount *= 0.9;
            if (screenShakeAmount < 0.5) screenShakeAmount = 0;
        }

        // Gradient sky background
        const skyGradient = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
        skyGradient.addColorStop(0, '#87CEEB');
        skyGradient.addColorStop(0.7, '#B0D9F5');
        skyGradient.addColorStop(1, '#E8F4F8');
        ctx.fillStyle = skyGradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Update
        dino.update();
        updateClouds();
        updateBillboards();
        updateObstacles();
        updateBurgers();
        updateBirds();
        updateParticles();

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
        particles.forEach(p => p.draw());
        dino.draw();
        drawScore();

        // Restore after screen shake
        if (screenShakeAmount > 0) {
            ctx.restore();
        }

        // Difficulty & Milestones
        if (speed < MAX_SPEED) speed += ACCELERATION;
        score += 0.1;

        // Milestone sounds
        if (Math.floor(score) % 100 === 0 && Math.floor(score) !== lastMilestone && Math.floor(score) > 0) {
            lastMilestone = Math.floor(score);
            sounds.milestone();
        }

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
    gamePaused = false;
    score = 0;
    speed = INITIAL_SPEED;
    frameCount = 0;
    lastMilestone = 0;
    screenShakeAmount = 0;

    // Reset arrays
    obstacles.length = 0;
    clouds.length = 0;
    billboards.length = 0;
    burgers.length = 0;
    birds.length = 0;
    particles.length = 0;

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
    sounds.gameOver();
    screenShake(20);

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
        else if (gameRunning && !gamePaused) dino.jump();
    }

    // Pause functionality
    if ((e.code === 'Escape' || e.code === 'KeyP') && gameRunning && !gameOver) {
        e.preventDefault();
        gamePaused = !gamePaused;
    }
});

const restartBtn = document.getElementById('restart-btn');
if (restartBtn) restartBtn.addEventListener('click', startGame);

window.addEventListener('resize', () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
});

// Init - Update high score display
const highScoreEl = document.getElementById('high-score');
if (highScoreEl) highScoreEl.textContent = Math.floor(highScore);

ctx.fillStyle = '#535353';
ctx.font = '30px monospace';
ctx.textAlign = 'center';
ctx.fillText('Press SPACE to start', canvas.width / 2, canvas.height / 2);
