/**
 * Vibe Game: Ethereal Evolution
 * Core Game Logic
 */

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// Game State
const state = {
    screen: 'START', // START, PLAYING, GAMEOVER
    score: 0,
    evolutionPoints: 0,
    frameCount: 0,
    width: 0,
    height: 0,
    pixelRatio: window.devicePixelRatio || 1
};
// Bootstrap Save Manager early
setTimeout(() => { if(window.saveManager) window.saveManager.init(); }, 100);

// Resize Handling
function resize() {
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    canvas.width = state.width * state.pixelRatio;
    canvas.height = state.height * state.pixelRatio;
    ctx.scale(state.pixelRatio, state.pixelRatio);
}

window.addEventListener('resize', resize);
resize();

// UI Elements
// UI Elements moved to bottom

// Input Handling
// Physics Constants
const GRAVITY = 0.4;
const JUMP_STRENGTH = -8;
const TERMINAL_VELOCITY = 10;

// Evolution Forms & Abilities
const FORMS = {
    SPIRIT: { 
        color: '#e0aaff', 
        radius: 15, 
        ability: 'PHASE_SHIFT', 
        cooldown: 300, // Frames (5s)
        iconColor: '#e0aaff'
    },
    PHANTOM: { 
        color: '#7b2cbf', 
        radius: 18, 
        ability: 'VOID_SHOT', 
        cooldown: 60, // Frames (1s)
        iconColor: '#7b2cbf'
    },
    WRAITH: { 
        color: '#ffd60a', 
        radius: 22, 
        ability: 'TIME_FREEZE', 
        cooldown: 900, // Frames (15s)
        iconColor: '#ffd60a'
    }
};

class ParticleSystem {
    constructor() {
        this.particles = [];
    }
    
    emit(x, y, color, count = 20, speed = 10) {
        for(let i=0; i<count; i++) {
            this.particles.push({
                x: x, 
                y: y,
                vx: (Math.random() - 0.5) * speed,
                vy: (Math.random() - 0.5) * speed,
                life: 1.0,
                color: color
            });
        }
    }
    
    update() {
        const timeFactor = state.speed / SPEED;
        for(let i=this.particles.length-1; i>=0; i--) {
            let p = this.particles[i];
            p.x += p.vx * timeFactor;
            p.y += p.vy * timeFactor;
            p.life -= 0.02 * timeFactor;
            if(p.life <= 0) this.particles.splice(i, 1);
        }
    }
    
    draw(ctx) {
        this.particles.forEach(p => {
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, Math.PI*2);
            ctx.fill();
        });
        ctx.globalAlpha = 1.0;
    }
}
const particles = new ParticleSystem();

class AbilitySystem {
    constructor() {
        this.cooldownTimer = 0;
        this.activeDuration = 0;
        this.activeAbility = null;
        this.timeScale = 1.0;
    }

    reset() {
        this.cooldownTimer = 0;
        this.activeDuration = 0;
        this.activeAbility = null;
        this.timeScale = 1.0;
        ui.abilityIcon.classList.add('ability-ready');
        ui.abilityTimer.innerText = "READY";
        ui.abilityIcon.style.backgroundColor = FORMS.SPIRIT.iconColor;
    }

    trigger(form) {
        if (this.cooldownTimer > 0) return;

        const data = FORMS[form];
        console.log("Trigger Ability:", data.ability);
        
        this.activeAbility = data.ability;
        
        // Apply Cooldown Reduction Upgrade
        const redaction = (saveManager.data.upgrades.COOLDOWN || 0) * 0.1; // 10% per level
        this.cooldownTimer = Math.floor(data.cooldown * (1.0 - redaction));
        
        // Visuals
        ui.abilityIcon.classList.remove('ability-ready');
        
        // Logic
        if (data.ability === 'PHASE_SHIFT') {
            this.activeDuration = 120; // 2s
            particles.emit(player.x, player.y, '#fff', 50, 15);
        } else if (data.ability === 'VOID_SHOT') {
            // Spawn Projectile
            soundManager.playSound('SHOOT');
            projectiles.push(new Projectile(player.x, player.y));
        } else if (data.ability === 'TIME_FREEZE') {
            this.activeDuration = 300; // 5s
            this.timeScale = 0.5;
        }
    }

