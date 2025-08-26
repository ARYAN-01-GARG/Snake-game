/*
    Snake — OOP, hjkl controls, polished UI
    - Grid-based movement on 20px tiles
    - Smooth game loop with fixed timestep
    - Pause/Resume, Start/Restart overlay
    - Score + Hi-Score (localStorage)
    - Keyboard: h j k l + arrows; Space pause; Enter start
*/

class Vec2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
    add(v) { return new Vec2(this.x + v.x, this.y + v.y); }
    equals(v) { return this.x === v.x && this.y === v.y; }
}

class RNG {
    static randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
}

class Input {
    constructor() {
        this.queue = [];
        this.lastDir = new Vec2(1, 0); // start moving right
        window.addEventListener('keydown', (e) => this.#onKeyDown(e));
    }
    #onKeyDown(e) {
        const k = e.key.toLowerCase();
        const map = {
            // vim
            'h': new Vec2(-1, 0),
            'j': new Vec2(0, 1),
            'k': new Vec2(0, -1),
            'l': new Vec2(1, 0),
        };
        if (k in map) {
            this.queue.push(map[k]);
            e.preventDefault();
        }
        if (k === ' ') { this.onPauseToggle?.(); e.preventDefault(); }
        if (k === 'enter') { this.onStart?.(); e.preventDefault(); }
    }
    nextDirection(currentDir) {
        // process queued inputs, prevent reversing into self
        while (this.queue.length) {
            const dir = this.queue.shift();
            if (dir.x === -currentDir.x && dir.y === -currentDir.y) continue;
            this.lastDir = dir;
            return dir;
        }
        return currentDir;
    }
    reset() { this.queue.length = 0; this.lastDir = new Vec2(1,0); }
}

class Grid {
    constructor(canvas, tileSize = 20) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.tile = tileSize;
        this.cols = Math.floor(canvas.width / tileSize);
        this.rows = Math.floor(canvas.height / tileSize);
    }
    toPixels(cell) { return new Vec2(cell.x * this.tile, cell.y * this.tile); }
    inBounds(cell) { return cell.x >= 0 && cell.y >= 0 && cell.x < this.cols && cell.y < this.rows; }
    wrap(cell) {
        // toroidal wrap-around
        let x = cell.x;
        let y = cell.y;
        if (x < 0) x = this.cols - 1; else if (x >= this.cols) x = 0;
        if (y < 0) y = this.rows - 1; else if (y >= this.rows) y = 0;
        return new Vec2(x, y);
    }
}

class Food {
    constructor(grid) { this.grid = grid; this.pos = new Vec2(5,5); }
    place(occupied) {
        for (let i = 0; i < 500; i++) {
            const x = RNG.randInt(0, this.grid.cols - 1);
            const y = RNG.randInt(0, this.grid.rows - 1);
            const candidate = new Vec2(x, y);
            if (!occupied.some(c => c.equals(candidate))) {
                this.pos = candidate; return;
            }
        }
    }
    draw(ctx, tile) {
        const p = new Vec2(this.pos.x * tile, this.pos.y * tile);
        const r = Math.floor(tile/2);
        const cx = p.x + r, cy = p.y + r;
        ctx.save();
        // glowing apple
        const g = ctx.createRadialGradient(cx, cy, r * .2, cx, cy, r);
        g.addColorStop(0, '#ff9aa8');
        g.addColorStop(1, '#ff3b58');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#66f0a9';
        ctx.beginPath();
        ctx.ellipse(cx + r*0.2, cy - r*0.9, r*0.25, r*0.15, -0.6, 0, Math.PI*2);
        ctx.fill();
        ctx.restore();
    }
}

class Snake {
    constructor(grid) {
        this.grid = grid;
        this.reset();
    }
    reset() {
        const mid = new Vec2(Math.floor(this.grid.cols/2), Math.floor(this.grid.rows/2));
        this.segments = [mid, new Vec2(mid.x-1, mid.y), new Vec2(mid.x-2, mid.y)];
        this.dir = new Vec2(1, 0);
        this.growBy = 0;
    }
    head() { return this.segments[0]; }
    occupies(cell) { return this.segments.some(c => c.equals(cell)); }
    update(nextDir) {
        if (nextDir) this.dir = nextDir; // assigned after validation by Game
    const newHead = this.head().add(this.dir);
    const wrapped = this.grid.wrap(newHead);
    this.segments.unshift(wrapped);
        if (this.growBy > 0) { this.growBy--; } else { this.segments.pop(); }
    }
    grow(n = 1) { this.growBy += n; }
    selfCollision() {
        const [h, ...rest] = this.segments;
        return rest.some(s => s.equals(h));
    }
}

class HUD {
    constructor() {
        this.scoreEl = document.getElementById('scoreValue');
        this.hiScoreEl = document.getElementById('hiScoreValue');
        this.overlay = document.getElementById('overlay');
        this.overlayTitle = document.getElementById('overlayTitle');
        this.overlaySubtitle = document.getElementById('overlaySubtitle');
        this.startBtn = document.getElementById('startBtn');
    }
    setScore(n) { this.scoreEl.textContent = String(n); }
    setHiScore(n) { this.hiScoreEl.textContent = String(n); }
    showOverlay(title, subtitle, buttonText = 'Start') {
        this.overlayTitle.textContent = title;
        this.overlaySubtitle.textContent = subtitle;
        this.startBtn.textContent = buttonText;
        this.overlay.classList.remove('hidden');
    }
    hideOverlay() { this.overlay.classList.add('hidden'); }
}

