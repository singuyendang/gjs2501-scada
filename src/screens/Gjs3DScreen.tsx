import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Camera, Eye, Layers, RotateCcw } from 'lucide-react';
import { useGjsStore } from '../store/gjsStore.ts';
import type { FaceplateType } from '../types/scada.ts';

type CamPreset = 'full' | 'pcw' | 'exh' | 'top';

function makeSpriteLabel(text: string, subText: string, borderCol = '#38bdf8'): { sprite: THREE.Sprite; update: (t: string, s: string, col?: string) => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (t: string, s: string, col = borderCol) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(11, 19, 32, 0.88)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(t, canvas.width / 2, 40);

    ctx.fillStyle = col;
    ctx.font = 'bold 24px monospace';
    ctx.fillText(s, canvas.width / 2, 74);
    tex.needsUpdate = true;
  };
  draw(text, subText, borderCol);

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 0.72, 1);
  return { sprite, update: draw };
}

/** Exact COHR2401 6-blade impeller builder */
function makeScadaImpeller3D(radius: number): { rotor: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const rotor = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.5,
  });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.25, radius * 0.25, 0.08, 16), mat);
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);
  const bladeGeo = new THREE.BoxGeometry(radius * 0.78, radius * 0.22, 0.03);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const b = new THREE.Mesh(bladeGeo, mat);
    b.position.set(Math.cos(ang) * radius * 0.45, Math.sin(ang) * radius * 0.45, 0);
    b.rotation.z = ang + 0.35;
    rotor.add(b);
  }
  return { rotor, mat };
}

/** Exact COHR2401 Vertical In-Line Centrifugal Pump (Teal-Green Cast Body & 16-Fin Motor) */
function buildCohrPump(): { group: THREE.Group; statusMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const pumpTeal = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.34, metalness: 0.42 });
  const pumpTealDark = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.4, metalness: 0.48 });
  const pumpTealLight = new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.3, metalness: 0.38 });
  const guardMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.28, metalness: 0.85 });
  const boreMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 });

  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.78), pumpTealDark);
  basePlate.position.y = 0.04;
  group.add(basePlate);
  const pedCol = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.44), pumpTealDark);
  pedCol.position.y = 0.22;
  group.add(pedCol);

  const volute = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.28, 24), pumpTeal);
  volute.position.y = 0.48;
  volute.castShadow = true;
  group.add(volute);
  const volCover = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 0.1, 20), pumpTealLight);
  volCover.position.y = 0.66;
  group.add(volCover);

  const neckGeo = new THREE.CylinderGeometry(0.145, 0.165, 0.42, 16);
  neckGeo.rotateZ(Math.PI / 2);
  const flGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.06, 18);
  flGeo.rotateZ(Math.PI / 2);
  const boreGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.07, 14);
  boreGeo.rotateZ(Math.PI / 2);
  for (const dirX of [-1, 1]) {
    const neck = new THREE.Mesh(neckGeo, pumpTeal);
    neck.position.set(dirX * 0.42, 0.48, 0);
    group.add(neck);
    const fl = new THREE.Mesh(flGeo, pumpTealLight);
    fl.position.set(dirX * 0.62, 0.48, 0);
    group.add(fl);
    const bore = new THREE.Mesh(boreGeo, boreMat);
    bore.position.set(dirX * 0.625, 0.48, 0);
    group.add(bore);
  }

  const guardCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.28, 20), guardMat);
  guardCyl.position.y = 0.89;
  group.add(guardCyl);
  const motorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.84, 22), pumpTeal);
  motorCore.position.y = 1.52;
  motorCore.castShadow = true;
  group.add(motorCore);
  const finGeo = new THREE.BoxGeometry(0.024, 0.78, 0.09);
  for (let fi = 0; fi < 16; fi++) {
    const ang = (fi / 16) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, pumpTealLight);
    fin.position.set(Math.cos(ang) * 0.34, 1.52, Math.sin(ang) * 0.34);
    fin.rotation.y = -ang + Math.PI / 2;
    group.add(fin);
  }
  const termBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.26), pumpTealDark);
  termBox.position.set(0.39, 1.5, 0);
  group.add(termBox);
  const fanCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.34, 0.3, 24), pumpTealLight);
  fanCowl.position.y = 2.09;
  group.add(fanCowl);

  const statusMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.55, roughness: 0.25 });
  const statusCollar = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.036, 8, 24), statusMat);
  statusCollar.rotation.x = Math.PI / 2;
  statusCollar.position.y = 1.95;
  group.add(statusCollar);

  return { group, statusMat };
}

