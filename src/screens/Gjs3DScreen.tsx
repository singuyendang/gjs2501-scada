import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  ExternalLink,
  Eye,
  Layers,
  Play,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useGjsStore } from '../store/gjsStore.ts';
import { useTrainingStore } from '../store/trainingStore.ts';
import { SOP_MANUALS, type Gjs3DCamPreset } from '../training/sopManual.ts';
import { TRAINING_CHALLENGES } from '../training/trainingScenarios.ts';
import type { FaceplateType } from '../types/scada.ts';

function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function makeSpriteLabel(
  text: string,
  subText: string,
  borderCol = '#38bdf8'
): { sprite: THREE.Sprite; update: (t: string, s: string, col?: string) => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const draw = (t: string, s: string, col = borderCol) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(11, 19, 32, 0.90)';
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 25px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(t, canvas.width / 2, 39);

    ctx.fillStyle = col;
    ctx.font = 'bold 23px monospace';
    ctx.fillText(s, canvas.width / 2, 74);
    tex.needsUpdate = true;
  };
  draw(text, subText, borderCol);

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.68, 1);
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

/** Exact COHR2401 Vertical In-Line Centrifugal Pump (Rear Suction -X, Front Discharge +X at Y=0.48) */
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

  // Horizontal Suction (-X = -0.62) & Discharge (+X = +0.62) at Y = 0.48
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

  const statusMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });
  const statusCollar = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.036, 8, 24), statusMat);
  statusCollar.rotation.x = Math.PI / 2;
  statusCollar.position.y = 1.95;
  group.add(statusCollar);

  return { group, statusMat };
}

/**
 * Exact COHR2401 Royal-Blue Plate Heat Exchanger (PHE E-601) with 4 Front-Face (+Z) Flanged Nozzles:
 *  - LEFT column (x = -0.34): Bottom (y=0.56) CHWS In, Top (y=1.72) CHWR Out via TCV-10602
 *  - RIGHT column (x = +0.34): Bottom (y=0.56) PCW Warm In from FLT-601, Top (y=1.72) PCW Cold Out -> TT-10602 -> FIT-10601
 */
function buildCohrPhe(): THREE.Group {
  const group = new THREE.Group();
  const w = 1.32;
  const h = 2.2;
  const d = 1.44;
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

  // 4 Front-face flanged ports at z = +0.62..+0.72
  const stubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.22, 16);
  stubGeo.rotateX(Math.PI / 2);
  const flGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.04, 16);
  flGeo.rotateX(Math.PI / 2);
  const portSpecs: [number, number, number][] = [
    [-0.34, 0.56, 0x009999], // Bottom-Left: CHW Supply In
    [-0.34, 1.72, 0x00cfe8], // Top-Left: CHW Return Out
    [0.34, 0.56, 0x009999],  // Bottom-Right: PCW Warm In
    [0.34, 1.72, 0x00cfe8],  // Top-Right: PCW Cold Out
  ];
  for (const [px, py, col] of portSpecs) {
    const pMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.5 });
    const stub = new THREE.Mesh(stubGeo, pMat);
    stub.position.set(px, py, 0.62);
    group.add(stub);
    const fl = new THREE.Mesh(flGeo, rodMat);
    fl.position.set(px, py, 0.72);
    group.add(fl);
  }
  return group;
}

/** Exact COHR2401 Stainless-Steel Bag Filter (FLT-601) with Upper-Left Inlet (-X, Y=1.42) & Lower-Right Outlet (+X, Y=0.56) */
function buildCohrMetalFilter(): THREE.Group {
  const group = new THREE.Group();
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.86 });
  const ssTrim = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.78 });
  const r = 0.34;
  const legH = 0.42;
  const bodyH = 1.28;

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

  // Exact side nozzle flanges: Upper-Left Inlet (-X, Y=1.42) & Lower-Right Outlet (+X, Y=0.56)
  const stubGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.26, 14);
  stubGeo.rotateZ(Math.PI / 2);
  const inStub = new THREE.Mesh(stubGeo, ssTrim);
  inStub.position.set(-0.42, 1.42, 0);
  group.add(inStub);
  const outStub = new THREE.Mesh(stubGeo, ssTrim);
  outStub.position.set(0.42, 0.56, 0);
  group.add(outStub);

  // DPG-10501 Mechanical Dial Gauge on top
  const dialFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.04, 16),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 })
  );
  dialFace.rotation.x = Math.PI / 2;
  dialFace.position.set(0, legH + bodyH + 0.45, 0);
  group.add(dialFace);
  return group;
}

/** Exact COHR2401 Grey Air Separator (A-601) with opposing horizontal flanges at Y=0.48 */
function buildCohrAirSeparator(): THREE.Group {
  const group = new THREE.Group();
  const sepGrey = new THREE.MeshStandardMaterial({ color: 0xb0b8c2, roughness: 0.38, metalness: 0.42 });
  const sepFlange = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.42, metalness: 0.5 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.78 });
  const redHandle = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const r = 0.36;
  const bodyH = 1.15;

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

/** Exact COHR2401 Stainless Expansion Tank (TK-601 · 1000L) */
function buildCohrTank(): THREE.Group {
  const group = new THREE.Group();
  const ssMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.22, metalness: 0.82 });
  const ssDark = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.78 });
  const r = 0.58;
  const legH = 0.45;
  const cylH = 1.52;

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

/**
 * Exact COHR2401 3D Industrial Valves (100% Faithful to Plant3DCanvas.tsx lines 4658-4787):
 *  - 'control' (TCV-10602): JOHNSON CONTROLS VPMA LINEAR CONTROL VALVE
 *      Bright Cyan Flanged Globe Body + Bonnet + Twin Chrome Yoke + Spring Bellows + Grey/Blue Actuator + LED Ring
 *  - 'xv' (XV-10601..10604): JOHNSON CONTROLS BRASS BALL VALVE + GREY/BLUE ROTARY ACTUATOR
 *      Hex Brass Ball Body + Brass Neck + Grey Box + Blue Cap + Black Manual Handle + LED Ring
 */