    update() {
        // Cooldown
        if (this.cooldownTimer > 0) {
            this.cooldownTimer--;
            const seconds = Math.ceil(this.cooldownTimer / 60);
            ui.abilityTimer.innerText = seconds + "s";
            
            if (this.cooldownTimer <= 0) {
                ui.abilityIcon.classList.add('ability-ready');
                ui.abilityTimer.innerText = "READY";
            }
        }

        // Active Effects
        if (this.activeDuration > 0) {
            this.activeDuration--;
            if (this.activeDuration <= 0) {
                // End Effects
                this.activeAbility = null;
                this.timeScale = 1.0;
            }
        }
    }
}
const abilitySystem = new AbilitySystem();

class Projectile {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 10;
        this.markedForDeletion = false;
    }
    
    update() {
        this.x += 15; // Fast
        if (this.x > state.width) this.markedForDeletion = true;
        particles.emit(this.x, this.y, '#7b2cbf', 1, 2);
    }
    
    draw(ctx) {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI*2);
        ctx.fill();
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#fff';
    }
}
let projectiles = [];

class Player {
    constructor() {
        this.reset();
    }

    reset() {
        this.x = state.width * 0.2; 
        this.y = state.height / 2;
        this.velocity = 0;
        this.rotation = 0;
        this.isDead = false;
        
        // RPG Stats
        this.health = 3 + (saveManager.data.upgrades.HEALTH || 0); 
        this.invincibleTimer = 0;
        
        // Artifact Stats
        this.gravityInverted = false; // Runtime toggle
        this.gravityDir = 1;
        this.shields = []; // For Plasma Shield
        if (saveManager.hasArtifact('PLASMA_SHIELD')) {
            for(let i=0; i<3; i++) this.shields.push({ angle: i * (Math.PI*2/3) });
        }
        
        // Evo State
        this.form = 'SPIRIT'; 
        this.applyFormAttributes();
        this.updateHealthUI();
    }

    updateHealthUI() {
        const hearts = document.querySelectorAll('.heart');
        hearts.forEach((h, i) => {
            if (i < this.health) h.classList.add('active');
            else h.classList.remove('active');
        });
    }

    takeDamage() {
        if (this.invincibleTimer > 0 || abilitySystem.activeAbility === 'PHASE_SHIFT' || this.isDead) return;
        
        this.health--;
        this.updateHealthUI();
        this.invincibleTimer = 60; // 1s invincibility
        
        particles.emit(this.x, this.y, '#ff0054', 30, 15);
        
        if (this.health <= 0) {
            this.die();
        }
    }

    applyFormAttributes() {
        const attr = FORMS[this.form];
        this.radius = attr.radius;
        this.color = attr.color;
        ui.abilityIcon.style.backgroundColor = attr.iconColor;
    }

    evolve() {
        if (this.form === 'SPIRIT') {
            this.form = 'PHANTOM';
            particles.emit(this.x, this.y, FORMS.PHANTOM.color, 50);
        } else if (this.form === 'PHANTOM') {
            this.form = 'WRAITH';
            particles.emit(this.x, this.y, FORMS.WRAITH.color, 50);
        }
        this.applyFormAttributes();
        state.evolutionPoints = 0; 
    }

    flap() {
        if (this.isDead) return;
        
        // Artifact Hook: Gravity Core
        if (saveManager.hasArtifact('GRAVITY_CORE')) {
            this.gravityInverted = !this.gravityInverted;
            this.gravityDir = this.gravityInverted ? -1 : 1;
            this.velocity = 0; // Stop momentum on flip
            soundManager.playSound('FLAP'); 
            return;
        }

        this.velocity = JUMP_STRENGTH;
        this.rotation = -25 * (Math.PI / 180);
        
        // Trail
        particles.emit(this.x - 10, this.y, this.color, 2);
        soundManager.playSound('FLAP');
    }
    
    useAbility() {
        if (this.isDead) return;
        abilitySystem.trigger(this.form);
    }

    update() {
        if (this.isDead) {
            if (this.y < state.height + 50) this.y += 10;
            return;
        }

        // Invincibility Flash
        if (this.invincibleTimer > 0) this.invincibleTimer--;

        // Physics Update
        
        this.velocity += GRAVITY * this.gravityDir;
        
        // Terminal velocity check (both directions)
        if(this.gravityDir === 1) this.velocity = Math.min(this.velocity, TERMINAL_VELOCITY);
        else this.velocity = Math.max(this.velocity, -TERMINAL_VELOCITY);
        
        this.y += this.velocity;

        // Rotation logic
        const rotDir = this.gravityDir;
        if (this.velocity * rotDir >= JUMP_STRENGTH + 1) {
            this.rotation += 2 * (Math.PI / 180) * rotDir;
        }

        // Update Shields
        if (this.shields.length > 0) {
            this.shields.forEach(s => s.angle += 0.1);
        }

        // Floor Collision
        if (this.y + this.radius >= state.height) {
            this.y = state.height - this.radius;
            if(this.gravityDir === 1) { // Standard fall
                 this.takeDamage(); 
                 this.velocity = -10; 
            } else {
                this.velocity = 0; // Land on "ceiling" (floor)
            }
        }
        
        // Ceiling Collision
        if (this.y - this.radius <= 0) {
            this.y = this.radius;
            if(this.gravityDir === -1) { // Inverted fall
                 this.takeDamage();
                 this.velocity = 10;
            } else {
                 this.velocity = 0;
            }
        }
    }

