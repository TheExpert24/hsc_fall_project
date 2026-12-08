
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";

const container = document.getElementById("scene");
const infoPanel = document.getElementById("info-panel");

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);

const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    2500
);

camera.position.set(0, -550, 750);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(container.clientWidth, container.clientHeight);
container.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(container.clientWidth, container.clientHeight);
labelRenderer.domElement.style.position = "absolute";
labelRenderer.domElement.style.top = "0";
labelRenderer.domElement.style.left = "0";
labelRenderer.domElement.style.pointerEvents = "none";
container.appendChild(labelRenderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.enablePan = true;
controls.minDistance = 250;
controls.maxDistance = 1600;

const R = 250;
const eccentricity = 45;
const epicycleRadius = 150;

const earthPosition = new THREE.Vector3(-eccentricity, 0, 0);
const equantPosition = new THREE.Vector3(eccentricity, 0, 0);

const white = new THREE.LineBasicMaterial({ color: 0xffffff });
const dimWhite = new THREE.LineBasicMaterial({ color: 0x888888 });
const yellowLine = new THREE.LineBasicMaterial({ color: 0xffd52a });
const redTrail = new THREE.LineBasicMaterial({ color: 0xff3030 });

const solidWhite = new THREE.MeshBasicMaterial({ color: 0xffffff });
const earthBlue = new THREE.MeshBasicMaterial({ color: 0x1769ff });
const marsRed = new THREE.MeshBasicMaterial({ color: 0xc83232 });
const sunMaterial = new THREE.MeshBasicMaterial({ color: 0xffdf80 });

function makeLabel(text, position) {
    const element = document.createElement("div");
    element.className = "label";
    element.textContent = text;

    const label = new CSS2DObject(element);
    label.position.copy(position);
    scene.add(label);

    return label;
}

function makeSphere(radius, position, material = solidWhite) {
    const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 32, 32),
        material
    );

    mesh.position.copy(position);
    scene.add(mesh);

    return mesh;
}

function makeCircle(radius, material, segments = 256) {
    const points = [];

    for (let i = 0; i <= segments; i++) {
        const angle = (i / segments) * Math.PI * 2;

        points.push(new THREE.Vector3(
            radius * Math.cos(angle),
            radius * Math.sin(angle),
            0
        ));
    }

    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const line = new THREE.Line(geometry, material);
    scene.add(line);

    return line;
}

function makeLine(a, b, material) {
    const geometry = new THREE.BufferGeometry().setFromPoints([a, b]);
    const line = new THREE.Line(geometry, material);
    scene.add(line);
    return line;
}

function updateLine(line, a, b) {
    line.geometry.setFromPoints([a, b]);
}

makeCircle(R, white);

makeSphere(8, earthPosition, earthBlue);
makeLabel("Earth", earthPosition.clone().add(new THREE.Vector3(-15, -24, 0)));

makeSphere(5, equantPosition);
makeLabel("Equant", equantPosition.clone().add(new THREE.Vector3(10, -22, 0)));

makeLabel("Deferent", new THREE.Vector3(0, R + 15, 0));

makeLine(earthPosition, equantPosition, dimWhite);

const marsRate = (2 * Math.PI) / 686.98;
const sunRate = (2 * Math.PI) / 365.25;

const daysPerSecond = 20;
const fastForwardSpeed = 100000;

let fastForward = false;
let fastForwardStart = 0;
let historicalDuration = 16 * 365.25;
let selectedYears = 16;

const sunOrbitRadius = 190;
const sunOrbitPoints = [];

for (let i = 0; i <= 256; i++) {
    const angle = (i / 256) * Math.PI * 2;

    sunOrbitPoints.push(new THREE.Vector3(
        earthPosition.x + sunOrbitRadius * Math.cos(angle),
        earthPosition.y + sunOrbitRadius * Math.sin(angle),
        0
    ));
}

const sunOrbitGeometry = new THREE.BufferGeometry().setFromPoints(sunOrbitPoints);
const sunOrbitLine = new THREE.Line(sunOrbitGeometry, yellowLine);
scene.add(sunOrbitLine);

const sun = makeSphere(15, earthPosition.clone(), sunMaterial);
const sunLabel = makeLabel("Sun", earthPosition.clone());