function buildCohrValve3D(
  style: 'control' | 'xv',
  orientation: 'vertical' | 'horizontal_x' | 'horizontal_z',
  shortLabel: string
): { group: THREE.Group; actMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const valveCore = new THREE.Group();
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.82 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 });
  const actMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x15803d,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.35,
  });

  if (style === 'control') {
    const jcCyan = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.32, metalness: 0.35 });
    const jcGrey = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.35 });
    const jcBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.25 });

    const bodyCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.4, 16), jcCyan);
    valveCore.add(bodyCyl);
    for (const fy of [-0.2, 0.2]) {
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 16), jcCyan);
      fl.position.y = fy;
      valveCore.add(fl);
    }
    const bonnet = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.15, 14), jcCyan);
    bonnet.rotation.z = Math.PI / 2;
    bonnet.position.set(0.18, 0, 0);
    valveCore.add(bonnet);
    for (const yz of [-0.075, 0.075]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), chromeMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0.38, 0, yz);
      valveCore.add(rod);
    }
    const bellows = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 12), darkMat);
    bellows.rotation.z = Math.PI / 2;
    bellows.position.set(0.44, 0, 0);
    valveCore.add(bellows);
    const headBase = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.22), jcGrey);
    headBase.position.set(0.58, 0, 0);
    valveCore.add(headBase);
    const headTop = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.2), jcBlue);
    headTop.position.set(0.68, 0, 0);
    valveCore.add(headTop);
    const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 8, 16), actMat);
    ledRing.rotation.x = Math.PI / 2;
    valveCore.add(ledRing);
  } else {
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.28, metalness: 0.78 });
    const jcGrey = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.3 });
    const jcBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.3, metalness: 0.25 });

    const hexBody = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.38, 6), brassMat);
    valveCore.add(hexBody);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.15, 10), brassMat);
    neck.rotation.z = Math.PI / 2;
    neck.position.set(0.18, 0, 0);
    valveCore.add(neck);
    const greyBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.22), jcGrey);
    greyBox.position.set(0.35, 0.03, 0);
    valveCore.add(greyBox);
    const blueCap = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.2, 0.23), jcBlue);
    blueCap.position.set(0.44, 0.08, 0);
    valveCore.add(blueCap);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.15, 0.065), darkMat);
    lever.position.set(0.49, -0.05, 0);
    valveCore.add(lever);
    const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.026, 8, 16), actMat);
    ledRing.rotation.x = Math.PI / 2;
    valveCore.add(ledRing);
  }

  if (orientation === 'horizontal_z') {
    valveCore.rotation.set(0, Math.PI / 2, Math.PI / 2);
  } else if (orientation === 'horizontal_x') {
    valveCore.rotation.set(0, 0, Math.PI / 2);
  }
  group.add(valveCore);

  const tagSp = makeSpriteLabel(shortLabel, style === 'control' ? 'JC VPMA' : 'JC XV', style === 'control' ? '#0ea5e9' : '#eab308');
  tagSp.sprite.scale.set(1.45, 0.42, 1);
  tagSp.sprite.position.set(orientation === 'vertical' ? 0.72 : 0, orientation === 'vertical' ? 0.3 : 0.85, 0);
  group.add(tagSp.sprite);

  return { group, actMat };
}

/** Exact COHR2401 Teal-Green Centrifugal Exhaust Blower (FA-11002A) */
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

  const canvasIn = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.86, 0.86), canvasMat);
  canvasIn.position.set(scrollX - 0.7, axisY, 0);
  group.add(canvasIn);
  const clampB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.96), clampSteel);
  clampB.position.set(scrollX - 0.88, axisY, 0);
  group.add(clampB);

  const topThroat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.68), fanTeal);
  topThroat.position.set(scrollX, axisY + 0.56, 0.22);
  group.add(topThroat);
  const topCanvas = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 0.72), canvasMat);
  topCanvas.position.set(scrollX, axisY + 1.18, 0.22);
  group.add(topCanvas);

  return { group, rotor: impHolder, statusMat: impInner.mat };
}

interface FlowTrack {
  pts: THREE.Vector3[];
  cumLen: number[];
  totalLen: number;
  beads: THREE.Mesh[];
  checkFlow: () => boolean;
}

function addPipeWithFlow(
  parent: THREE.Group,
  flowTracks: FlowTrack[],
  rawPts: [number, number, number][],
  radius: number,
  colorHex: number,
  beadColorHex: number,
  beadCount: number,
  checkFlow: () => boolean
) {
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.42 });
  const pts = rawPts.map((p) => new THREE.Vector3(...p));
  const cumLen = [0];
  let totalLen = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    totalLen += len;
    cumLen.push(totalLen);
    if (len < 0.001) continue;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 12), mat);
    cyl.position.copy(a).addScaledVector(dir, 0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    parent.add(cyl);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.07, 10, 10), mat);
    elbow.position.copy(b);
    parent.add(elbow);
  }

  if (beadCount > 0 && totalLen > 0.2) {
    const beadGeo = new THREE.SphereGeometry(radius * 1.38, 10, 10);
    const beadMat = new THREE.MeshBasicMaterial({ color: beadColorHex });
    const beads: THREE.Mesh[] = [];
    for (let bi = 0; bi < beadCount; bi++) {
      const m = new THREE.Mesh(beadGeo, beadMat);
      parent.add(m);
      beads.push(m);
    }
    flowTracks.push({ pts, cumLen, totalLen, beads, checkFlow });
  }
}

function sampleTrack(track: FlowTrack, dist: number, out: THREE.Vector3): void {
  const d = ((dist % track.totalLen) + track.totalLen) % track.totalLen;
  for (let i = 0; i < track.pts.length - 1; i++) {
    if (d <= track.cumLen[i + 1] || i === track.pts.length - 2) {
      const segLen = Math.max(0.0001, track.cumLen[i + 1] - track.cumLen[i]);
      const t = Math.max(0, Math.min(1, (d - track.cumLen[i]) / segLen));
      out.lerpVectors(track.pts[i], track.pts[i + 1], t);
      return;
    }
  }
}

