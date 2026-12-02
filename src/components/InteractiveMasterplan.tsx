"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useTheme } from "./ThemeContext";
import {
  Sun,
  Moon,
  RotateCcw,
  Layers,
  Plus,
  Minus,
  Info,
} from "lucide-react";

interface BuildingInfo {
  id: string;
  name: string;
  role: string;
  floors: string;
  units: string;
  area: string;
  status: string;
  greenRating: string;
  coords: [number, number, number];
  cameraPos: [number, number, number];
}

const BUILDINGS: BuildingInfo[] = [
  {
    id: "lumina",
    name: "Tower A · The Lumina",
    role: "Ultra-Luxury High-Rise Residences",
    floors: "G + 28 Floors",
    units: "56 Exclusive Suites (2 per floor)",
    area: "210,000 Sq.Ft Built-Up",
    status: "RERA Certified · Phase 01",
    greenRating: "IGBC Platinum Pre-Certified",
    coords: [-12, 14, -8],
    cameraPos: [14, 26, 22],
  },
  {
    id: "apex",
    name: "Tower B · The Apex",
    role: "Signature Sky Mansions & Duplexes",
    floors: "G + 24 Floors",
    units: "48 Duplex Mansions",
    area: "185,000 Sq.Ft Built-Up",
    status: "RERA Certified · Foundation Laid",
    greenRating: "IGBC Platinum Pre-Certified",
    coords: [14, 12, -6],
    cameraPos: [32, 22, 18],
  },
  {
    id: "horizon",
    name: "Tower C · The Horizon",
    role: "Panoramic Balcony Residences",
    floors: "G + 20 Floors",
    units: "40 Panorama Suites",
    area: "150,000 Sq.Ft Built-Up",
    status: "RERA Certified · Under Development",
    greenRating: "IGBC Gold Pre-Certified",
    coords: [-4, 10, 16],
    cameraPos: [16, 20, 36],
  },
  {
    id: "clubhouse",
    name: "Club Elysium Pavilion",
    role: "Central Wellness, Spa & Infinity Pool",
    floors: "G + 2 Levels",
    units: "Private Residents Club",
    area: "35,000 Sq.Ft Amenity Zone",
    status: "Structure Completed",
    greenRating: "Net-Zero Carbon Pavilion",
    coords: [16, 2, 12],
    cameraPos: [28, 12, 26],
  },
];

