
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";

const container = document.getElementById("scene");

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
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(window.innerWidth, window.innerHeight);
labelRenderer.domElement.style.position = "absolute";
labelRenderer.domElement.style.top = "0";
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
const fastForwardSpeed = 10000;
const historicalDuration = 16 * 365.25;

let fastForward = false;
let fastForwardStart = 0;
let nextTrailDay = 0;
const trailSampleInterval = 5;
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
let frame = 0;

const dayCounter = document.getElementById("day-counter");

const speedButton = document.createElement("button");
speedButton.textContent = "Speed Up";
speedButton.style.position = "absolute";
speedButton.style.bottom = "55px";
speedButton.style.left = "25px";
speedButton.style.padding = "10px 16px";
speedButton.style.background = "#111";
speedButton.style.color = "white";
speedButton.style.border = "1px solid white";
speedButton.style.fontSize = "14px";
speedButton.style.cursor = "pointer";
speedButton.style.zIndex = "10";
container.appendChild(speedButton);

speedButton.addEventListener("click", () => {
    if (!fastForward) {
        fastForward = true;
        fastForwardStart = days;
        speedButton.disabled = true;
    }
});

const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05);

    if (fastForward) {
        days = Math.min(
            days + delta * fastForwardSpeed,
            fastForwardStart + historicalDuration
        );

        if (days >= fastForwardStart + historicalDuration) {
            fastForward = false;
            speedButton.textContent = "Fast-Forwarded 16 years";
        }
    } else {
        days += delta * daysPerSecond;
    }

    if (dayCounter) {
        dayCounter.textContent = `Day ${Math.floor(days)}`;
    }

    const theta = marsRate * days;
    const sunAngle = sunRate * days;

    const p = getDeferentPosition(theta);

    epicycle.position.copy(p);
    epicycleCenter.position.copy(p);

    const phi = sunAngle;

    const marsPosition = new THREE.Vector3(
        p.x + epicycleRadius * Math.cos(phi),
        p.y + epicycleRadius * Math.sin(phi),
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
    if (addedTrailPoints)
        updateTrail();
    frame++;
    controls.update();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
}

animate();

window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(window.innerWidth, window.innerHeight);
    labelRenderer.setSize(window.innerWidth, window.innerHeight);
});