export const Gjs3DScreen: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const plant = useGjsStore((s) => s.plant);
  const openFaceplate = useGjsStore((s) => s.openFaceplate);
  const setActiveScreen = useGjsStore((s) => s.setActiveScreen);
  const locateAndNavigate = useGjsStore((s) => s.locateAndNavigate);

  const panelTab = useTrainingStore((s) => s.panelTab);
  const setPanelTab = useTrainingStore((s) => s.setPanelTab);
  const camPreset = useTrainingStore((s) => s.camPreset);
  const camPresetSeq = useTrainingStore((s) => s.camPresetSeq);
  const requestCamPreset = useTrainingStore((s) => s.requestCamPreset);
  const selectedTag = useTrainingStore((s) => s.selectedTag);
  const setSelectedTag = useTrainingStore((s) => s.setSelectedTag);
  const activeSopId = useTrainingStore((s) => s.activeSopId);
  const activeSopStepIndex = useTrainingStore((s) => s.activeSopStepIndex);
  const startSop = useTrainingStore((s) => s.startSop);
  const setSopStepIndex = useTrainingStore((s) => s.setSopStepIndex);
  const stopSop = useTrainingStore((s) => s.stopSop);
  const activeChallenge = useTrainingStore((s) => s.activeChallenge);
  const startChallenge = useTrainingStore((s) => s.startChallenge);
  const stopChallenge = useTrainingStore((s) => s.stopChallenge);

  const [showShell, setShowShell] = useState(true);
  const [showPcw, setShowPcw] = useState(true);
  const [showExh, setShowExh] = useState(true);
  const [flowEnabled, setFlowEnabled] = useState(true);

  const shellRef = useRef<THREE.Group | null>(null);
  const pcwRef = useRef<THREE.Group | null>(null);
  const exhRef = useRef<THREE.Group | null>(null);
  const flowEnabledRef = useRef(true);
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
  useEffect(() => {
    flowEnabledRef.current = flowEnabled;
  }, [flowEnabled]);

  useEffect(() => {
    if (camPreset === 'full') camTargetRef.current = { pos: new THREE.Vector3(11.5, 8.8, 13.5), look: new THREE.Vector3(-0.5, 2.2, 0.2) };
    else if (camPreset === 'pcw') camTargetRef.current = { pos: new THREE.Vector3(-5.2, 4.5, 9.2), look: new THREE.Vector3(-4.8, 1.3, 0.4) };
    else if (camPreset === 'exh') camTargetRef.current = { pos: new THREE.Vector3(7.2, 7.6, 8.5), look: new THREE.Vector3(3.2, 4.8, -1.2) };
    else camTargetRef.current = { pos: new THREE.Vector3(-0.5, 19.5, 0.5), look: new THREE.Vector3(-0.5, 1, 0) };
  }, [camPreset, camPresetSeq]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1320);

    const camera = new THREE.PerspectiveCamera(45, el.clientWidth / Math.max(1, el.clientHeight), 0.1, 140);
    camera.position.set(11.5, 8.8, 13.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(el.clientWidth, el.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    el.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(-0.5, 2.2, 0.2);

    scene.add(new THREE.AmbientLight(0xdbeafe, 0.92));
    const sun = new THREE.DirectionalLight(0xffffff, 1.45);
    sun.position.set(12, 18, 10);
    sun.castShadow = true;
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x38bdf8, 0.45);
    fill.position.set(-10, 8, -8);
    scene.add(fill);

    // =========================================================================
    // 1. ARCHITECTURAL FLOOR 1 SHELL (Indoor PCW Machine Room + Production + Ceiling EL +4.2m)
    // =========================================================================
    const shellGrp = new THREE.Group();
    shellRef.current = shellGrp;
    scene.add(shellGrp);

    const floorSlab = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.2, 11.4),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
    );
    floorSlab.position.set(0, -0.1, 0);
    floorSlab.receiveShadow = true;
    shellGrp.add(floorSlab);

    const grid = new THREE.GridHelper(20, 20, 0x475569, 0x1e293b);
    grid.position.y = 0.01;
    shellGrp.add(grid);

    const pcwPad = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 0.06, 9.2),
      new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.55, transparent: true, opacity: 0.45 })
    );
    pcwPad.position.set(-4.8, 0.03, 0.2);
    shellGrp.add(pcwPad);

    const ceilingSlab = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.14, 11.4),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.16, roughness: 0.4 })
    );
    ceilingSlab.position.set(0, 4.2, 0);
    shellGrp.add(ceilingSlab);

    const colMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
    for (const cx of [-9.6, -0.4, 4.6, 9.6]) {
      for (const cz of [-5.2, 5.2]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.26, 4.2, 0.26), colMat);
        col.position.set(cx, 2.1, cz);
        shellGrp.add(col);
      }
    }

    // Floor-1 Production Rooms (CMP / Clean / Plating / PCBA)
    const roomSpecs = [
      { x: 2.3, z: -2.2, col: 0x10b981, label: 'CLEAN ROOM' },
      { x: 6.8, z: -2.2, col: 0x3b82f6, label: 'IMAGE / PLATING' },
      { x: 2.3, z: 2.4, col: 0xa855f7, label: 'CMP ROOM (DPT10601)' },
      { x: 6.8, z: 2.4, col: 0xeab308, label: 'PCBA ROOM' },
    ];
    for (const rm of roomSpecs) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(3.8, 1.4, 3.3),
        new THREE.MeshStandardMaterial({ color: rm.col, transparent: true, opacity: 0.22, roughness: 0.5 })
      );
      box.position.set(rm.x, 0.7, rm.z);
      shellGrp.add(box);
      const lbl = makeSpriteLabel(rm.label, '1F Process Area', '#94a3b8');
      lbl.sprite.position.set(rm.x, 1.85, rm.z);
      lbl.sprite.scale.set(2.2, 0.55, 1);
      shellGrp.add(lbl.sprite);
    }

    // =========================================================================
    // 2. FLOOR-1 INDOOR PCW SKID (100% COHR2401 B5 PCW 3D PORT-TO-PORT PIPING!)
    //    - E-601 at (-2.4, 0, -2.2): 4 FRONT (+Z=-1.48) ports:
    //        LEFT (-2.74):  Y=0.56 CHWS In | Y=1.72 CHWR Out -> TCV-10602
    //        RIGHT (-2.06): Y=0.56 PCW Warm In (from FLT-601) | Y=1.72 PCW Cold Out -> TT10602 -> FIT10601 -> Split!
    //    - FLT-601 at (-4.4, 0, 0.4): Upper-Left In (-4.82, 1.42) <- P-601 | Lower-Right Out (-3.98, 0.56) -> E-601
    //    - P-601 at (-7.2, 0, 0.4): Rear Suction (-7.82, 0.48) <- A-601 | Front Discharge (-6.58, 0.48) -> FLT-601
    //    - A-601 at (-7.2, 0, 2.8) + TK-601 at (-4.6, 0, 2.8) + PIT-10601 + XV-10602 (RO Makeup) + XV-10601 (Drain)
    // =========================================================================
    const pcwGrp = new THREE.Group();
    pcwRef.current = pcwGrp;
    scene.add(pcwGrp);

    const clickables: { mesh: THREE.Object3D; tag: string; type: FaceplateType; title: string }[] = [];
    const flowTracks: FlowTrack[] = [];
    const getPlant = () => useGjsStore.getState().plant;

    const e601Pos = { x: -2.4, z: -2.2 };
    const fltPos = { x: -4.4, z: 0.4 };
    const p601Pos = { x: -7.2, z: 0.4 };
    const a601Pos = { x: -7.2, z: 2.8 };
    const tk601Pos = { x: -4.6, z: 2.8 };

    const heFaceZ = e601Pos.z + 0.72; // -1.48
    const heChwX = e601Pos.x - 0.34;  // -2.74
    const hePcwX = e601Pos.x + 0.34;  // -2.06
    const Y_PUMP = 0.48;
    const Y_HE_LOW = 0.56;
    const Y_HE_HIGH = 1.72;
    const Y_SPLIT = 3.05;
    const Z_SPLIT = 1.65;
    const X_SUCT_BUS = -8.45;

    // 2A. Equipment Models
    const e601Mesh = buildCohrPhe();
    e601Mesh.position.set(e601Pos.x, 0, e601Pos.z);
    pcwGrp.add(e601Mesh);
    clickables.push({ mesh: e601Mesh, tag: 'B1F_TCV10602', type: 'Fpl_CVAL', title: 'Fpl_CVAL · B1F_TCV10602 (E-601 PHE)' });

    const fltMesh = buildCohrMetalFilter();
    fltMesh.position.set(fltPos.x, 0, fltPos.z);
    pcwGrp.add(fltMesh);
    clickables.push({ mesh: fltMesh, tag: 'B1F_FIT10601', type: 'Fpl_Sensor', title: 'Fpl_FIT · B1F_FIT10601 (FLT-601)' });

    const pumpBuild = buildCohrPump();
    pumpBuild.group.position.set(p601Pos.x, 0, p601Pos.z);
    pcwGrp.add(pumpBuild.group);
    clickables.push({ mesh: pumpBuild.group, tag: 'B1F_P601', type: 'Fpl_VFD', title: 'Fpl_VFD · B1F_P601 (PCW Pump)' });

    const a601Mesh = buildCohrAirSeparator();
    a601Mesh.position.set(a601Pos.x, 0, a601Pos.z);
    pcwGrp.add(a601Mesh);
    clickables.push({ mesh: a601Mesh, tag: 'B1F_PIT10601', type: 'Fpl_Sensor', title: 'Fpl_PIT · B1F_PIT10601 (A-601)' });

    const tk601Mesh = buildCohrTank();
    tk601Mesh.position.set(tk601Pos.x, 0, tk601Pos.z);
    pcwGrp.add(tk601Mesh);
    clickables.push({ mesh: tk601Mesh, tag: 'B1F_PIT10601', type: 'Fpl_Sensor', title: 'Fpl_PIT · B1F_PIT10601 (TK-601 1000L)' });

    // PLC S7-1217C Control Panel Cabinet (Indoor Machine Room back wall)
    const plcCab = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.85, 0.52),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.45 })
    );
    plcCab.position.set(-8.6, 0.93, -3.5);
    plcCab.castShadow = true;
    pcwGrp.add(plcCab);
    const plcScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.32, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
    );
    plcScreen.position.set(-8.6, 1.38, -3.23);
    pcwGrp.add(plcScreen);

    // Existing Manhole Floor Grate (Drain target for XV-10601)
    const manhole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.6 })
    );
    manhole.position.set(-5.8, 0.05, 4.25);
    pcwGrp.add(manhole);

    // 2B. Exact COHR2401 3D Johnson Controls Valves on pipe centerlines
    const vlTcv = buildCohrValve3D('control', 'vertical', 'TCV10602');
    vlTcv.group.position.set(heChwX, 2.55, -1.12);
    pcwGrp.add(vlTcv.group);
    clickables.push({ mesh: vlTcv.group, tag: 'B1F_TCV10602', type: 'Fpl_CVAL', title: 'Fpl_CVAL · B1F_TCV10602' });

    const vlXv01 = buildCohrValve3D('xv', 'horizontal_z', 'XV10601');
    vlXv01.group.position.set(-5.8, 0.48, 3.65);
    pcwGrp.add(vlXv01.group);
    clickables.push({ mesh: vlXv01.group, tag: 'B1F_XV10601', type: 'Fpl_XVAL', title: 'Fpl_XVAL · B1F_XV10601 (Drain)' });

    const vlXv02 = buildCohrValve3D('xv', 'horizontal_x', 'XV10602');
    vlXv02.group.position.set(-2.6, 1.65, 2.8);
    pcwGrp.add(vlXv02.group);
    clickables.push({ mesh: vlXv02.group, tag: 'B1F_XV10602', type: 'Fpl_XVAL', title: 'Fpl_XVAL · B1F_XV10602 (RO Makeup)' });

    const vlXv03 = buildCohrValve3D('xv', 'vertical', 'XV10603');
    vlXv03.group.position.set(hePcwX, 1.7, Z_SPLIT);
    pcwGrp.add(vlXv03.group);
    clickables.push({ mesh: vlXv03.group, tag: 'B1F_XV10603', type: 'Fpl_XVAL', title: 'Fpl_XVAL · B1F_XV10603 (Min-Flow Bypass)' });

    const vlXv04 = buildCohrValve3D('xv', 'vertical', 'XV10604');
    vlXv04.group.position.set(hePcwX, 1.7, Z_SPLIT + 0.85);
    pcwGrp.add(vlXv04.group);
    clickables.push({ mesh: vlXv04.group, tag: 'B1F_XV10604', type: 'Fpl_XVAL', title: 'Fpl_XVAL · B1F_XV10604 (Manual Bypass)' });

    // 2C. EXACT PORT-TO-PORT 90° ORTHOGONAL PIPING + DIRECTIONAL FLOW BEADS!
    const isP601Run = () => getPlant().equipment['B1F_P601'].status === 'RUNNING';
    const isTcvOpen = () => getPlant().valves['B1F_TCV10602'].positionPct > 2;
    const isXv01 = () => getPlant().valves['B1F_XV10601'].openFB;
    const isXv02 = () => getPlant().valves['B1F_XV10602'].openFB;
    const isXv03 = () => getPlant().valves['B1F_XV10603'].openFB;
    const isXv04 = () => getPlant().valves['B1F_XV10604'].openFB;

    // CHW Supply (Dark Teal #009999): Plant Wall -> E-601 LEFT-BOTTOM Port (-2.74, 0.56, -1.48)
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[-0.6, 3.4, -0.78], [heChwX, 3.4, -0.78], [heChwX, Y_HE_LOW, -0.78], [heChwX, Y_HE_LOW, heFaceZ]],
      0.085, 0x009999, 0x67e8f9, 5, isTcvOpen
    );
    // CHW Return (Bright Cyan #00cfe8): E-601 LEFT-TOP Port (-2.74, 1.72, -1.48) -> TCV-10602 -> Plant Wall
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[heChwX, Y_HE_HIGH, heFaceZ], [heChwX, Y_HE_HIGH, -1.12], [heChwX, 3.7, -1.12], [-0.6, 3.7, -1.12]],
      0.085, 0x00cfe8, 0xe0f2fe, 5, isTcvOpen
    );

    // PCW Suction Bus (Dark Teal #009999): TK-601 + A-601 -> Outer Suction Bus (-8.45) -> P-601 Rear Suction (-7.82, 0.48)
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[tk601Pos.x, Y_PUMP, tk601Pos.z], [a601Pos.x, Y_PUMP, a601Pos.z], [X_SUCT_BUS, Y_PUMP, a601Pos.z], [X_SUCT_BUS, Y_PUMP, p601Pos.z], [p601Pos.x - 0.62, Y_PUMP, p601Pos.z]],
      0.095, 0x009999, 0x5eead4, 7, isP601Run
    );
    // RO Makeup Water (Sky Blue #38bdf8): DI Room -> XV-10602 -> Suction Bus beside TK-601
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[-0.6, 1.65, 2.8], [-3.8, 1.65, 2.8], [-3.8, Y_PUMP, 2.8], [tk601Pos.x, Y_PUMP, 2.8]],
      0.075, 0x38bdf8, 0xe0f2fe, 4, isXv02
    );
    // Drain Relief Line: Suction Header -> XV-10601 -> Existing Manhole
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[-5.8, Y_PUMP, 2.8], [-5.8, Y_PUMP, 4.25], [-5.8, 0.08, 4.25]],
      0.075, 0x0d9488, 0xfde047, 3, isXv01
    );

    // P-601 Front Discharge (+X = -6.58, Y=0.48) -> FLT-601 Upper-Left Inlet (-4.82, 1.42)
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[p601Pos.x + 0.62, Y_PUMP, p601Pos.z], [-5.25, Y_PUMP, p601Pos.z], [-5.25, 1.42, fltPos.z], [fltPos.x - 0.42, 1.42, fltPos.z]],
      0.09, 0x009999, 0x5eead4, 4, isP601Run
    );
    // FLT-601 Lower-Right Outlet (-3.98, 0.56) -> E-601 RIGHT-BOTTOM PCW Warm Inlet (-2.06, 0.56, -1.48)
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[fltPos.x + 0.42, Y_HE_LOW, fltPos.z], [fltPos.x + 0.42, Y_HE_LOW, -0.35], [hePcwX, Y_HE_LOW, -0.35], [hePcwX, Y_HE_LOW, heFaceZ]],
      0.09, 0x009999, 0x5eead4, 5, isP601Run
    );

    // E-601 RIGHT-TOP PCW Cold Supply Outlet (-2.06, 1.72, -1.48) -> TT-10602 -> FIT-10601 -> Split Tee (-2.06, 3.05, +1.65)
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[hePcwX, Y_HE_HIGH, heFaceZ], [hePcwX, Y_HE_HIGH, -0.55], [hePcwX, Y_SPLIT, -0.55], [hePcwX, Y_SPLIT, Z_SPLIT]],
      0.095, 0x00cfe8, 0xe0f2fe, 6, isP601Run
    );
    // Branch 1 AFTER FIT-10601: Supply Header into Floor-1 Production Cleanroom / CMP Room
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[hePcwX, Y_SPLIT, Z_SPLIT], [6.8, Y_SPLIT, Z_SPLIT]],
      0.095, 0x00cfe8, 0xe0f2fe, 7, isP601Run
    );
    // Branch 2 AFTER FIT-10601: Parallel Bypass XV-10603 & XV-10604 (Cyan ABOVE, Teal BELOW!)
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[hePcwX, Y_SPLIT, Z_SPLIT], [hePcwX, 1.7, Z_SPLIT]],
      0.075, 0x00cfe8, 0xe0f2fe, 2, () => isP601Run() && isXv03()
    );
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[hePcwX, 2.45, Z_SPLIT], [hePcwX, 2.45, Z_SPLIT + 0.85], [hePcwX, 1.7, Z_SPLIT + 0.85]],
      0.075, 0x00cfe8, 0xe0f2fe, 2, () => isP601Run() && isXv04()
    );
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[hePcwX, 1.7, Z_SPLIT], [hePcwX, Y_PUMP, Z_SPLIT], [hePcwX, Y_PUMP, 3.55]],
      0.075, 0x009999, 0x5eead4, 2, () => isP601Run() && isXv03()
    );
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[hePcwX, 1.7, Z_SPLIT + 0.85], [hePcwX, Y_PUMP, Z_SPLIT + 0.85], [hePcwX, Y_PUMP, 3.55]],
      0.075, 0x009999, 0x5eead4, 2, () => isP601Run() && isXv04()
    );

    // Main PCW Return Header (Dark Teal #009999): Production Rooms -> Corridor Z=3.55 -> Merges Bypass -> A-601!
    addPipeWithFlow(
      pcwGrp, flowTracks,
      [[6.8, 2.55, 3.55], [hePcwX, 2.55, 3.55], [hePcwX, Y_PUMP, 3.55], [a601Pos.x, Y_PUMP, 3.55], [a601Pos.x, Y_PUMP, a601Pos.z]],
      0.095, 0x009999, 0x5eead4, 9, isP601Run
    );

    // =========================================================================
    // 3. OVERHEAD CEILING EXHAUST SYSTEM (EL +4.2m -> F-11002A -> FA-11002A -> STACK)
    // =========================================================================
    const exhGrp = new THREE.Group();
    exhRef.current = exhGrp;
    scene.add(exhGrp);

    const isFaRun = () => getPlant().equipment['B1F_FA11002A'].status === 'RUNNING';
    const ductMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.45 });

    // Overhead 1600×850 Red Exhaust Main Duct at EL +4.85m
    const mainDuct = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.56, 0.72), ductMat);
    mainDuct.position.set(0.2, 4.85, -1.2);
    mainDuct.castShadow = true;
    exhGrp.add(mainDuct);

    // 4 Branch Extraction Risers climbing from Production Rooms into Overhead Ceiling Duct
    for (const bx of [-3.4, -0.4, 2.3, 4.8]) {
      addPipeWithFlow(
        exhGrp, flowTracks,
        [[bx, 1.5, -1.2], [bx, 4.85, -1.2]],
        0.13, 0xdc2626, 0xfef08a, 3, isFaRun
      );
    }
    // Flow track along main ceiling duct -> F-11002A -> FA-11002A -> Outdoor Roof Stack
    addPipeWithFlow(
      exhGrp, flowTracks,
      [[-4.6, 4.85, -1.2], [5.8, 4.85, -1.2]],
      0.05, 0xdc2626, 0xfef08a, 8, isFaRun
    );

    // Activated Carbon Filter Housing F-11002A (73,116 m³/h, 700 Pa)
    const filterBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 1.25, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.65 })
    );
    filterBox.position.set(4.1, 4.95, -1.2);
    filterBox.castShadow = true;
    exhGrp.add(filterBox);

    // Ceiling Exhaust Centrifugal Blower FA-11002A on EL +4.25m Steel Platform
    const fanBuild = buildCohrExhaustFan();
    fanBuild.group.position.set(6.7, 4.25, -1.2);
    exhGrp.add(fanBuild.group);
    clickables.push({ mesh: fanBuild.group, tag: 'B1F_FA11002A', type: 'Fpl_VFD', title: 'Fpl_VFD · B1F_FA11002A' });

    // Roof Exhaust Discharge Stack
    addPipeWithFlow(
      exhGrp, flowTracks,
      [[6.42, 6.45, -0.98], [6.42, 8.7, -0.98]],
      0.34, 0x991b1b, 0xfef08a, 3, isFaRun
    );

    // =========================================================================
    // 4. LIVE FLOATING 3D TELEMETRY LABELS
    // =========================================================================
    const lblP601 = makeSpriteLabel('P-601 (PCW VFD)', '45.0 Hz · AUTO', '#22c55e');
    lblP601.sprite.position.set(p601Pos.x, 2.85, p601Pos.z);
    pcwGrp.add(lblP601.sprite);

    const lblE601 = makeSpriteLabel('E-601 PHE · TCV', 'TT2 13.2°C · 58%', '#38bdf8');
    lblE601.sprite.position.set(e601Pos.x, 3.05, e601Pos.z);
    pcwGrp.add(lblE601.sprite);

    const lblFlt = makeSpriteLabel('FLT-601 · FIT10601', '23.8 m³/h', '#00cfe8');
    lblFlt.sprite.position.set(fltPos.x, 2.65, fltPos.z);
    pcwGrp.add(lblFlt.sprite);

    const lblTk = makeSpriteLabel('TK-601 · PIT10601', '2.15 bar', '#5eead4');
    lblTk.sprite.position.set(tk601Pos.x, 2.85, tk601Pos.z);
    pcwGrp.add(lblTk.sprite);

    const lblFa = makeSpriteLabel('FA-11002A (CEILING)', '36.5 Hz · -800 Pa', '#f87171');
    lblFa.sprite.position.set(6.7, 7.2, -1.2);
    exhGrp.add(lblFa.sprite);

    const lblFltC = makeSpriteLabel('F-11002A CARBON', 'Clog 18%', '#fbbf24');
    lblFltC.sprite.position.set(4.1, 6.1, -1.2);
    exhGrp.add(lblFltC.sprite);

    // Raycaster Click / Double-Click Selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (ev: PointerEvent) => {
      downX = ev.clientX;
      downY = ev.clientY;
    };
    const onPointerUp = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      for (const c of clickables) {
        if (raycaster.intersectObject(c.mesh, true).length > 0) {
          setSelectedTag(c.tag);
          openFaceplate(c.type, c.tag, c.title);
          return;
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!el) return;
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    const resizeObs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObs?.observe(el);

    const tmpVec = new THREE.Vector3();
    let raf = 0;
    let lastT = performance.now();
    let flowClock = 0;
    let labelAccum = 0;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (camTargetRef.current) {
        camera.position.lerp(camTargetRef.current.pos, 0.09);
        controls.target.lerp(camTargetRef.current.look, 0.09);
        if (camera.position.distanceTo(camTargetRef.current.pos) < 0.08) camTargetRef.current = null;
      }

      const st = getPlant();
      const fa = st.equipment['B1F_FA11002A'];
      const p601 = st.equipment['B1F_P601'];

      if (fa.status === 'RUNNING') {
        fanBuild.rotor.rotation.x += dt * (fa.frequencyHz / 50) * 14;
      }

      // Animate 3D flow beads strictly along true physical directions!
      flowClock += dt * 1.35;
      const showFlow = flowEnabledRef.current;
      for (const tr of flowTracks) {
        const active = showFlow && tr.checkFlow();
        const spacing = tr.totalLen / tr.beads.length;
        for (let i = 0; i < tr.beads.length; i++) {
          const bead = tr.beads[i];
          bead.visible = active;
          if (active) {
            sampleTrack(tr, flowClock + i * spacing, tmpVec);
            bead.position.copy(tmpVec);
          }
        }
      }

      labelAccum += dt;
      if (labelAccum >= 0.4) {
        labelAccum = 0;
        const pCol = p601.faulted ? 0xef4444 : p601.status === 'RUNNING' ? 0x22c55e : 0x64748b;
        pumpBuild.statusMat.color.setHex(pCol);
        pumpBuild.statusMat.emissive.setHex(pCol);

        const fCol = fa.faulted ? 0xef4444 : fa.status === 'RUNNING' ? 0x22c55e : 0x64748b;
        fanBuild.statusMat.color.setHex(fCol);
        fanBuild.statusMat.emissive.setHex(fCol);

        // Live 3D Valve Actuator Colors
        const syncValveMat = (mat: THREE.MeshStandardMaterial, tag: string) => {
          const v = st.valves[tag];
          if (!v) return;
          const hex = v.faulted ? 0xef4444 : v.positionPct > 10 ? 0x22c55e : 0x64748b;
          mat.color.setHex(hex);
          mat.emissive.setHex(hex);
        };
        syncValveMat(vlTcv.actMat, 'B1F_TCV10602');
        syncValveMat(vlXv01.actMat, 'B1F_XV10601');
        syncValveMat(vlXv02.actMat, 'B1F_XV10602');
        syncValveMat(vlXv03.actMat, 'B1F_XV10603');
        syncValveMat(vlXv04.actMat, 'B1F_XV10604');

        lblP601.update(
          'P-601 (PCW VFD)',
          p601.faulted ? 'FAULTED' : `${p601.frequencyHz.toFixed(1)} Hz · ${p601.mode}`,
          p601.faulted ? '#ef4444' : p601.status === 'RUNNING' ? '#22c55e' : '#94a3b8'
        );
        lblE601.update(
          'E-601 · TCV-10602',
          `TT2 ${st.sensors['B1F_TT10602'].pv.toFixed(1)}°C · ${st.valves['B1F_TCV10602'].positionPct.toFixed(0)}%`,
          '#38bdf8'
        );
        lblFlt.update(
          'FLT-601 · FIT10601',
          `${st.sensors['B1F_FIT10601'].pv.toFixed(1)} m³/h · DPT ${st.sensors['B1F_DPT10601'].pv.toFixed(1)}`,
          '#00cfe8'
        );
        lblTk.update('TK-601 · PIT10601', `${st.sensors['B1F_PIT10601'].pv.toFixed(2)} bar`, '#5eead4');
        lblFa.update(
          'FA-11002A (CEILING)',
          fa.faulted ? 'FAULTED' : `${fa.frequencyHz.toFixed(1)} Hz · ${st.sensors['B1F_PIT11003'].pv.toFixed(0)} Pa`,
          fa.faulted ? '#ef4444' : fa.status === 'RUNNING' ? '#22c55e' : '#94a3b8'
        );
        lblFltC.update('F-11002A CARBON', `Clog ${st.sandbox.carbonFilterClogPct}%`, st.sandbox.carbonFilterClogPct > 50 ? '#ef4444' : '#fbbf24');
      }

      controls.update();
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      resizeObs?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
    };
  }, [openFaceplate, setSelectedTag]);

  const activeSop = SOP_MANUALS.find((s) => s.id === activeSopId) ?? null;
  const currentChallengeDef = activeChallenge
    ? TRAINING_CHALLENGES.find((c) => c.id === activeChallenge.challengeId) ?? null
    : null;

  return (
    <div className="p-2 md:p-3 flex flex-col gap-2 h-full min-h-0 pb-16 [@media(max-height:540px)]:pb-2 md:pb-3">
      {/* Top 3D & OTS Control Bar */}
      <div className="bg-[#101c30] border border-[#243b61] rounded-lg px-2.5 py-1.5 flex flex-nowrap md:flex-wrap overflow-x-auto items-center justify-between gap-2 text-[10.5px] md:text-[11px] font-mono shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-cyan-300 font-black flex items-center gap-1 mr-1">
            <Camera className="w-3.5 h-3.5" /> VIEW:
          </span>
          {(
            [
              ['full', 'Full 1F'],
              ['pcw', 'PCW Skid'],
              ['exh', 'Ceiling EXH'],
              ['top', 'Top Plan'],
            ] as [Gjs3DCamPreset, string][]
          ).map(([id, lbl]) => (
            <button
              key={id}
              onClick={() => requestCamPreset(id)}
              className={`px-2 py-1 rounded border font-bold cursor-pointer ${
                camPreset === id
                  ? 'bg-cyan-400 border-white text-slate-950 font-black'
                  : 'bg-[#162642] border-[#2c456e] text-slate-200 hover:border-cyan-400'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-400 font-bold flex items-center gap-1">
            <Layers className="w-3.5 h-3.5" /> LAYERS:
          </span>
          <button
            onClick={() => setShowPcw((v) => !v)}
            className={`px-2 py-1 rounded border font-bold cursor-pointer ${
              showPcw ? 'bg-teal-500/25 border-teal-400 text-teal-200' : 'bg-slate-900 border-slate-700 text-slate-500 line-through'
            }`}
          >
            1F PCW
          </button>
          <button
            onClick={() => setShowExh((v) => !v)}
            className={`px-2 py-1 rounded border font-bold cursor-pointer ${
              showExh ? 'bg-rose-500/25 border-rose-400 text-rose-200' : 'bg-slate-900 border-slate-700 text-slate-500 line-through'
            }`}
          >
            Ceiling EXH
          </button>
          <button
            onClick={() => setShowShell((v) => !v)}
            className={`px-2 py-1 rounded border font-bold cursor-pointer flex items-center gap-1 ${
              showShell ? 'bg-sky-500/25 border-sky-400 text-sky-200' : 'bg-slate-900 border-slate-700 text-slate-500 line-through'
            }`}
          >
            <Eye className="w-3 h-3" /> Building
          </button>
          <button
            onClick={() => setFlowEnabled((v) => !v)}
            className={`px-2 py-1 rounded border font-bold cursor-pointer ${
              flowEnabled ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200' : 'bg-slate-900 border-slate-700 text-slate-500'
            }`}
          >
            Flow {flowEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      {/* Main Split Studio: Responsive on Portrait Mobile (stacked), Landscape Mobile (7/5 side-by-side!), & Desktop (8/4)! */}
      <div className="flex-1 min-h-0 grid grid-cols-1 [@media(orientation:landscape)]:grid-cols-12 lg:grid-cols-12 gap-2 overflow-y-auto [@media(orientation:landscape)]:overflow-hidden lg:overflow-hidden">
        {/* LEFT: 3D Scene + Legend Strip */}
        <div className="[@media(orientation:landscape)]:col-span-7 lg:col-span-8 flex flex-col gap-1.5 min-h-[260px] [@media(orientation:landscape)]:min-h-0 lg:min-h-0">
          <div className="relative flex-1 min-h-[220px] [@media(orientation:landscape)]:min-h-0 rounded-lg overflow-hidden border-2 border-[#243b61] bg-[#0b1320]">
            <div ref={mountRef} className="w-full h-full" />
            <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-slate-950/85 border border-slate-700 text-[9.5px] md:text-[10px] font-mono text-slate-300 pointer-events-none">
              Drag: Rotate · Scroll: Zoom · Click 3D Equipment/Valve → Faceplate
            </div>
          </div>

          <div className="bg-[#101c30] border border-[#243b61] rounded-lg px-2.5 py-1 shrink-0 flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px]">
            <div className="flex flex-wrap items-center gap-2.5 text-slate-300">
              <span className="font-bold text-white">3D LEGEND:</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#00cfe8]" />PCWS/CHWR</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#009999]" />PCWR/CHWS</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#38bdf8]" />RO</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#dc2626]" />EXH</span>
            </div>
            {selectedTag && (
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400 text-cyan-200 font-bold">
                {selectedTag}
              </span>
            )}
          </div>
        </div>

        {/* RIGHT: Exact COHR2401 3-Tab Panel (Explore / SOP Manuals / Timed Challenges) */}
        <div className="[@media(orientation:landscape)]:col-span-5 lg:col-span-4 bg-[#101c30] border border-[#243b61] rounded-lg flex flex-col min-h-[320px] [@media(orientation:landscape)]:min-h-0 lg:min-h-0 overflow-hidden">
          <div className="grid grid-cols-3 border-b border-[#243b61] bg-[#0c1627] font-mono text-[11px] font-bold shrink-0">
            <button
              onClick={() => setPanelTab('explore')}
              className={`py-2.5 flex items-center justify-center gap-1 cursor-pointer border-b-2 transition ${
                panelTab === 'explore'
                  ? 'border-cyan-400 text-cyan-300 bg-[#13243f]'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" /> Explore
            </button>
            <button
              onClick={() => setPanelTab('sop')}
              className={`py-2.5 flex items-center justify-center gap-1 cursor-pointer border-b-2 transition ${
                panelTab === 'sop'
                  ? 'border-sky-400 text-sky-300 bg-[#13243f]'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> SOP ({SOP_MANUALS.length})
            </button>
            <button
              onClick={() => setPanelTab('challenge')}
              className={`py-2.5 flex items-center justify-center gap-1 cursor-pointer border-b-2 transition ${
                panelTab === 'challenge'
                  ? 'border-amber-400 text-amber-300 bg-[#13243f]'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" /> Challenges ({TRAINING_CHALLENGES.length})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
            {/* TAB 1: EXPLORE LIVE TELEMETRY */}
            {panelTab === 'explore' && (
              <>
                <div className="p-2.5 rounded-md bg-[#0b1424] border border-[#243b61] space-y-2">
                  <div className="font-mono font-black text-cyan-300 text-xs">
                    GJS2501 Floor 1 — Indoor PCW + Ceiling EXH
                  </div>
                  <div className="text-[11px] text-slate-300 leading-relaxed">
                    Mô hình 3D khớp 100% cổng vào/ra của bản vẽ <strong className="text-white">GJS2501-P&amp;ID-PCW-001</strong>,{' '}
                    <strong className="text-white">GJS2501-P&amp;ID-GEX-001</strong> &amp; thiết kế PCW Nhà 5 COHR2401.
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => setActiveScreen('gjs_pcw')}
                      className="py-1.5 px-2 rounded bg-teal-400 hover:bg-teal-300 text-slate-950 font-mono font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open 2D PCW
                    </button>
                    <button
                      onClick={() => setActiveScreen('gjs_exh')}
                      className="py-1.5 px-2 rounded bg-rose-400 hover:bg-rose-300 text-slate-950 font-mono font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Open 2D EXH
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-slate-400">
                    Live Floor-1 Telemetry (6 Sensors)
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {Object.values(plant.sensors).map((s) => {
                      const lvl = s.alarms.activeLevel;
                      const badge =
                        lvl === 'HHA' || lvl === 'LLA' || lvl === 'FAULT'
                          ? 'border-rose-500 bg-rose-950/60 text-rose-200'
                          : lvl === 'HA' || lvl === 'LA'
                          ? 'border-amber-400 bg-amber-950/50 text-amber-200'
                          : 'border-emerald-700/70 bg-[#0d192b] text-emerald-300';
                      return (
                        <button
                          key={s.tag}
                          onClick={() => openFaceplate('Fpl_Sensor', s.tag, `Fpl_Sensor · ${s.tag}`)}
                          className={`p-2 rounded border font-mono text-left cursor-pointer hover:brightness-110 ${badge}`}
                        >
                          <div className="text-[10px] text-slate-400 truncate">{s.tag}</div>
                          <div className="text-sm font-black">
                            {s.pv.toFixed(s.decimals)} <span className="text-[10px] font-semibold">{s.unit}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: INTERACTIVE SOP MANUALS */}
            {panelTab === 'sop' && (
              <>
                {!activeSop ? (
                  <div className="space-y-2">
                    <div className="p-2 rounded bg-sky-950/40 border border-sky-500/40 text-[11px] text-sky-200">
                      Bộ {SOP_MANUALS.length} quy trình SOP biên soạn trực tiếp từ P&amp;ID GJS2501 &amp; logic PLC TIA Portal V18 (chuẩn COHR2401).
                    </div>
                    {SOP_MANUALS.map((sop) => {
                      const doneSteps = sop.steps.filter((st) => st.checkDone(plant)).length;
                      return (
                        <div
                          key={sop.id}
                          className="p-2.5 rounded-lg bg-[#0c1627] border border-[#243b61] hover:border-sky-400 transition space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono font-black text-[10px]">
                              {sop.code} · {sop.system}
                            </span>
                            <span className="text-[10px] font-mono text-emerald-300 font-bold">
                              {doneSteps}/{sop.steps.length} Done
                            </span>
                          </div>
                          <div className="font-bold text-white text-xs">{sop.title}</div>
                          <div className="text-[11px] text-slate-400 leading-snug">{sop.objective}</div>
                          <button
                            onClick={() => startSop(sop.id)}
                            className="w-full py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-mono font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3 h-3" /> Start Step-by-Step Guide
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono font-black text-[11px]">
                        {activeSop.code}
                      </span>
                      <button
                        onClick={stopSop}
                        className="text-[11px] font-mono text-slate-300 hover:text-white underline cursor-pointer"
                      >
                        ← SOP List
                      </button>
                    </div>
                    <div className="font-bold text-white text-sm">{activeSop.title}</div>
                    <div className="text-[10.5px] font-mono text-slate-400">Source: {activeSop.sourceRef}</div>

                    <div className="space-y-2">
                      {activeSop.steps.map((step, idx) => {
                        const isDone = step.checkDone(plant);
                        const isCurrent = idx === activeSopStepIndex;
                        return (
                          <div
                            key={step.id}
                            onClick={() => {
                              setSopStepIndex(idx);
                              requestCamPreset(step.camPreset);
                            }}
                            className={`p-2.5 rounded-lg border cursor-pointer transition space-y-1.5 ${
                              isCurrent
                                ? 'bg-[#152847] border-sky-400'
                                : isDone
                                ? 'bg-emerald-950/25 border-emerald-700/60'
                                : 'bg-[#0c1627] border-[#243b61]'
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              {isDone ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                              ) : (
                                <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                              )}
                              <div className="font-bold text-slate-100 text-[11.5px]">
                                Step {idx + 1}: {step.title}
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-300 leading-relaxed pl-6">{step.instruction}</p>
                            {step.safetyNote && (
                              <div className="ml-6 p-1.5 rounded bg-amber-950/40 border border-amber-500/40 text-[10.5px] text-amber-200 flex items-start gap-1.5">
                                <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                                <span>{step.safetyNote}</span>
                              </div>
                            )}
                            <div className="pl-6 pt-1">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSopStepIndex(idx);
                                  if (step.targetTag && step.targetFaceplateType) {
                                    locateAndNavigate({
                                      screen: step.targetScreen,
                                      tag: step.targetTag,
                                      label: step.title,
                                      faceplateType: step.targetFaceplateType,
                                      faceplateTitle: `${step.targetFaceplateType} · ${step.targetTag}`,
                                    });
                                  } else {
                                    setActiveScreen(step.targetScreen);
                                  }
                                }}
                                className="px-2.5 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/70 text-cyan-200 font-mono font-bold text-[10.5px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <ExternalLink className="w-3 h-3" /> Open 2D SCADA
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* TAB 3: TIMED OTS CHALLENGES */}
            {panelTab === 'challenge' && (
              <>
                {currentChallengeDef && activeChallenge ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-black text-[11px]">
                        {currentChallengeDef.code} · {currentChallengeDef.system}
                      </span>
                      <button
                        onClick={stopChallenge}
                        className="text-[11px] font-mono text-slate-300 hover:text-white underline cursor-pointer"
                      >
                        ← Challenge List
                      </button>
                    </div>

                    {(() => {
                      const elapsed =
                        (activeChallenge.finishedAtSimTimeSec ?? plant.simTimeSec) -
                        activeChallenge.startedSimTimeSec;
                      const remaining = Math.max(0, activeChallenge.durationSec - elapsed);
                      return (
                        <div
                          className={`p-3 rounded-lg border font-mono text-center space-y-1 ${
                            activeChallenge.status === 'PASSED'
                              ? 'bg-emerald-950/70 border-emerald-400 text-emerald-200'
                              : activeChallenge.status === 'FAILED'
                              ? 'bg-rose-950/70 border-rose-400 text-rose-200'
                              : 'bg-[#0c1627] border-cyan-500 text-cyan-200'
                          }`}
                        >
                          <div className="flex items-center justify-center gap-2 text-base font-black">
                            {activeChallenge.status === 'PASSED' ? (
                              <>
                                <Award className="w-5 h-5 text-emerald-400" /> RESULT: PASSED
                              </>
                            ) : activeChallenge.status === 'FAILED' ? (
                              <>
                                <XCircle className="w-5 h-5 text-rose-400" /> RESULT: FAILED
                              </>
                            ) : (
                              <>
                                <Clock className="w-5 h-5 text-cyan-300" /> TIME LEFT: {formatCountdown(remaining)}
                              </>
                            )}
                          </div>
                          <div className="text-[10.5px] text-slate-300">
                            {activeChallenge.status === 'RUNNING'
                              ? 'Mở màn hình 2D PCW/EXH hoặc Sandbox để xử lý sự cố và Ack Alarm!'
                              : `Completed in ${Math.round(elapsed)}s simulation time`}
                          </div>
                        </div>
                      );
                    })()}

                    <div className="p-2.5 rounded-lg bg-rose-950/35 border border-rose-500/50 space-y-1">
                      <div className="font-mono font-black text-rose-300 text-[11px] flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" /> FAULT SCENARIO:
                      </div>
                      <p className="text-[11px] text-slate-200 leading-relaxed">{currentChallengeDef.scenarioDesc}</p>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[10.5px] font-mono font-bold uppercase text-slate-400">
                        Auto-Grading Criteria (3 Live Tags)
                      </div>
                      {currentChallengeDef.criteria.map((cr) => {
                        const ok = cr.check(plant);
                        return (
                          <div
                            key={cr.id}
                            className={`p-2 rounded border font-mono text-[11px] flex items-center gap-2 ${
                              ok
                                ? 'bg-emerald-950/45 border-emerald-500 text-emerald-200 font-bold'
                                : 'bg-[#0c1627] border-slate-700 text-slate-300'
                            }`}
                          >
                            {ok ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                            )}
                            <span>{cr.label}</span>
                          </div>
                        );
                      })}
                    </div>

                    <details className="p-2 rounded bg-[#0c1627] border border-slate-700 text-[11px] text-slate-300">
                      <summary className="cursor-pointer font-mono font-bold text-amber-300">View SOP Hint</summary>
                      <p className="mt-1.5 leading-relaxed text-slate-200">{currentChallengeDef.expectedAction}</p>
                    </details>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() =>
                          locateAndNavigate({
                            screen: currentChallengeDef.scadaScreen,
                            tag: currentChallengeDef.focusTag,
                            label: currentChallengeDef.title,
                            faceplateType: currentChallengeDef.focusFaceplateType,
                            faceplateTitle: `${currentChallengeDef.focusFaceplateType} · ${currentChallengeDef.focusTag}`,
                          })
                        }
                        className="py-2 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-mono font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Open SCADA
                      </button>
                      <button
                        onClick={() => startChallenge(currentChallengeDef.id)}
                        className="py-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-mono font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restart
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="p-2 rounded bg-amber-950/35 border border-amber-500/40 text-[11px] text-amber-100">
                      Mỗi bài thử thách OTS kéo dài <strong>4 phút</strong> (hỗ trợ tua nhanh 5x/10x trên TopBar), tự bơm sự cố thực vào hệ PCW/EXH và chấm <strong>PASSED / FAILED</strong> theo 3 tiêu chí Tag.
                    </div>
                    {TRAINING_CHALLENGES.map((ch) => (
                      <div
                        key={ch.id}
                        className="p-2.5 rounded-lg bg-[#0c1627] border border-[#243b61] hover:border-amber-400 transition space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-black text-[10px]">
                            {ch.code} · {ch.system}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">4 min · 3 criteria</span>
                        </div>
                        <div className="font-bold text-white text-xs">{ch.title}</div>
                        <div className="text-[11px] text-slate-400 line-clamp-2">{ch.scenarioDesc}</div>
                        <button
                          onClick={() => startChallenge(ch.id)}
                          className="w-full py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3" /> Start Challenge
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