export default function InteractiveMasterplan() {
  const { theme } = useTheme();
  const mountRef = useRef<HTMLDivElement>(null);
  const [buildings, setBuildings] = useState<BuildingInfo[]>(BUILDINGS);
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingInfo>(BUILDINGS[0]);
  const [lightingOverride, setLightingOverride] = useState<"auto" | "day" | "night">("auto");

  useEffect(() => {
    let active = true;
    fetch("/api/projects?includeMasterplan=true")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.masterplanBuildings) && data.masterplanBuildings.length > 0) {
          setBuildings(data.masterplanBuildings);
          setSelectedBuilding(data.masterplanBuildings[0]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isNight = lightingOverride === "auto" ? theme === "dark" : lightingOverride === "night";

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const targetCameraPos = useRef<THREE.Vector3>(new THREE.Vector3(38, 28, 48));
  const targetLookAt = useRef<THREE.Vector3>(new THREE.Vector3(0, 8, 0));
  const currentLookAt = useRef<THREE.Vector3>(new THREE.Vector3(0, 8, 0));

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const bgColor = isNight ? 0x050c18 : 0xe2e8f0;
    scene.background = new THREE.Color(bgColor);
    scene.fog = new THREE.FogExp2(bgColor, 0.012);

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      1000
    );
    cameraRef.current = camera;
    camera.position.copy(targetCameraPos.current);
    camera.lookAt(targetLookAt.current);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isNight ? 1.4 : 1.15;

    container.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(isNight ? 0x22354e : 0xffffff, isNight ? 1.1 : 1.6);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xfff6ec, isNight ? 1.0 : 3.2);
    sunLight.position.set(45, 60, 30);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 160;
    sunLight.shadow.camera.left = -50;
    sunLight.shadow.camera.right = 50;
    sunLight.shadow.camera.top = 50;
    sunLight.shadow.camera.bottom = -50;
    scene.add(sunLight);

    const groundGeo = new THREE.PlaneGeometry(160, 160);
    const groundMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x0a1622 : 0x86a3b8,
      roughness: 0.8,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const plazaGeo = new THREE.PlaneGeometry(75, 75);
    const plazaMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x162638 : 0xc8d6e2,
      roughness: 0.45,
      metalness: 0.2,
    });
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.02;
    plaza.receiveShadow = true;
    scene.add(plaza);

    const roadGeo = new THREE.RingGeometry(42, 50, 32);
    const roadMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x0d141e : 0x475569,
      roughness: 0.9,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.03;
    road.receiveShadow = true;
    scene.add(road);

    const poolGeo = new THREE.BoxGeometry(20, 0.5, 10);
    const poolMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.05,
      metalness: 0.8,
      emissive: 0x0369a1,
      emissiveIntensity: isNight ? 0.45 : 0.15,
    });
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.position.set(16, 0.25, 4);
    scene.add(pool);

    const poolLight = new THREE.PointLight(0x38bdf8, isNight ? 2.5 : 0.8, 26);
    poolLight.position.set(16, 1.5, 4);
    scene.add(poolLight);

    const concreteWhiteMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0xe2e8f0 : 0xffffff,
      roughness: 0.25,
      metalness: 0.1,
    });
    const darkBronzeMullionMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x0f172a : 0x334155,
      roughness: 0.35,
      metalness: 0.6,
    });
    const curtainGlassMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      opacity: 0.78,
      transparent: true,
      roughness: 0.08,
      metalness: 0.65,
    });
    const warmApartmentGlassMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0xffe8b3 : 0xbae6fd,
      emissive: isNight ? 0xf59e0b : 0x0284c7,
      emissiveIntensity: isNight ? 0.6 : 0.08,
      roughness: 0.15,
    });
    const champagneGoldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd4a72c,
      roughness: 0.2,
      metalness: 0.85,
    });

    const buildTower = (
      name: string,
      x: number,
      z: number,
      height: number,
      width: number,
      depth: number,
      levels: number
    ) => {
      const towerGroup = new THREE.Group();
      towerGroup.position.set(x, 0, z);
      scene.add(towerGroup);

      const podium = new THREE.Mesh(
        new THREE.BoxGeometry(width + 2, 3.5, depth + 2),
        darkBronzeMullionMat
      );
      podium.position.y = 1.75;
      podium.castShadow = true;
      podium.receiveShadow = true;
      towerGroup.add(podium);

      const podiumGlass = new THREE.Mesh(
        new THREE.BoxGeometry(width + 2.1, 2.5, depth + 2.1),
        curtainGlassMat
      );
      podiumGlass.position.y = 1.75;
      towerGroup.add(podiumGlass);

      const levelHeight = (height - 3.5) / levels;

      for (let i = 0; i < levels; i++) {
        const y = 3.5 + i * levelHeight + levelHeight / 2;

        const core = new THREE.Mesh(
          new THREE.BoxGeometry(width, levelHeight - 0.15, depth),
          i % 2 === 0 ? warmApartmentGlassMat : curtainGlassMat
        );
        core.position.y = y;
        core.castShadow = true;
        core.receiveShadow = true;
        towerGroup.add(core);

        const isCantilever = i % 3 === 0;
        const slabW = isCantilever ? width + 2.4 : width + 1.2;
        const slabD = isCantilever ? depth + 2.4 : depth + 1.2;

        const slab = new THREE.Mesh(
          new THREE.BoxGeometry(slabW, 0.4, slabD),
          concreteWhiteMat
        );
        slab.position.y = y - levelHeight / 2 + 0.2;
        slab.castShadow = true;
        slab.receiveShadow = true;
        towerGroup.add(slab);

        if (isCantilever) {
          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(slabW - 0.2, 0.85, 0.08),
            curtainGlassMat
          );
          rail.position.set(0, y - levelHeight / 2 + 0.75, (slabD - 0.1) / 2);
          towerGroup.add(rail);

          const railSide = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 0.85, slabD - 0.2),
            curtainGlassMat
          );
          railSide.position.set((slabW - 0.1) / 2, y - levelHeight / 2 + 0.75, 0);
          towerGroup.add(railSide);
        }

        if (i % 3 === 0) {
          const trim = new THREE.Mesh(
            new THREE.BoxGeometry(slabW + 0.1, 0.1, slabD + 0.1),
            champagneGoldTrimMat
          );
          trim.position.y = y - levelHeight / 2 + 0.2;
          towerGroup.add(trim);
        }
      }

      const roofY = height;
      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(width - 2, 2.2, depth - 2),
        warmApartmentGlassMat
      );
      crown.position.y = roofY + 1.1;
      towerGroup.add(crown);

      for (let l = -3; l <= 3; l += 1.5) {
        const louver = new THREE.Mesh(
          new THREE.BoxGeometry(width + 0.6, 0.3, 0.3),
          darkBronzeMullionMat
        );
        louver.position.set(0, roofY + 2.4, l);
        louver.castShadow = true;
        towerGroup.add(louver);
      }

      const beacon = new THREE.PointLight(0xd4a72c, isNight ? 2.8 : 0.8, 35);
      beacon.position.set(0, roofY + 3.0, 0);
      towerGroup.add(beacon);

      return towerGroup;
    };

    buildTower("Lumina", -12, -8, 32, 10, 8, 12);
    buildTower("Apex", 14, -6, 27, 9, 8, 10);
    buildTower("Horizon", -4, 16, 23, 9, 7, 8);

    const clubGroup = new THREE.Group();
    clubGroup.position.set(16, 0, 12);
    scene.add(clubGroup);

    const clubBase = new THREE.Mesh(
      new THREE.BoxGeometry(15, 3.8, 8),
      darkBronzeMullionMat
    );
    clubBase.position.y = 1.9;
    clubBase.castShadow = true;
    clubGroup.add(clubBase);

    const clubGlass = new THREE.Mesh(
      new THREE.BoxGeometry(14.2, 2.8, 8.2),
      curtainGlassMat
    );
    clubGlass.position.y = 1.9;
    clubGroup.add(clubGlass);

    const clubRoof = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.4, 9),
      champagneGoldTrimMat
    );
    clubRoof.position.y = 3.9;
    clubGroup.add(clubRoof);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3d2b1f });
    const leafMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x142b22 : 0x22543d,
      roughness: 0.65,
    });

    const treeCoords: [number, number][] = [
      [-22, -2], [-22, 12], [-22, -12],
      [28, -2], [28, 14], [28, -14],
      [2, -22], [14, -22], [-10, -22],
      [-16, 24], [6, 26], [22, 22]
    ];

    treeCoords.forEach(([tx, tz]) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.4), trunkMat);
      trunk.position.set(tx, 1.2, tz);
      trunk.castShadow = true;
      scene.add(trunk);

      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 1), leafMat);
      crown.position.set(tx, 3.2, tz);
      crown.castShadow = true;
      scene.add(crown);
    });

    const lampCoords: [number, number][] = [
      [24, 8], [8, 8], [-6, 8], [-20, 8],
      [24, -2], [8, -2], [-6, -2], [-20, -2]
    ];

    lampCoords.forEach(([lx, lz]) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 3.5),
        darkBronzeMullionMat
      );
      post.position.set(lx, 1.75, lz);
      scene.add(post);

      const bulb = new THREE.PointLight(0xfff1cc, isNight ? 1.5 : 0.3, 14);
      bulb.position.set(lx, 3.6, lz);
      scene.add(bulb);
    });

    let isDragging = false;
    let prevMouseX = 0;
    let prevMouseY = 0;
    let spherical = new THREE.Spherical().setFromVector3(camera.position);

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - prevMouseX;
      const deltaY = e.clientY - prevMouseY;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;

      spherical.theta -= deltaX * 0.008;
      spherical.phi -= deltaY * 0.008;
      spherical.phi = Math.max(0.2, Math.min(Math.PI / 2.15, spherical.phi));

      targetCameraPos.current.setFromSpherical(spherical);
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);

    let animId: number | null = null;
    let isVisible = true;

    const animate = () => {
      if (!isVisible || document.visibilityState !== "visible") {
        animId = null;
        return;
      }
      animId = requestAnimationFrame(animate);

      camera.position.lerp(targetCameraPos.current, 0.04);
      currentLookAt.current.lerp(targetLookAt.current, 0.04);
      camera.lookAt(currentLookAt.current);

      if (!isDragging) {
        spherical.theta += 0.0006;
        targetCameraPos.current.setFromSpherical(spherical);
      }

      renderer.render(scene, camera);
    };

    const startAnim = () => {
      if (animId === null && isVisible && document.visibilityState === "visible") {
        animate();
      }
    };

    const visObserver = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) startAnim();
      },
      { threshold: 0.01 }
    );
    visObserver.observe(container);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") startAnim();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    startAnim();

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      if (animId !== null) cancelAnimationFrame(animId);
      visObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      domEl.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("resize", handleResize);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [isNight]);

  const handleSelectBuilding = (b: BuildingInfo) => {
    setSelectedBuilding(b);
    targetCameraPos.current.set(...b.cameraPos);
    targetLookAt.current.set(b.coords[0], b.coords[1] / 2, b.coords[2]);
  };

  const resetCamera = () => {
    targetCameraPos.current.set(38, 28, 48);
    targetLookAt.current.set(0, 8, 0);
  };

  const zoomIn = () => {
    targetCameraPos.current.multiplyScalar(0.85);
  };

  const zoomOut = () => {
    targetCameraPos.current.multiplyScalar(1.15);
  };

  const toggleLighting = () => {
    setLightingOverride(isNight ? "day" : "night");
  };

  return (
    <section
      id="masterplan"
      className="relative pt-12 pb-12 sm:pt-16 sm:pb-16 bg-slate-50 dark:bg-[#06101E] transition-colors duration-500 overflow-hidden scroll-mt-28"
    >
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 sm:mb-14 gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-navy-950/5 dark:bg-white/5 border border-navy-900/10 dark:border-white/10 mb-4">
              <Layers className="w-3.5 h-3.5 text-gold-500" />
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-slate-700 dark:text-gold-300 font-semibold">
                Live 3D Virtual Model
              </span>
            </div>
            <h2 className="font-heading text-3xl sm:text-5xl font-extrabold text-navy-950 dark:text-white tracking-tight">
              Interactive <span className="gold-gradient-text">Masterplan.</span>
            </h2>
            <p className="mt-3 font-sans text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Orbit, rotate, and inspect the architectural layout of our flagship residential enclave.
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={toggleLighting}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-xs font-semibold text-navy-900 dark:text-white shadow-sm hover:scale-105 active:scale-95 transition-all"
            >
              {isNight ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-gold-500" />
                  <span>Switch to Day Lighting</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Switch to Night Illumination</span>
                </>
              )}
            </button>

            <button
              onClick={zoomIn}
              title="Zoom In"
              className="w-9 h-9 rounded-full bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-gold-500 transition-all shadow-sm"
            >
              <Plus className="w-4 h-4" />
            </button>

            <button
              onClick={zoomOut}
              title="Zoom Out"
              className="w-9 h-9 rounded-full bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-gold-500 transition-all shadow-sm"
            >
              <Minus className="w-4 h-4" />
            </button>

            <button
              onClick={resetCamera}
              title="Reset 3D Camera View"
              className="w-9 h-9 rounded-full bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-gold-500 transition-all shadow-sm"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className={`relative rounded-3xl overflow-hidden border border-slate-200 dark:border-gold-500/40 ${isNight ? "bg-[#050C18]" : "bg-slate-200"} shadow-2xl h-[540px] sm:h-[640px] transition-colors duration-500`}>
          <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

          <div className="absolute top-4 left-4 z-20 flex flex-wrap gap-2 max-w-[85vw]">
            {buildings.map((b) => (
              <button
                key={b.id}
                onClick={() => handleSelectBuilding(b)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all backdrop-blur-md ${
                  selectedBuilding.id === b.id
                    ? "gold-gradient-bg text-navy-950 shadow-glass-gold scale-105 font-bold"
                    : "bg-navy-950/85 text-white/85 hover:text-white border border-white/10"
                }`}
              >
                {b.name.split("·")[0]}
              </button>
            ))}
          </div>

          <div className="absolute bottom-6 left-6 right-6 sm:right-auto sm:max-w-md z-20 p-5 rounded-2xl bg-navy-950/95 dark:bg-navy-950/95 bg-[#0B1F3A]/95 backdrop-blur-2xl border border-gold-500/50 text-white shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono text-gold-400 uppercase tracking-widest font-semibold">
                BUILDING SPECIFICATION
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-gold-500/20 text-gold-300 border border-gold-500/40">
                {selectedBuilding.greenRating}
              </span>
            </div>

            <h3 className="font-heading font-bold text-lg sm:text-xl text-white">
              {selectedBuilding.name}
            </h3>
            <p className="text-xs text-slate-300 mt-0.5 mb-4">
              {selectedBuilding.role}
            </p>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/10 text-xs">
              <div>
                <span className="text-slate-400 text-[10px] font-mono block">ELEVATION</span>
                <span className="font-semibold text-white">{selectedBuilding.floors}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] font-mono block">CAPACITY</span>
                <span className="font-semibold text-white">{selectedBuilding.units}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] font-mono block">BUILT-UP AREA</span>
                <span className="font-semibold text-gold-400">{selectedBuilding.area}</span>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] font-mono block">STATUS</span>
                <span className="font-semibold text-emerald-400">{selectedBuilding.status}</span>
              </div>
            </div>
          </div>

          <div className="hidden sm:flex absolute bottom-6 right-6 z-20 items-center gap-2 px-3.5 py-1.5 rounded-full bg-navy-950/85 backdrop-blur-md border border-white/15 text-[11px] font-mono text-slate-300">
            <Info className="w-3.5 h-3.5 text-gold-400" />
            <span>Click & Drag to Orbit · Buttons to Zoom · Click Building to Focus</span>
          </div>
        </div>
      </div>
    </section>
  );
}