const epicycle = new THREE.Group();
scene.add(epicycle);

const epicyclePoints = [];

for (let i = 0; i <= 200; i++) {
    const angle = (i / 200) * Math.PI * 2;

    epicyclePoints.push(new THREE.Vector3(
        epicycleRadius * Math.cos(angle),
        epicycleRadius * Math.sin(angle),
        0
    ));
}

const epicycleGeometry = new THREE.BufferGeometry().setFromPoints(epicyclePoints);
const epicycleRing = new THREE.Line(epicycleGeometry, white);
epicycle.add(epicycleRing);

const epicycleCenter = makeSphere(4, new THREE.Vector3(0, 0, 0));
const mars = makeSphere(10, new THREE.Vector3(0, 0, 0), marsRed);
const marsLabel = makeLabel("Mars", new THREE.Vector3(0, 0, 0));

const radiusLine = makeLine(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 0),
    white
);

function getDeferentPosition(angle) {
    const direction = new THREE.Vector2(
        Math.cos(angle),
        Math.sin(angle)
    );

    const dot = eccentricity * direction.x;

    const distance = -dot + Math.sqrt(
        R * R - eccentricity * eccentricity * direction.y * direction.y
    );

    return new THREE.Vector3(
        equantPosition.x + distance * direction.x,
        equantPosition.y + distance * direction.y,
        0
    );
}

function getMarsPosition(day) {
    const theta = marsRate * day;
    const phi = sunRate * day;
    const p = getDeferentPosition(theta);

    return new THREE.Vector3(
        p.x + epicycleRadius * Math.cos(phi),
        p.y + epicycleRadius * Math.sin(phi),
        0
    );
}

const trailPoints = [];
let trailLine = null;
let nextTrailDay = 0;
const trailSampleInterval = 5;
let trailUpdateTimer = 0;

function updateTrail() {
    if (trailLine) {
        scene.remove(trailLine);
        trailLine.geometry.dispose();
    }

    if (trailPoints.length < 2) return;

    const geometry = new THREE.BufferGeometry().setFromPoints(trailPoints);
    trailLine = new THREE.Line(geometry, redTrail);
    scene.add(trailLine);
}

let days = 0;

function formatElapsedTime(totalDays) {
    const years = Math.floor(totalDays / 365.25);
    const remainingDays = Math.floor(totalDays - years * 365.25);

    return `${years} yr, ${remainingDays} days`;
}

let dayCounter = document.getElementById("day-counter");

if (!dayCounter) {
    dayCounter = document.createElement("div");
    dayCounter.id = "day-counter";
    document.body.appendChild(dayCounter);
}

Object.assign(dayCounter.style, {
    position: "fixed",
    right: "25px",
    bottom: "22px",
    left: "auto",
    top: "auto",
    color: "white",
    fontFamily: "Georgia, serif",
    fontSize: "16px",
    zIndex: "20",
    textAlign: "right",
    pointerEvents: "none"
});

dayCounter.textContent = "0 yr, 0 days";

const controlsPanel = document.createElement("div");

Object.assign(controlsPanel.style, {
    marginTop: "28px",
    paddingTop: "18px",
    borderTop: "1px solid #444",
    width: "100%",
    boxSizing: "border-box"
});

controlsPanel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span id="year-value" style="font-family:Georgia,serif;color:white;font-size:16px">
            16 years
        </span>
    </div>

    <input id="year-slider" type="range" min="1" max="1400" step="1" value="16" style="width:100%;accent-color:#ddd;cursor:pointer">

    <button id="simulate-button" style="display:block;width:100%;padding:5px;margin-top:16px;background:#171717;color:white;border:1px solid #777;font-size:14px;cursor:pointer">
        Speed up 16 Years
    </button>

    <div style="display:flex;gap:8px;margin-top:8px">
        <button id="pause-button" style="flex:1;padding:5px;background:#171717;color:white;border:1px solid #777;font-size:14px;cursor:pointer">
            Pause
        </button>

        <button id="reset-button" style="flex:1;padding:5px;background:#171717;color:white;border:1px solid #777;font-size:14px;cursor:pointer">
            Reset
        </button>
    </div>