    die() {
        if (this.isDead) return;
        this.isDead = true;
        soundManager.playSound('GAMEOVER');
        gameOver();
        particles.emit(this.x, this.y, '#ff0000', 50);
    }

    draw(ctx) {
        if (this.invincibleTimer > 0 && Math.floor(state.frameCount / 4) % 2 === 0) return; // Flash
        
        if (abilitySystem.activeAbility === 'PHASE_SHIFT') {
            ctx.globalAlpha = 0.5; // Ghostly
        }

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        
        // Glow effect
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        
        // Draw Shields
        if (this.shields.length > 0) {
            ctx.fillStyle = '#00ffff';
            this.shields.forEach(s => {
                const sx = Math.cos(s.angle) * 50;
                const sy = Math.sin(s.angle) * 50;
                ctx.beginPath();
                ctx.arc(sx, sy, 8, 0, Math.PI*2);
                ctx.fill();
                ctx.shadowBlur = 10;
                ctx.shadowColor = '#00ffff';
            });
            ctx.shadowBlur = 0; // Reset
        }

        ctx.beginPath();
        // Shape based on form
        if (this.form === 'SPIRIT') {
             ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        } else if (this.form === 'PHANTOM') {
            // Triangle
            ctx.moveTo(15, 0);
            ctx.lineTo(-10, 10);
            ctx.lineTo(-10, -10);
            ctx.closePath();
        } else if (this.form === 'WRAITH') {
            // Diamond / Star
            ctx.moveTo(20, 0);
            ctx.lineTo(0, 15);
            ctx.lineTo(-20, 0);
            ctx.lineTo(0, -15);
            ctx.closePath();
        }
        
        ctx.fill();

        // Eye (Simple direction indicator)
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        if (this.form === 'SPIRIT') ctx.arc(8, -5, 6, 0, Math.PI * 2);
        else ctx.arc(5, -2, 4, 0, Math.PI * 2); 
        ctx.fill();
        
        ctx.restore();
        ctx.globalAlpha = 1.0;
    }
}

class Starfield {
    constructor(count) {
        this.stars = [];
        this.count = count;
        this.init();
    }

    init() {
        this.stars = [];
        for (let i = 0; i < this.count; i++) {
            this.stars.push({
                x: Math.random() * state.width,
                y: Math.random() * state.height,
                size: Math.random() * 2 + 0.5,
                speed: Math.random() * 0.5 + 0.1,
                alpha: Math.random()
            });
        }
    }

    update() {
        const timeFactor = state.speed / SPEED;
        this.stars.forEach(star => {
            star.x -= star.speed * timeFactor;
            if (star.x < 0) {
                star.x = state.width;
                star.y = Math.random() * state.height;
            }
        });
    }

