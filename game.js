
const screen = document.getElementById("game-screen");
const menu = document.getElementById("menu");
const scoreText = document.getElementById("score");
const coinsText = document.getElementById("coins");

if (!window.THREE) {
    menu.innerHTML = "<h2>3D ENGINE NOT LOADED</h2><p>Check your internet connection and reload.</p>";
    throw new Error("Three.js failed to load");
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x071326);
scene.fog = new THREE.Fog(0x071326, 25, 100);

const camera = new THREE.PerspectiveCamera(
    65, window.innerWidth / window.innerHeight, 0.1, 200
);
camera.position.set(0, 5, 10);
camera.lookAt(0, 1, -8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
renderer.setSize(screen.clientWidth, screen.clientHeight);
renderer.shadowMap.enabled = true;
screen.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0x9edfff, 0x172033, 2));

const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-5, 12, 8);
sun.castShadow = true;
scene.add(sun);

const gold = new THREE.MeshStandardMaterial({
    color: 0xffc94a,
    metalness: 0.65,
    roughness: 0.3
});

const blue = new THREE.MeshStandardMaterial({
    color: 0x00d9ff,
    emissive: 0x003b66,
    metalness: 0.5,
    roughness: 0.3
});

const dark = new THREE.MeshStandardMaterial({
    color: 0x18283c,
    metalness: 0.5,
    roughness: 0.5
});

// Road
const road = new THREE.Mesh(
    new THREE.BoxGeometry(9, 0.3, 120),
    new THREE.MeshStandardMaterial({ color: 0x172334 })
);
road.position.set(0, -0.2, -35);
road.receiveShadow = true;
scene.add(road);

// Road lane markings
const markings = [];
for (let z = -90; z < 15; z += 6) {
    for (const x of [-1.5, 1.5]) {
        const line = new THREE.Mesh(
            new THREE.BoxGeometry(0.06, 0.025, 2.5),
            blue
        );
        line.position.set(x, 0, z);
        scene.add(line);
        markings.push(line);
    }
}

// Futuristic city buildings
const buildings = [];
for (let i = 0; i < 35; i++) {
    for (const side of [-1, 1]) {
        const h = 4 + Math.random() * 13;
        const building = new THREE.Mesh(
            new THREE.BoxGeometry(3, h, 3),
            new THREE.MeshStandardMaterial({
                color: i % 2 ? 0x142d4d : 0x202b48,
                emissive: 0x071b36
            })
        );
        building.position.set(side * (7 + Math.random() * 4), h / 2 - 0.1, -i * 4);
        scene.add(building);
        buildings.push(building);

        const light = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, h * 0.65, 0.08),
            blue
        );
        light.position.set(
            building.position.x - side * 1.51,
            h / 2,
            building.position.z
        );
        scene.add(light);
    }
}

// Player
const player = new THREE.Group();
scene.add(player);

const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 1.1, 0.45),
    gold
);
body.position.y = 1.25;
body.castShadow = true;
player.add(body);

const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 20, 20),
    new THREE.MeshStandardMaterial({ color: 0xffd0a0 })
);
head.position.y = 2.05;
player.add(head);

const legs = [];
for (const x of [-0.23, 0.23]) {
    const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.7, 0.25),
        dark
    );
    leg.position.set(x, 0.35, 0);
    player.add(leg);
    legs.push(leg);
}

// Ground skateboard
const board = new THREE.Group();
const deck = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 0.13, 0.48),
    gold
);
board.add(deck);

for (const x of [-0.48, 0.48]) {
    for (const z of [-0.19, 0.19]) {
        const wheel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.12, 0.12, 12),
            dark
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, -0.13, z);
        board.add(wheel);
    }
}
board.position.y = 0.18;
board.visible = false;
player.add(board);

// Game objects
const obstacles = [];
const collectibles = [];

function createObstacle() {
    const lane = Math.floor(Math.random() * 3) - 1;
    const obstacle = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.2, 0.9),
        new THREE.MeshStandardMaterial({
            color: 0xff365c,
            emissive: 0x551020
        })
    );
    obstacle.position.set(lane * 3, 0.6, -65);
    scene.add(obstacle);
    obstacles.push(obstacle);
}

