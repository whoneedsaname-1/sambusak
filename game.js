class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.width = this.canvas.width = window.innerWidth;
        this.height = this.canvas.height = window.innerHeight;

        this.state = 'MENU'; // MENU, PLAYING, PAUSED, GAMEOVER
        this.wave = 1;
        this.playerCount = 1;

        this.lastTime = 0;
        this.deltaTime = 0;

        // Input
        this.keys = {};
        this.mouse = { x: 0, y: 0, down: false };
        this.autofire = false;

        // Entities
        this.players = [];
        this.bullets = [];
        this.enemyBullets = [];
        this.enemies = [];
        this.particles = [];
        this.powerups = [];
        this.boss = null;
        this.waveClearedTimer = 0;

        // UI Elements
        this.ui = {
            menu: document.getElementById('main-menu'),
            hud: document.getElementById('hud'),
            pause: document.getElementById('pause-menu'),
            gameOver: document.getElementById('game-over-screen'),
            gameOverTitle: document.getElementById('game-over-title'),
            scoreP1: document.getElementById('score-p1'),
            scoreP2: document.getElementById('score-p2'),
            livesP1: document.getElementById('lives-p1'),
            livesP2: document.getElementById('lives-p2'),
            p2StatsContainer: document.getElementById('p2-stats-container'),
            wave: document.getElementById('wave'),
            finalScore: document.getElementById('final-score'),
            finalWave: document.getElementById('final-wave'),
            autofireToggle: document.getElementById('autofire-toggle'),
            scoreP3: document.getElementById('score-p3'),
            livesP3: document.getElementById('lives-p3'),
            p3StatsContainer: document.getElementById('p3-stats-container'),
            victory: document.getElementById('victory-screen'),
            victoryScore: document.getElementById('victory-score')
        };

        this.initListeners();
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    initListeners() {
        window.addEventListener('resize', () => {
            this.width = this.canvas.width = window.innerWidth;
            this.height = this.canvas.height = window.innerHeight;
        });

        window.addEventListener('keydown', e => {
            this.keys[e.code] = true;
            if (e.code === 'Escape') this.togglePause();
            // P1 Shoot
            if (e.code === 'Space' && this.state === 'PLAYING' && !this.autofire && this.players[0]) this.players[0].shoot();
            // P2 Shoot
            if (e.code === 'Enter' && this.state === 'PLAYING' && !this.autofire && this.players[1]) this.players[1].shoot();
            // P3 Shoot
            if (e.code === 'KeyU' && this.state === 'PLAYING' && !this.autofire && this.players[2]) this.players[2].shoot();
        });

        window.addEventListener('keyup', e => this.keys[e.code] = false);

        document.getElementById('start-1p-btn').addEventListener('click', () => this.start(1));
        document.getElementById('start-2p-btn').addEventListener('click', () => this.start(2));
        document.getElementById('start-3p-btn').addEventListener('click', () => this.start(3));
        document.getElementById('resume-btn').addEventListener('click', () => this.togglePause());
        document.getElementById('restart-btn').addEventListener('click', () => this.start(this.playerCount));
        document.getElementById('victory-restart-btn').addEventListener('click', () => this.start(this.playerCount));

        this.ui.autofireToggle.addEventListener('change', (e) => {
            this.autofire = e.target.checked;
        });

        window.addEventListener('mousemove', e => {
            const rect = this.canvas.getBoundingClientRect();
            this.mouse.x = e.clientX - rect.left;
            this.mouse.y = e.clientY - rect.top;
        });

        window.addEventListener('mousedown', () => {
            this.mouse.down = true;
            if (this.state === 'PLAYING' && !this.autofire && this.players[2] && this.players[2].controls === 'MOUSE') {
                this.players[2].shoot();
            }
        });

        window.addEventListener('mouseup', () => this.mouse.down = false);
    }

    start(playerCount) {
        this.playerCount = playerCount;
        this.state = 'PLAYING';
        this.wave = 1;
        this.bullets = [];
        this.enemyBullets = [];
        this.enemies = [];
        this.particles = [];
        this.powerups = [];
        this.boss = null;

        this.players = [];
        // Player 1 (WASD)
        this.players.push(new Player(this, 1, {
            up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', shoot: 'Space'
        }, '#00ffff'));

        if (playerCount >= 2) {
            // Player 2 (Arrows)
            this.players.push(new Player(this, 2, {
                up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', shoot: 'Enter'
            }, '#ff00ff'));
            this.ui.p2StatsContainer.classList.remove('hidden');
        } else {
            this.ui.p2StatsContainer.classList.add('hidden');
        }

        if (playerCount === 3) {
            // Player 3 (Mouse)
            this.players.push(new Player(this, 3, 'MOUSE', '#00ff00'));
            this.ui.p3StatsContainer.classList.remove('hidden');
        } else {
            this.ui.p3StatsContainer.classList.add('hidden');
        }

        this.spawnWave();

        this.updateUI();
        this.ui.menu.classList.add('hidden');
        this.ui.gameOver.classList.add('hidden');
        this.ui.victory.classList.add('hidden');
        this.ui.pause.classList.add('hidden');
        this.ui.hud.classList.remove('hidden');

        this.ui.hud.classList.remove('hidden');

    }

    togglePause() {
        if (this.state === 'PLAYING') {
            this.state = 'PAUSED';
            this.ui.pause.classList.remove('hidden');
        } else if (this.state === 'PAUSED') {
            this.state = 'PLAYING';
            this.ui.pause.classList.add('hidden');
        }
    }

    spawnWave() {
        if (this.wave % 10 === 0) {
            // Boss Wave
            this.boss = new Boss(this, this.wave);
        } else {
            // Normal Wave - Formations
            // Fix: Ensure we don't accidentally skip boss logic if we were to modify this block
            const formationType = Math.floor(Math.random() * 5); // 0: Grid, 1: Circle, 2: V-Shape, 3: Spiral, 4: Swoop

            if (formationType === 0) {
                // Grid (Classic)
                const rows = 3 + Math.floor(this.wave / 3);
                const cols = 5 + Math.floor(this.wave / 2);
                const spacingX = 80;
                const spacingY = 60;
                const totalWidth = (cols - 1) * spacingX;
                const startX = (this.width - totalWidth) / 2;

                for (let r = 0; r < rows; r++) {
                    for (let c = 0; c < cols; c++) {
                        const x = startX + c * spacingX;
                        const y = r * spacingY - 300;
                        this.spawnEnemy(x, y, x, 100 + r * spacingY);
                    }
                }
            } else if (formationType === 1) {
                // Circle
                const count = 10 + this.wave * 2;
                const radius = 200;
                const centerX = this.width / 2;
                const centerY = 250;
                for (let i = 0; i < count; i++) {
                    const angle = (i / count) * Math.PI * 2;
                    const tx = centerX + Math.cos(angle) * radius;
                    const ty = centerY + Math.sin(angle) * radius;
                    this.spawnEnemy(centerX, -100, tx, ty);
                }
            } else if (formationType === 2) {
                // V-Shape
                const count = 7 + Math.floor(this.wave / 2);
                const centerX = this.width / 2;
                const spacing = 60;
                for (let i = 0; i < count; i++) {
                    // Left wing
                    this.spawnEnemy(centerX - i * spacing, -100 - i * 50, centerX - i * spacing, 100 + i * 50);
                    if (i > 0) {
                        // Right wing
                        this.spawnEnemy(centerX + i * spacing, -100 - i * 50, centerX + i * spacing, 100 + i * 50);
                    }
                }
            } else if (formationType === 3) {
                // Spiral
                const count = 20;
                const centerX = this.width / 2;
                const centerY = 200;
                for (let i = 0; i < count; i++) {
                    const angle = i * 0.5;
                    const radius = i * 15;
                    const tx = centerX + Math.cos(angle) * radius;
                    const ty = centerY + Math.sin(angle) * radius;
                    this.spawnEnemy(centerX, -100, tx, ty);
                }
            } else {
                // Swoop (Double Helix)
                const count = 15;
                const startY = -100;
                for (let i = 0; i < count; i++) {
                    const x1 = this.width * 0.3; // Closer to center
                    const x2 = this.width * 0.7; // Closer to center
                    const y = 100 + i * 50;
                    this.spawnEnemy(0, startY - i * 50, x1 + Math.sin(i) * 50, y);
                    this.spawnEnemy(this.width, startY - i * 50, x2 - Math.sin(i) * 50, y);
                }
            }
        }
    }

    spawnEnemy(x, y, tx, ty) {
        // Determine Type
        let type = 'NORMAL';
        const rand = Math.random();
        if (this.wave > 2 && rand < 0.2) type = 'SPEEDSTER';
        if (this.wave > 4 && rand < 0.1) type = 'TANK';
        if (this.wave > 6 && rand < 0.15) type = 'SHOOTER';
        if (this.wave > 8 && rand < 0.05) type = 'ARMORED';
        if (this.wave > 5 && rand < 0.05) type = 'KAMIKAZE';

        // Clamp X to screen
        const padding = 50;
        x = Math.max(padding, Math.min(this.width - padding, x));
        tx = Math.max(padding, Math.min(this.width - padding, tx));

        this.enemies.push(new Chicken(this, x, y, tx, ty, type));
    }

    update(dt) {
        if (this.state !== 'PLAYING') return;

        // Players
        this.players.forEach(p => {
            p.update(dt);
            if (!p.dead) {
                if (this.autofire) p.shoot();
                else if (p.controls === 'MOUSE' && this.mouse.down) p.shoot();
            }
        });

        // Check Game Over
        if (this.players.every(p => p.dead && p.lives <= 0)) {
            this.gameOver();
        }

        // Bullets
        this.bullets.forEach((b, i) => {
            b.update(dt);
            if (b.markedForDeletion) this.bullets.splice(i, 1);
        });

        // Boss
        if (this.boss) {
            this.boss.update(dt);
            if (this.boss.markedForDeletion) {
                this.boss = null;
                this.waveClearedTimer = 3000; // Show text for 3 seconds
                this.updateUI();
            }
        }

        if (this.waveClearedTimer > 0) {
            this.waveClearedTimer -= dt;
            if (this.waveClearedTimer <= 0) {
                this.wave++;
                this.spawnWave();
                this.updateUI();
            }
        }

        // Enemies
        this.enemies.forEach((e, i) => {
            e.update(dt);
            if (e.markedForDeletion) this.enemies.splice(i, 1);
        });

        if (!this.boss && this.enemies.length === 0 && this.waveClearedTimer <= 0) {
            this.waveClearedTimer = 2000;
        }

        // Enemy Bullets (Eggs)
        this.enemyBullets.forEach((b, i) => {
            b.update(dt);
            if (b.markedForDeletion) this.enemyBullets.splice(i, 1);

            // Check collision with players
            this.players.forEach(p => {
                if (!p.dead && this.checkCollision(b, p)) {
                    b.markedForDeletion = true;
                    p.takeDamage();
                }
            });
        });

        // Powerups
        this.powerups.forEach((p, i) => {
            p.update(dt);
            if (p.markedForDeletion) this.powerups.splice(i, 1);

            this.players.forEach(player => {
                if (!player.dead && this.checkCollision(p, player)) {
                    p.markedForDeletion = true;
                    this.handlePowerUp(player, p.type);
                    this.updateUI();
                }
            });
        });

        // Collision Detection: Player Bullets vs Enemies/Boss
        this.bullets.forEach(bullet => {
            // Vs Boss
            if (this.boss && this.checkCollision(bullet, this.boss)) {
                const dmg = bullet.type === 'SAMBUSAK' ? 50 : (bullet.type === 'PLAYER_LASER' ? 2 : (bullet.type === 'MISSILE' ? 5 : 1));
                this.boss.takeDamage(dmg);
                if (bullet.type !== 'SAMBUSAK' && bullet.type !== 'PLAYER_LASER') bullet.markedForDeletion = true; // Sambusak and Laser pierce

                this.createExplosion(bullet.x, bullet.y, 'small');
                if (this.boss.markedForDeletion) {
                    bullet.owner.score += 5000 + this.wave * 1000;
                    this.updateUI();
                    this.createExplosion(this.boss.x + this.boss.width / 2, this.boss.y + this.boss.height / 2, 'huge');

                    if (this.wave === 50) {
                        this.gameWon();
                    }
                }
            }

            // Vs Chickens
            this.enemies.forEach(enemy => {
                if (this.checkCollision(bullet, enemy)) {
                    const dmg = bullet.type === 'SAMBUSAK' ? 50 : (bullet.type === 'PLAYER_LASER' ? 2 : (bullet.type === 'MISSILE' ? 5 : 1));
                    enemy.takeDamage(dmg);
                    if (bullet.type !== 'SAMBUSAK' && bullet.type !== 'PLAYER_LASER') bullet.markedForDeletion = true;

                    if (enemy.markedForDeletion) {
                        bullet.owner.score += enemy.scoreValue;
                        this.updateUI();
                        this.createExplosion(enemy.x, enemy.y, 'medium');
                    }
                }
            });

            // Sambusak clears enemy bullets
            if (bullet.type === 'SAMBUSAK') {
                this.enemyBullets.forEach(eb => {
                    if (this.checkCollision(bullet, eb)) {
                        eb.markedForDeletion = true;
                        this.createExplosion(eb.x, eb.y, 'small');
                    }
                });
            }
        });

        // Collision: Player vs Chicken/Boss
        this.players.forEach(p => {
            if (p.dead) return;

            if (this.boss && this.checkCollision(this.boss, p)) {
                p.takeDamage();
            }

            this.enemies.forEach(enemy => {
                if (this.checkCollision(enemy, p)) {
                    enemy.markedForDeletion = true;
                    this.createExplosion(enemy.x, enemy.y, 'medium');
                    p.takeDamage();
                }
            });
        });

        // Particles
        this.particles.forEach((p, i) => {
            p.update(dt);
            if (p.markedForDeletion) this.particles.splice(i, 1);
        });
    }

    handlePowerUp(player, type) {
        if (type === 'SPREAD') {
            player.weaponLevel = Math.min(player.weaponLevel + 1, 5);
            player.score += 100;
        } else if (type === 'FOOD_BURGER') {
            player.score += 500;
        } else if (type === 'FOOD_FRIES') {
            player.score += 250;
        } else if (type === 'SHIELD') {
            player.activateShield();
        } else if (type === 'HEART') {
            // Revive teammate if dead, else +1 life
            const teammate = this.players.find(p => p !== player && p.dead); // Prioritize dead teammates
            if (teammate) {
                teammate.revive();
            } else {
                player.lives++;
            }
        } else if (type === 'MISSILE') {
            player.missileLevel = Math.min(player.missileLevel + 1, 3);
            player.score += 200;
        } else if (type === 'SAMBUSAK') {
            player.hasSambusak = true;
            player.score += 1000;
        } else if (type === 'COPILOT') {
            player.coPilot = true;
            player.score += 500;
        } else if (type === 'LASER') {
            player.laserTimer = 5000; // 5 Seconds
            player.score += 300;
        } else if (type === 'SAMBUSAK_CANNON') {
            player.sambusakCannonTimer = 5000; // 5 Seconds Rapid Fire
            player.score += 500;
        }
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);

        // Draw Stars
        this.ctx.fillStyle = 'white';
        for (let i = 0; i < 50; i++) {
            this.ctx.fillRect((Math.random() * this.width + Date.now() * 0.05) % this.width, Math.random() * this.height, 1, 1);
        }

        if (this.state === 'PLAYING' || this.state === 'PAUSED') {
            this.players.forEach(p => p.draw(this.ctx));
            this.bullets.forEach(b => b.draw(this.ctx));
            this.enemyBullets.forEach(b => b.draw(this.ctx));
            this.powerups.forEach(p => p.draw(this.ctx));
            this.enemies.forEach(e => e.draw(this.ctx));
            if (this.boss) this.boss.draw(this.ctx);
            this.particles.forEach(p => p.draw(this.ctx));

            if (this.waveClearedTimer > 0) {
                this.ctx.save();
                this.ctx.font = '900 60px Orbitron';
                this.ctx.fillStyle = '#00ff00';
                this.ctx.textAlign = 'center';
                this.ctx.shadowBlur = 20;
                this.ctx.shadowColor = '#00ff00';
                this.ctx.fillText('WAVE CLEARED', this.width / 2, this.height / 2);
                this.ctx.restore();
            }
        }
    }

    loop(timestamp) {
        this.deltaTime = timestamp - this.lastTime;
        this.lastTime = timestamp;

        this.update(this.deltaTime);
        this.draw();

        requestAnimationFrame(this.loop);
    }

    checkCollision(rect1, rect2) {
        return (rect1.x < rect2.x + rect2.width &&
            rect1.x + rect1.width > rect2.x &&
            rect1.y < rect2.y + rect2.height &&
            rect1.height + rect1.y > rect2.y);
    }

    updateUI() {
        if (this.players[0]) {
            this.ui.scoreP1.innerText = this.players[0].score;
            this.ui.livesP1.innerText = "❤️".repeat(Math.max(0, this.players[0].lives));
        }
        if (this.players[1]) {
            this.ui.scoreP2.innerText = this.players[1].score;
            this.ui.livesP2.innerText = "❤️".repeat(Math.max(0, this.players[1].lives));
        }
        if (this.players[2]) {
            this.ui.scoreP3.innerText = this.players[2].score;
            this.ui.livesP3.innerText = "❤️".repeat(Math.max(0, this.players[2].lives));
        }
        this.ui.wave.innerText = this.wave;
    }

    createExplosion(x, y, size) {
        const count = size === 'huge' ? 100 : (size === 'medium' ? 20 : 5);
        for (let i = 0; i < count; i++) {
            this.particles.push(new Particle(this, x, y, size));
        }
    }

    gameOver() {
        this.state = 'GAMEOVER';
        const totalScore = this.players.reduce((acc, p) => acc + p.score, 0);
        this.ui.finalScore.innerText = totalScore;
        this.ui.finalWave.innerText = this.wave;
        this.ui.gameOver.classList.remove('hidden');
        this.ui.hud.classList.add('hidden');
    }

    gameWon() {
        this.state = 'GAMEOVER';
        const totalScore = this.players.reduce((acc, p) => acc + p.score, 0);
        this.ui.victoryScore.innerText = totalScore;
        this.ui.victory.classList.remove('hidden');
        this.ui.hud.classList.add('hidden');
    }
}

