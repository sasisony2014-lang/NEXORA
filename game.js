
// =====================================
// NEXORA - 3D FUTURISTIC ENDLESS RUNNER
// =====================================

const screen = document.getElementById("game-screen");
const menu = document.getElementById("menu");
const scoreText = document.getElementById("score");
const coinsText = document.getElementById("coins");

let scene, camera, renderer, player;
let running = false;
let score = 0;
let crownix = 0;
let lane = 1;
let jumpVelocity = 0;
let playerY = 0;
let spawnTimer = 0;
let gameSpeed = 0.32;

const lanes = [-2.4, 0, 2.4];
const obstacles = [];
const coinObjects = [];
const roadLines = [];
const buildings = [];

function createGame() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x071326);
    scene.fog = new THREE.Fog(0x071326, 20, 100);

    camera = new THREE.PerspectiveCamera(
        65,
        screen.clientWidth / screen.clientHeight,
        0.1,
        200
    );
    camera.position.set(0, 6, 11);
    camera.lookAt(0, 1, -5);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(screen.clientWidth, screen.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    screen.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0x9edfff, 0x17202c, 2));

    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(-5, 12, 8);
    scene.add(light);

    // Futuristic road
    const road = new THREE.Mesh(
        new THREE.BoxGeometry(9, 0.3, 200),
        new THREE.MeshStandardMaterial({
            color: 0x17283c,
            metalness: 0.6,
            roughness: 0.5
        })
    );
    road.position.set(0, -0.2, -40);
    scene.add(road);

    // Glowing road edges
    for (const x of [-4.5, 4.5]) {
        const edge = new THREE.Mesh(
            new THREE.BoxGeometry(0.12, 0.08, 200),
            new THREE.MeshBasicMaterial({ color: 0x00dfff })
        );
        edge.position.set(x, 0, -40);
        scene.add(edge);
    }

    // Lane markings
    for (const x of [-1.5, 1.5]) {
        for (let z = -95; z < 10; z += 8) {
            const line = new THREE.Mesh(
                new THREE.BoxGeometry(0.06, 0.04, 3),
                new THREE.MeshBasicMaterial({ color: 0x65dfff })
            );
            line.position.set(x, 0, z);
            scene.add(line);
            roadLines.push(line);
        }
    }

    // Futuristic city buildings
    for (let side of [-1, 1]) {
        for (let i = 0; i < 22; i++) {
            const height = 4 + Math.random() * 13;
            const building = new THREE.Mesh(
                new THREE.BoxGeometry(3, height, 3),
                new THREE.MeshStandardMaterial({
                    color: i % 2 ? 0x142e50 : 0x20294b,
                    emissive: 0x071b38
                })
            );

            building.position.set(
                side * (7 + Math.random() * 5),
                height / 2 - 0.1,
                -i * 5
            );

            scene.add(building);
            buildings.push(building);

            const glow = new THREE.Mesh(
                new THREE.BoxGeometry(0.12, height * 0.7, 0.08),
                new THREE.MeshBasicMaterial({ color: 0x00cfff })
            );
            glow.position.set(
                building.position.x - side * 1.52,
                height / 2,
                building.position.z
            );
            scene.add(glow);
        }
    }

    // Player character
    player = new THREE.Group();

    const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 1.2, 0.45),
        new THREE.MeshStandardMaterial({
            color: 0x16c8ed,
            metalness: 0.5,
            roughness: 0.3
        })
    );
    body.position.y = 1.25;
    player.add(body);

    const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 20, 20),
        new THREE.MeshStandardMaterial({ color: 0xffc99c })
    );
    head.position.y = 2.15;
    player.add(head);

    const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.16, 0.12),
        new THREE.MeshBasicMaterial({ color: 0xffd65c })
    );
    visor.position.set(0, 2.18, -0.34);
    player.add(visor);

    player.position.set(0, 0, 3);
    scene.add(player);

    createFloorDetails();
}

function createFloorDetails() {
    // Decorative glowing city lights
    for (let i = 0; i < 35; i++) {
        const light = new THREE.Mesh(
            new THREE.BoxGeometry(0.15, 0.15, 0.15),
            new THREE.MeshBasicMaterial({ color: 0xffd45c })
        );
        light.position.set(
            (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 4),
            0.2,
            -Math.random() * 100
        );
        scene.add(light);
    }
}

function createObstacle() {
    const laneIndex = Math.floor(Math.random() * 3);

    const obstacle = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 1.5, 0.8),
        new THREE.MeshStandardMaterial({
            color: 0xf04a65,
            emissive: 0x651020,
            metalness: 0.4
        })
    );

    obstacle.position.set(lanes[laneIndex], 0.75, -65);
    scene.add(obstacle);
    obstacles.push(obstacle);
}

function createCoin() {
    const laneIndex = Math.floor(Math.random() * 3);

    const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.12, 32),
        new THREE.MeshStandardMaterial({
            color: 0xffd34e,
            metalness: 0.85,
            roughness: 0.2,
            emissive: 0x765000
        })
    );

    coin.rotation.x = Math.PI / 2;
    coin.position.set(lanes[laneIndex], 1.3, -65);
    scene.add(coin);
    coinObjects.push(coin);
}