function createCoin() {
    const lane = Math.floor(Math.random() * 3) - 1;
    const coin = new THREE.Mesh(
        new THREE.TorusGeometry(0.35, 0.12, 10, 20),
        gold
    );
    coin.position.set(lane * 3, 1.3, -65);
    scene.add(coin);
    collectibles.push(coin);
}

let lane = 0;
let jumpVelocity = 0;
let jumping = false;
let sliding = false;
let slideTimer = 0;
let boardTimer = 0;
let score = 0;
let coins = Number(localStorage.getItem("nexoraCoins") || 0);
let speed = 0.35;
let running = false;
let lastSpawn = 0;
let lastCoin = 0;
let animationId = null;

coinsText.textContent = coins;

function moveLeft() {
    if (running) lane = Math.max(-1, lane - 1);
}

function moveRight() {
    if (running) lane = Math.min(1, lane + 1);
}

function jump() {
    if (running && !jumping && !sliding) {
        jumping = true;
        jumpVelocity = 0.22;
    }
}

function slide() {
    if (running && !jumping) {
        sliding = true;
        slideTimer = 0.65;
    }
}

function activateBoard() {
    if (running && boardTimer <= 0) {
        boardTimer = 5;
        board.visible = true;
    }
}

document.getElementById("left").onclick = moveLeft;
document.getElementById("right").onclick = moveRight;
document.getElementById("jump").onclick = jump;

document.addEventListener("keydown", e => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) {
        e.preventDefault();
    }

    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") moveLeft();
    if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") moveRight();
    if (e.key === "ArrowUp" || e.key === " ") jump();
    if (e.key === "ArrowDown" || e.key.toLowerCase() === "s") slide();
    if (e.key.toLowerCase() === "b") activateBoard();
    if (e.key === "Escape" && running) pauseGame();
});

// Mobile swipe
let touchStartX = 0;
let touchStartY = 0;

renderer.domElement.addEventListener("touchstart", e => {
    touchStartX = e.changedTouches[0].clientX;
    touchStartY = e.changedTouches[0].clientY;
}, { passive: true });

renderer.domElement.addEventListener("touchend", e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;

    if (Math.abs(dx) > Math.abs(dy)) {
        if (dx > 30) moveRight();
        if (dx < -30) moveLeft();
    } else {
        if (dy < -30) jump();
        if (dy > 30) slide();
    }
}, { passive: true });

function startGame() {
    obstacles.forEach(o => scene.remove(o));
    collectibles.forEach(c => scene.remove(c));
    obstacles.length = 0;
    collectibles.length = 0;

    score = 0;
    speed = 0.35;
    lane = 0;
    jumping = false;
    sliding = false;
    boardTimer = 0;
    board.visible = false;
    player.position.set(0, 0, 0);
    running = true;
    lastSpawn = 0;
    lastCoin = 0;

    menu.style.display = "none";
    scoreText.textContent = "0";

    if (animationId) cancelAnimationFrame(animationId);
    animate();
}

function gameOver() {
    running = false;
    board.visible = false;
    menu.style.display = "block";
    menu.innerHTML = `
        <h2>RUN FINISHED</h2>
        <p>YOUR SCORE: ${score}</p>
        <p>CROWNIX COLLECTED: ${coins}</p>
        <button id="restart">RUN AGAIN</button>
        <button id="home">MAIN MENU</button>
    `;
    document.getElementById("restart").onclick = startGame;
    document.getElementById("home").onclick = showMenu;
}

function showMenu() {
    running = false;
    menu.innerHTML = `
        <h2>ENTER THE FUTURE</h2>
        <p>2080 — THE CITY NEVER STOPS</p>
        <button id="start">START RUNNING</button>
        <button id="characters">CHARACTERS</button>
        <button id="shop">CROWNIX SHOP</button>
    `;
    document.getElementById("start").onclick = startGame;
    document.getElementById("characters").onclick = () =>
        alert("Character selection is coming in the next development stage.");
    document.getElementById("shop").onclick = () =>
        alert("The CROWNIX shop is coming in the next development stage.");
}