class Player {
    constructor(game, id, controls, color) {
        this.game = game;
        this.id = id;
        this.controls = controls;
        this.color = color;
        this.width = 60;
        this.height = 60;
        this.x = game.width / (game.playerCount + 1) * id - this.width / 2;
        this.y = game.height - 100;
        this.speed = 0.6;
        this.lastShot = 0;
        this.shootDelay = 250;
        this.weaponLevel = 1;
        this.lives = 3;
        this.score = 0;
        this.dead = false;
        this.invulnerable = 0;
        this.shield = false;
        this.missileLevel = 0;
        this.hasSambusak = false;
        this.coPilot = false;
        this.laserTimer = 0;
        this.sambusakCannonTimer = 0;
    }

    activateShield() {
        this.shield = true;
        this.invulnerable = 5000; // 5 seconds shield
    }

    revive() {
        this.dead = false;
        this.lives = 1;
        this.invulnerable = 3000;
        this.x = this.game.width / 2;
        this.y = this.game.height - 100;
        this.weaponLevel = 1;
        this.missileLevel = 0;
        this.hasSambusak = false;
        this.coPilot = false;
        this.laserTimer = 0;
        this.sambusakCannonTimer = 0;
    }

    takeDamage() {
        if (this.invulnerable > 0) return;

        if (this.shield) {
            this.shield = false;
            this.invulnerable = 1000;
            return;
        }

        this.lives--;
        this.weaponLevel = Math.max(1, this.weaponLevel - 1);
        this.invulnerable = 2000;
        this.game.createExplosion(this.x + this.width / 2, this.y + this.height / 2, 'medium');
        this.game.updateUI();

        if (this.lives <= 0) {
            this.dead = true;
            // Move off screen
            this.x = -1000;
        }
    }

