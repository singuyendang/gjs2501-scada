import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useGjsStore } from '../store/gjsStore';

type CameraPreset = 'overview' | 'pcw' | 'gex';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [14, 10, 15], target: [0, 3.2, 0] },
  pcw: { pos: [-2.5, 4.5, 9.5], target: [-3.2, 1.5, 0] },
  gex: { pos: [9, 9.5, 9], target: [4.2, 6.2, -1] },
};

export const Plant3DScreen: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const openFaceplate = useGjsStore((s) => s.openFaceplate);

  const p601 = useGjsStore((s) => s.plant.vfds.B1F_P601);
  const fa = useGjsStore((s) => s.plant.vfds.B1F_FA11002A);
  const tt1 = useGjsStore((s) => s.plant.sensors.B1F_TT10601);
  const pitGex = useGjsStore((s) => s.plant.sensors.B1F_PIT11003);

  const applyPreset = (next: CameraPreset) => {
    setPreset(next);
    const cfg = CAMERA_PRESETS[next];
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(...cfg.pos);
      controlsRef.current.target.set(...cfg.target);
      controlsRef.current.update();
    }
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#09111f');
    scene.fog = new THREE.Fog('#09111f', 26, 62);

    const camera = new THREE.PerspectiveCamera(45, el.clientWidth / el.clientHeight, 0.1, 120);
    camera.position.set(...CAMERA_PRESETS.overview.pos);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controlsRef.current = controls;

    // Lights
    scene.add(new THREE.AmbientLight(0xbcd4ff, 0.85));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.3);
    dirLight.position.set(12, 18, 12);
    scene.add(dirLight);
    const cyanPoint = new THREE.PointLight(0x22d3ee, 1.1, 18);
    cyanPoint.position.set(-4, 4, 2);
    scene.add(cyanPoint);

    // Floor 1 Building Slab + Grid
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.25, 13),
      new THREE.MeshStandardMaterial({ color: 0x131d31, roughness: 0.85 }),
    );
    floor.position.set(0, -0.125, 0);
    scene.add(floor);
    scene.add(new THREE.GridHelper(24, 24, 0x1e293b, 0x162235));

    // Translucent Floor 1 Indoor Building Shell (left/center indoor, right side outdoor)
    const wallMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e3a5f,
      transparent: true,
      opacity: 0.14,
      roughness: 0.3,
      side: THREE.DoubleSide,
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(14, 5.4, 0.12), wallMat);
    backWall.position.set(-3, 2.7, -5.5);
    scene.add(backWall);

    // Ceiling Slab (where EXH duct runs along the roof/ceiling of Floor 1)
    const ceilingSlab = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.16, 11),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, transparent: true, opacity: 0.32 }),
    );
    ceilingSlab.position.set(-3, 5.45, 0);
    scene.add(ceilingSlab);

    const clickableMeshes: THREE.Object3D[] = [];
    const tagMesh = (mesh: THREE.Object3D, tag: string) => {
      mesh.userData.scadaTag = tag;
      clickableMeshes.push(mesh);
    };

    // === 1. FLOOR 1 INDOOR PCW MACHINE ROOM SKID ===
    const skidBase = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 0.2, 5.6),
      new THREE.MeshStandardMaterial({ color: 0x0f2537, roughness: 0.6 }),
    );
    skidBase.position.set(-3.2, 0.1, 0);
    scene.add(skidBase);

    // Plate Heat Exchanger E-601
    const e601 = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.1, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.5, roughness: 0.35 }),
    );
    e601.position.set(-6.0, 1.25, -1.2);
    scene.add(e601);

    // Expansion Tank TK-601 (1000L vertical cylinder)
    const tk601 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 2.3, 24),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.4, roughness: 0.3 }),
    );
    tk601.position.set(-6.1, 1.35, 1.5);
    scene.add(tk601);

    // P-601 VSD Pump (Clickable + Live status color)
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.45, roughness: 0.3 });
    const p601Body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.4, 24), pumpMat);
    p601Body.rotation.z = Math.PI / 2;
    p601Body.position.set(-3.2, 0.85, 0.4);
    tagMesh(p601Body, 'B1F_P601');
    scene.add(p601Body);

    // FLT-601 Cartridge Filter
    const flt601 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 1.6, 20),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.3 }),
    );
    flt601.position.set(-1.1, 1.0, 0.4);
    scene.add(flt601);

    // TCV-10602 Modulating Valve (Clickable)
    const tcvMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.65, 0.65),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.4, roughness: 0.3 }),
    );
    tcvMesh.position.set(-4.6, 1.4, -2.0);
    tagMesh(tcvMesh, 'B1F_TCV10602');
    scene.add(tcvMesh);

    // PCW Piping (Supply Cyan & Return Orange)
    const pipeSupply = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 7.6, 12),
      new THREE.MeshStandardMaterial({ color: 0x06b6d4, metalness: 0.5 }),
    );
    pipeSupply.rotation.z = Math.PI / 2;
    pipeSupply.position.set(-2.2, 0.85, 0.4);
    scene.add(pipeSupply);

    const pipeReturn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 7.6, 12),
      new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.5 }),
    );
    pipeReturn.rotation.z = Math.PI / 2;
    pipeReturn.position.set(-2.2, 2.2, -1.2);
    scene.add(pipeReturn);

    // PLC Control Panel (Rittal Wall Mount + S7-1217C)
    const plcCabinet = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.5, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.3, roughness: 0.45 }),
    );
    plcCabinet.position.set(-0.2, 1.6, -4.8);
    scene.add(plcCabinet);

    // === 2. FLOOR 1 CEILING EXHAUST DUCTWORK & OUTDOOR FA-11002A ===
    const ductMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.55, roughness: 0.35 });

    // Overhead Main Exhaust Duct along Floor 1 Ceiling (y = 6.1)
    const mainDuct = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.85, 1.1), ductMat);
    mainDuct.position.set(-1.5, 6.1, -1.0);
    scene.add(mainDuct);

    // 3 Ceiling Riser Drops into Production Rooms
    [-6.2, -2.8, 0.8].forEach((rx) => {
      const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.4, 16), ductMat);
      riser.position.set(rx, 4.6, -1.0);
      scene.add(riser);
    });

    // Activated Carbon Filter F-11002A (on ceiling/outdoor platform)
    const carbonFilter = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 1.7, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 }),
    );
    carbonFilter.position.set(5.6, 6.2, -1.0);
    scene.add(carbonFilter);

    // Exhaust Fan FA-11002A Housing (Clickable)
    const fanMat = new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.45, roughness: 0.3 });
    const fanHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.2, 24), fanMat);
    fanHousing.rotation.x = Math.PI / 2;
    fanHousing.position.set(8.0, 6.2, -1.0);
    tagMesh(fanHousing, 'B1F_FA11002A');
    scene.add(fanHousing);

    // Spinning Fan Rotor Blades
    const fanRotor = new THREE.Group();
    fanRotor.position.set(8.0, 6.2, -0.35);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.5 });
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 0.08), bladeMat);
      blade.rotation.z = (i * Math.PI) / 4;
      fanRotor.add(blade);
    }
    scene.add(fanRotor);

    // Vertical Outdoor Exhaust Stack
    const stack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.65, 3.2, 20),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5, roughness: 0.35 }),
    );
    stack.position.set(8.0, 8.2, -1.0);
    scene.add(stack);

    // Click / Tap Raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      const dx = Math.abs(e.clientX - pointerDownPos.x);
      const dy = Math.abs(e.clientY - pointerDownPos.y);
      if (dx > 8 || dy > 8) return; // drag orbit, not tap
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0 && hits[0].object.userData.scadaTag) {
        openFaceplate(hits[0].object.userData.scadaTag as string);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize observer
    const onResize = () => {
      if (!el) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // Animation loop reading latest Zustand store state without React re-renders
    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      const state = useGjsStore.getState().plant;
      const curP601 = state.vfds.B1F_P601;
      const curFan = state.vfds.B1F_FA11002A;

      pumpMat.color.setHex(curP601.faulted ? 0xf43f5e : curP601.runFb ? 0x10b981 : 0x64748b);
      fanMat.color.setHex(curFan.faulted ? 0xf43f5e : curFan.runFb ? 0x10b981 : 0x64748b);

      if (curFan.runFb) {
        fanRotor.rotation.z -= 0.04 + (curFan.freqFbHz / 50) * 0.16;
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
    };
  }, [openFaceplate]);

  return (
    <div className="mx-auto flex h-full max-w-7xl flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white md:text-lg">
            Mô hình 3D Digital Twin — Tầng 1 GJS2501
          </h2>
          <p className="text-xs text-slate-400">
            Hệ PCW nằm trong phòng máy Tầng 1 · Hệ ống thải &amp; quạt FA-11002A nằm trên trần nhà. Chạm vào thiết bị 3D để điều khiển!
          </p>
        </div>

        {/* Camera Preset Pills */}
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'overview', label: 'Toàn cảnh' },
              { id: 'pcw', label: 'Phòng PCW' },
              { id: 'gex', label: 'Quạt EXH Trần' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => applyPreset(btn.id)}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-bold transition ${
                preset === btn.id
                  ? 'bg-cyan-600 text-white'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3D Canvas Container */}
      <div className="relative flex-1 min-h-[380px] overflow-hidden rounded-2xl border border-slate-800 bg-[#09111f] shadow-xl">
        <div ref={containerRef} className="h-full w-full touch-none" />

        {/* Live Telemetry Overlay HUD */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1.5 sm:flex-row">
          <div className="pointer-events-auto rounded-xl border border-cyan-500/30 bg-slate-950/85 px-3 py-2 backdrop-blur">
            <div className="text-[10px] font-semibold uppercase text-cyan-400">PCW Indoor Skid</div>
            <div className="font-mono text-xs font-bold text-white">
              P-601: {p601.freqFbHz.toFixed(1)} Hz · TT: {tt1.pv.toFixed(1)}°C
            </div>
          </div>
          <div className="pointer-events-auto rounded-xl border border-amber-500/30 bg-slate-950/85 px-3 py-2 backdrop-blur">
            <div className="text-[10px] font-semibold uppercase text-amber-400">EXH Ceiling Duct</div>
            <div className="font-mono text-xs font-bold text-white">
              FA-11002A: {fa.freqFbHz.toFixed(1)} Hz · {pitGex.pv.toFixed(0)} Pa
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