    draw(ctx) {
        ctx.fillStyle = '#fff';
        this.stars.forEach(star => {
            ctx.globalAlpha = star.alpha;
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1.0;
    }
}

// --- ROGUELITE SHOP SYSTEM ---
const ARTIFACTS = {
    GRAVITY_CORE: {
        name: "Gravity Core",
        price: 500, // Was 2000
        desc: "Inverts Physics. Jump to Flip.",
        icon: "🌌"
    },
    CHRONO_CRYSTAL: {
        name: "Chrono Crystal",
        price: 800, // Was 3000
        desc: "Time moves only when you move.",
        icon: "⏳"
    },
    PLASMA_SHIELD: {
        name: "Plasma Shield",
        price: 1500, // Was 5000
        desc: "Orbiting defense system.",
        icon: "🛡️"
    }
};

const saveManager = {
    data: {
        totalEssence: 5000, 
        upgrades: {
            HEALTH: 0,     
            SPEED: 0,      
            COOLDOWN: 0    
        },
        artifacts: [] 
    },
    
    init() {
        const saved = localStorage.getItem('vibe_save_v3'); 
        if (saved) {
            const parsed = JSON.parse(saved);
            this.data = { ...this.data, ...parsed }; 
        }
        this.updateUI();
    },
    
    save() {
        localStorage.setItem('vibe_save_v3', JSON.stringify(this.data));
        this.updateUI();
    },
    
    hasArtifact(id) {
        return this.data.artifacts.includes(id);
    },
    
    updateUI() {
        if(ui.shopCurrency) ui.shopCurrency.innerText = this.data.totalEssence;
        
        // Update Shop Buttons for Artifacts if they exist
        Object.keys(ARTIFACTS).forEach(key => {
            const btn = document.getElementById('btn-art-' + key);
            if (btn) {
                if (this.hasArtifact(key)) {
                    btn.classList.add('bought');
                    btn.innerText = "OWNED";
                    btn.disabled = true;
                }
            }
        });
    }
};

const ui = {
    start: document.getElementById('start-screen'),
    gameOver: document.getElementById('game-over-screen'),
    hud: document.getElementById('hud'),
    score: document.getElementById('score-val'),
    finalScore: document.getElementById('final-score'),
    evoFill: document.getElementById('evo-fill'),
    startBtn: document.getElementById('start-btn'),
    restartBtn: document.getElementById('restart-btn'),
    abilityIcon: document.getElementById('ability-icon'),
    abilityTimer: document.getElementById('ability-timer'),
    // Shop UI
    shop: document.getElementById('shop-screen'),
    shopCurrency: document.getElementById('shop-currency'),
    shopCloseBtn: document.getElementById('shop-close-btn')
};

// Global buy function accessed by HTML
window.buyUpgrade = (type) => {
    const prices = {
        'HEALTH': 1000,
        'SPEED': 500,
        'COOLDOWN': 1500
    };
    
    const price = prices[type];
    
    if (saveManager.data.totalEssence >= price) {
        saveManager.data.totalEssence -= price;
        saveManager.data.upgrades[type]++;
        saveManager.save();
        soundManager.playSound('EVOLVE');
        alert("Upgrade Purchased! " + type + " Lv " + saveManager.data.upgrades[type]);
    } else {
        soundManager.playSound('HIT'); // Error sound
        alert("Not enough Essence!");
    }
}

window.buyArtifact = (id) => {
    if (saveManager.hasArtifact(id)) return;
    
    const item = ARTIFACTS[id];
    if (saveManager.data.totalEssence >= item.price) {
        saveManager.data.totalEssence -= item.price;
        saveManager.data.artifacts.push(id);
        saveManager.save();
        soundManager.playSound('EVOLVE');
        alert("ARTIFACT ACQUIRED: " + item.name);
    } else {
        soundManager.playSound('HIT');
        alert("Not enough Essence for " + item.name);
    }
}

ui.shopCloseBtn.addEventListener('click', () => {
    ui.shop.classList.add('hidden');
    ui.start.classList.remove('hidden');
    ui.start.classList.add('active');
});

// Update Player Stats based on Upgrades
// Called in startGame
function applyUpgrades() {
    // Health
    player.health = 3 + saveManager.data.upgrades.HEALTH;
    player.updateHealthUI();
    
    // Speed (Affects move speed slightly or just feel?)
    // Let's buff jump for "Speed"
    // Cooldown handled in AbilitySystem
}

// ... Level Director ...

// Fix UI declaration being duplicated at bottom of file?
// Actually I need to make sure I don't break existing UI ref.
// The previous replace removed the top one. The bottom one is at line ~420.
// I will REPLACE the bottom UI declaration and add SaveManager there.

// Entities
const player = new Player();
const background = new Starfield(100);

// Input Handling
function inputAction(e) {
    if (state.screen === 'PLAYING') {
        if (e.type === 'touchstart' || e.type === 'mousedown' || e.code === 'Space') {
             // Differentiate click for ability?
             // For mobile: Double tap or separate button?
             // For desktop: Space = Fly, Shift = Ability.
             
             if (e.code === 'Space' || e.type !== 'keydown') {
                 player.flap();
             }
        }
        
        if (e.code === 'ShiftLeft' || e.code === 'KeyE') {
            player.useAbility();
        }
    } else if (state.screen === 'START') {
        startGame();
    }
}

// Mobile specific: Double tap for ability? Or long press?
// Let's rely on a specific UI button later if needed, but for now Shift/E
document.addEventListener('keydown', inputAction);
document.addEventListener('touchstart', (e) => {
    e.preventDefault(); 
    if (state.screen === 'PLAYING') {
        // Simple tap = flap
        player.flap();
        // If 2 touches = ability?
        if (e.touches.length > 1) player.useAbility();
    }
}, { passive: false });
canvas.addEventListener('mousedown', (e) => {
   if (state.screen === 'PLAYING') {
       if (e.button === 2) player.useAbility(); // Right click
       else player.flap(); 
   }
});
canvas.oncontextmenu = (e) => e.preventDefault(); // Block right click menu

window.addEventListener('resize', () => {
    resize();
    background.init(); // Re-distribute stars
    player.reset(); // Reset player pos to be safe or adjust? Better to just adjust y.
});

// Game Configuration
const SPEED = 5; // Faster for action feel
const SPAWN_RATE = 120; 

class Collectible {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type; // 'DOT', 'POWER'
        this.radius = type === 'POWER' ? 8 : 4;
        this.collected = false;
    }

    update() {
        this.x -= SPEED;
    }

    draw(ctx) {
        if (this.collected) return;
        
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        
        if (this.type === 'POWER') {
            ctx.fillStyle = '#ff0054';
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#ff0054';
        } else {
            ctx.fillStyle = '#e0aaff';
            ctx.shadowBlur = 5;
            ctx.shadowColor = '#e0aaff';
        }
        
        ctx.fill();
        ctx.shadowBlur = 0; // Reset
    }
}

class Obstacle {
    constructor(x) {
        this.x = x;
        this.width = 60;
        this.gapHeight = 180;
        this.gapY = Math.random() * (state.height - this.gapHeight - 100) + 50;
        this.passed = false;
        
        // Items in this obstacle slice
        this.items = [];
        this.spawnItems();
    }