    update(dt) {
        if (this.dead) return;
        if (this.invulnerable > 0) this.invulnerable -= dt;
        if (this.shield && this.invulnerable <= 0) this.shield = false; // Shield expires with invuln
        if (this.laserTimer > 0) this.laserTimer -= dt;
        if (this.sambusakCannonTimer > 0) this.sambusakCannonTimer -= dt;

        if (this.controls === 'MOUSE') {
            // Mouse Movement
            // Lerp towards mouse position
            this.x += (this.game.mouse.x - this.width / 2 - this.x) * 0.1;
            this.y += (this.game.mouse.y - this.height / 2 - this.y) * 0.1;
        } else {
            // Keyboard Movement
            if (this.game.keys[this.controls.left]) this.x -= this.speed * dt;
            if (this.game.keys[this.controls.right]) this.x += this.speed * dt;
            if (this.game.keys[this.controls.up]) this.y -= this.speed * dt;
            if (this.game.keys[this.controls.down]) this.y += this.speed * dt;
        }

        // Boundaries
        if (this.x < 0) this.x = 0;
        if (this.x > this.game.width - this.width) this.x = this.game.width - this.width;
        if (this.y < 0) this.y = 0;
        if (this.y > this.game.height - this.height) this.y = this.game.height - this.height;
    }