class Game {
    constructor(canvas) {
        this.grid = new Grid(canvas, 20);
        this.ctx = this.grid.ctx;
        this.snake = new Snake(this.grid);
        this.food = new Food(this.grid);
        this.input = new Input();
        this.hud = new HUD();
        this.state = 'menu'; // 'menu' | 'running' | 'paused' | 'over'
        this.baseSpeed = 5.5; // slower base speed (cells per second)
        this.maxSpeed = 10; // lower top speed
        this.speedStep = 0.10; // gentler acceleration
        this.speed = this.baseSpeed; // current speed
        this.accumulator = 0;
        this.lastTime = 0;
        this.score = 0;
        this.hiScore = Number(localStorage.getItem('snake_hi') || '0');
        this.hud.setHiScore(this.hiScore);

        // Wire controls
        this.input.onPauseToggle = () => {
            if (this.state === 'running') this.pause();
            else if (this.state === 'paused') this.resume();
        };
        this.input.onStart = () => {
            if (this.state === 'menu' || this.state === 'over' || this.state === 'paused') this.start();
        };
        this.hud.startBtn.addEventListener('click', () => this.start());

        // Initial screen
        this.hud.showOverlay('Press Enter to Start', 'Use h j k l to move • Space to Pause');

        // Resize handling to keep crispness (optional: can be improved)
        window.addEventListener('resize', () => this.#resizeCanvas());
        this.#resizeCanvas();

        requestAnimationFrame((t) => this.loop(t));
    }

    #resizeCanvas() {
        // Keep internal size fixed (800x800) for consistent grid; visual scale via CSS
        // No action needed unless you want DPR-aware rendering; ensure crisp lines
        const dpr = window.devicePixelRatio || 1;
        const w = 800, h = 800;
        if (this.grid.canvas.width !== w * dpr || this.grid.canvas.height !== h * dpr) {
            this.grid.canvas.width = w * dpr;
            this.grid.canvas.height = h * dpr;
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
    }

    start() {
        this.state = 'running';
        this.score = 0; this.hud.setScore(this.score);
    this.speed = this.baseSpeed; this.accumulator = 0;
        this.input.reset();
        this.snake.reset();
        this.food.place(this.snake.segments);
        this.hud.hideOverlay();
    }
    pause() {
        if (this.state !== 'running') return;
        this.state = 'paused';
        this.hud.showOverlay('Paused', 'Press Space to Resume', 'Resume');
    }
    resume() {
        if (this.state !== 'paused') return;
        this.state = 'running';
        this.hud.hideOverlay();
    }
    gameOver() {
        this.state = 'over';
        if (this.score > this.hiScore) {
            this.hiScore = this.score; localStorage.setItem('snake_hi', String(this.hiScore));
            this.hud.setHiScore(this.hiScore);
        }
        this.hud.showOverlay('Game Over', `Score ${this.score} • Best ${this.hiScore}`, 'Restart');
    }

    loop(timestamp) {
        const dt = (timestamp - this.lastTime) / 1000 || 0;
        this.lastTime = timestamp;
        if (this.state === 'running') {
            this.accumulator += dt;
            const step = 1 / this.speed;
            while (this.accumulator >= step) {
                this.update(step);
                this.accumulator -= step;
            }
        }
        this.render();
        requestAnimationFrame((t) => this.loop(t));
    }

    update() {
        const nextDir = this.input.nextDirection(this.snake.dir);
        // Compute wrapped next head (no wall death)
        const nextHead = this.grid.wrap(this.snake.head().add(nextDir));
        // Self collision (check against body minus tail if growing not applied yet)
        const willBite = this.snake.segments.slice(0, -1).some(s => s.equals(nextHead));
        if (willBite) { this.gameOver(); return; }
        // Move
        this.snake.update(nextDir);
        // Eat
        if (this.snake.head().equals(this.food.pos)) {
            this.snake.grow(1);
            this.score += 10; this.hud.setScore(this.score);
            this.food.place(this.snake.segments);
            // slight speed up for challenge (cap), but slower overall
            this.speed = Math.min(this.maxSpeed, this.speed + this.speedStep);
        }
    }

    render() {
        const ctx = this.ctx; const tile = this.grid.tile;
        ctx.clearRect(0, 0, this.grid.cols * tile, this.grid.rows * tile);

        // Grid accents already in CSS background via canvas; draw subtle highlights
        // Food
        this.food.draw(ctx, tile);

        // Snake
        ctx.save();
        // Body
        for (let i = this.snake.segments.length - 1; i >= 0; i--) {
            const cell = this.snake.segments[i];
            const p = this.grid.toPixels(cell);
            const isHead = i === 0;
            const radius = Math.floor(tile * 0.4);
            const cx = p.x + tile/2, cy = p.y + tile/2;
            // gradient per segment for depth
            const g = ctx.createRadialGradient(cx, cy, radius*0.3, cx, cy, radius);
            g.addColorStop(0, isHead ? '#a5d8ff' : '#88b6ff');
            g.addColorStop(1, isHead ? '#4c84ff' : '#3a66cc');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI*2);
            ctx.fill();
            // head eyes
            if (isHead) {
                ctx.fillStyle = '#0b1020';
                const eyeOffset = 4;
                const ex = this.snake.dir.x, ey = this.snake.dir.y;
                // place two eyes along perpendicular axis to direction
                const px = cx + (ex * 6) + (ey * -eyeOffset);
                const py = cy + (ey * 6) + (ex * eyeOffset);
                const qx = cx + (ex * 6) + (ey * eyeOffset);
                const qy = cy + (ey * 6) + (ex * -eyeOffset);
                ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI*2); ctx.fill();
                ctx.beginPath(); ctx.arc(qx, qy, 2.2, 0, Math.PI*2); ctx.fill();
            }
        }
        ctx.restore();

        // Paused or overlay state dim handled in CSS overlay; nothing extra here
    }
}

// Bootstrap
(() => {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    new Game(canvas);
})();