    spawnItems() {
        // Chance to spawn item in gap
        if (Math.random() > 0.3) {
            const type = Math.random() > 0.9 ? 'POWER' : 'DOT';
            this.items.push(new Collectible(
                this.x + this.width / 2,
                this.gapY + this.gapHeight / 2,
                type
            ));
        }
    }

    update() {
        this.x -= state.speed;
        this.items.forEach(item => item.update());
    }

    draw(ctx) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.strokeStyle = 'rgba(123, 44, 191, 0.5)';
        ctx.lineWidth = 2;

        // Top Pillar
        this.drawPillar(ctx, this.x, 0, this.width, this.gapY);
        
        // Bottom Pillar
        this.drawPillar(ctx, this.x, this.gapY + this.gapHeight, this.width, state.height - (this.gapY + this.gapHeight));

        // Draw items
        this.items.forEach(item => item.draw(ctx));
    }

    drawPillar(ctx, x, y, w, h) {
        ctx.fillRect(x, y, w, h);
        ctx.strokeRect(x, y, w, h);
        
        // Inner detail (Circuit/Tech look)
        ctx.beginPath();
        ctx.moveTo(x + w * 0.5, y);
        ctx.lineTo(x + w * 0.5, y + h);
        ctx.strokeStyle = 'rgba(123, 44, 191, 0.2)';
        ctx.stroke();
    }

    checkCollision(player) {
        // AABB Collision for pillars
        // Top
        if (player.x + player.radius > this.x && player.x - player.radius < this.x + this.width) {
            if (player.y - player.radius < this.gapY || player.y + player.radius > this.gapY + this.gapHeight) {
                return true;
            }
        }
        return false;
    }
}

class Enemy {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type; // 'STALKER', 'AMBUSHER'
        this.radius = 15;
        this.dead = false;
        
        if (type === 'STALKER') {
            this.color = '#ff0054';
            this.speed = 2;
        } else {
            this.color = '#ffbd00';
            this.speed = 4;
        }
    }

    update() {
        this.x -= state.speed; // Move with world
        
        // AI Logic
        if (this.type === 'STALKER') {
            // Move towards player Y
            if (this.y < player.y) this.y += this.speed;
            if (this.y > player.y) this.y -= this.speed;
        } else if (this.type === 'AMBUSHER') {
            // Charge when close
            if (Math.abs(this.x - player.x) < 400 && !this.charging) {
                this.charging = true;
            }
            if (this.charging) {
                this.x -= this.speed * 2; // Extra speed
            }
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI*2);
        ctx.fill();
        
        // Eyes
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(this.x - 5, this.y, 3, 0, Math.PI*2);
        ctx.arc(this.x + 5, this.y, 3, 0, Math.PI*2);
        ctx.fill();
    }
}

class Boss {
    constructor() {
        this.x = state.width + 100;
        this.y = state.height / 2;
        this.radius = 60;
        this.health = 100; // Big HP
        this.maxHealth = 100;
        this.state = 'ENTERING'; // ENTERING, FIGHTING, DYING
        this.timer = 0;
        this.color = '#ff0000';
        this.dead = false;
    }