    draw(ctx) {
        if (this.dead) return;
        if (this.invulnerable > 0 && Math.floor(Date.now() / 100) % 2 === 0) return;

        ctx.save();
        ctx.fillStyle = this.color;
        // Ship
        ctx.beginPath();
        ctx.moveTo(this.x + this.width / 2, this.y);
        ctx.lineTo(this.x + this.width, this.y + this.height);
        ctx.lineTo(this.x + this.width / 2, this.y + this.height - 15);
        ctx.lineTo(this.x, this.y + this.height);
        ctx.closePath();
        ctx.fill();

        // Shield Effect
        if (this.shield) {
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(this.x + this.width / 2, this.y + this.height / 2, 40, 0, Math.PI * 2);
            ctx.stroke();
        }

        // ID
        ctx.fillStyle = 'white';
        ctx.font = '12px Arial';
        ctx.fillText(`P${this.id}`, this.x + 25, this.y + 40);

        // Co-pilot
        if (this.coPilot) {
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.moveTo(this.x - 20, this.y + 20);
            ctx.lineTo(this.x - 10, this.y + 40);
            ctx.lineTo(this.x - 30, this.y + 40);
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(this.x + this.width + 20, this.y + 20);
            ctx.lineTo(this.x + this.width + 30, this.y + 40);
            ctx.lineTo(this.x + this.width + 10, this.y + 40);
            ctx.fill();
        }

        ctx.restore();
    }