function pauseGame() {
    running = false;
    menu.style.display = "block";
    menu.innerHTML = `
        <h2>GAME PAUSED</h2>
        <button id="resume">RESUME</button>
        <button id="quit">MAIN MENU</button>
    `;
    document.getElementById("resume").onclick = () => {
        menu.style.display = "none";
        running = true;
        animate();
    };
    document.getElementById("quit").onclick = showMenu;
}

function animate() {
    if (!running) return;

    animationId = requestAnimationFrame(animate);

    score++;
    speed = Math.min(0.8, 0.35 + score / 12000);
    scoreText.textContent = score;

    player.position.x += (lane * 3 - player.position.x) * 0.18;

    // Jump movement
    if (jumping) {
        player.position.y += jumpVelocity;
        jumpVelocity -= 0.012;
        if (player.position.y <= 0) {
            player.position.y = 0;
            jumping = false;
        }
    }

    // Slide movement
    if (sliding) {
        slideTimer -= 0.016;
        body.scale.y = 0.45;
        head.position.y = 1.3;
        if (slideTimer <= 0) {
            sliding = false;
            body.scale.y = 1;
            head.position.y = 2.05;
        }
    }

    // Skateboard ride: ground-based and temporary
    if (boardTimer > 0) {
        boardTimer -= 0.016;
        board.visible = true;
        player.position.y = 0;
        jumping = false;
    } else {
        board.visible = false;
    }

    legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(score * 0.18 + i * Math.PI) * 0.6;
    });

    // Move city and road markings
    markings.forEach(line => {
        line.position.z += speed;
        if (line.position.z > 8) line.position.z = -95;
    });

    buildings.forEach(building => {
        building.position.z += speed * 0.65;
        if (building.position.z > 15) building.position.z -= 140;
    });

    // Generate objects
    lastSpawn++;
    lastCoin++;

    if (lastSpawn > 85) {
        createObstacle();
        lastSpawn = 0;
    }

    if (lastCoin > 35) {
        createCoin();
        lastCoin = 0;
    }

    // Move obstacles
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const o = obstacles[i];
        o.position.z += speed;

        if (
            Math.abs(o.position.z) < 0.9 &&
            Math.abs(o.position.x - player.position.x) < 1.1 &&
            player.position.y < 0.75 &&
            !sliding
        ) {
            if (boardTimer > 0) {
                boardTimer = 0;
                board.visible = false;
                scene.remove(o);
                obstacles.splice(i, 1);
                continue;
            }
            gameOver();
            return;
        }

        if (o.position.z > 12) {
            scene.remove(o);
            obstacles.splice(i, 1);
        }
    }

    // Collect coins
    for (let i = collectibles.length - 1; i >= 0; i--) {
        const c = collectibles[i];
        c.position.z += speed;
        c.rotation.y += 0.08;

        if (
            Math.abs(c.position.z) < 1 &&
            Math.abs(c.position.x - player.position.x) < 1.2
        ) {
            coins++;
            localStorage.setItem("nexoraCoins", coins);
            coinsText.textContent = coins;
            scene.remove(c);
            collectibles.splice(i, 1);
            continue;
        }

        if (c.position.z > 12) {
            scene.remove(c);
            collectibles.splice(i, 1);
        }
    }

    camera.position.x += (player.position.x * 0.18 - camera.position.x) * 0.04;
    camera.lookAt(player.position.x * 0.12, 1, -8);

    renderer.render(scene, camera);
}

document.getElementById("start").onclick = startGame;
document.getElementById("characters").onclick = () =>
    alert("Character selection is coming in the next development stage.");
document.getElementById("shop").onclick = () =>
    alert("The CROWNIX shop is coming in the next development stage.");

function resizeGame() {
    camera.aspect = screen.clientWidth / screen.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(screen.clientWidth, screen.clientHeight);
}

window.addEventListener("resize", resizeGame);
renderer.render(scene, camera);