function moveLeft() {
    if (running) lane = Math.max(0, lane - 1);
}

function moveRight() {
    if (running) lane = Math.min(2, lane + 1);
}

function jump() {
    if (running && playerY === 0) {
        jumpVelocity = 0.22;
    }
}

function updateGame(delta) {
    if (!running) return;

    score += delta * 10;
    scoreText.textContent = Math.floor(score);

    // Smooth lane movement
    player.position.x +=
        (lanes[lane] - player.position.x) * Math.min(1, delta * 12);

    // Jump physics
    if (jumpVelocity !== 0 || playerY > 0) {
        playerY += jumpVelocity;
        jumpVelocity -= 0.012;

        if (playerY <= 0) {
            playerY = 0;
            jumpVelocity = 0;
        }

        player.position.y = playerY;
    }

    // Running animation
    player.rotation.z = Math.sin(Date.now() * 0.012) * 0.04;

    spawnTimer += delta;
    if (spawnTimer > Math.max(0.65, 1.5 - score / 2000)) {
        createObstacle();
        if (Math.random() > 0.35) createCoin();
        spawnTimer = 0;
    }

    // Move road markings
    roadLines.forEach(line => {
        line.position.z += gameSpeed * delta * 60;
        if (line.position.z > 8) line.position.z -= 104;
    });

    // Move city
    buildings.forEach(building => {
        building.position.z += gameSpeed * delta * 60;
        if (building.position.z > 15) building.position.z -= 110;
    });

    // Move obstacles and detect collisions
    for (let i = obstacles.length - 1; i >= 0; i--) {
        const item = obstacles[i];
        item.position.z += gameSpeed * delta * 60;

        if (
            Math.abs(item.position.z - player.position.z) < 0.9 &&
            Math.abs(item.position.x - player.position.x) < 0.85 &&
            playerY < 1.1
        ) {
            endGame();
            return;
        }

        if (item.position.z > 12) {
            scene.remove(item);
            obstacles.splice(i, 1);
        }
    }

    // Move and collect CROWNIX
    for (let i = coinObjects.length - 1; i >= 0; i--) {
        const coin = coinObjects[i];
        coin.position.z += gameSpeed * delta * 60;
        coin.rotation.z += delta * 3;

        if (
            Math.abs(coin.position.z - player.position.z) < 1 &&
            Math.abs(coin.position.x - player.position.x) < 0.9
        ) {
            crownix += 1;
            coinsText.textContent = crownix;
            scene.remove(coin);
            coinObjects.splice(i, 1);
            continue;
        }

        if (coin.position.z > 12) {
            scene.remove(coin);
            coinObjects.splice(i, 1);
        }
    }

    gameSpeed = Math.min(0.55, 0.32 + score / 10000);
}

function endGame() {
    running = false;
    menu.style.display = "block";
    menu.innerHTML = `
        <h2>RUN OVER!</h2>
        <p style="margin:12px;color:#65eaff">
            SCORE: ${Math.floor(score)}
        </p>
        <p style="margin:12px;color:#ffd76a">
            👑 CROWNIX: ${crownix}
        </p>
        <button onclick="startGame()">PLAY AGAIN</button>
    `;
}

function startGame() {
    obstacles.forEach(o => scene.remove(o));
    coinObjects.forEach(c => scene.remove(c));
    obstacles.length = 0;
    coinObjects.length = 0;

    score = 0;
    lane = 1;
    playerY = 0;
    jumpVelocity = 0;
    spawnTimer = 0;
    gameSpeed = 0.32;

    player.position.set(0, 0, 3);
    scoreText.textContent = "0";

    menu.style.display = "none";
    running = true;
}

function animate() {
    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05);
    updateGame(delta);

    renderer.render(scene, camera);
}

const clock = new THREE.Clock();

document.getElementById("start").addEventListener("click", startGame);

document.getElementById("left").addEventListener("click", moveLeft);
document.getElementById("right").addEventListener("click", moveRight);
document.getElementById("jump").addEventListener("click", jump);

document.getElementById("characters").addEventListener("click", () => {
    alert("Character selection is coming in our next update!");
});

document.getElementById("shop").addEventListener("click", () => {
    alert("The CROWNIX shop is coming in our next update!");
});

// Keyboard controls
document.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") moveLeft();
    if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") moveRight();
    if (event.key === "ArrowUp" || event.code === "Space") jump();
});

// Mobile swipe controls
let touchStartX = 0;
let touchStartY = 0;

screen.addEventListener("touchstart", event => {
    touchStartX = event.changedTouches[0].clientX;
    touchStartY = event.changedTouches[0].clientY;
}, { passive: true });

screen.addEventListener("touchend", event => {
    const dx = event.changedTouches[0].clientX - touchStartX;
    const dy = event.changedTouches[0].clientY - touchStartY;

    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 30) {
        dx > 0 ? moveRight() : moveLeft();
    } else if (dy < -30) {
        jump();
    }
}, { passive: true });

// Resize support
window.addEventListener("resize", () => {
    if (!renderer) return;
    camera.aspect = screen.clientWidth / screen.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(screen.clientWidth, screen.clientHeight);
});

createGame();
animate();