    shoot() {
        if (this.dead) return;
        const now = Date.now();
        let delay = this.shootDelay;
        if (this.laserTimer > 0) delay = 100;
        if (this.sambusakCannonTimer > 0) delay = 80; // Very fast

        if (now - this.lastShot > delay) {
            const cx = this.x + this.width / 2;

            if (this.sambusakCannonTimer > 0) {
                this.game.bullets.push(new Bullet(this.game, cx - 10, this.y, this, -0.1, 'MINI_SAMBUSAK'));
                this.game.bullets.push(new Bullet(this.game, cx + 10, this.y, this, 0.1, 'MINI_SAMBUSAK'));
            } else if (this.laserTimer > 0) {
                this.game.bullets.push(new Bullet(this.game, cx, this.y, this, 0, 'PLAYER_LASER'));
            } else {
                // Weapon Levels 1-5
                if (this.weaponLevel === 1) {
                    this.game.bullets.push(new Bullet(this.game, cx, this.y, this));
                } else if (this.weaponLevel === 2) {
                    this.game.bullets.push(new Bullet(this.game, cx - 10, this.y, this));
                    this.game.bullets.push(new Bullet(this.game, cx + 10, this.y, this));
                } else if (this.weaponLevel === 3) {
                    this.game.bullets.push(new Bullet(this.game, cx, this.y - 10, this));
                    this.game.bullets.push(new Bullet(this.game, cx - 15, this.y, this));
                    this.game.bullets.push(new Bullet(this.game, cx + 15, this.y, this));
                } else if (this.weaponLevel === 4) {
                    this.game.bullets.push(new Bullet(this.game, cx - 10, this.y - 10, this));
                    this.game.bullets.push(new Bullet(this.game, cx + 10, this.y - 10, this));
                    this.game.bullets.push(new Bullet(this.game, cx - 25, this.y + 5, this, -0.2)); // Angled
                    this.game.bullets.push(new Bullet(this.game, cx + 25, this.y + 5, this, 0.2));
                } else { // Level 5 MAX
                    this.game.bullets.push(new Bullet(this.game, cx, this.y - 15, this));
                    this.game.bullets.push(new Bullet(this.game, cx - 15, this.y - 5, this));
                    this.game.bullets.push(new Bullet(this.game, cx + 15, this.y - 5, this));
                    this.game.bullets.push(new Bullet(this.game, cx - 30, this.y + 10, this, -0.3));
                    this.game.bullets.push(new Bullet(this.game, cx + 30, this.y + 10, this, 0.3));
                }
            } // Close else
            this.lastShot = now;

            // Missiles
            if (this.missileLevel > 0 && now % (this.shootDelay * 2) < 50) { // Fire missiles slower
                this.game.bullets.push(new Bullet(this.game, cx - 30, this.y + 10, this, -0.5, 'MISSILE'));
                this.game.bullets.push(new Bullet(this.game, cx + 30, this.y + 10, this, 0.5, 'MISSILE'));
            }

            // Sambusak Special
            if (this.hasSambusak) {
                this.game.bullets.push(new Bullet(this.game, cx, this.y - 50, this, 0, 'SAMBUSAK'));
                this.hasSambusak = false; // One time use
                this.game.updateUI();
            }

            // Co-pilot Shoot
            if (this.coPilot) {
                this.game.bullets.push(new Bullet(this.game, this.x - 20, this.y + 20, this));
                this.game.bullets.push(new Bullet(this.game, this.x + this.width + 20, this.y + 20, this));
            }
        }
    }
}



class Bullet {
    constructor(game, x, y, owner, angle = 0, type = 'NORMAL') {
        this.game = game;
        this.x = x;
        this.y = y;
        this.owner = owner;
        this.angle = angle;
        this.type = type;
        this.width = 10;
        this.height = 20;
        this.speed = 10;
        this.markedForDeletion = false;
        this.life = 100; // For lasers

        if (type === 'MISSILE') {
            this.width = 15;
            this.height = 30;
            this.speed = 4;
            this.vx = Math.sin(angle) * this.speed;
            this.vy = -this.speed; // Initially up
        } else if (type === 'SAMBUSAK') {
            this.width = 40;
            this.height = 40;
            this.speed = 8;
        } else if (type === 'MINI_SAMBUSAK') {
            this.width = 20;
            this.height = 20;
            this.speed = 12;
            this.vx = Math.sin(angle) * this.speed;
            this.vy = -Math.cos(angle) * this.speed;
        } else if (type === 'PLAYER_LASER') {
            this.width = 10;
            this.height = 600; // Beam
            this.speed = 0;
            this.life = 10; // Short burst
        } else if (type === 'LASER_BEAM') {
            // Boss Laser
            this.width = 40;
            this.height = this.game.height;
            this.speed = 0;
            this.life = 100;
        } else {
            // Normal
            this.vx = Math.sin(angle) * this.speed;
            this.vy = -Math.cos(angle) * this.speed;
        }
    }