    update() {
        if (this.state === 'ENTERING') {
            this.x -= 2;
            if (this.x < state.width - 150) {
                this.state = 'FIGHTING';
            }
        } else if (this.state === 'FIGHTING') {
            this.timer++;
            
            // Movement: Sine wave hover
            this.y = (state.height / 2) + Math.sin(this.timer * 0.05) * 150;

            // Attack 1: Fire tracking bullet every 60 frames
            if (this.timer % 60 === 0) {
                this.spawnBullet();
            }
            // Attack 2: Burst fire every 200 frames
            if (this.timer % 200 === 0) {
                for(let i=0; i<3; i++) {
                    setTimeout(() => this.spawnBullet(), i * 200);
                }
            }
        }
    }

    spawnBullet() {
        soundManager.playSound('SHOOT'); // Enemy shoot sound (reuse for now)
        // We can add a specialized EnemyProjectile class or reuse Projectile with flag
        // For simplicity, let's use a new list for enemy projectiles handled in LevelDirector
        levelDirector.enemyProjectiles.push({
            x: this.x - this.radius,
            y: this.y,
            vx: -8,
            vy: (player.y - this.y) * 0.02, // Aim at player
            radius: 8,
            update: function() {
                this.x += this.vx;
                this.y += this.vy;
            },
            draw: function(ctx) {
                ctx.fillStyle = '#ff0000';
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius, 0, Math.PI*2);
                ctx.fill();
            }
        });
    }

    takeDamage(amount) {
        this.health -= amount;
        soundManager.playSound('HIT'); // Need a distinct hit sound?
        if (this.health <= 0) {
            this.dead = true;
            this.state = 'DYING';
            // Explosion effects will be handled by director
        }
    }

    draw(ctx) {
        // Boss Body
        ctx.fillStyle = this.color;
        ctx.beginPath();
        // Spiky shape
        for (let i = 0; i < 8; i++) {
            const angle = (Math.PI * 2 / 8) * i + (this.timer * 0.02);
            const r = this.radius + Math.sin(this.timer * 0.1) * 10;
            const x = this.x + Math.cos(angle) * r;
            const y = this.y + Math.sin(angle) * r;
            if (i===0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();

        // Eye
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 20, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#ff0000';
        ctx.beginPath();
        ctx.arc(this.x, this.y, 5, 0, Math.PI*2);
        ctx.fill();

        // Health Bar
        const barW = 100;
        const barH = 10;
        const pct = this.health / this.maxHealth;
        ctx.fillStyle = '#330000';
        ctx.fillRect(this.x - barW/2, this.y - this.radius - 20, barW, barH);
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(this.x - barW/2, this.y - this.radius - 20, barW * pct, barH);
    }
}

class LevelDirector {
    constructor() {
        this.entities = []; // Obstacles and Enemies
        this.enemyProjectiles = []; // NEW: Bullets
        this.boss = null; // NEW: Active Boss
        this.level = 1;
        
        this.timer = 0;
        this.waveCount = 0;
    }

    reset() {
        this.entities = [];
        this.enemyProjectiles = [];
        this.boss = null;
        this.level = 1;
        this.timer = 0;
        this.waveCount = 0;
    }

    spawnWave() {
        this.waveCount++;
        const type = Math.random();
        
        // Difficulty scaling
        const difficulty = this.level * 0.1;

        if (type < 0.3 - difficulty) {
            // Spawn Obstacle
             this.entities.push(new Obstacle(state.width + 50));
        } else if (type < 0.6) {
            // Spawn Stalker Group
            this.entities.push(new Enemy(state.width + 50, Math.random() * state.height, 'STALKER'));
        } else {
            // Spawn Ambusher
            this.entities.push(new Enemy(state.width + 50, player.y, 'AMBUSHER'));
        }
    }

    update() {
        if (abilitySystem.timeScale === 0) return; // Paused
        
        // Artifact Hook: Chrono Crystal
        let timeMod = 1.0;
        if (saveManager.hasArtifact('CHRONO_CRYSTAL')) {
            const movespeed = Math.abs(player.velocity);
            timeMod = Math.max(0.1, Math.min(1.0, movespeed / 5));
        }
        
        // Update global speed
        state.speed = SPEED * abilitySystem.timeScale * timeMod;
        
        // 1. BOSS SPAWN CHECK
        if (!this.boss && state.score > 0 && state.score >= this.level * 500) {
            console.log("SPAWNING BOSS!");
            this.boss = new Boss();
            // Clear screen of other entities
            this.entities.forEach(ent => particles.emit(ent.x, ent.y, '#fff', 10));
            this.entities = []; 
        }

        // 2. BOSS UPDATE
        if (this.boss) {
            this.boss.update();
            
            // Boss Collision (Player Shots vs Boss)
            projectiles.forEach((proj, i) => {
                 if(!proj.markedForDeletion) {
                     const dx = proj.x - this.boss.x;
                     const dy = proj.y - this.boss.y;
                     if (Math.sqrt(dx*dx + dy*dy) < this.boss.radius + proj.radius) {
                         this.boss.takeDamage(5); // Damage
                         proj.markedForDeletion = true;
                         particles.emit(proj.x, proj.y, '#ff0000', 5);
                     }
                 }
            });

            // Player Collision vs Boss Body
            const dx = player.x - this.boss.x;
            const dy = player.y - this.boss.y;
            if (Math.sqrt(dx*dx + dy*dy) < this.boss.radius + player.radius) {
                player.takeDamage();
            }

            if (this.boss.dead) {
                // Boss Defeated
                soundManager.playSound('EVOLVE'); // Victory sound
                state.score += 1000;
                this.level++;
                this.boss = null;
                // Add Shop logic later here
            }
        
        } else {
            // 3. NORMAL WAVE UPDATE
            this.timer++;
            if (this.timer >= SPAWN_RATE - (this.level * 10)) { // Faster spawns per level
                this.spawnWave();
                this.timer = 0;
            }
        }

        // 4. ENTITY UPDATES (Common)
        // Projectile Collision (Player Shots vs Enemies)
        projectiles.forEach(proj => {
            this.entities.forEach(ent => {
                 if (ent instanceof Enemy && !ent.dead) {
                     const dx = proj.x - ent.x;
                     const dy = proj.y - ent.y;
                     const dist = Math.sqrt(dx*dx + dy*dy);
                     if (dist < proj.radius + ent.radius) {
                         ent.dead = true;
                         proj.markedForDeletion = true;
                         particles.emit(ent.x, ent.y, ent.color, 20);
                         state.score += 50; 
                         soundManager.playSound('HIT');
                     }
                 }
            });
        });

        // Entity Loop
        for (let i = this.entities.length - 1; i >= 0; i--) {
            const ent = this.entities[i];
            
            // Time Freeze Slowdown
            if (abilitySystem.timeScale < 1.0) ent.x += SPEED * 0.5; 
            
            ent.update();

            // Collision w/ Player
            let hit = false;
            
            // Artifact Hook: Plasma Shield Collision
            if (ent instanceof Enemy && !ent.dead && player.shields.length > 0) {
                 player.shields.forEach(s => {
                     const sx = player.x + Math.cos(s.angle) * 50;
                     const sy = player.y + Math.sin(s.angle) * 50;
                     const dx = sx - ent.x;
                     const dy = sy - ent.y;
                     if (Math.sqrt(dx*dx + dy*dy) < 20 + ent.radius) {
                         ent.dead = true;
                         particles.emit(ent.x, ent.y, '#00ffff', 20);
                         soundManager.playSound('HIT');
                         state.score += 25;
                     }
                 });
            }
            
            if (ent instanceof Obstacle) {
                 if (ent.checkCollision(player)) hit = true;
                 
                 ent.items.forEach(item => {
                    if (!item.collected) {
                        const dx = player.x - item.x;
                        const dy = player.y - item.y;
                        const dist = Math.sqrt(dx*dx + dy*dy);
                        if (dist < player.radius + item.radius) {
                            item.collected = true;
                            state.score += (item.type === 'POWER' ? 50 : 10);
                            state.evolutionPoints += (item.type === 'POWER' ? 5 : 1);
                            ui.score.innerText = state.score;
                            soundManager.playSound('COLLECT');
                            updateEvoBar();
                        }
                    }
                 });
            } else { // Enemy
                const dx = player.x - ent.x;
                const dy = player.y - ent.y;
                const dist = Math.sqrt(dx*dx + dy*dy);
                if (dist < player.radius + ent.radius) hit = true;
            }

            if (hit && !ent.dead) {
                player.takeDamage();
                if (ent instanceof Enemy) {
                    ent.dead = true; 
                    soundManager.playSound('HIT');
                }
            }

            if (ent.x < -100 || ent.dead) {
                this.entities.splice(i, 1);
            }
        }

        // 5. ENEMY PROJECTILES (Boss Bullets)
        for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
            const proj = this.enemyProjectiles[i];
            proj.update();
            
            // Hit Player
            const dx = player.x - proj.x;
            const dy = player.y - proj.y;
            if (Math.sqrt(dx*dx + dy*dy) < player.radius + proj.radius) {
                player.takeDamage();
                this.enemyProjectiles.splice(i, 1);
                continue;
            }
            
            if (proj.x < 0 || proj.x > state.width + 200) {
                 this.enemyProjectiles.splice(i, 1);
            }
        }
    }

    draw(ctx) {
        this.entities.forEach(ent => ent.draw(ctx));
        if (this.boss) this.boss.draw(ctx);
        this.enemyProjectiles.forEach(p => p.draw(ctx));
    }
}
const levelDirector = new LevelDirector();
// Replaces ObstacleManager
// const obstacleManager = new ObstacleManager();

