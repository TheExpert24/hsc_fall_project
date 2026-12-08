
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
    2000
);

camera.position.set(0, -440, 600);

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
controls.minDistance = 200;
controls.maxDistance = 1200;

const R = 200;
const eccentricity = 35;
const epicycleRadius = 125;

const earthPosition = new THREE.Vector3(-eccentricity, 0, 0);
const equantPosition = new THREE.Vector3(eccentricity, 0, 0);

const white = new THREE.LineBasicMaterial({ color: 0xffffff });
const dimWhite = new THREE.LineBasicMaterial({ color: 0x888888 });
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

makeSphere(7, earthPosition, earthBlue);
makeLabel("Earth", earthPosition.clone().add(new THREE.Vector3(-12, -20, 0)));

makeSphere(4, equantPosition);
makeLabel("Equant", equantPosition.clone().add(new THREE.Vector3(8, -18, 0)));

makeLabel("Deferent", new THREE.Vector3(0, R + 12, 0));

makeLine(earthPosition, equantPosition, dimWhite);

const sunOrbitRadius = 150;
const sunOrbitSpeed = 0.15;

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
const sunOrbitLine = new THREE.Line(sunOrbitGeometry, dimWhite);
scene.add(sunOrbitLine);

const sun = makeSphere(13, earthPosition.clone(), sunMaterial);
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

const epicycleCenter = makeSphere(3, new THREE.Vector3(0, 0, 0));
const mars = makeSphere(8, new THREE.Vector3(0, 0, 0), marsRed);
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

let time = 0;
let frame = 0;

const daysPerRadian = 365 / (Math.PI * 2);
const dayCounter = document.getElementById("day-counter");

const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05);
    time += delta * 0.35;

    if (dayCounter) {
        dayCounter.textContent = `Day ${Math.floor(time * daysPerRadian)}`;
    }

    const theta = time;
    const p = getDeferentPosition(theta);

    epicycle.position.copy(p);
    epicycleCenter.position.copy(p);

    const phi = 2.5 * theta;

    const marsPosition = new THREE.Vector3(
        p.x + epicycleRadius * Math.cos(phi),
        p.y + epicycleRadius * Math.sin(phi),
        0
    );

    mars.position.copy(marsPosition);

    marsLabel.position.copy(
        marsPosition.clone().add(new THREE.Vector3(10, 10, 0))
    );

    updateLine(radiusLine, p, marsPosition);

    const sunAngle = time * sunOrbitSpeed;

    const sunPosition = new THREE.Vector3(
        earthPosition.x + sunOrbitRadius * Math.cos(sunAngle),
        earthPosition.y + sunOrbitRadius * Math.sin(sunAngle),
        0
    );

    sun.position.copy(sunPosition);

    sunLabel.position.copy(
        sunPosition.clone().add(new THREE.Vector3(12, 12, 0))
    );

    if (frame % 2 === 0) {
        trailPoints.push(marsPosition.clone());

        if (trailPoints.length > 1800) {
            trailPoints.shift();
        }

        updateTrail();
    }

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