    update(dt) {
        if (this.type === 'PLAYER_LASER' || this.type === 'LASER_BEAM') {
            this.life--;
            if (this.life <= 0) this.markedForDeletion = true;
            // Stick to owner
            if (this.type === 'PLAYER_LASER') {
                this.x = this.owner.x + this.owner.width / 2 - this.width / 2;
                this.y = this.owner.y - this.height;
            }
            return;
        }

        if (this.type === 'MISSILE') {
            // Homing Logic
            let target = null;
            let minDist = Infinity;
            this.game.enemies.forEach(e => {
                const dist = Math.hypot(e.x - this.x, e.y - this.y);
                if (dist < minDist) {
                    minDist = dist;
                    target = e;
                }
            });
            if (this.game.boss) {
                const dist = Math.hypot(this.game.boss.x - this.x, this.game.boss.y - this.y);
                if (dist < minDist) {
                    minDist = dist;
                    target = this.game.boss;
                }
            }

            if (target) {
                const dx = target.x + target.width / 2 - this.x;
                const dy = target.y + target.height / 2 - this.y;
                const angle = Math.atan2(dy, dx);
                this.vx += Math.cos(angle) * 0.5;
                this.vy += Math.sin(angle) * 0.5;
                // Cap speed
                const speed = Math.hypot(this.vx, this.vy);
                if (speed > 8) {
                    this.vx = (this.vx / speed) * 8;
                    this.vy = (this.vy / speed) * 8;
                }
            }
        }

        if (this.type === 'MINI_SAMBUSAK' || this.type === 'MISSILE') {
            this.x += this.vx;
            this.y += this.vy;
        } else if (this.type === 'SAMBUSAK') {
            this.y -= this.speed;
            this.angle += 0.2; // Spin
        } else {
            this.x += this.vx;
            this.y += this.vy;
        }

        if (this.y < -50 || this.y > this.game.height + 50 || this.x < -50 || this.x > this.game.width + 50) {
            this.markedForDeletion = true;
        }
    }

    draw(ctx) {
        ctx.save();
        if (this.type === 'SAMBUSAK') {
            ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
            ctx.rotate(this.angle);
            ctx.font = '30px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🥟', 0, 0);
        } else if (this.type === 'MINI_SAMBUSAK') {
            ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
            ctx.rotate(this.angle); // Maybe spin?
            ctx.font = '20px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🥟', 0, 0);
        } else if (this.type === 'MISSILE') {
            ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
            const angle = Math.atan2(this.vy, this.vx) + Math.PI / 2;
            ctx.rotate(angle);
            ctx.fillStyle = 'orange';
            ctx.fillRect(-5, -15, 10, 30);
            ctx.fillStyle = 'red';
            ctx.beginPath();
            ctx.moveTo(-5, -15);
            ctx.lineTo(5, -15);
            ctx.lineTo(0, -25);
            ctx.fill();
        } else if (this.type === 'PLAYER_LASER') {
            ctx.fillStyle = '#00ffff';
            ctx.globalAlpha = 0.8;
            ctx.fillRect(this.x, this.y, this.width, this.height);
            ctx.globalAlpha = 1;
        } else if (this.type === 'LASER_BEAM') {
            ctx.fillStyle = '#ff0000';
            ctx.globalAlpha = 0.8;
            ctx.fillRect(this.x, this.y, this.width, this.height);
            ctx.globalAlpha = 1;
        } else {
            ctx.fillStyle = 'yellow';
            ctx.fillRect(this.x, this.y, this.width, this.height);
        }
        ctx.restore();
    }
}

class Chicken {
    constructor(game, x, y, targetX, targetY, type = 'NORMAL') {
        this.game = game;
        this.x = x;
        this.y = y;
        this.targetX = targetX;
        this.targetY = targetY;
        this.type = type;
        this.width = 50;
        this.height = 50;
        this.markedForDeletion = false;

        // Stats based on Type
        if (type === 'TANK') {
            this.hp = 5;
            this.scoreValue = 300;
            this.color = '#ff4444'; // Red
            this.width = 60;
            this.height = 60;
        } else if (type === 'SPEEDSTER') {
            this.hp = 1;
            this.scoreValue = 200;
            this.color = '#ffff00'; // Yellow
        } else if (type === 'SHOOTER') {
            this.hp = 2;
            this.scoreValue = 250;
            this.color = '#44ff44'; // Green
        } else {
            this.hp = 1;
            this.scoreValue = 100;
            this.color = 'white';
        }

        if (type === 'ARMORED') {
            this.hp = 8;
            this.scoreValue = 500;
            this.color = '#888888'; // Grey
            this.width = 55;
            this.height = 55;
        } else if (type === 'KAMIKAZE') {
            this.hp = 1;
            this.scoreValue = 300;
            this.color = '#ff8800'; // Orange
        }

        // Movement
        this.angle = 0;
        this.state = 'ENTERING';
    }

    update(dt) {
        if (this.state === 'ENTERING') {
            const dx = this.targetX - this.x;
            const dy = this.targetY - this.y;
            this.x += dx * 0.05;
            this.y += dy * 0.05;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1) this.state = 'HOVERING';
        } else if (this.state === 'HOVERING') {
            this.x = this.targetX + Math.sin(Date.now() * 0.002 + this.targetX) * 30;

            // Speedsters dive more often
            const diveChance = this.type === 'SPEEDSTER' ? 0.005 : (this.type === 'KAMIKAZE' ? 0.02 : 0.001);
            if (Math.random() < diveChance) this.state = 'DIVING';
        } else if (this.state === 'DIVING') {
            const speed = this.type === 'SPEEDSTER' ? 0.5 : (this.type === 'KAMIKAZE' ? 0.8 : 0.3);
            this.y += speed * dt;

            if (this.type === 'KAMIKAZE') {
                this.x += Math.sin(this.y * 0.1) * 5;
            } else {
                this.x += Math.sin(this.y * 0.05) * 2;
            }
        }

        // Shooting
        const shootChance = this.type === 'SHOOTER' ? 0.005 : 0.001;
        if (Math.random() < shootChance) {
            this.game.enemyBullets.push(new Egg(this.game, this.x + this.width / 2, this.y + this.height));
        }