// Update Evo Bar UI
function updateEvoBar() {
    const maxEvo = 100; // threshold
    const pct = Math.min((state.evolutionPoints / maxEvo) * 100, 100);
    ui.evoFill.style.width = `${pct}%`;
    
    if (state.evolutionPoints >= 100) {
        if (player.form !== 'WRAITH') {
            player.evolve();
        }
    }
}

function startGame() {
    try {
        console.log("Entering startGame...");
        state.screen = 'PLAYING';
        state.score = 0;
        state.evolutionPoints = 0;
        state.speed = SPEED; // Initialize dynamic speed
        
        player.reset();
        levelDirector.reset(); 
        abilitySystem.reset();
        
        updateEvoBar(); 
        
        console.log("Hiding Start Screen...");
        ui.start.classList.add('hidden');
        ui.start.classList.remove('active');
        
        ui.gameOver.classList.add('hidden');
        ui.gameOver.classList.remove('active');
        
        ui.hud.classList.remove('hidden');
        console.log("Game Started Successfully");
    } catch (e) {
        console.error(e);
        alert("Error in startGame: " + e.message);
    }
}

function gameOver() {
    state.screen = 'GAMEOVER';
    ui.finalScore.innerText = state.score;
    // High score logic could go here
    
    // Small delay before showing screen so you see the impact
    setTimeout(() => {
        // Save Currency
        saveManager.data.totalEssence += state.score * 10; // 10x Multiplier
        saveManager.save();
        
        ui.gameOver.classList.remove('hidden');
        ui.gameOver.classList.add('active');
        ui.hud.classList.add('hidden');
        
        ui.finalScore.innerText = state.score + " (Total: " + saveManager.data.totalEssence + ")";
    }, 500);
}

