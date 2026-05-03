"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const PRESET_COLORS = [
  { label: "Classic Red",   hex: "#cc1111" },
  { label: "Midnight Blue", hex: "#0a2a6e" },
  { label: "Pearl White",   hex: "#f0f0f0" },
  { label: "Jet Black",     hex: "#111111" },
  { label: "Forest Green",  hex: "#1a6b2a" },
  { label: "Solar Yellow",  hex: "#f5c400" },
  { label: "Silver",        hex: "#9a9a9a" },
  { label: "Burnt Orange",  hex: "#c44a00" },
];

export default function ThreeScene() {
  const mountRef    = useRef<HTMLDivElement>(null);
  const modelRef    = useRef<THREE.Object3D | null>(null);
  const [carColor, setCarColor]       = useState<string>("#cc1111");
  const [modelLoaded, setModelLoaded] = useState(false);

  // Apply colour to every mesh on the loaded model
  const applyColor = useCallback((hex: string) => {
    if (!modelRef.current) return;
    const color = new THREE.Color(hex);
    modelRef.current.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        const mat = m as THREE.MeshStandardMaterial;
        if (mat?.color) mat.color.set(color);
      });
    });
  }, []);

  useEffect(() => {
    if (modelLoaded) applyColor(carColor);
  }, [carColor, modelLoaded, applyColor]);

  useEffect(() => {
    const mount = mountRef.current!;

    // ── Loading overlay ──────────────────────────────────────────────────
    const overlay = document.createElement("div");
    Object.assign(overlay.style, {
      position: "absolute", inset: "0", display: "flex",
      flexDirection: "column", alignItems: "center", justifyContent: "center",
      background: "rgba(10,10,26,0.95)", color: "#fff",
      fontFamily: "sans-serif", fontSize: "1.1rem", gap: "14px", zIndex: "5",
      transition: "opacity 0.6s ease",
    });
    const loadLabel = document.createElement("span");
    loadLabel.textContent = "Loading Porsche 911\u2026";
    const barWrap = document.createElement("div");
    Object.assign(barWrap.style, { width: "240px", height: "5px", background: "#222", borderRadius: "3px", overflow: "hidden" });
    const bar = document.createElement("div");
    Object.assign(bar.style, { height: "100%", width: "0%", background: "linear-gradient(90deg,#e63,#f90)", borderRadius: "3px", transition: "width 0.2s" });
    barWrap.appendChild(bar);
    overlay.appendChild(loadLabel);
    overlay.appendChild(barWrap);
    mount.style.position = "relative";
    mount.appendChild(overlay);

    // ── Renderer ─────────────────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    // Canvas must sit behind the JSX overlays – insert as first child
    renderer.domElement.style.position = "absolute";
    renderer.domElement.style.inset = "0";
    renderer.domElement.style.zIndex = "0";
    mount.insertBefore(renderer.domElement, mount.firstChild);

    // ── Scene ────────────────────────────────────────────────────────────
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a1e);
    scene.fog = new THREE.Fog(0x0a0a1e, 25, 70);

    // ── Camera ───────────────────────────────────────────────────────────
    const camera = new THREE.PerspectiveCamera(45, mount.clientWidth / mount.clientHeight, 0.1, 200);
    camera.position.set(0, 1.2, 5);

    // ── Controls ─────────────────────────────────────────────────────────
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping  = true;
    controls.dampingFactor  = 0.06;
    controls.minDistance    = 3;
    controls.maxDistance    = 3;      // fixed zoom – no zoom in/out
    controls.minPolarAngle  = Math.PI / 2;  // lock vertical
    controls.maxPolarAngle  = Math.PI / 2;  // lock vertical
    controls.enablePan      = false;
    controls.target.set(0, 0.8, 0);

    // ── Lights ───────────────────────────────────────────────────────────
    scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    const sun = new THREE.DirectionalLight(0xfff4e0, 2.5);
    sun.position.set(8, 12, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 0.5; sun.shadow.camera.far = 60;
    sun.shadow.camera.left = sun.shadow.camera.bottom = -15;
    sun.shadow.camera.right = sun.shadow.camera.top   =  15;
    sun.shadow.bias = -0.001;
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x6688cc, 1.0);
    rim.position.set(-6, 4, -8);
    scene.add(rim);

    // ── Floor + Grid ─────────────────────────────────────────────────────
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: 0x111122, roughness: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    scene.add(new THREE.GridHelper(60, 60, 0x223366, 0x192040));

    // ── Load Porsche GLB ─────────────────────────────────────────────────
    const loader = new GLTFLoader();
    loader.load(
      "/free_1975_porsche_911_930_turbo.glb",
      (gltf) => {
        const model = gltf.scene;
        const box    = new THREE.Box3().setFromObject(model);
        const size   = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const scale  = 3.2 / Math.max(size.x, size.y, size.z);
        model.scale.setScalar(scale);
        model.position.sub(center.multiplyScalar(scale));
        model.position.y = 0;
        model.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; }
        });
        scene.add(model);
        modelRef.current = model;
        setModelLoaded(true);
        // Re-aim controls at the car's vertical center
        controls.target.set(0, 0.8, 0);
        controls.update();
        overlay.style.opacity = "0";
        setTimeout(() => { if (mount.contains(overlay)) mount.removeChild(overlay); }, 700);
      },
      (xhr) => {
        if (xhr.lengthComputable) bar.style.width = ((xhr.loaded / xhr.total) * 100).toFixed(1) + "%";
      },
      (err) => {
        console.error("GLB load error:", err);
        loadLabel.textContent = "\u26a0 Could not load model \u2013 make sure the .glb is in /public.";
      }
    );

    // ── Animation loop ───────────────────────────────────────────────────
    let animId: number;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    // ── Resize ───────────────────────────────────────────────────────────
    const onResize = () => {
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      controls.dispose();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div ref={mountRef} className="w-full h-full relative">

      {/* ── Title block – left side on desktop, top on mobile ── */}
      <div className="
        absolute z-10 pointer-events-none flex flex-col gap-2
        left-10 top-1/2 -translate-y-1/2
        max-sm:left-1/2 max-sm:-translate-x-1/2 max-sm:translate-y-0
        max-sm:top-auto max-sm:bottom-36 max-sm:items-center max-sm:text-center
      ">
        <span className="text-[0.6rem] tracking-[0.4em] text-orange-500 uppercase">Legend Series</span>
        <h1 className="text-7xl max-sm:text-4xl max-[480px]:text-3xl font-bold text-white leading-none" style={{ fontFamily: 'Georgia, serif' }}>
          911<br /><span className="text-orange-500">Turbo</span>
        </h1>
        <p className="text-[0.7rem] tracking-widest text-zinc-500 uppercase mt-1">1975 · 930 Series · G-Model</p>
        <div className="w-10 h-px bg-orange-500 my-2" />
        <div className="flex flex-col max-sm:flex-row max-sm:gap-5 gap-2 max-[480px]:hidden">
          <div className="flex max-sm:flex-col items-baseline max-sm:items-center gap-2">
            <span className="text-2xl font-bold text-white" style={{ fontFamily: 'Georgia, serif' }}>260</span>
            <span className="text-[0.55rem] tracking-widest text-zinc-600 uppercase">Horsepower</span>
          </div>
          <div className="flex max-sm:flex-col items-baseline max-sm:items-center gap-2">
            <span className="text-2xl font-bold text-white" style={{ fontFamily: 'Georgia, serif' }}>3.0L</span>
            <span className="text-[0.55rem] tracking-widest text-zinc-600 uppercase">Flat-Six Turbo</span>
          </div>
          <div className="flex max-sm:flex-col items-baseline max-sm:items-center gap-2">
            <span className="text-2xl font-bold text-white" style={{ fontFamily: 'Georgia, serif' }}>5.4s</span>
            <span className="text-[0.55rem] tracking-widest text-zinc-600 uppercase">0 – 100 km/h</span>
          </div>
        </div>
      </div>

      {/* ── Drag hint – hidden on mobile ── */}
      <div className="absolute right-9 bottom-24 z-10 pointer-events-none text-right hidden sm:block">
        <p className="text-[0.6rem] tracking-widest text-zinc-600 uppercase leading-loose">Drag to rotate</p>
        <p className="text-[0.6rem] tracking-widest text-zinc-600 uppercase leading-loose">Scroll to zoom</p>
      </div>
      {/* ── Colour picker panel ── */}
      <div
        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10
                   flex flex-col items-center gap-3
                   bg-black/60 backdrop-blur-sm rounded-2xl px-4 py-3
                   border border-white/10 shadow-xl
                   w-[calc(100%-32px)] max-w-sm sm:w-auto"
      >
        <span className="text-white/80 text-xs font-semibold tracking-widest uppercase">
          Car Colour
        </span>

        {/* Preset swatches */}
        <div className="flex gap-2 flex-wrap justify-center">
          {PRESET_COLORS.map(({ label, hex }) => (
            <button
              key={hex}
              title={label}
              onClick={() => setCarColor(hex)}
              style={{ background: hex }}
              className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110
                ${carColor === hex ? "border-white scale-110 shadow-lg" : "border-white/30"}`}
            />
          ))}
        </div>

        {/* Custom colour input */}
        <label className="flex items-center gap-2 text-white/70 text-xs cursor-pointer">
          <span>Custom</span>
          <input
            type="color"
            value={carColor}
            onChange={(e) => setCarColor(e.target.value)}
            className="w-8 h-8 rounded cursor-pointer border-none bg-transparent"
          />
          <span className="font-mono">{carColor.toUpperCase()}</span>
        </label>
      </div>
    </div>
  );
}