        if (this.y > this.game.height) {
            if (this.state === 'DIVING') {
                this.y = -50;
                this.state = 'ENTERING';
            } else {
                this.markedForDeletion = true;
            }
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.ellipse(this.x + this.width / 2, this.y + this.height / 2, this.width / 2, this.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'orange';
        ctx.beginPath();
        ctx.moveTo(this.x + this.width / 2 - 5, this.y + this.height - 10);
        ctx.lineTo(this.x + this.width / 2 + 5, this.y + this.height - 10);
        ctx.lineTo(this.x + this.width / 2, this.y + this.height);
        ctx.fill();

        // Wing
        ctx.fillStyle = '#ddd';
        ctx.beginPath();
        ctx.ellipse(this.x + 10, this.y + 30, 10, 15, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(this.x + 40, this.y + 30, 10, 15, -0.5, 0, Math.PI * 2);
        ctx.fill();
    }

    takeDamage(amount) {
        this.hp -= amount;
        if (this.hp <= 0) {
            this.markedForDeletion = true;
            // Drop Powerup
            if (Math.random() < 0.15) {
                this.game.powerups.push(new PowerUp(this.game, this.x, this.y));
            }
        }
    }
}

class Boss {
    constructor(game, wave) {
        this.game = game;
        this.width = 250;
        this.height = 250;
        this.targetY = 50;

        this.x = game.width / 2 - this.width / 2;
        this.y = -300; // Start off-screen

        if (wave === 50) {
            // FINAL BOSS: OMEGA CHICKEN
            this.width = 400;
            this.height = 400;
            this.hp = 5000;
            this.x = game.width / 2 - this.width / 2;
        } else {
            this.hp = 500 + wave * 50; // Buffed HP
        }

        this.maxHp = this.hp;
        this.markedForDeletion = false;
        this.angle = 0;
        this.state = 'ENTERING';
        this.attackTimer = 0;
    }

    update(dt) {
        if (this.state === 'ENTERING') {
            this.y += (this.targetY - this.y) * 0.02;
            if (Math.abs(this.targetY - this.y) < 1) this.state = 'IDLE';
        } else {
            this.x += Math.sin(this.angle) * 3;
            this.angle += 0.03;
            this.attackTimer += dt;

            // Attack Logic
            let attackDelay = Math.max(500, 2000 - this.game.wave * 50);
            if (this.game.wave === 50) attackDelay = 800; // Final Boss attacks fast

            if (this.attackTimer > attackDelay) {
                const rand = Math.random();
                if (this.game.wave === 50) {
                    // Final Boss Attacks
                    if (rand < 0.3) this.bulletHell();
                    else if (rand < 0.6) this.spawnMinionSwarm();
                    else this.massiveLaser();
                } else {
                    if (rand < 0.4) this.sprayEggs();
                    else if (rand < 0.7) this.spawnMinions();
                    else this.laserSweep();
                }
                this.attackTimer = 0;
            }
        }
    }

    sprayEggs() {
        for (let i = 0; i < 5; i++) {
            this.game.enemyBullets.push(new Egg(this.game, this.x + i * 50, this.y + this.height));
        }
    }

    spawnMinions() {
        this.game.enemies.push(new Chicken(this.game, this.x, this.y + 200, this.x - 100, 200, 'SPEEDSTER'));
        this.game.enemies.push(new Chicken(this.game, this.x + this.width, this.y + 200, this.x + this.width + 100, 200, 'SPEEDSTER'));
    }

    laserSweep() {
        const laserWidth = 40;
        const laserHeight = this.game.height;
        const laserX = this.x + this.width / 2 - laserWidth / 2;
        const laserY = this.y + this.height;

        const laser = new Bullet(this.game, laserX + laserWidth / 2, laserY, this, 0, 'LASER_BEAM');
        laser.width = laserWidth;
        laser.height = laserHeight;
        laser.speed = 0;

        this.game.enemyBullets.push(laser);
        this.sprayEggs();
    }

    spawnMinionSwarm() {
        for (let i = 0; i < 10; i++) {
            this.game.enemies.push(new Chicken(this.game, this.x + this.width / 2, this.y + this.height, Math.random() * this.game.width, Math.random() * 300, 'KAMIKAZE'));
        }
    }

    bulletHell() {
        const count = 50;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            const egg = new Egg(this.game, this.x + this.width / 2, this.y + this.height / 2);
            egg.speed = 0.5;
            egg.vx = Math.cos(angle) * 5; // Custom velocity needed for Egg?
            egg.vy = Math.sin(angle) * 5;
            // Hack: Egg update uses fixed speed. Need to update Egg class or just spawn them with direction
            // Actually Egg class only moves down. Let's make a generic EnemyBullet class or modify Egg.
            // For now, let's just spray them in a cone downwards
            this.game.enemyBullets.push(new Egg(this.game, this.x + this.width / 2 + Math.cos(angle) * 100, this.y + this.height + Math.sin(angle) * 50));
        }
    }

    massiveLaser() {
        const laserWidth = this.game.wave === 50 ? 200 : 40;
        const laserHeight = this.game.height;
        const laserX = this.x + this.width / 2 - laserWidth / 2;
        const laserY = this.y + this.height;

        const laser = new Bullet(this.game, laserX + laserWidth / 2, laserY, this, 0, 'LASER_BEAM');
        laser.width = laserWidth;
        laser.height = laserHeight;
        laser.speed = 0;
        laser.life = 60; // Longer duration

        this.game.enemyBullets.push(laser);
    }

    draw(ctx) {
        // Boss Body
        ctx.fillStyle = '#ffaa00';
        ctx.beginPath();
        ctx.ellipse(this.x + this.width / 2, this.y + this.height / 2, this.width / 2, this.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Armor Plates
        ctx.fillStyle = '#cc8800';
        ctx.fillRect(this.x + 50, this.y + 100, 150, 50);

        // Crown
        ctx.fillStyle = 'gold';
        ctx.beginPath();
        ctx.moveTo(this.x + 50, this.y + 20);
        ctx.lineTo(this.x + 70, this.y - 50);
        ctx.lineTo(this.x + 125, this.y + 20);
        ctx.lineTo(this.x + 180, this.y - 50);
        ctx.lineTo(this.x + 200, this.y + 20);
        ctx.fill();

        // Eyes (Glowing)
        ctx.fillStyle = this.game.wave === 50 ? '#00ffff' : 'red';
        ctx.shadowBlur = 20;
        ctx.shadowColor = this.game.wave === 50 ? '#00ffff' : 'red';
        ctx.beginPath();
        ctx.arc(this.x + this.width * 0.3, this.y + this.height * 0.4, 25, 0, Math.PI * 2);
        ctx.arc(this.x + this.width * 0.7, this.y + this.height * 0.4, 25, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        if (this.game.wave === 50) {
            ctx.fillStyle = 'white';
            ctx.font = 'bold 40px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('OMEGA', this.x + this.width / 2, this.y + this.height / 2 + 50);
        }

        // HP Bar
        ctx.fillStyle = 'red';
        ctx.fillRect(this.x, this.y - 40, this.width, 15);
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(this.x, this.y - 40, this.width * (this.hp / this.maxHp), 15);
        ctx.strokeStyle = 'white';
        ctx.strokeRect(this.x, this.y - 40, this.width, 15);
    }

    takeDamage(amount) {
        this.hp -= amount;
        if (this.hp <= 0) this.markedForDeletion = true;
    }
}

class PowerUp {
    constructor(game, x, y) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.width = 30;
        this.height = 30;
        this.markedForDeletion = false;

        const rand = Math.random();
        if (rand < 0.3) this.type = 'FOOD_BURGER';
        else if (rand < 0.5) this.type = 'FOOD_FRIES';
        else if (rand < 0.7) this.type = 'SPREAD'; // Weapon Up
        else if (rand < 0.8) this.type = 'SHIELD';
        else if (rand < 0.88) this.type = 'MISSILE';
        else if (rand < 0.92) this.type = 'SAMBUSAK';
        else if (rand < 0.96) this.type = 'COPILOT';
        else if (rand < 0.98) this.type = 'LASER';
        else if (rand < 0.99) this.type = 'SAMBUSAK_CANNON';
        else this.type = 'HEART'; // Revive/Life

        this.speed = 0.2;
    }

    update(dt) {
        this.y += this.speed * dt;
        if (this.y > this.game.height) this.markedForDeletion = true;
    }

    draw(ctx) {
        ctx.font = '24px Arial';
        ctx.textAlign = 'center';
        if (this.type === 'FOOD_BURGER') ctx.fillText('🍔', this.x + 15, this.y + 24);
        else if (this.type === 'FOOD_FRIES') ctx.fillText('🍟', this.x + 15, this.y + 24);
        else if (this.type === 'HEART') ctx.fillText('❤️', this.x + 15, this.y + 24);
        else if (this.type === 'SHIELD') ctx.fillText('🛡️', this.x + 15, this.y + 24);
        else if (this.type === 'MISSILE') ctx.fillText('🚀', this.x + 15, this.y + 24);
        else if (this.type === 'SAMBUSAK') ctx.fillText('🥟', this.x + 15, this.y + 24);
        else if (this.type === 'COPILOT') ctx.fillText('✈️', this.x + 15, this.y + 24);
        else if (this.type === 'LASER') ctx.fillText('⚡', this.x + 15, this.y + 24);
        else if (this.type === 'SAMBUSAK_CANNON') ctx.fillText('🥡', this.x + 15, this.y + 24);
        else {
            ctx.fillStyle = '#55ff55';
            ctx.beginPath();
            ctx.arc(this.x + 15, this.y + 15, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'black';
            ctx.font = 'bold 20px Arial';
            ctx.fillText('UP', this.x + 15, this.y + 22);
        }
    }
}

class Egg {
    constructor(game, x, y) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.width = 20;
        this.height = 25;
        this.speed = 0.3;
        this.markedForDeletion = false;
        this.rotation = 0;
    }

    update(dt) {
        this.y += this.speed * dt;
        this.rotation += 0.1;
        this.x = x;
        this.y = y;
        this.size = (size === 'huge' ? 15 : (size === 'medium' ? 8 : 3)) + Math.random() * 5;
        this.speedX = Math.random() * 6 - 3;
        this.speedY = Math.random() * 6 - 3;
        this.color = `hsl(${Math.random() * 60 + 10}, 100%, 50%)`;
        this.life = 100;
        this.markedForDeletion = false;
    }

    update(dt) {
        this.x += this.speedX;
        this.y += this.speedY;
        this.life -= 1.5;
        if (this.life <= 0) this.markedForDeletion = true;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life / 100;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class Particle {
    constructor(game, x, y, size) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.size = (size === 'huge' ? 15 : (size === 'medium' ? 8 : 3)) + Math.random() * 5;
        this.speedX = Math.random() * 6 - 3;
        this.speedY = Math.random() * 6 - 3;
        this.color = `hsl(${Math.random() * 60 + 10}, 100%, 50%)`;
        this.life = 100;
        this.markedForDeletion = false;
    }

    update(dt) {
        this.x += this.speedX;
        this.y += this.speedY;
        this.life -= 1.5;
        if (this.life <= 0) this.markedForDeletion = true;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life / 100;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}


let game;
// Start Game
window.onload = () => {
    game = new Game();
};