ui.startBtn.addEventListener('click', (e) => {
    console.log("Start Button Clicked");
    e.stopPropagation(); 
    soundManager.init(); // Init Audio Context
    soundManager.playSound('COLLECT'); // Test sound
    startGame();
});

// Volume Control
const volBtn = document.getElementById('volume-btn');
volBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    soundManager.isMuted = !soundManager.isMuted;
    volBtn.innerText = soundManager.isMuted ? '🔇' : '🔊';
    if(soundManager.isMuted) {
        soundManager.masterGain.gain.value = 0;
    } else {
        soundManager.masterGain.gain.value = 0.3;
        soundManager.init();
    }
});

// Init Log
console.log("Game JS Loaded Successfully");
ui.restartBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    startGame();
});

// Game Loop
let lastTime = 0;
function loop(timestamp) {
    try {
        const deltaTime = timestamp - lastTime;
        lastTime = timestamp;

        if (!ctx) return;

        ctx.clearRect(0, 0, state.width, state.height);
        
        // Background
        if(background) {
            background.update();
            background.draw(ctx);
        }
        
        // Particles
        if(particles) {
            particles.update();
            particles.draw(ctx);
        }

        if (state.screen === 'PLAYING') {
            abilitySystem.update(); 
            
            projectiles.forEach((p, i) => { 
                p.update();
                p.draw(ctx);
                if (p.markedForDeletion) projectiles.splice(i, 1);
            });

            player.update();
            levelDirector.update(); // Replaces obstacleManager
            
            levelDirector.draw(ctx);
            player.draw(ctx);
            
        } else if (state.screen === 'GAMEOVER') {
             levelDirector.draw(ctx);
             player.draw(ctx); 
        }

        requestAnimationFrame(loop);
    } catch (e) {
        console.error(e);
        if (!window.hasAlertedError) {
            alert("Error in Game Loop: " + e.message);
            window.hasAlertedError = true;
        }
    }
}
requestAnimationFrame(loop);