/** Exact COHR2401 Royal-Blue Plate Heat Exchanger (PHE E-601) */
function buildCohrPhe(): THREE.Group {
  const group = new THREE.Group();
  const w = 1.25;
  const h = 2.1;
  const d = 1.4;
  const blueFrame = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.34, metalness: 0.45 });
  const platePackMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.76 });
  const rodMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.24, metalness: 0.85 });

  const fixedPlate = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, h, 0.16), blueFrame);
  fixedPlate.position.set(0, h / 2, d * 0.36);
  fixedPlate.castShadow = true;
  group.add(fixedPlate);
  const movePlate = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, h * 0.96, 0.14), blueFrame);
  movePlate.position.set(0, h * 0.48, -d * 0.08);
  group.add(movePlate);
  const rearCol = new THREE.Mesh(new THREE.BoxGeometry(0.18, h * 0.96, 0.16), blueFrame);
  rearCol.position.set(0, h * 0.48, -d * 0.44);
  group.add(rearCol);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, h * 0.86, Math.abs(d * 0.44) - 0.12), platePackMat);
  pack.position.set(0, h * 0.5, d * 0.14);
  pack.castShadow = true;
  group.add(pack);

  const boltGeo = new THREE.CylinderGeometry(0.028, 0.028, d * 0.92, 8);
  boltGeo.rotateX(Math.PI / 2);
  for (const bx of [-w * 0.44, w * 0.44]) {
    for (const by of [0.35, 0.85, 1.35, 1.85]) {
      const bolt = new THREE.Mesh(boltGeo, rodMat);
      bolt.position.set(bx, by, 0);
      group.add(bolt);
    }
  }
  return group;
}

/** Exact COHR2401 Stainless-Steel Metal Bag Filter (FLT-601) */
function buildCohrMetalFilter(): THREE.Group {
  const group = new THREE.Group();
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.86 });
  const ssTrim = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.78 });
  const r = 0.34;
  const legH = 0.42;
  const bodyH = 1.25;

  for (let li = 0; li < 3; li++) {
    const ang = (li / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, legH + 0.18, 0.07), ssTrim);
    leg.position.set(Math.cos(ang) * (r + 0.06), (legH + 0.18) / 2, Math.sin(ang) * (r + 0.06));
    group.add(leg);
  }
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, bodyH, 22), ssMat);
  body.position.y = legH + bodyH / 2;
  body.castShadow = true;
  group.add(body);
  const lidCollar = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.18, r * 1.18, 0.12, 22), ssTrim);
  lidCollar.position.y = legH + bodyH + 0.05;
  group.add(lidCollar);
  const lidDome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), ssMat);
  lidDome.scale.set(1, 0.45, 1);
  lidDome.position.y = legH + bodyH + 0.1;
  group.add(lidDome);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12, Math.PI), ssMat);
  handle.position.y = legH + bodyH + 0.28;
  group.add(handle);
  return group;
}