`;
if (infoPanel) {
    infoPanel.appendChild(controlsPanel);
} else {
    document.body.appendChild(controlsPanel);
}

const yearSlider = controlsPanel.querySelector("#year-slider");
const yearValue = controlsPanel.querySelector("#year-value");
const speedButton = controlsPanel.querySelector("#simulate-button");
const pauseButton = controlsPanel.querySelector("#pause-button");
const resetButton = controlsPanel.querySelector("#reset-button");

let paused = false;

pauseButton.addEventListener("click", () => {
    paused = !paused;
    pauseButton.textContent = paused ? "Play" : "Pause";
});

resetButton.addEventListener("click", () => {
    days = 0;
    fastForward = false;
    paused = false;

    trailPoints.length = 0;
    nextTrailDay = 0;
    trailUpdateTimer = 0;

    if (trailLine) {
        scene.remove(trailLine);
        trailLine.geometry.dispose();
        trailLine = null;
    }

    pauseButton.textContent = "Pause";

    speedButton.disabled = false;
    yearSlider.disabled = false;

    speedButton.style.opacity = "1";
    yearSlider.style.opacity = "1";

    speedButton.textContent = `Speed up ${selectedYears.toLocaleString()} Years`;

    dayCounter.textContent = "0 yr, 0 days";
});
yearSlider.addEventListener("input", () => {
    selectedYears = Number(yearSlider.value);
    yearValue.textContent = `${selectedYears.toLocaleString()} years`;
    speedButton.textContent = `Speed up ${selectedYears.toLocaleString()} Years`;
});

speedButton.addEventListener("click", () => {
    if (fastForward) return;

    historicalDuration = selectedYears * 365.25;
    fastForwardStart = days;
    fastForward = true;

    speedButton.disabled = true;
    yearSlider.disabled = true;
    speedButton.textContent = "Simulating...";
    speedButton.style.opacity = "0.6";
    yearSlider.style.opacity = "0.5";
});

const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05);

    if (!paused) {
        if (fastForward) {
            days = Math.min(days + delta * fastForwardSpeed,fastForwardStart + historicalDuration);
            if (days >= fastForwardStart + historicalDuration) {
                fastForward = false;
                speedButton.disabled = false;
                yearSlider.disabled = false;
                speedButton.style.opacity = "1";
                yearSlider.style.opacity = "1";
                speedButton.textContent = `Speed up ${selectedYears.toLocaleString()} Years`;
            }
        } else 
            days += delta * daysPerSecond;
    }

    dayCounter.textContent = formatElapsedTime(days);

    const theta = marsRate * days;
    const sunAngle = sunRate * days;

    const p = getDeferentPosition(theta);

    epicycle.position.copy(p);
    epicycleCenter.position.copy(p);

    const marsPosition = new THREE.Vector3(
        p.x + epicycleRadius * Math.cos(sunAngle),
        p.y + epicycleRadius * Math.sin(sunAngle),
        0
    );

    mars.position.copy(marsPosition);

    marsLabel.position.copy(
        marsPosition.clone().add(new THREE.Vector3(12, 12, 0))
    );

    updateLine(radiusLine, p, marsPosition);

    const sunPosition = new THREE.Vector3(
        earthPosition.x + sunOrbitRadius * Math.cos(sunAngle),
        earthPosition.y + sunOrbitRadius * Math.sin(sunAngle),
        0
    );

    sun.position.copy(sunPosition);

    sunLabel.position.copy(
        sunPosition.clone().add(new THREE.Vector3(14, 14, 0))
    );

    let addedTrailPoints = false;

    while (nextTrailDay <= days) {
        trailPoints.push(getMarsPosition(nextTrailDay));
        nextTrailDay += trailSampleInterval;
        addedTrailPoints = true;
    }

    trailUpdateTimer += delta;

    if (addedTrailPoints && trailUpdateTimer >= 0.1) {
        updateTrail();
        trailUpdateTimer = 0;
    }

    controls.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
}

animate();

window.addEventListener("resize", () => {
    const width = container.clientWidth;
    const height = container.clientHeight;

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    renderer.setSize(width, height);
    labelRenderer.setSize(width, height);
});