/** Exact COHR2401 Grey Air Separator (A-601) */
function buildCohrAirSeparator(): THREE.Group {
  const group = new THREE.Group();
  const sepGrey = new THREE.MeshStandardMaterial({ color: 0xb0b8c2, roughness: 0.38, metalness: 0.42 });
  const sepFlange = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.42, metalness: 0.5 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.78 });
  const redHandle = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const r = 0.34;
  const bodyH = 1.1;

  for (const lx of [-0.22, 0.22]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), sepFlange);
    leg.position.set(lx, 0.18, 0);
    group.add(leg);
  }
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, bodyH, 22), sepGrey);
  body.position.y = 0.34 + bodyH / 2;
  body.castShadow = true;
  group.add(body);
  const topDome = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), sepGrey);
  topDome.scale.set(1, 0.36, 1);
  topDome.position.y = 0.34 + bodyH;
  group.add(topDome);
  const brassVent = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.34, 12), brassMat);
  brassVent.position.y = 0.34 + bodyH + r * 0.38 + 0.15;
  group.add(brassVent);
  const redLever = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.08), redHandle);
  redLever.position.set(0.1, 0.34 + bodyH + r * 0.38 + 0.14, 0);
  group.add(redLever);
  return group;
}

/** Exact COHR2401 Stainless Expansion Tank (TK-601) */
function buildCohrTank(): THREE.Group {
  const group = new THREE.Group();
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.22, metalness: 0.82 });
  const ssDark = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.78 });
  const r = 0.56;
  const legH = 0.45;
  const cylH = 1.45;

  for (let li = 0; li < 3; li++) {
    const ang = (li / 3) * Math.PI * 2 + Math.PI / 6;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.04, legH + 0.16, 10), ssDark);
    leg.position.set(Math.cos(ang) * r * 0.78, (legH + 0.16) / 2, Math.sin(ang) * r * 0.78);
    group.add(leg);
  }
  const solidShell = new THREE.Mesh(new THREE.CylinderGeometry(r, r, cylH, 24), ssMat);
  solidShell.position.y = legH + 0.08 + cylH / 2;
  solidShell.castShadow = true;
  group.add(solidShell);
  const topHead = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), ssMat);
  topHead.scale.set(1, 0.36, 1);
  topHead.position.y = legH + 0.08 + cylH;
  group.add(topHead);
  const hatch = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.25, r * 0.25, 0.14, 16), ssDark);
  hatch.position.set(-r * 0.28, legH + 0.08 + cylH + r * 0.34, 0.1);
  group.add(hatch);
  return group;
}

/** Exact COHR2401 Teal-Green Centrifugal Exhaust Blower (FA-11002A) with spinning impeller & flexible canvas bellows */
function buildCohrExhaustFan(): { group: THREE.Group; rotor: THREE.Group; statusMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const fanTeal = new THREE.MeshStandardMaterial({ color: 0x158068, roughness: 0.36, metalness: 0.42 });
  const fanTealDark = new THREE.MeshStandardMaterial({ color: 0x0f5f4e, roughness: 0.44, metalness: 0.48 });
  const motorSlate = new THREE.MeshStandardMaterial({ color: 0x2c4a58, roughness: 0.38, metalness: 0.52 });
  const rimRed = new THREE.MeshStandardMaterial({ color: 0x993b30, roughness: 0.45, metalness: 0.3 });
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0x272b33, roughness: 0.85, metalness: 0.08 });
  const clampSteel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.8 });

  const scrollX = -0.28;
  const axisY = 1.05;

  const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 1.1), fanTealDark);
  baseFrame.position.set(0.18, 0.05, 0);
  group.add(baseFrame);
  const motorDeck = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 1.04), fanTeal);
  motorDeck.position.set(0.5, 0.68, 0);
  group.add(motorDeck);

  const drvMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.88, 20), motorSlate);
  drvMotor.rotation.z = Math.PI / 2;
  drvMotor.position.set(0.52, axisY, 0);
  drvMotor.castShadow = true;
  group.add(drvMotor);

  const scrollDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.58, 26), fanTeal);
  scrollDrum.rotation.z = Math.PI / 2;
  scrollDrum.position.set(scrollX, axisY, 0);
  scrollDrum.castShadow = true;
  group.add(scrollDrum);

  const inBell = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.08, 20), rimRed);
  inBell.rotation.z = Math.PI / 2;
  inBell.position.set(scrollX - 0.46, axisY, 0);
  group.add(inBell);

  const impHolder = new THREE.Group();
  impHolder.position.set(scrollX - 0.48, axisY, 0);
  const impInner = makeScadaImpeller3D(0.34);
  impInner.rotor.rotation.y = -Math.PI / 2;
  impHolder.add(impInner.rotor);
  group.add(impHolder);

  // Flexible pleated canvas connector ("bạt mềm ống gió") on intake
  const canvasIn = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.86, 0.86), canvasMat);
  canvasIn.position.set(scrollX - 0.7, axisY, 0);
  group.add(canvasIn);
  const clampB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.96), clampSteel);
  clampB.position.set(scrollX - 0.88, axisY, 0);
  group.add(clampB);

  // Vertical discharge throat + top flexible canvas connector climbing to roof stack
  const topThroat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.68), fanTeal);
  topThroat.position.set(scrollX, axisY + 0.56, 0.22);
  group.add(topThroat);
  const topCanvas = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 0.72), canvasMat);
  topCanvas.position.set(scrollX, axisY + 1.18, 0.22);
  group.add(topCanvas);

  return { group, rotor: impHolder, statusMat: impInner.mat };
}

function addPipePath(parent: THREE.Group, pts: [number, number, number][], radius: number, colorHex: number) {
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.45 });
  for (let i = 0; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(...pts[i]);
    const b = new THREE.Vector3(...pts[i + 1]);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.001) continue;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 12), mat);
    cyl.position.copy(a).addScaledVector(dir, 0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    parent.add(cyl);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.06, 10, 10), mat);
    elbow.position.copy(b);
    parent.add(elbow);
  }
}

export const Gjs3DScreen: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const openFaceplate = useGjsStore((s) => s.openFaceplate);
  const [camPreset, setCamPreset] = useState<CamPreset>('full');
  const [showShell, setShowShell] = useState(true);
  const [showPcw, setShowPcw] = useState(true);
  const [showExh, setShowExh] = useState(true);

  const shellRef = useRef<THREE.Group | null>(null);
  const pcwRef = useRef<THREE.Group | null>(null);
  const exhRef = useRef<THREE.Group | null>(null);
  const camTargetRef = useRef<{ pos: THREE.Vector3; look: THREE.Vector3 } | null>(null);

  useEffect(() => {
    if (shellRef.current) shellRef.current.visible = showShell;
  }, [showShell]);
  useEffect(() => {
    if (pcwRef.current) pcwRef.current.visible = showPcw;
  }, [showPcw]);
  useEffect(() => {
    if (exhRef.current) exhRef.current.visible = showExh;
  }, [showExh]);

  const applyPreset = (p: CamPreset) => {
    setCamPreset(p);
    if (p === 'full') camTargetRef.current = { pos: new THREE.Vector3(12, 8.5, 13), look: new THREE.Vector3(0, 2.2, 0) };
    else if (p === 'pcw') camTargetRef.current = { pos: new THREE.Vector3(-4.5, 3.6, 8.5), look: new THREE.Vector3(-4.2, 1.3, 0.5) };
    else if (p === 'exh') camTargetRef.current = { pos: new THREE.Vector3(6.8, 7.6, 8.2), look: new THREE.Vector3(3.2, 4.8, -1.2) };
    else camTargetRef.current = { pos: new THREE.Vector3(0, 19, 0.5), look: new THREE.Vector3(0, 1, 0) };
  };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1320);

    const camera = new THREE.PerspectiveCamera(45, el.clientWidth / Math.max(1, el.clientHeight), 0.1, 120);
    camera.position.set(12, 8.5, 13);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(0, 2.2, 0);

    // Lighting
    scene.add(new THREE.AmbientLight(0xdbeafe, 0.9));
    const sun = new THREE.DirectionalLight(0xffffff, 1.45);
    sun.position.set(12, 18, 10);
    sun.castShadow = true;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x38bdf8, 0.45);
    fill.position.set(-10, 8, -8);
    scene.add(fill);

    // Architectural Floor 1 Shell (Indoor Machine Room + Production Bays + Ceiling Truss EL +4.2m)
    const shellGrp = new THREE.Group();
    shellRef.current = shellGrp;
    scene.add(shellGrp);

    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.2, 11),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
    );
    floorSlab.position.set(0, -0.1, 0);
    floorSlab.receiveShadow = true;
    shellGrp.add(floorSlab);

    const grid = new THREE.GridHelper(20, 20, 0x475569, 0x1e293b);
    grid.position.y = 0.01;
    shellGrp.add(grid);

    // PCW Indoor Machine Room Epoxy Pad (Left half X = -9.2..-0.4)
    const pcwPad = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 0.06, 8.6),
      new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.55, transparent: true, opacity: 0.45 })
    );
    pcwPad.position.set(-4.8, 0.03, 0);
    shellGrp.add(pcwPad);

    // Translucent Building Partition & Ceiling Deck (EL +4.2m)
    const ceilingSlab = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.14, 11),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.18, roughness: 0.4 })
    );
    ceilingSlab.position.set(0, 4.2, 0);
    shellGrp.add(ceilingSlab);

    // Structural Steel Columns supporting the +4.2m Ceiling
    const colMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
    for (const cx of [-9.5, -0.5, 4.5, 9.5]) {
      for (const cz of [-5, 5]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.2, 0.24), colMat);
        col.position.set(cx, 2.1, cz);
        shellGrp.add(col);
      }
    }

    // Clickable Raycast Registry
    const clickables: { mesh: THREE.Object3D; type: FaceplateType; tag: string; title: string }[] = [];
    const registerClick = (obj: THREE.Object3D, type: FaceplateType, tag: string, title: string) => {
      clickables.push({ mesh: obj, type, tag, title });
    };

    // =========================================================================
    // GROUP 1: FLOOR-1 INDOOR PCW SKID (COHR2401 Authentic Equipment Meshes)
    // =========================================================================
    const pcwGrp = new THREE.Group();
    pcwRef.current = pcwGrp;
    scene.add(pcwGrp);

    // E-601 Royal-Blue PHE
    const phe = buildCohrPhe();
    phe.position.set(-7.6, 0, 0.6);
    pcwGrp.add(phe);
    registerClick(phe, 'Fpl_Sensor', 'B1F_TT10601', 'Fpl_TIT · B1F_TT10601 (PHE E-601 Outlet)');

    // FLT-601 Stainless Bag Filter
    const flt = buildCohrMetalFilter();
    flt.position.set(-5.8, 0, 0.6);
    pcwGrp.add(flt);

    // P-601 Teal-Green Vertical Centrifugal VFD Pump
    const p601Obj = buildCohrPump();
    p601Obj.group.position.set(-4.0, 0, 0.6);
    pcwGrp.add(p601Obj.group);
    registerClick(p601Obj.group, 'Fpl_VFD', 'B1F_P601', 'Fpl_VFD · B1F_P601 (PCW Pump)');

    // A-601 Air Separator
    const airSep = buildCohrAirSeparator();
    airSep.position.set(-2.2, 0, 0.6);
    pcwGrp.add(airSep);

    // TK-601 Stainless Expansion Tank
    const tank = buildCohrTank();
    tank.position.set(-1.8, 0, -2.2);
    pcwGrp.add(tank);

    // S7-1217C PLC Control Cabinet inside Floor-1 PCW Room
    const plcCab = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.9, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.4 })
    );
    plcCab.position.set(-8.6, 0.95, -3.4);
    pcwGrp.add(plcCab);

    // TCV-10602 Modulating Valve Actuator on CHW inlet to E-601
    const tcvMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.42, 16),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.45 })
    );
    tcvMesh.position.set(-7.6, 0.65, 2.2);
    pcwGrp.add(tcvMesh);
    registerClick(tcvMesh, 'Fpl_CVAL', 'B1F_TCV10602', 'Fpl_CVAL · B1F_TCV10602');

    // Orthogonal 3D PCW Cyan Supply & Dark Teal Return Piping
    const pcwSupplyPts: [number, number, number][] = [
      [-7.6, 1.85, 1.2], [-7.6, 2.8, 1.2], [7.8, 2.8, 1.2], [7.8, 2.8, -1.8],
    ];
    addPipePath(pcwGrp, pcwSupplyPts, 0.085, 0x00cfe8);

    const pcwReturnPts: [number, number, number][] = [
      [7.8, 2.35, -1.8], [7.8, 2.35, 0.6], [-2.2, 2.35, 0.6], [-2.2, 0.55, 0.6], [-4.0, 0.48, 0.6], [-5.8, 0.56, 0.6], [-7.6, 0.56, 0.6],
    ];
    addPipePath(pcwGrp, pcwReturnPts, 0.085, 0x009999);
    // Tank stub
    addPipePath(pcwGrp, [[-1.8, 0.55, -2.2], [-2.2, 0.55, 0.6]], 0.07, 0x009999);

    // =========================================================================
    // GROUP 2: FLOOR-1 OVERHEAD CEILING EXHAUST DUCT (Y = 4.5 m) + F-11002A + FA-11002A
    // =========================================================================
    const exhGrp = new THREE.Group();
    exhRef.current = exhGrp;
    scene.add(exhGrp);

    const ductMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.35 });
    // Main Ceiling Rectangular Exhaust Duct running along ceiling above Floor-1 rooms
    const mainDuct = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.62, 0.68), ductMat);
    mainDuct.position.set(-1.4, 4.9, -1.2);
    mainDuct.castShadow = true;
    exhGrp.add(mainDuct);

    // 4 Vertical Riser Ducts pulling exhaust up from Floor-1 Production Rooms into Ceiling Duct
    for (const rx of [-6.0, -2.5, 1.0, 3.4]) {
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.6, 14), ductMat);
      riser.position.set(rx, 3.1, -1.2);
      exhGrp.add(riser);
    }

    // Inline Carbon Filter Box F-11002A on Ceiling Duct
    const filterBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.15, 1.25),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.6 })
    );
    filterBox.position.set(4.8, 5.1, -1.2);
    filterBox.castShadow = true;
    exhGrp.add(filterBox);
    registerClick(filterBox, 'Fpl_Sensor', 'B1F_PIT11003', 'Fpl_PIT_Pa · B1F_PIT11003 (Carbon Filter / Duct)');

    // Ceiling Steel Mounting Skid + Authentic COHR2401 Exhaust Fan FA-11002A!
    const fanObj = buildCohrExhaustFan();
    fanObj.group.position.set(7.1, 4.3, -1.2);
    exhGrp.add(fanObj.group);
    registerClick(fanObj.group, 'Fpl_VFD', 'B1F_FA11002A', 'Fpl_VFD · B1F_FA11002A (Ceiling Exhaust Fan)');

    // Roof Exhaust Discharge Stack rising vertically out of FA-11002A
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.2, 0.68), ductMat);
    stack.position.set(6.82, 7.6, -0.98);
    exhGrp.add(stack);

    // Animated 3D Flow Particles (Cyan for PCW Supply, Amber-Red for Ceiling EXH)
    const pcwDrops: THREE.Mesh[] = [];
    const dropGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let i = 0; i < 12; i++) {
      const d = new THREE.Mesh(dropGeo, dropMat);
      pcwGrp.add(d);
      pcwDrops.push(d);
    }
    const exhDrops: THREE.Mesh[] = [];
    const exhDropMat = new THREE.MeshBasicMaterial({ color: 0xfca5a5 });
    for (let i = 0; i < 12; i++) {
      const d = new THREE.Mesh(dropGeo, exhDropMat);
      exhGrp.add(d);
      exhDrops.push(d);
    }

    // Live 3D Floating Sprite Labels
    const lblP601 = makeSpriteLabel('P-601 (VFD)', '38.5 Hz', '#22c55e');
    lblP601.sprite.position.set(-4.0, 3.0, 0.6);
    pcwGrp.add(lblP601.sprite);

    const lblPhe = makeSpriteLabel('E-601 · TT-10601', '22.0 °C', '#38bdf8');
    lblPhe.sprite.position.set(-7.6, 2.85, 0.6);
    pcwGrp.add(lblPhe.sprite);

    const lblFa = makeSpriteLabel('FA-11002A (CEILING)', '36.0 Hz', '#22c55e');
    lblFa.sprite.position.set(7.1, 6.8, -1.2);
    exhGrp.add(lblFa.sprite);

    const lblPit = makeSpriteLabel('F-11002A · PIT-11003', '-350 Pa', '#f87171');
    lblPit.sprite.position.set(4.8, 6.45, -1.2);
    exhGrp.add(lblPit.sprite);

    // Raycaster for Click/Tap -> WinCC Faceplate
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const targets = clickables.map((c) => c.mesh);
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        let cur: THREE.Object3D | null = hits[0].object;
        while (cur) {
          const found = clickables.find((c) => c.mesh === cur);
          if (found) {
            openFaceplate(found.type, found.tag, found.title);
            break;
          }
          cur = cur.parent;
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize Observer
    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / Math.max(1, el.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // Animation Loop (syncs directly with live Zustand plant state)
    let rafId = 0;
    let flowT = 0;
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const st = useGjsStore.getState().plant;
      const p601 = st.equipment['B1F_P601'];
      const fa = st.equipment['B1F_FA11002A'];
      const tt1 = st.sensors['B1F_TT10601'];
      const pit = st.sensors['B1F_PIT11003'];

      flowT += 0.012;

      // Update P-601 collar color & PCW flow particles
      const pCol = p601.faulted ? 0xef4444 : p601.status === 'RUNNING' ? 0x22c55e : 0x64748b;
      p601Obj.statusMat.color.setHex(pCol);
      p601Obj.statusMat.emissive.setHex(pCol);

      const pRun = p601.status === 'RUNNING';
      pcwDrops.forEach((d, idx) => {
        d.visible = pRun;
        if (!pRun) return;
        const u = (flowT * (p601.frequencyHz / 35) + idx / pcwDrops.length) % 1;
        d.position.set(-7.6 + u * 15.4, 2.8, 1.2);
      });

      // Spin FA-11002A coaxial 6-blade impeller & update ceiling exhaust particles
      const faCol = fa.faulted ? 0xef4444 : fa.status === 'RUNNING' ? 0x22c55e : 0x64748b;
      fanObj.statusMat.color.setHex(faCol);
      fanObj.statusMat.emissive.setHex(faCol);
      if (fa.status === 'RUNNING' && !fa.faulted) {
        fanObj.rotor.rotation.x += 0.06 + (fa.frequencyHz / 50) * 0.22;
      }

      const faRun = fa.status === 'RUNNING';
      exhDrops.forEach((d, idx) => {
        d.visible = faRun;
        if (!faRun) return;
        const u = (flowT * (fa.frequencyHz / 32) + idx / exhDrops.length) % 1;
        d.position.set(-7.0 + u * 13.8, 4.9, -1.2);
      });

      // Update floating 3D sprite labels every ~15 frames
      if (Math.floor(flowT * 60) % 15 === 0) {
        lblP601.update('P-601 (1F INDOOR)', p601.faulted ? 'FAULT' : `${p601.frequencyHz.toFixed(1)} Hz`, p601.faulted ? '#ef4444' : '#22c55e');
        lblPhe.update('E-601 · TT-10601', `${tt1.pv.toFixed(1)} °C`, '#38bdf8');
        lblFa.update('FA-11002A (CEILING)', fa.faulted ? 'FAULT' : `${fa.frequencyHz.toFixed(1)} Hz`, fa.faulted ? '#ef4444' : '#22c55e');
        lblPit.update('F-11002A · PIT-11003', `${pit.pv.toFixed(0)} Pa`, '#f87171');
      }

      // Smooth camera preset lerp
      if (camTargetRef.current) {
        camera.position.lerp(camTargetRef.current.pos, 0.09);
        controls.target.lerp(camTargetRef.current.look, 0.09);
        if (camera.position.distanceTo(camTargetRef.current.pos) < 0.08) {
          camTargetRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
    };
  }, [openFaceplate]);

  return (
    <div className="p-2.5 md:p-3 space-y-2 pb-20 md:pb-3 h-full flex flex-col font-mono text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xs md:text-sm font-bold text-white">
            GJS2501 3D Digital Twin — Floor 1 Indoor PCW Skid + Overhead Ceiling EXH (`FA-11002A`)
          </h1>
          <p className="text-[10.5px] text-slate-400">
            COHR2401 3D Equipment Models · Drag to Orbit · Scroll/Pinch to Zoom · Click any 3D machine to open WinCC Faceplate
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['full', 'Full Floor 1'],
              ['pcw', 'PCW Machine Rm'],
              ['exh', 'Ceiling EXH Duct'],
              ['top', 'Top Plan'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => applyPreset(id)}
              className={`px-2 py-1 rounded border text-[10.5px] font-bold flex items-center gap-1 cursor-pointer ${
                camPreset === id
                  ? 'bg-cyan-600 border-cyan-300 text-white'
                  : 'bg-[#0f1a2d] border-[#223552] text-slate-300 hover:text-white'
              }`}
            >
              <Camera className="w-3 h-3" /> {label}
            </button>
          ))}
          <button
            onClick={() => applyPreset('full')}
            className="p-1.5 rounded bg-[#0f1a2d] border border-[#223552] text-slate-300 hover:text-white cursor-pointer"
            title="Reset Camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Layer Visibility Bar */}
      <div className="flex flex-wrap items-center gap-2 text-[10.5px] bg-[#0f1a2d] border border-[#223552] rounded px-2.5 py-1.5">
        <span className="text-slate-400 font-bold flex items-center gap-1"><Layers className="w-3.5 h-3.5" /> Layers:</span>
        <button onClick={() => setShowShell(!showShell)} className={`px-2 py-0.5 rounded border font-bold cursor-pointer flex items-center gap-1 ${showShell ? 'bg-slate-700 border-slate-400 text-white' : 'bg-slate-900 border-slate-700 text-slate-500'}`}>
          <Eye className="w-3 h-3" /> Building Shell (1F + Ceiling)
        </button>
        <button onClick={() => setShowPcw(!showPcw)} className={`px-2 py-0.5 rounded border font-bold cursor-pointer flex items-center gap-1 ${showPcw ? 'bg-cyan-900 border-cyan-400 text-cyan-100' : 'bg-slate-900 border-slate-700 text-slate-500'}`}>
          <Eye className="w-3 h-3" /> PCW Indoor Skid
        </button>
        <button onClick={() => setShowExh(!showExh)} className={`px-2 py-0.5 rounded border font-bold cursor-pointer flex items-center gap-1 ${showExh ? 'bg-rose-900 border-rose-400 text-rose-100' : 'bg-slate-900 border-slate-700 text-slate-500'}`}>
          <Eye className="w-3 h-3" /> Ceiling EXH Duct &amp; FA-11002A
        </button>
      </div>

      <div
        ref={mountRef}
        className="flex-1 min-h-[420px] md:min-h-[520px] rounded-md border-2 border-[#263f63] overflow-hidden relative shadow-2xl"
      />
    </div>
  );
};
