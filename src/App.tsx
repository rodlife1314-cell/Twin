import React, { useState, useEffect, useRef } from "react";
import * as THREE from "three";
import {
  Compass,
  AlertTriangle,
  Activity,
  Shield,
  Layers,
  Key,
  Database,
  ArrowRight,
  RefreshCw,
  FolderOpen,
  CheckCircle,
  FileText,
  User,
  GitBranch,
  X,
  Gauge,
  Workflow,
  Search,
  Server,
  Cpu
} from "lucide-react";
import {
  Domain,
  PipelineLayer,
  PipelineResponse,
  DispatchRecord,
  TraceableFinding,
  SimonPathway
} from "./types";
import { JemmaProvenanceGate } from "./jemma";
import { simonTranslate, MEANING, classify, SimonField } from "./simonField";

// ─── PIPELINE LAYERS DEFINITION ──────────────────────────────────────────────
const LAYERS: PipelineLayer[] = [
  { id: "AETHER",  label: "AETHER",         sub: "Hold Uncertainty" },
  { id: "HERMES",  label: "HERMES",         sub: "Grounded Evidence" },
  { id: "RAPIDS",  label: "RAPIDS",         sub: "Structural Metrics" },
  { id: "SIMON",   label: "SIMON",          sub: "Trajectory Mapping" },
  { id: "JEMMA",   label: "JEMMA",          sub: "Verify Friction" },
  { id: "DELTA",   label: "DELTA",          sub: "State Retention" },
  { id: "OCTAGON", label: "OCTAGON",        sub: "Sovereign Audit" },
  { id: "CRYSTAL", label: "CRYSTAL BRIDGE", sub: "Dispatch Gate" },
];

const PATHWAY_COLORS = {
  conservative: { border: "#3B82F6", bg: "rgba(59,130,246,0.06)", badge: "#1D4ED8", text: "#93C5FD", glow: "rgba(59,130,246,0.15)" },
  standard:     { border: "#10B981", bg: "rgba(16,185,129,0.06)", badge: "#065F46", text: "#6EE7B7", glow: "rgba(16,185,129,0.15)" },
  aggressive:   { border: "#EF4444", bg: "rgba(239,68,68,0.06)", badge: "#991B1B", text: "#FCA5A5", glow: "rgba(239,68,68,0.15)" },
};

// ─── ANTIGRAVITY DIGITAL TWIN HYPOTHESES/SCENARIOS ────────────────────────────
const S7_HYPOTHESES = [
  {
    id: "HYP-A",
    name: "Meissner Field Saturation — Superconducting Coil Loop",
    prob: 88,
    description: "The superconductor locks and holds persistent flux loops under 4.2 K vacuum conditions, enabling full gravitational negation. Minimal eddy current formation prevents thermal disruption.",
  },
  {
    id: "HYP-B",
    name: "Inertial Vector Deflection — Thruster Translation",
    prob: 64,
    description: "Zero-G space propulsion vectors are fully translated from residual mass decoupling. Space vacuum limits mechanical constraints, creating hyper-efficient clean momentum.",
  },
  {
    id: "HYP-C",
    name: "Aerodynamic Boundary Shear — Convective Cooling",
    prob: 45,
    description: "When operating in dense atmosphere, high frictional drag and atmospheric pressure load require intensive gas cooling and active convective fan dissipation to protect the superconductor loop from thermal breakdown.",
  }
];

// ─── THREE.JS 3D CUSTODY COLUMN COMPONENT ──────────────────────────────────────
interface ThreeCanvasProps {
  activeLayerIndex: number;
  domain: string;
  nvidiaCoordinates?: Array<{ x: number; y: number; z: number; color: string; label: string }>;
}

function ThreeCustodyCanvas({ activeLayerIndex, domain, nvidiaCoordinates }: ThreeCanvasProps) {
  const [interacting, setInteracting] = useState(false);
  const [slowOrbit, setSlowOrbit] = useState(true);
  const slowOrbitRef = useRef(true);

  useEffect(() => {
    slowOrbitRef.current = slowOrbit;
  }, [slowOrbit]);

  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const animationFrameId = useRef<number | null>(null);

  // Interaction variables
  const isDragging = useRef(false);
  const prevMouseX = useRef(0);
  const prevMouseY = useRef(0);
  const camTheta = useRef(0.15); // angle around Y
  const camPhi = useRef(0.4);    // elevation angle
  const camDist = useRef(15);

  const handleResetView = () => {
    camTheta.current = 0.15;
    camPhi.current = 0.4;
    camDist.current = 15;
    isDragging.current = false;
    setInteracting(false);
  };

  const activeLayerIndexRef = useRef(activeLayerIndex);
  useEffect(() => {
    activeLayerIndexRef.current = activeLayerIndex;
  }, [activeLayerIndex]);

  useEffect(() => {
    if (!containerRef.current) return;

    // Create scene and renderer
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.fog = new THREE.FogExp2(0x05080c, 0.035);

    const width = containerRef.current.clientWidth || 300;
    const height = containerRef.current.clientHeight || 450;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x05080c, 0);
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lights
    scene.add(new THREE.AmbientLight(0x0b1622, 1.5));
    const cyanLight = new THREE.PointLight(0x00e5ff, 2.5, 20);
    cyanLight.position.set(0, 5, 3);
    scene.add(cyanLight);

    const magentaLight = new THREE.PointLight(0xe8405a, 2.2, 15);
    magentaLight.position.set(-3, -4, 4);
    scene.add(magentaLight);

    // Starfield Background
    const starCount = 300;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i++) {
       starPos[i] = (Math.random() - 0.5) * 45;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0x1f2e3d, size: 0.08 });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Base Grid
    const grid = new THREE.GridHelper(30, 30, 0x0d1f2d, 0x0d1f2d);
    grid.position.y = -8;
    if (grid.material && "transparent" in grid.material) {
      grid.material.transparent = true;
      grid.material.opacity = 0.25;
    }
    scene.add(grid);

    // Chamber altitudes D1: 7.5, H4: 3.2, M15: -0.8, M5: -4.5
    const Altitudes = {
      D1: 5.0,
      H4: 1.5,
      M15: -2.0,
      M5: -5.5
    };

    // Build the structural vertical thread spine
    const pts = [
      new THREE.Vector3(0, 7.5, 0),
      new THREE.Vector3(0, Altitudes.D1, 0),
      new THREE.Vector3(0, Altitudes.H4, 0),
      new THREE.Vector3(0, Altitudes.M15, 0),
      new THREE.Vector3(0, Altitudes.M5, 0),
      new THREE.Vector3(0, -7.5, 0)
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.035, 6, false);
    const tubeMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.8 });
    const threadSpine = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(threadSpine);

    const glowTubeGeo = new THREE.TubeGeometry(curve, 32, 0.12, 6, false);
    const glowTubeMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.15 });
    const threadSpineGlow = new THREE.Mesh(glowTubeGeo, glowTubeMat);
    scene.add(threadSpineGlow);

    // Create the geometry meshes
    const chambers: { [key: string]: THREE.Group } = {};
    const wireframes: { [key: string]: THREE.Mesh } = {};
    const solidMeshes: { [key: string]: THREE.Mesh } = {};

    const createChamberMesh = (name: string, geo: THREE.BufferGeometry, altitude: number, scale: number, colorHex: number) => {
      const group = new THREE.Group();
      group.position.set(0, altitude, 0);

      const solidMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.12,
        roughness: 0.2,
        metalness: 0.8
      });
      const solid = new THREE.Mesh(geo, solidMat);
      solid.scale.setScalar(scale);
      group.add(solid);
      solidMeshes[name] = solid;

      const wireMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.45,
        wireframe: true
      });
      const wire = new THREE.Mesh(geo.clone(), wireMat);
      wire.scale.setScalar(scale * 1.05);
      group.add(wire);
      wireframes[name] = wire;

      scene.add(group);
      chambers[name] = group;
    };

    // Layer 1 (Strategic D1)
    createChamberMesh("D1", new THREE.OctahedronGeometry(1.2, 0), Altitudes.D1, 0.8, 0x10b981);
    // Layer 2 (Structural H4)
    createChamberMesh("H4", new THREE.IcosahedronGeometry(1.2, 0), Altitudes.H4, 0.7, 0x00e5ff);
    // Layer 3 (Tactical M15)
    createChamberMesh("M15", new THREE.DodecahedronGeometry(1.2, 0), Altitudes.M15, 0.6, 0xf5a623);
    // Layer 4 (Doorway M5)
    createChamberMesh("M5", new THREE.TetrahedronGeometry(1.2, 0), Altitudes.M5, 0.55, 0xe8405a);

    // Orbiting data nodes representing evidence references
    const orbitNodes: THREE.Mesh[] = [];
    const orbitAngles: number[] = [];
    const orbitSpeeds: number[] = [];
    const orbitRadii: number[] = [];
    const orbitHeights: number[] = [];

    const spawnEvidenceNode = (yCenter: number, radius: number, speed: number, size: number, color: number) => {
      const nodeGeo = new THREE.SphereGeometry(size, 8, 8);
      const nodeMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.8 });
      const node = new THREE.Mesh(nodeGeo, nodeMat);
      scene.add(node);
      orbitNodes.push(node);
      orbitRadii.push(radius);
      orbitSpeeds.push(speed);
      orbitAngles.push(Math.random() * Math.PI * 2);
      orbitHeights.push(yCenter);
    };

    // Orbit parameters
    if (domain === "Finance") {
      spawnEvidenceNode(Altitudes.D1, 2.1, 1.1, 0.14, 0x10b981);
      spawnEvidenceNode(Altitudes.H4, 1.9, -0.8, 0.12, 0x00e5ff);
      spawnEvidenceNode(Altitudes.M15, 2.3, 0.6, 0.13, 0xf5a623);
      spawnEvidenceNode(Altitudes.M5, 1.7, -0.5, 0.11, 0xe8405a);
    } else {
      spawnEvidenceNode(Altitudes.D1, 2.0, 1.2, 0.14, 0x00e5ff);
      spawnEvidenceNode(Altitudes.H4, 1.8, -0.9, 0.12, 0x10b981);
      spawnEvidenceNode(Altitudes.M15, 2.2, 0.7, 0.13, 0xf5a623);
    }

    // NVIDIA Substrate Resolved 10D Tensor Coordinates representing acceleration geometry
    const tensorPoints: THREE.Mesh[] = [];
    
    if (nvidiaCoordinates && nvidiaCoordinates.length > 0) {
      const latticeGroup = new THREE.Group();
      scene.add(latticeGroup);
      
      const ptColors: { [key: string]: number } = {
        "#10b981": 0x10b981,
        "#00e5ff": 0x00e5ff,
        "#ef4444": 0xef4444,
        "#f5a623": 0xf5a623,
        "#e8405a": 0xe8405a
      };

      const pointsArray: THREE.Vector3[] = [];

      nvidiaCoordinates.forEach((coord) => {
        const hColor = ptColors[coord.color] || 0x00e5ff;
        
        // Small point sphere
        const ptGeo = new THREE.SphereGeometry(0.08, 8, 8);
        const ptMat = new THREE.MeshStandardMaterial({
          color: hColor,
          emissive: hColor,
          emissiveIntensity: 1.8,
          transparent: true,
          opacity: 0.95
        });
        const mesh = new THREE.Mesh(ptGeo, ptMat);
        mesh.position.set(coord.x, coord.y, coord.z);
        latticeGroup.add(mesh);
        tensorPoints.push(mesh);

        pointsArray.push(new THREE.Vector3(coord.x, coord.y, coord.z));

        // Draw an ultra-fine hair-line from the point to the central spine
        const spinePt = new THREE.Vector3(0, coord.y, 0);
        const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(coord.x, coord.y, coord.z), spinePt]);
        const lineMat = new THREE.LineBasicMaterial({
          color: hColor,
          transparent: true,
          opacity: 0.35
        });
        const spineLine = new THREE.Line(lineGeo, lineMat);
        latticeGroup.add(spineLine);
      });

      // Connect coordinates sequentially
      if (pointsArray.length > 1) {
        const loopGeo = new THREE.BufferGeometry().setFromPoints([...pointsArray, pointsArray[0]]);
        const loopMat = new THREE.LineBasicMaterial({
          color: 0x00e5ff,
          transparent: true,
          opacity: 0.2
        });
        const loopLine = new THREE.Line(loopGeo, loopMat);
        latticeGroup.add(loopLine);
      }
    }

    // Animation Loop
    const clock = new THREE.Clock();
    const tick = () => {
      const elapsed = clock.getElapsedTime();
      const currentActiveIndex = activeLayerIndexRef.current;

      // Automatically orbit around the central spine at a constant speed
      if (slowOrbitRef.current && !isDragging.current) {
        camTheta.current += 0.0025;
      }

      // Handle custom camera positioning
      camera.position.x = camDist.current * Math.sin(camTheta.current) * Math.sin(camPhi.current);
      camera.position.y = camDist.current * Math.cos(camPhi.current) + 0.8;
      camera.position.z = camDist.current * Math.cos(camTheta.current) * Math.sin(camPhi.current);
      camera.lookAt(0, 0, 0);

      // Rotate star field
      stars.rotation.y = elapsed * 0.008;

      // Self rotate chambers
      Object.keys(chambers).forEach((name) => {
        const group = chambers[name];
        const isCurrentChamber =
          (name === "D1" && currentActiveIndex >= 0 && currentActiveIndex <= 1) ||
          (name === "H4" && currentActiveIndex >= 2 && currentActiveIndex <= 3) ||
          (name === "M15" && currentActiveIndex >= 4 && currentActiveIndex <= 5) ||
          (name === "M5" && currentActiveIndex >= 6);

        const rotSpeed = isCurrentChamber ? 0.35 : 0.06;
        group.rotation.y += rotSpeed * 0.05;
        group.rotation.x += rotSpeed * 0.015;

        // Visual pulse feedback on focal chamber
        if (isCurrentChamber) {
          const pulse = 1.0 + Math.sin(elapsed * 8) * 0.06;
          group.scale.setScalar(pulse);
        } else {
          group.scale.setScalar(1.0);
        }
      });

      // Animate evidence orbits
      for (let i = 0; i < orbitNodes.length; i++) {
        const angle = orbitAngles[i] + orbitSpeeds[i] * 0.015;
        orbitAngles[i] = angle;
        const rad = orbitRadii[i];
        orbitNodes[i].position.set(
          Math.cos(angle) * rad,
          orbitHeights[i] + Math.sin(elapsed * 1.8 + i) * 0.15,
          Math.sin(angle) * rad
        );
      }

      // Animate tensor coordinates
      tensorPoints.forEach((mesh, index) => {
        const scalePulse = 1.0 + Math.sin(elapsed * 4.5 + index) * 0.15;
        mesh.scale.setScalar(scalePulse);
      });

      renderer.render(scene, camera);
      animationFrameId.current = requestAnimationFrame(tick);
    };
    tick();

    // Mouse Interaction
    const handleMouseDown = (e: MouseEvent) => {
      isDragging.current = true;
      prevMouseX.current = e.clientX;
      prevMouseY.current = e.clientY;
      setInteracting(true);
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const deltaX = e.clientX - prevMouseX.current;
      const deltaY = e.clientY - prevMouseY.current;

      camTheta.current -= deltaX * 0.008;
      camPhi.current -= deltaY * 0.005;
      camPhi.current = Math.max(0.1, Math.min(Math.PI / 2 - 0.05, camPhi.current));

      prevMouseX.current = e.clientX;
      prevMouseY.current = e.clientY;
    };

    const handleMouseUp = () => {
      isDragging.current = false;
      setInteracting(false);
    };

    let zoomTimeout: any = null;
    const handleWheel = (e: WheelEvent) => {
      camDist.current += e.deltaY * 0.02;
      camDist.current = Math.max(8, Math.min(25, camDist.current));
      
      setInteracting(true);
      if (zoomTimeout) clearTimeout(zoomTimeout);
      zoomTimeout = setTimeout(() => {
        setInteracting(false);
      }, 800);
    };

    const el = renderer.domElement;
    el.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    el.addEventListener("wheel", handleWheel, { passive: true });

    // Handle resize
    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
      el.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      el.removeEventListener("wheel", handleWheel);
      window.removeEventListener("resize", handleResize);
      if (zoomTimeout) clearTimeout(zoomTimeout);
      if (containerRef.current) containerRef.current.innerHTML = "";
    };
  }, [domain, nvidiaCoordinates]);

  return (
    <div className="relative w-full h-full group/canvas overflow-hidden">
      {/* 3D WebGL Canvas Injection */}
      <div 
        ref={containerRef} 
        className="w-full h-full cursor-grab active:cursor-grabbing" 
      />

      {/* Modern HUD overlays: Active interactive status indicator & Reset Button */}
      <div className="absolute top-3 right-3 flex items-center gap-2 z-10 pointer-events-none select-none">
        <div className="bg-zinc-950/80 backdrop-blur-md border border-zinc-900/60 rounded px-2.5 py-1.5 flex items-center gap-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.8)]">
          <span className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${interacting ? "bg-cyan-400 animate-pingScale" : "bg-emerald-500 animate-pulse"}`} />
          <span className="font-mono text-[7px] text-zinc-400 tracking-widest font-extrabold uppercase">
            {interacting ? "ORBIT ACTIVE" : "3D ENGINE ONLINE"}
          </span>
        </div>

        {/* Slow Orbit Toggle Checkbox */}
        <label className="pointer-events-auto flex items-center gap-2 h-7 px-2.5 bg-zinc-950/90 hover:bg-zinc-900 text-zinc-300 hover:text-cyan-400 border border-zinc-900/60 rounded cursor-pointer transition-all duration-200 shadow-[0_4px_12px_rgba(0,0,0,0.8)] select-none">
          <input
            type="checkbox"
            id="slowOrbitCheckbox"
            checked={slowOrbit}
            onChange={(e) => setSlowOrbit(e.target.checked)}
            className="w-3 h-3 rounded bg-zinc-900 border-zinc-700 text-cyan-550 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-cyan-500"
          />
          <span className="font-mono text-[7px] tracking-widest font-extrabold uppercase select-none">SLOW ORBIT</span>
        </label>

        <button 
          onClick={handleResetView}
          className="pointer-events-auto h-7 px-2.5 bg-zinc-950/90 hover:bg-zinc-900 active:bg-zinc-800 text-cyan-400 hover:text-cyan-300 border border-zinc-900/60 hover:border-cyan-500/30 rounded flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer shadow-[0_4px_12px_rgba(0,0,0,0.8)] group/btn focus:outline-none focus:ring-1 focus:ring-cyan-500/20"
          title="Reset Camera View"
        >
          <RefreshCw className="w-3 h-3 transition-transform duration-500 group-hover/btn:rotate-180 text-cyan-400" />
          <span className="font-mono text-[7px] tracking-widest font-extrabold uppercase text-cyan-400">RESET VIEW</span>
        </button>
      </div>

      {/* Subtle Discovery Tooltips overlayed on bottom */}
      <div className={`absolute bottom-3 right-3 left-3 flex justify-between gap-2.5 pointer-events-none select-none transition-all duration-500 transform ${interacting ? "opacity-20 translate-y-1 scale-[0.98]" : "opacity-75 group-hover/canvas:opacity-100 translate-y-0 scale-100"}`}>
        {/* Left item: Mouse control rotation */}
        <div className="bg-zinc-950/85 backdrop-blur-md border border-zinc-900/60 rounded px-2.5 py-1.5 flex items-center gap-2 shadow-[0_4px_12px_rgba(0,0,0,0.6)]">
          <svg className="w-3.5 h-3.5 text-cyan-450 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.042 21.672 13.684 16.6m0 0-2.51 2.225.569-9.47 5.227 7.917-3.286-.672ZM12 2.25V4.5m0 15V21.75M2.25 12h2.25m15 0h2.25" />
          </svg>
          <div className="flex flex-col">
            <span className="font-mono text-[8.5px] text-zinc-300 font-extrabold uppercase tracking-wide leading-none">Click &amp; Drag</span>
            <span className="font-mono text-[7px] text-zinc-500 mt-0.5 leading-none">to Rotate view</span>
          </div>
        </div>

        {/* Right item: Zoom capability */}
        <div className="bg-zinc-950/85 backdrop-blur-md border border-zinc-900/60 rounded px-2.5 py-1.5 flex items-center gap-2 shadow-[0_4px_12px_rgba(0,0,0,0.6)]">
          <svg className="w-3.5 h-3.5 text-cyan-450 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.637 10.637zM10.5 7.5v6m3-3h-6" />
          </svg>
          <div className="flex flex-col">
            <span className="font-mono text-[8.5px] text-zinc-300 font-extrabold uppercase tracking-wide leading-none">Scroll Mouse</span>
            <span className="font-mono text-[7px] text-zinc-500 mt-0.5 leading-none">to Zoom distance</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── MAIN LANDING COMPONENT ──────────────────────────────────────────────────
export default function App() {
  const [domain, setDomain] = useState<Domain>("REGIME_VACUUM");
  const [appState, setAppState] = useState<"aperture" | "aether" | "coverage" | "result" | "spectra">("aperture");
  const [computeUnavailable, setComputeUnavailable] = useState(false);
  const [observation, setObservation] = useState("");
  const [selectedHypId, setSelectedHypId] = useState<string | null>(null);

  // Core Sequential Pipelines States
  const [aetherResult, setAetherResult] = useState<any | null>(null);
  const [rapidsResult, setRapidsResult] = useState<any | null>(null);
  const [coverageResult, setCoverageResult] = useState<any | null>(null);
  const [spectraResult, setSpectraResult] = useState<any | null>(null);

  const [aetherReady, setAetherReady] = useState(false);
  const [coverageReady, setCoverageReady] = useState(false);
  const [analysisReady, setAnalysisReady] = useState(false);
  const [spectraReady, setSpectraReady] = useState(false);

  // Stepper Visual Indexes
  const [activeLayerIndex, setActiveLayerIndex] = useState(-1);

  // Operator verification state (JEMMA)
  const [verifiedFrictions, setVerifiedFrictions] = useState<Record<string, boolean>>({});
  const [frictionCleared, setFrictionCleared] = useState(false);

  // Crystal Bridge Dispatch Signing States
  const [selectedPathwayId, setSelectedPathwayId] = useState<string | null>(null);
  const [operatorName, setOperatorName] = useState("");
  const [signatureKey, setSignatureKey] = useState("");
  const [justDispatched, setJustDispatched] = useState<any | null>(null);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [injectProvenanceRisk, setInjectProvenanceRisk] = useState(false);

  const clientGateRef = useRef(new JemmaProvenanceGate());

  // Local dispatch ledger store
  const [ledgerArr, setLedgerArr] = useState<DispatchRecord[]>([]);
  const [ledgerViewActive, setLedgerViewActive] = useState(false);
  const [useNvidiaSubstrate, setUseNvidiaSubstrate] = useState(false);

  // SIMON Translator Playground States
  const [pgField, setPgField] = useState<SimonField>({
    meaningType: undefined, // let classify infer it or user set it
    body: "The Meissner persistent loop current is currently registered at 12.50 kA.",
    label: "Superconducting Coil Current",
    value: "12.50 kA",
    boundary: "15.00 kA",
    driver: "Magnetostatics Coil",
    target: "Quantum Gravity Negation",
    toward: "99.82%"
  });

  // On mount, load ledger counts/audits
  useEffect(() => {
    fetch("/api/sovereign/audits")
      .then(res => res.json())
      .then(data => setLedgerArr(data))
      .catch(() => {});
  }, [justDispatched]);

  // Track and log changes to the observation telemetry state for verification
  useEffect(() => {
    console.log(`[APERTURE SYSTEM LOGGER] 'observation' state changed. Length: ${observation.length} chars. Current Value preview: "${observation.slice(0, 60)}${observation.length > 60 ? "..." : ""}"`);
  }, [observation]);

  const handleClearLedger = async () => {
    try {
      const resp = await fetch("/api/sovereign/audits", {
        method: "DELETE",
      });
      if (resp.ok) {
        setLedgerArr([]);
      }
    } catch (e) {
      console.error("[APERTURE] Failed to clear ledger:", e);
    }
  };

  // Pre-configured click shortcuts for rapid testing
  const selectSample = (type: "astro" | "finance" | "vacuum" | "atmos") => {
    console.log(`[APERTURE] selectSample Event Triggered: type="${type}"`);
    if (type === "astro" || type === "vacuum") {
      console.log("[APERTURE] Populating Vacuum Regime and persistent current into AETHER.");
      setDomain("REGIME_VACUUM");
      setObservation("Zero-g propulsion superconducting coil persistent current measures at 12.5 kA with residual mass ratio core decay below 0.002%, proving stable Meissner field saturation.");
      setSelectedHypId("HYP-A");
    } else {
      console.log("[APERTURE] Populating Atmospheric Regime and thermal loads into AETHER.");
      setDomain("REGIME_ATMOSPHERE");
      setObservation("Heavy lift engine in dense atmosphere shows thermal temp delta spike of +462.5 K with boundary eddy dragging of 24.8 kN and active radiator fluid venting, maintaining 92.5% lift negation coefficient.");
      setSelectedHypId("HYP-C");
    }
  };

  // STEP 1 Submission trigger
  const handleObservationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!observation.trim()) return;

    // Reset previous inputs
    setAetherResult(null);
    setRapidsResult(null);
    setCoverageResult(null);
    setSpectraResult(null);
    setAetherReady(false);
    setCoverageReady(false);
    setAnalysisReady(false);
    setSpectraReady(false);
    setVerifiedFrictions({});
    setFrictionCleared(false);
    setSelectedPathwayId(null);
    setJustDispatched(null);
    setActiveLayerIndex(1); // Top D1 focus

    setAppState("aether");

    // Process A: POST /api/observe/aether
    const aetherPromise = fetch("/api/observe/aether", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ observation })
    })
    .then(async (res) => {
      const data = await res.json();
      if (data.error === "COMPUTE_UNAVAILABLE") {
        setComputeUnavailable(true);
        return;
      }
      setAetherResult(data);
      setAetherReady(true);

      // Process C: POST /api/observe/coverage (triggered the moment AETHER resolves)
      setActiveLayerIndex(4); // Mid H4 / M15 transition focus
      const covRes = await fetch("/api/observe/coverage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authorityChain: data.authorityChain, observation })
      });
      const covData = await covRes.json();
      if (covData.error === "COMPUTE_UNAVAILABLE") {
        setComputeUnavailable(true);
        return;
      }
      setCoverageResult(covData);
      setCoverageReady(true);
    })
    .catch((err) => {
      console.error("[APERTURE] Aether/Coverage resolve failed:", err);
    });

    // Process B: POST /api/observe (RAPIDS/SIMON Parallel 10-dimensional analysis)
    const rapidsPromise = fetch("/api/observe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ observation, useNvidiaSubstrate })
    })
    .then(async (res) => {
      const data = await res.json();
      if (data.error === "COMPUTE_UNAVAILABLE") {
        setComputeUnavailable(true);
        return;
      }
      setRapidsResult(data);
      setAnalysisReady(true);
    })
    .catch((err) => {
      console.error("[APERTURE] Rapids resolve failed:", err);
    });

    await Promise.all([aetherPromise, rapidsPromise]);
  };

  // Triggers deep telemetry charts inside SPECTRA
  const loadSpectraInvestigation = async () => {
    setAppState("spectra");
    setSpectraReady(false);
    setSpectraResult(null);

    try {
      const res = await fetch("/api/spectra/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          observation,
          domain: aetherResult?.domain || "Astrophysics",
          subDomain: aetherResult?.subDomain || ""
        })
      });
      const data = await res.json();
      setSpectraResult(data);
      setSpectraReady(true);
    } catch (e) {
      console.error("[APERTURE] Deep analysis telemetry failed: ", e);
    }
  };

  // Compute live findings list with simulation overlay options
  const liveNumericFindings = rapidsResult ? [
    ...(rapidsResult.numericFindings || []),
    ...(injectProvenanceRisk ? [{
      finding_id: "FND-MOCK-99",
      label: "Broker OTC volume speculative spikes",
      value: 1250,
      unit: "Contracts",
      source: {
        registry: "INVESTOPEDIA",
        identifier: "speculative-bubbles",
        note: "Simulated unsupported telemetry citation"
      }
    }] : [])
  ] : [];

  const liveAuditResults = rapidsResult ? clientGateRef.current.audit(liveNumericFindings) : [];
  const hasProvenanceViolation = liveAuditResults.some(r => !r.ok);

  // Seal constraints and dispatch logging
  const handleCommitSealDispatch = async () => {
    if (!frictionCleared || !selectedPathwayId || !operatorName.trim() || !signatureKey.trim() || !rapidsResult) return;
    if (hasProvenanceViolation) {
      setDispatchError("JEMMA PROVENANCE BLOCKED: Unverified, fake or circular data sources exist on this column!");
      return;
    }

    const matchedPath = rapidsResult.pathways.find((p: any) => p.id === selectedPathwayId);

    const record = {
      operatorName: operatorName.trim(),
      signature: signatureKey.trim().toUpperCase(),
      domain: domain,
      asset: domain === "REGIME_VACUUM" ? "REGIME_VACUUM/SUPERCOND-01" : "REGIME_ATMOSPHERE/LIFT-ENG-02",
      directive: matchedPath?.name || "Authorized Course",
      recordSource: rapidsResult.rapidsCompression || "",
      numericFindings: liveNumericFindings,
      operatorCertified: frictionCleared
    };

    try {
      setDispatchError(null);
      const res = await fetch("/api/sovereign/audits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setJustDispatched(data.record);
        setActiveLayerIndex(8); // Completed full column illuminating!
      } else {
        setDispatchError(data.message || data.error || "Jemma gateway returned compliance error");
      }
    } catch (e: any) {
      setDispatchError(e.message || "Dispatch commitment server error");
      console.error("[APERTURE] Dispatch commitment failed: ", e);
    }
  };

  const domainCategory = aetherResult?.domain || "Astrophysics";

  if (computeUnavailable) {
    return (
      <div className="min-h-screen bg-[#05080c] text-zinc-150 flex flex-col justify-center items-center p-6 font-sans">
        <div className="max-w-xl w-full bg-zinc-950 border-2 border-red-500/80 rounded-lg p-8 shadow-[0_0_50px_rgba(239,68,68,0.15)] space-y-6 animate-fadeUp">
          <div className="flex items-center gap-3 border-b border-red-950 pb-4">
            <div className="w-10 h-10 rounded-full bg-red-950/50 flex items-center justify-center border border-red-500/60 shrink-0">
              <span className="font-mono text-red-400 text-lg font-extrabold animate-pulse">!</span>
            </div>
            <div>
              <h2 className="font-mono text-red-400 font-extrabold text-sm uppercase tracking-widest leading-none">JEMMA GOVERNANCE LOCKOUT</h2>
              <span className="font-mono text-[8px] text-zinc-500 tracking-wider">CODE: COMPUTE_UNAVAILABLE</span>
            </div>
          </div>
          <div className="space-y-4 font-mono text-[11px] text-zinc-300 leading-relaxed">
            <p>
              An external compute endpoint (Gemini model API or validated compute) has returned <span className="text-red-400 font-extrabold">RESOURCE_EXHAUSTED</span> or <span className="text-red-400 font-extrabold">UNAVAILABLE</span>.
            </p>
            <p className="p-3 bg-red-950/10 border border-red-950/30 rounded text-[9.5px] text-zinc-400 font-sans leading-relaxed">
              <strong>JEMMA Directives Constraint 4: System Geometry Integrity Lock.</strong> Under rigorous physical verification rules, no offline fallback approximation is allowed when validated compute is required. Fallback code paths are quarantined.
            </p>
            <p className="text-zinc-500 text-[10px]">
              The environment must be populated with a valid <code>GEMINI_API_KEY</code> and <code>NVIDIA_API_KEY</code> credentials to reactivate live telemetry pipelines.
            </p>
          </div>
          <div className="pt-2 border-t border-zinc-900 flex justify-end">
            <button
              onClick={() => {
                setComputeUnavailable(false);
                setAppState("aperture");
              }}
              className="font-mono text-[10px] bg-zinc-900 border border-zinc-850 hover:border-zinc-700 hover:text-white px-4 py-2 rounded text-zinc-400 cursor-pointer transition uppercase tracking-wider"
            >
              ← Attempt Re-Entry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#05080c] text-zinc-150 flex flex-col justify-between relative overflow-x-hidden select-none font-sans">
      
      {/* Visual Overlay Scanline */}
      <div className="fixed inset-0 pointer-events-none z-10 bg-scanline opacity-[0.03]" />

      {/* HEADER BAR */}
      <header className="relative z-20 border-b border-zinc-900 bg-[#05080c]/98 py-4 px-6 max-w-7xl w-full mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
        <div>
          <div className="flex gap-3 items-center">
            <h1 className="font-mono text-zinc-200 text-sm font-bold tracking-widest uppercase">
              JEMMA DIGITAL TWIN // MULTI-REPAIR APERTURE
            </h1>
            <span className="font-mono text-[8px] bg-zinc-900 border border-zinc-800 text-cyan-400 px-2 py-0.5 rounded tracking-widest font-extrabold uppercase shrink-0">
              v0.4 Secure
            </span>
          </div>
          <p className="font-mono text-[9px] text-zinc-500 mt-1 max-w-xl leading-relaxed">
            Sovereign physical uncertainty resolution and parallel multi-phase compliance modeling. Built strictly on experimental physical criteria.
          </p>
        </div>

        <div className="flex gap-3 shrink-0">
          <button
            onClick={() => setLedgerViewActive(!ledgerViewActive)}
            className={`font-mono text-[9.5px] font-bold px-3 py-1.5 border rounded cursor-pointer transition ${
              ledgerViewActive
                ? "border-teal-500 bg-teal-950/20 text-teal-400"
                : "border-zinc-800 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            📂 SOVEREIGN DISPATCH LEDGER ({ledgerArr.length})
          </button>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="relative z-20 max-w-7xl w-full mx-auto px-6 py-6 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* LEFT COLUMN: ACTIVE PROCESS STATE FLIGHT */}
        <section className="lg:col-span-8 space-y-6">

          {/* LEDGER DRAWER VIEW OVERLAY */}
          {ledgerViewActive ? (
            <div className="bg-zinc-950 border border-teal-800/60 p-6 rounded-lg animate-fadeUp space-y-4">
              <div className="flex justify-between items-center border-b border-zinc-900 pb-3">
                <div>
                  <h4 className="font-mono text-xs font-bold text-teal-400 uppercase tracking-widest">Sovereign Dispatch Audit Ledger</h4>
                  <div className="flex items-center gap-2 mt-1">
                    <p className="text-[10px] text-zinc-500 font-mono">Grounded physical compliance records signed by authorizing operator.</p>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[8px] font-bold font-mono tracking-wider bg-teal-950/45 text-teal-400 border border-teal-800/40 uppercase">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-450 animate-pulse" />
                      Firestore Persistence
                    </span>
                  </div>
                </div>
                <div className="flex gap-2.5 items-center">
                  {ledgerArr.length > 0 && (
                    <button
                      onClick={handleClearLedger}
                      className="font-mono text-[9px] font-bold px-2.5 py-1.5 border border-red-900/40 hover:border-red-500 bg-red-950/10 hover:bg-red-950/30 text-red-400 rounded cursor-pointer transition uppercase tracking-wider animate-fadeIn"
                    >
                      Clear Recent Sessions
                    </button>
                  )}
                  <button
                    onClick={() => setLedgerViewActive(false)}
                    className="p-1 border border-zinc-800 hover:border-zinc-600 rounded text-zinc-500 hover:text-zinc-300 transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-3.5 max-h-[500px] overflow-y-auto pr-2">
                {ledgerArr.length === 0 ? (
                  <div className="border border-dashed border-zinc-900 rounded p-12 text-center font-mono text-[9px] text-zinc-650 uppercase tracking-widest">
                    No verified dispatches present. Commit pathways to sign constraints.
                  </div>
                ) : (
                  ledgerArr.map((log) => (
                    <div key={log.id} className="bg-zinc-900/40 border border-zinc-850 p-4 rounded-lg flex justify-between gap-4 items-start font-mono text-[11px]">
                      <div className="flex-1 space-y-1.5">
                        <div className="flex justify-between flex-wrap gap-2 text-zinc-300">
                          <span className="text-teal-400 font-bold">{log.id}</span>
                          <span className="text-zinc-500 text-[9px]">
                            {new Date(log.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-1 text-zinc-400">
                          <div>
                            <span className="text-[8px] text-zinc-600 block uppercase">Authorizer:</span>
                            <span className="font-semibold text-zinc-300">{log.operatorName}</span>
                          </div>
                          <div>
                            <span className="text-[8px] text-zinc-600 block uppercase">Transit Stream:</span>
                            <span className="text-zinc-300 uppercase font-semibold">{log.domain}</span>
                          </div>
                          <div>
                            <span className="text-[8px] text-zinc-600 block uppercase">Sovereign Directive:</span>
                            <span className="text-amber-400 font-bold">{log.directive}</span>
                          </div>
                        </div>
                        <div className="text-[9px] text-zinc-600 border-t border-zinc-850 pt-1.5 flex gap-1 items-center">
                          <Server className="w-3 h-3 text-zinc-700" />
                          <span>MAPPED ENCODER: {log.id} // SEC-{log.signature}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : null}

          {/* STATE 1: APERTURE (Raw input) */}
          {appState === "aperture" && !ledgerViewActive && (
            <div className="space-y-6 animate-fadeUp">
              
              {/* Domain selection tab */}
              <div className="bg-zinc-950/60 border border-zinc-900 p-4 rounded-xl space-y-3">
                <span className="font-mono text-[9px] text-zinc-500 tracking-widest uppercase block mb-1">Select Physical Twin Regime:</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      console.log("[APERTURE] Switching domain lens to REGIME_VACUUM");
                      setDomain("REGIME_VACUUM");
                    }}
                    className={`flex items-start gap-3 p-4 border rounded-lg text-left transition cursor-pointer select-none ${
                      domain === "REGIME_VACUUM"
                        ? "border-cyan-500/60 bg-cyan-950/5 text-cyan-400"
                        : "border-zinc-850 bg-zinc-950/20 hover:border-zinc-800 text-zinc-400"
                    }`}
                  >
                    <Activity className={`w-4 h-4 mt-0.5 ${domain === "REGIME_VACUUM" ? "text-cyan-500" : "text-zinc-600"}`} />
                    <div>
                      <span className="font-mono text-[10.5px] font-bold block uppercase tracking-wide">REGIME_VACUUM Space Thrust</span>
                      <p className="text-[9.5px] text-zinc-350 mt-0.5 leading-relaxed">Analyze persistent superconducting coil currents, Meissner flux levels, and zero-gravity celestial motion vectors.</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      console.log("[APERTURE] Switching domain lens to REGIME_ATMOSPHERE");
                      setDomain("REGIME_ATMOSPHERE");
                    }}
                    className={`flex items-start gap-3 p-4 border rounded-lg text-left transition cursor-pointer select-none ${
                      domain === "REGIME_ATMOSPHERE"
                        ? "border-emerald-500/60 bg-emerald-950/5 text-emerald-400"
                        : "border-zinc-850 bg-zinc-950/20 hover:border-zinc-800 text-zinc-400"
                    }`}
                  >
                    <Gauge className={`w-4 h-4 mt-0.5 ${domain === "REGIME_ATMOSPHERE" ? "text-emerald-400" : "text-zinc-600"}`} />
                    <div>
                      <span className="font-mono text-[10.5px] font-bold block uppercase tracking-wide">REGIME_ATMOSPHERE Air Lift</span>
                      <p className="text-[9.5px] text-zinc-350 mt-0.5 leading-relaxed">Evaluate boundary layer air drag, thermal heat coefficients, active sink radiator fan loads, and atmospheric shielding.</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Sample Shortcuts Helper */}
              <div className="flex gap-2.5 items-center flex-wrap shrink-0">
                <span className="font-mono text-[8px] text-zinc-600 tracking-wider">POPULATE SAMPLE CASE:</span>
                <button
                  type="button"
                  onClick={() => selectSample("vacuum")}
                  className="font-mono text-[9px] bg-zinc-950 border border-zinc-850 hover:border-cyan-800 px-3 py-1.5 rounded text-cyan-400 hover:bg-cyan-950/10 cursor-pointer"
                >
                  Vacuum Regime Core
                </button>
                <button
                  type="button"
                  onClick={() => selectSample("atmos")}
                  className="font-mono text-[9px] bg-zinc-950 border border-zinc-850 hover:border-emerald-800 px-3 py-1.5 rounded text-emerald-400 hover:bg-emerald-950/10 cursor-pointer"
                >
                  Atmospheric Regime Core
                </button>
              </div>

              {/* Contextual indicators tables */}
              {domain === "REGIME_VACUUM" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Vacuum physical metrics block */}
                  <div className="bg-[#0c0d12]/95 border border-cyan-950/40 p-4 rounded-lg space-y-3.5">
                    <span className="font-mono text-[8.5px] text-cyan-400 block tracking-widest uppercase font-bold border-b border-zinc-900 pb-1.5">SUPERCONDUCTIVE COIL TELEMETRY (VACUUM-LOCKED)</span>
                    <table className="w-full text-[10px] font-mono text-zinc-400 leading-normal">
                      <tbody>
                        <tr className="border-b border-zinc-900/50">
                          <td className="text-zinc-550 py-1.5">Persistent current feedback</td>
                          <td className="text-zinc-300 font-semibold text-right py-1.5">12.50 kA</td>
                        </tr>
                        <tr className="border-b border-zinc-900/50">
                          <td className="text-zinc-550 py-1.5">Meissner field holding intensity</td>
                          <td className="text-zinc-500 text-right py-1.5">12.42 T/m³</td>
                        </tr>
                        <tr>
                          <td className="text-zinc-550 py-1.5">Gravitational deviation delta</td>
                          <td className="text-cyan-400 font-bold text-right py-1.5">99.82% Negation</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="bg-[#0c0d12]/95 border border-cyan-950/40 p-4 rounded-lg space-y-3.5">
                    <span className="font-mono text-[8.5px] text-cyan-400 block tracking-widest uppercase font-bold border-b border-zinc-900 pb-1.5">CORE MASS DECOUPLING PARAMETERS</span>
                    <table className="w-full text-[10px] font-mono text-zinc-400 leading-normal">
                      <tbody>
                        <tr className="border-b border-zinc-900/50">
                          <td className="text-zinc-550 py-1.5">Active mass fraction ratio</td>
                          <td className="text-cyan-400 font-bold text-right py-1.5">0.002% (Near Decoupled)</td>
                        </tr>
                        <tr className="border-b border-zinc-900/50">
                          <td className="text-zinc-550 py-1.5">Space vacuum isolation state</td>
                          <td className="text-zinc-500 text-right py-1.5">STABLE_SUPERCONDUCTIV</td>
                        </tr>
                        <tr>
                          <td className="text-zinc-550 py-1.5">Quantum field decay speed</td>
                          <td className="text-emerald-400 font-bold text-right py-1.5">ZERO_DECAY</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Atmospheric boundary metrics block */}
                  <div className="bg-[#0c120f] border border-emerald-950/40 p-4 rounded-lg text-center font-mono py-5">
                    <span className="text-[7.5px] text-zinc-400 font-bold tracking-widest uppercase block mb-1.5">THERMAL DISSIPATION LOAD</span>
                    <div className="text-base font-bold text-emerald-400">+$462.5 K Delta</div>
                    <span className="text-[8px] text-zinc-500 block mt-1 leading-normal">Radiator fluid loop venting actively.</span>
                  </div>
                  <div className="bg-[#0c120f] border border-emerald-950/40 p-4 rounded-lg text-center font-mono py-5">
                    <span className="text-[7.5px] text-zinc-400 font-bold tracking-widest uppercase block mb-1.5">AERODYNAMIC DRAG FORCE</span>
                    <div className="text-base font-bold text-cyan-400">24.8 kN Drag</div>
                    <span className="text-[8px] text-zinc-500 block mt-1 leading-normal">Frictional shear concentrated on rails.</span>
                  </div>
                  <div className="bg-[#0c120f] border border-emerald-950/40 p-4 rounded-lg text-center font-mono py-5">
                    <span className="text-[7.5px] text-zinc-400 font-bold tracking-widest uppercase block mb-1.5">COMPENSATION GOAL SPEED</span>
                    <div className="text-base font-bold text-emerald-400">92.5% Lift Target</div>
                    <span className="text-[8px] text-zinc-500 block mt-1 leading-normal">Coil shielding counteracting drag.</span>
                  </div>
                </div>
              )}

              {/* Gravity Candidates checklist */}
              <div className="space-y-3">
                <span className="font-mono text-[9px] text-zinc-500 tracking-widest uppercase block">Digital Twin Core Candidate Scenario Checklist:</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {S7_HYPOTHESES.map((hyp) => (
                    <div
                      key={hyp.id}
                      onClick={() => setSelectedHypId(selectedHypId === hyp.id ? null : hyp.id)}
                      className={`p-4 border rounded-lg cursor-pointer transition flex flex-col justify-between ${
                        selectedHypId === hyp.id
                          ? "border-cyan-500 bg-cyan-950/10 text-cyan-100"
                          : "border-zinc-850 bg-zinc-950/10 text-zinc-400 hover:border-zinc-800"
                      }`}
                    >
                      <div>
                        <div className="flex justify-between items-center mb-1.5">
                          <span className="font-bold text-[10px] font-mono">{hyp.id}</span>
                            <span className="font-mono text-[9px] bg-rose-900/30 text-rose-400 px-1.5 py-0.5 rounded font-extrabold">{hyp.prob}% probability</span>
                          </div>
                          <h6 className="font-semibold text-xs leading-snug">{hyp.name}</h6>
                        </div>
                        <p className="text-[9px] text-zinc-500 leading-relaxed mt-2.5 line-clamp-3">{hyp.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

              {/* NVIDIA Substrate Hardware Acceleration Panel */}
              <div className="bg-zinc-950/80 border border-zinc-900 rounded-xl p-4.5 space-y-3 font-mono relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/[0.015] rounded-full filter blur-xl pointer-events-none" />
                <div className="flex justify-between items-start gap-4">
                  <div className="space-y-1">
                    <div className="flex gap-2 items-center">
                      <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                      <span className="font-bold text-[10.5px] tracking-widest text-[#00E5FF] uppercase">NVIDIA TENSOR SUBSTRATE ACCELERATION (NVIDIA NIM)</span>
                    </div>
                    <p className="text-[9.5px] text-zinc-500 leading-relaxed max-w-xl">
                      Attaches an advanced external GPU computing substrate (Llama-3.1-Nemotron-71B) to pre-calculate high-fidelity 10-dimensional spatial tensor structures inside RAPIDS prior to SIMON's pattern analysis.
                    </p>
                  </div>
                  <div className="flex items-center shrink-0 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setUseNvidiaSubstrate(!useNvidiaSubstrate)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        useNvidiaSubstrate ? 'bg-cyan-500' : 'bg-zinc-805'
                      }`}
                      style={{ backgroundColor: useNvidiaSubstrate ? "#00E5FF" : "#1f2937" }}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-black shadow-lg ring-0 transition duration-200 ease-in-out ${
                          useNvidiaSubstrate ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {useNvidiaSubstrate ? (
                  <div className="bg-[#05080c] border border-cyan-500/10 p-3 rounded-lg flex justify-between items-center text-[9px] text-[#00E5FF] animate-fadeIn">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] animate-ping" />
                      <span>EXTERNAL CORES: <strong className="text-zinc-200">ACTIVE // HARDWARE RESOLUTION PRIMED</strong></span>
                    </div>
                    <span className="text-[8px] opacity-60">MODEL ID: Llama-3.1-Nemotron-71B</span>
                  </div>
                ) : (
                  <div className="bg-zinc-900/10 border border-zinc-900/40 p-2.5 rounded-lg text-zinc-650 text-[9px] flex items-center gap-2">
                    <span className="w-1 h-1 rounded-full bg-zinc-700" />
                    <span>Acceleration bypassed. RAPIDS will compile dimensions on standard CPU core arrays.</span>
                  </div>
                )}
              </div>

              {/* Observation Input Text Area */}
              <form onSubmit={handleObservationSubmit} className="space-y-4">
                <div>
                  <label htmlFor="obs" className="block font-mono text-[9px] text-zinc-500 uppercase tracking-widest mb-2 font-bold">
                    AETHER // STATE CORE OBSERVATIVE INPUT AREA:
                  </label>
                  <textarea
                    id="obs"
                    rows={5}
                    value={observation}
                    onChange={(e) => setObservation(e.target.value)}
                    placeholder="Enter raw observation telemetry text segment here..."
                    className="w-full bg-[#05080c] border border-zinc-800 rounded-lg p-4 font-mono text-[11.5px] leading-relaxed text-zinc-200 outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30 transition shadow-inner"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!observation.trim()}
                  className="w-full bg-gradient-to-r from-cyan-900/60 to-indigo-950/70 border border-cyan-500 hover:brightness-110 text-cyan-300 py-3 rounded text-xs font-mono tracking-widest font-extrabold cursor-pointer transition disabled:opacity-25 disabled:cursor-not-allowed uppercase"
                >
                  Initiate Parallel Pipeline &rarr;
                </button>
              </form>

              {/* SIMON TRANSLATION PLAYGROUND */}
              <div className="bg-[#0c0d12]/95 border border-cyan-900/40 p-5 rounded-xl space-y-4 font-mono text-xs mt-6">
                <div className="flex items-center gap-2 border-b border-zinc-900 pb-2">
                  <Workflow className="w-4 h-4 text-cyan-400 animate-pulse" />
                  <div>
                    <span className="text-[9.5px] text-cyan-400 font-extrabold tracking-widest uppercase block text-left">SIMON SEMANTIC INTELLIGENCE PORTAL</span>
                    <span className="text-[7.5px] text-zinc-550 uppercase block text-left">Meaning-Type Translation &amp; Splice-Bug Hardening Verification</span>
                  </div>
                </div>

                <p className="text-[10px] text-zinc-400 leading-normal font-sans text-left">
                  The delta between card classes is <strong>Meaning Type</strong>. SIMON enforces physical boundaries: <em>STRUCTURE</em> bodies (full clauses describing systems) must never enter a <em>FUNCTION</em> (active delta relationship) slot, preventing ungrammatical splices.
                </p>

                {/* Template Preset Buttons */}
                <div className="space-y-1.5">
                  <span className="text-[8px] text-zinc-500 uppercase tracking-widest font-extrabold block text-left">Quick Presets:</span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPgField({
                        meaningType: "STRUCTURE",
                        body: "The Meissner persistent loop current is currently registered at 12.50 kA.",
                        label: "Coil Field Status"
                      })}
                      className="bg-zinc-950 hover:bg-zinc-90 w-auto text-[9.5px] border border-zinc-800 px-3 py-1.5 rounded text-cyan-400 cursor-pointer"
                    >
                      Preset 1: Pure Structure
                    </button>
                    <button
                      type="button"
                      onClick={() => setPgField({
                        meaningType: "FUNCTION",
                        label: "Gravity Thruster",
                        value: "12.42 T/m³",
                        boundary: "14.50 T/m³",
                        driver: "Persistent Current Loop",
                        target: "Zero-G Vector Flight",
                        toward: "Optimal Hold Velocity"
                      })}
                      className="bg-zinc-950 hover:bg-zinc-90 w-auto text-[9.5px] border border-zinc-800 px-3 py-1.5 rounded text-emerald-400 cursor-pointer"
                    >
                      Preset 2: Pure Function
                    </button>
                    <button
                      type="button"
                      onClick={() => setPgField({
                        meaningType: "FUNCTION",
                        body: "Active radiator coolant loop will triggers 100% capacity to prevent superconducting flux collapse below 800 K.",
                        label: "Critical Cooler Module"
                      })}
                      className="bg-zinc-950 hover:bg-zinc-90 w-auto text-[9.5px] border border-zinc-800 px-3 py-1.5 rounded text-amber-500 cursor-pointer"
                    >
                      Preset 3: Splice Bug Guard (Downgraded)
                    </button>
                  </div>
                </div>

                {/* Input Fields Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-zinc-900/60 pt-4 font-sans text-left">
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[9.5px] font-mono font-bold text-zinc-500 tracking-wider uppercase mb-1">Explicit Category Tag:</label>
                      <select
                        value={pgField.meaningType || ""}
                        onChange={(e) => setPgField({ ...pgField, meaningType: (e.target.value || undefined) as any })}
                        className="w-full bg-[#05080c] border border-zinc-800 rounded px-2.5 py-1.5 font-mono text-[10.5px] text-zinc-200 outline-none focus:border-cyan-500 transition"
                      >
                        <option value="">Auto-Detect via Heuristics (SIMON Router)</option>
                        <option value="STRUCTURE">STRUCTURE (Static state details)</option>
                        <option value="FUNCTION">FUNCTION (Active relationships/boundaries)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9.5px] font-mono font-bold text-zinc-500 tracking-wider uppercase mb-1">Label Name (Subject):</label>
                      <input
                        type="text"
                        value={pgField.label || ""}
                        onChange={(e) => setPgField({ ...pgField, label: e.target.value })}
                        className="w-full bg-[#05080c] border border-zinc-800 rounded px-2.5 py-1.5 font-mono text-[10.5px] text-zinc-200 outline-none focus:border-cyan-500 transition"
                        placeholder="e.g., Meissner Sensor"
                      />
                    </div>

                    <div>
                      <label className="block text-[9.5px] font-mono font-bold text-zinc-500 tracking-wider uppercase mb-1">Body Text Clause:</label>
                      <textarea
                        rows={3}
                        value={pgField.body || ""}
                        onChange={(e) => setPgField({ ...pgField, body: e.target.value })}
                        className="w-full bg-[#05080c] border border-zinc-800 rounded p-2.5 font-mono text-[10.5px] text-zinc-200 outline-none focus:border-cyan-500 transition leading-relaxed"
                        placeholder="Write a descriptive statement clause here..."
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[8.5px] font-mono font-bold text-zinc-500 tracking-wider uppercase mb-1">Sensor Value:</label>
                        <input
                          type="text"
                          value={(pgField.value ?? "") as string}
                          onChange={(e) => setPgField({ ...pgField, value: e.target.value })}
                          className="w-full bg-[#05080c] border border-zinc-800 rounded px-2.5 py-1 text-mono text-[10.5px] text-zinc-200 outline-none focus:border-cyan-500 transition"
                          placeholder="e.g. 12.50 kA"
                        />
                      </div>
                      <div>
                        <label className="block text-[8.5px] font-mono font-bold text-zinc-500 tracking-wider uppercase mb-1">Boundary Limit:</label>
                        <input
                          type="text"
                          value={(pgField.boundary ?? "") as string}
                          onChange={(e) => setPgField({ ...pgField, boundary: e.target.value })}
                          className="w-full bg-[#05080c] border border-zinc-800 rounded px-2.5 py-1 text-mono text-[10.5px] text-zinc-200 outline-none focus:border-cyan-500 transition"
                          placeholder="e.g. 15.00 kA"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[8.5px] font-mono font-bold text-zinc-500 tracking-wider uppercase mb-1">Coupling Driver:</label>
                      <input
                        type="text"
                        value={pgField.driver || ""}
                        onChange={(e) => setPgField({ ...pgField, driver: e.target.value })}
                        className="w-full bg-[#05080c] border border-zinc-800 rounded px-2.5 py-1 font-mono text-[10.5px] text-zinc-200 outline-none focus:border-cyan-500 transition"
                        placeholder="e.g. High pressure radiator"
                      />
                    </div>

                    <div>
                      <label className="block text-[8.5px] font-mono font-bold text-zinc-500 tracking-wider uppercase mb-1">Coupling Target Impact:</label>
                      <input
                        type="text"
                        value={pgField.target || ""}
                        onChange={(e) => setPgField({ ...pgField, target: e.target.value })}
                        className="w-full bg-[#05080c] border border-zinc-800 rounded px-2.5 py-1 font-mono text-[10.5px] text-zinc-200 outline-none focus:border-cyan-500 transition"
                        placeholder="e.g. lift negation vector"
                      />
                    </div>

                    <div>
                      <label className="block text-[8.5px] font-mono font-bold text-zinc-500 tracking-wider uppercase mb-1">Direction Vector (Toward):</label>
                      <input
                        type="text"
                        value={pgField.toward || ""}
                        onChange={(e) => setPgField({ ...pgField, toward: e.target.value })}
                        className="w-full bg-[#05080c] border border-zinc-800 rounded px-2.5 py-1 font-mono text-[10.5px] text-zinc-200 outline-none focus:border-cyan-500 transition"
                        placeholder="e.g. 92.5%"
                      />
                    </div>
                  </div>
                </div>

                {/* Compilation Output Area */}
                {(() => {
                  const inferredType = classify(pgField);
                  const result = simonTranslate(pgField);

                  return (
                    <div className="bg-[#05080c] border border-zinc-900 rounded p-4 font-mono space-y-3.5 shadow-inner">
                      <div className="flex justify-between items-center flex-wrap gap-2 text-left">
                        <span className="text-[8.5px] text-zinc-500 uppercase tracking-widest font-extrabold pb-0.5 block border-b border-zinc-900 w-full sm:w-auto">COMPILATION METADATA REPORT:</span>
                        <div className="flex gap-2 items-center">
                          {result.downgraded ? (
                            <span className="bg-red-950/40 border border-red-800 text-red-400 px-2 py-0.5 rounded text-[8.5px] font-extrabold uppercase animate-pulse">
                              ⚠ DOWNGRADED TO STRUCTURE (PREVENTED SPLICE ERROR)
                            </span>
                          ) : (
                            <span className="bg-zinc-900 border border-zinc-800 text-zinc-400 px-2 py-0.5 rounded text-[8.5px] font-semibold uppercase">
                              NORMAL FIELD ROUTING
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded text-[8.5px] font-extrabold uppercase ${
                            result.meaningType === "STRUCTURE" ? "bg-cyan-950/35 text-cyan-400 border border-cyan-900" : "bg-emerald-950/35 text-emerald-450 border border-emerald-900"
                          }`}>
                            RESOLVED: {result.meaningType}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1 text-left">
                        <span className="text-[8px] text-zinc-650 block uppercase tracking-wider">Compiled Output String:</span>
                        <div className="bg-zinc-950/80 border border-zinc-900 p-3 rounded font-mono text-[11px] text-zinc-200 leading-relaxed min-h-8">
                          {result.text}
                        </div>
                      </div>

                      <div className="text-[8px] text-zinc-650 space-y-0.5 font-sans text-left">
                        <p>ℹ Heuristic engine flags if clause detects structural components. Real-time JEMMA-compliant failure logic enforces physical realism constraints.</p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* STATE 2: AETHER (Intermediate parallel progress mapping) */}
          {appState === "aether" && (
            <div className="space-y-6 animate-fadeUp">
              <div className="bg-zinc-950/80 border border-zinc-900 rounded-xl p-5 space-y-4 shadow-xl">
                <header className="border-b border-zinc-910 pb-2.5 flex justify-between items-center flex-wrap gap-2">
                  <div>
                    <h4 className="font-mono text-xs font-bold text-cyan-400 uppercase tracking-widest">AETHER Gate // Alignment & Resolution</h4>
                    <p className="text-[9px] text-zinc-550 font-mono mt-0.5 uppercase">Tension mapping, regulatory chain & parallel models</p>
                  </div>
                  <span className="font-mono text-[8px] bg-cyan-950/30 border border-cyan-900 text-cyan-400 px-2 py-0.5 rounded tracking-widest font-bold">IN FLIGHT</span>
                </header>

                <div className="space-y-2.5 bg-zinc-900/20 p-4 border border-zinc-850 rounded">
                  <header className="font-mono text-[8px] text-zinc-600 font-extrabold block mb-1">PROCESSED ACTIVE TELEMETRY INPUT:</header>
                  <p className="text-xs text-zinc-300 leading-relaxed font-mono italic">
                    &quot;{observation}&quot;
                  </p>
                </div>

                {/* Steppers & loading ticks */}
                <div className="space-y-2.5">
                  <span className="font-mono text-[8px] text-zinc-650 tracking-wider block font-bold">Parallel Execution Pipeline Status:</span>
                  <div className="space-y-2">
                    {/* Process A */}
                    <div className="flex justify-between items-center border border-zinc-900 bg-zinc-950 p-3 rounded font-mono text-[10px]">
                      <div className="flex gap-2.5 items-center">
                        <Activity className={`w-3.5 h-3.5 ${aetherReady ? "text-emerald-400" : "text-cyan-400 animate-pulse"}`} />
                        <span className="text-zinc-300">[AETHER MODULE] Grounding scope classification</span>
                      </div>
                      <span className={aetherReady ? "text-emerald-400 font-bold" : "text-cyan-400 animate-pulse"}>
                        {aetherReady ? "✓ COMPLETED" : "PROCESSING..."}
                      </span>
                    </div>

                    {/* Process C */}
                    <div className="flex justify-between items-center border border-zinc-900 bg-zinc-950 p-3 rounded font-mono text-[10px]">
                      <div className="flex gap-2.5 items-center">
                        <Database className={`w-3.5 h-3.5 ${coverageReady ? "text-emerald-400" : "text-zinc-600"}`} />
                        <span className="text-zinc-300">[COVERAGE ENGINE] Registry-matched validation</span>
                      </div>
                      <span className={coverageReady ? "text-emerald-400 font-bold" : aetherReady ? "text-cyan-400 animate-pulse" : "text-zinc-600"}>
                        {coverageReady ? "✓ DEPLOYED" : aetherReady ? "COMPUTING..." : "AWAITING PRO-A"}
                      </span>
                    </div>

                    {/* Process B */}
                    <div className="flex justify-between items-center border border-zinc-900 bg-zinc-950 p-3 rounded font-mono text-[10px]">
                      <div className="flex gap-2.5 items-center">
                        <Workflow className={`w-3.5 h-3.5 ${analysisReady ? "text-emerald-400" : "text-cyan-400 animate-pulse"}`} />
                        <span className="text-zinc-300">[RAPIDS MODEL] 10-Dimensional structural modeling</span>
                      </div>
                      <span className={analysisReady ? "text-emerald-400 font-bold" : "text-cyan-400 animate-pulse"}>
                        {analysisReady ? "✓ RESOLVED" : "IN FLIGHT..."}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Renders AETHER results once resolved */}
                {aetherResult && (
                  <div className="bg-zinc-900/40 p-4 border border-zinc-850 rounded-lg space-y-4 animate-fadeUp text-xs font-mono">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <span className="text-[7.5px] text-zinc-550 block uppercase font-bold tracking-wider mb-0.5">SCOPE CLASSIFICATION</span>
                        <span className="text-emerald-400 font-bold uppercase text-[11px]">{aetherResult.domain} // {aetherResult.subDomain}</span>
                      </div>
                      <div>
                        <span className="text-[7.5px] text-zinc-550 block uppercase font-bold tracking-wider mb-0.5">UNCERTAINTY CLASS</span>
                        <span className="text-rose-400 font-bold uppercase">{aetherResult.uncertaintyClass}</span>
                      </div>
                    </div>

                    <div className="border-t border-zinc-900/60 pt-3">
                      <span className="text-[7.5px] text-zinc-550 block uppercase font-bold tracking-wider mb-1">Uncertainty Statement</span>
                      <p className="text-zinc-300 leading-normal bg-zinc-950/40 p-3 rounded italic font-semibold border-l border-zinc-800">
                        &quot;{aetherResult.uncertaintyStatement}&quot;
                      </p>
                    </div>

                    <div className="border-t border-zinc-900/60 pt-3 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <span className="text-[7.5px] text-zinc-550 block uppercase font-bold tracking-wider mb-1.5">Registered Authority Chain</span>
                        <div className="space-y-1">
                          {aetherResult.authorityChain.map((auth: string, idx: number) => (
                            <div key={idx} className="flex gap-1.5 items-center text-zinc-400">
                              <span className="text-cyan-500 font-bold shrink-0">&middot;</span>
                              <span>{auth}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <span className="text-[7.5px] text-zinc-550 block uppercase font-bold tracking-wider mb-1.5">Omitted / Blocked Authorities</span>
                        <div className="space-y-1">
                          {aetherResult.blockedAuthorities.map((auth: string, idx: number) => (
                            <div key={idx} className="flex gap-1.5 items-center text-rose-500">
                              <span className="font-bold shrink-0">&middot;</span>
                              <span className="line-through">{auth}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-zinc-900/60 pt-3">
                      <span className="text-[7.5px] text-zinc-550 block uppercase font-bold tracking-wider mb-2">AETHER Grounding evidence requirements:</span>
                      <div className="space-y-1 bg-zinc-950 p-3 rounded">
                        {aetherResult.neededEvidence.map((ev: string, idx: number) => (
                          <div key={idx} className="flex gap-2 items-start text-zinc-400 text-[10.5px]">
                            <span className="text-teal-400 font-bold text-[11px] mt-0.5">&#11036;</span>
                            <span>{ev}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Proceed button once Process A & C are done */}
                <button
                  type="button"
                  disabled={!aetherReady || !coverageReady}
                  onClick={() => setAppState("coverage")}
                  className="w-full bg-gradient-to-r from-emerald-950/30 to-teal-900/30 border border-emerald-500 hover:brightness-110 text-emerald-400 py-3 rounded text-xs font-mono tracking-widest font-extrabold cursor-pointer transition disabled:opacity-20 disabled:cursor-not-allowed uppercase"
                >
                  Proceed to Data Coverage Report &rarr;
                </button>
              </div>
            </div>
          )}

          {/* STATE 3: COVERAGE (Registered overlaps & checklist) */}
          {appState === "coverage" && (
            <div className="space-y-6 animate-fadeUp">
              <div className="bg-zinc-950/80 border border-zinc-900 rounded-xl p-5 space-y-5 shadow-xl">
                <header className="border-b border-zinc-910 pb-2.5 flex justify-between items-center flex-wrap gap-2 font-mono text-xs">
                  <div>
                    <h4 className="font-bold text-teal-400 uppercase tracking-widest">Coverage Gate // Verification Index</h4>
                    <p className="text-[9px] text-zinc-550 mt-0.5">Registry verification and evidence matching bounds</p>
                  </div>
                  <span className="bg-emerald-950/30 border border-emerald-900 text-emerald-400 px-2 py-0.5 rounded tracking-widest font-bold">READY</span>
                </header>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                  {/* Circular Score Meter */}
                  <div className="sm:col-span-4 flex flex-col items-center justify-center p-4 border border-zinc-900 bg-zinc-900/20 rounded-xl font-mono">
                    <span className="text-[7px] text-zinc-650 block uppercase tracking-widest mb-2 font-bold">OVERLAP SCALE</span>
                    <div className="relative w-24 h-24 flex items-center justify-center rounded-full border-2 border-zinc-800" style={{ boxShadow: "inset 0 0 10px rgba(0,229,255,0.02)" }}>
                      <div className="absolute inset-2 rounded-full border border-dashed border-teal-500/20" />
                      <div className="text-center">
                        <span className="text-xl font-extrabold text-cyan-400">{coverageResult?.coverageScore || 80}%</span>
                        <span className="text-[6.5px] text-zinc-500 block leading-none mt-1 uppercase">COVERAGE</span>
                      </div>
                    </div>
                    <span className="text-[8.5px] text-emerald-400 font-bold block mt-3 uppercase tracking-wider">{coverageResult?.dataSourceStatus}</span>
                  </div>

                  {/* Overlap details */}
                  <div className="sm:col-span-8 space-y-4 font-mono text-xs">
                    <div>
                      <span className="text-[7.5px] text-zinc-550 block uppercase font-bold tracking-wider mb-1">Grounded Domain Registry Confirmed</span>
                      <p className="text-zinc-300 text-[10.5px] leading-relaxed">
                        Cross-referenced against registered underlying authorities. Verified scientific/regulatory baseline structure mappings completely solid.
                      </p>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[7.5px] text-zinc-550 block uppercase font-bold tracking-wider mb-1.5">Registered Authorities matched:</span>
                      <div className="flex flex-wrap gap-2.5">
                        {coverageResult?.registeredAuthorities?.map((rAuth: string, idx: number) => {
                          const matched = aetherResult?.authorityChain?.some((cAuth: string) => cAuth.toLowerCase().includes(rAuth.toLowerCase()) || rAuth.toLowerCase().includes(cAuth.toLowerCase()));
                          return (
                            <span key={idx} className={`px-2 py-1 text-[9px] font-bold tracking-wide rounded border ${
                              matched ? "border-emerald-500/50 text-emerald-400 bg-emerald-950/10" : "border-zinc-850 text-zinc-600 bg-zinc-950"
                            }`}>
                              {rAuth} {matched ? "✓ MATCHED" : "✕ OUTSIDE"}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Evidence Checklist cards with checking */}
                <div className="space-y-3 pt-3 border-t border-zinc-910">
                  <span className="font-mono text-[8.5px] text-zinc-550 block uppercase font-bold tracking-widest">Grounding Checklist and Requirements Verification:</span>
                  <div className="space-y-2">
                    {aetherResult?.neededEvidence.map((ev: string, idx: number) => (
                      <div key={idx} className="bg-zinc-950/80 border border-zinc-900 p-3 rounded flex gap-3 items-start text-xs font-mono font-semibold">
                        <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <div className="flex-1 text-zinc-300 leading-normal">
                          <span className="text-emerald-500 mr-1.5">[GROUNDED VECTOR #{idx + 1}]</span>
                          {ev}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Check the RAPIDS process status */}
                <div className="border-t border-zinc-910 pt-4">
                  {!analysisReady ? (
                    <div className="bg-zinc-950 border border-zinc-900 p-4 rounded text-center space-y-2">
                      <Compass className="w-5 h-5 text-cyan-400 animate-spin mx-auto" />
                      <div className="font-mono text-[10.5px] text-zinc-400 font-bold uppercase tracking-widest">RAPIDS is finishing 10-Dimensional analytical modeling...</div>
                      <p className="text-[9.5px] text-zinc-600 font-mono leading-relaxed max-w-md mx-auto">Please wait while our fast computing engine aggregates findings, calculates vectors, and builds corresponding trajectory pathways.</p>
                    </div>
                  ) : (
                    <div className="bg-emerald-950/10 border border-emerald-500/30 p-4 rounded flex justify-between items-center font-mono text-[10.5px]">
                      <div className="flex gap-2.5 items-center text-emerald-400 font-bold uppercase">
                        <CheckCircle className="w-4 h-4" />
                        <span>RAPIDS 10-Dimensional structural matrix completely resolved!</span>
                      </div>
                      <span className="text-[8.5px] text-zinc-500 uppercase">P-MATRIX SAFE</span>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!analysisReady}
                  onClick={() => {
                    setAppState("result");
                    setActiveLayerIndex(7); // All active layers lit!
                  }}
                  className="w-full bg-gradient-to-r from-cyan-900/60 to-indigo-950/70 border border-cyan-500 hover:brightness-110 text-cyan-300 py-3 rounded text-xs font-mono tracking-widest font-extrabold cursor-pointer transition disabled:opacity-20 disabled:cursor-not-allowed uppercase"
                >
                  View 10-Dimensional Analysis &rarr;
                </button>
              </div>
            </div>
          )}

          {/* STATE 4: RESULT (Pathfinder Analysis Dashboard) */}
          {appState === "result" && rapidsResult && (
            <div className="space-y-6 animate-fadeUp">
              
              {/* Domain Header banner */}
              <div className="bg-zinc-950/80 border border-zinc-900 p-5 rounded-xl flex justify-between items-center flex-wrap gap-4 font-mono shadow-md">
                <div>
                  <span className="text-[7.5px] text-zinc-550 uppercase tracking-widest font-bold block mb-1">INFERRED CLASSIFIED RESOLVED DOMAIN</span>
                  <h3 className="font-bold text-zinc-100 uppercase tracking-wide text-xs sm:text-sm text-cyan-400">{rapidsResult.inferredDomainFull}</h3>
                </div>
                <div className="bg-zinc-900 border border-zinc-800 p-2.5 rounded-lg text-center shrink-0">
                  <span className="text-[7.5px] text-zinc-550 block uppercase tracking-wider mb-0.5">SIGNAL WEIGHT CONFIDENCE</span>
                  <span className="text-emerald-400 font-extrabold text-xs tracking-widest">{rapidsResult.confidence}%</span>
                </div>
              </div>

              {/* 10-Dimensional Stack horizontal bar charts */}
              <div className="bg-zinc-950/80 border border-zinc-900 p-5 rounded-xl space-y-4">
                <div className="flex justify-between items-baseline border-b border-zinc-90 w-full pb-2">
                  <span className="font-mono text-[9px] text-[#2dd4bf] block tracking-widest uppercase font-bold">10-Dimensional Analytical Stack Mappings:</span>
                  <span className="font-mono text-[8px] text-[rgba(0,229,255,0.4)]">SUMMING RELATIVE PROPORTION</span>
                </div>

                <div className="space-y-3">
                  {rapidsResult.dimensions.map((dim: any, idx: number) => {
                    // Proportional scale on maximum value 20
                    const propPct = (dim.value / 20) * 100;
                    
                    let barColor = "from-cyan-900 to-indigo-900 border-indigo-500";
                    let dirIcon = "◆";
                    let dirColor = "text-zinc-500";
                    if (dim.direction === "positive") {
                      barColor = "from-teal-950 to-emerald-900 border-emerald-500";
                      dirColor = "text-emerald-400";
                      dirIcon = "▲";
                    } else if (dim.direction === "negative") {
                      barColor = "from-rose-950 to-red-950 border-red-700";
                      dirColor = "text-rose-400";
                      dirIcon = "▼";
                    }

                    return (
                      <div key={idx} className="grid grid-cols-12 gap-3 items-center text-[10.5px] font-mono">
                        {/* Name and index prefix */}
                        <div className="col-span-5 text-zinc-350 truncate">
                          <span className="text-zinc-650 font-bold mr-2">[{String(idx + 1).padStart(2, "0")}]</span>
                          {dim.name}
                        </div>

                        {/* Relative width visual bar container */}
                        <div className="col-span-5 bg-zinc-900/60 rounded overflow-hidden h-3 border border-zinc-900 flex relative">
                          <div className={`h-full bg-gradient-to-r ${barColor} border-r`} style={{ width: `${propPct}%` }} />
                        </div>

                        {/* Numerical representation and direction arrow */}
                        <div className="col-span-2 text-right text-[11px] font-bold flex justify-end gap-2 items-center">
                          <span className="text-zinc-400">{dim.value}/20</span>
                          <span className={`text-[10px] ${dirColor}`} title={`Mapping direction: ${dim.direction}`}>{dirIcon}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* NVIDIA ACCELERATOR SUBSTRATE REPORT CARD */}
              {rapidsResult.nvidiaTelemetry && (
                <div className="bg-[#05080c] border border-cyan-500/20 rounded-xl p-5 space-y-4 font-mono shadow-xl relative overflow-hidden animate-fadeUp">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/[0.02] rounded-full filter blur-xl pointer-events-none" />
                  
                  <div className="flex justify-between items-center border-b border-zinc-900 pb-2.5">
                    <div className="flex gap-2.5 items-center">
                      <Cpu className="w-4 h-4 text-cyan-400 animate-pulse" />
                      <div>
                        <span className="text-[7.5px] text-cyan-500 block uppercase font-bold tracking-widest">NVIDIA HARDWARE ACCELERATION STATUS</span>
                        <h4 className="font-extrabold text-[#00E5FF] text-[11px] uppercase tracking-wider">
                          TENSOR SUBSTRATE COMPILED GEOMETRY REPORT
                        </h4>
                      </div>
                    </div>
                    <span className="text-[8px] border border-cyan-500/20 bg-cyan-950/25 text-[#00E5FF] px-2 py-0.5 rounded font-extrabold tracking-widest">
                      NIM ACCELERATION SECURED
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <div className="bg-zinc-950/90 border border-zinc-900 p-3 rounded-lg space-y-1">
                      <span className="text-[7px] text-zinc-550 block font-bold uppercase tracking-widest">SUBSTRATE INFERENCE HARDWARE IP</span>
                      <span className="text-zinc-200 font-extrabold text-[10px] block truncate text-zinc-300">
                        {rapidsResult.nvidiaTelemetry.substrateEngine}
                      </span>
                    </div>
                    <div className="bg-zinc-950/90 border border-zinc-900 p-3 rounded-lg space-y-1">
                      <span className="text-[7px] text-zinc-550 block font-bold uppercase tracking-widest">SUBSTRATE LATENCY</span>
                      <span className="text-[#00E5FF] font-extrabold text-[11px] block">
                        {rapidsResult.nvidiaTelemetry.tensorLatencyMs} ms
                      </span>
                    </div>
                    <div className="bg-zinc-950/90 border border-zinc-900 p-3 rounded-lg space-y-1">
                      <span className="text-[7px] text-zinc-550 block font-bold uppercase tracking-widest">ACCELERATION COMPUTE THROUGHPUT</span>
                      <span className="text-emerald-400 font-extrabold text-[11px] block">
                        {rapidsResult.nvidiaTelemetry.tensorGflops} FLOPS
                      </span>
                    </div>
                  </div>

                  <div className="bg-zinc-950/60 p-4 border border-zinc-900 rounded-lg space-y-3 font-mono">
                    <span className="text-[8px] text-[#00E5FF] block font-bold uppercase tracking-widest leading-none">
                      Resolved 10D Space-Time Coordinate Projections:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-[10px]">
                      {rapidsResult.nvidiaTelemetry.tensorCoordinates.map((coord: any, idx: number) => {
                        let tier = "Witness";
                        if (coord.y > 4.0) tier = "Strategic";
                        else if (coord.y > 0.5) tier = "Structural";
                        else if (coord.y > -3.0) tier = "Tactical";
                        
                        return (
                          <div key={idx} className="flex justify-between items-center py-1 border-b border-zinc-900/60">
                            <div className="flex gap-2 items-center truncate max-w-[200px]">
                              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: coord.color }} />
                              <span className="text-zinc-300 font-medium truncate">{coord.label}</span>
                            </div>
                            <div className="text-right text-zinc-500 font-bold shrink-0">
                              <span className="text-zinc-650 mr-2 text-[8.5px] uppercase">{tier}</span>
                              <span className="text-[#00E5FF]">[{coord.x.toFixed(1)}, {coord.y.toFixed(1)}, {coord.z.toFixed(1)}]</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* SIMON Synthesis & RAPIDS Compression */}
              <div className="bg-zinc-950/80 border border-zinc-900 p-5 rounded-xl grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
                <div className="sm:col-span-8 space-y-3 font-mono text-xs">
                  <span className="text-[8.5px] text-rose-450 block uppercase font-bold tracking-widest border-b border-zinc-900 pb-1.5">SIMON SPECTRUM SYNTHESIS ANALYSIS SUMMARY</span>
                  <p className="text-zinc-300 leading-relaxed font-semibold">
                    {rapidsResult.simonSummary}
                  </p>
                </div>
                <div className="sm:col-span-4 space-y-3 font-mono">
                  <span className="text-[8.5px] text-rose-450 block uppercase font-bold tracking-widest border-b border-zinc-900 pb-1.5">RAPIDS CONSTRAINED CODE</span>
                  <div className="bg-zinc-900 border border-zinc-850 p-3.5 rounded text-[10px] text-cyan-400 text-center font-bold tracking-wider leading-relaxed shadow-inner">
                    &quot;{rapidsResult.rapidsCompression}&quot;
                  </div>
                </div>
              </div>

              {/* 5 Key Findings anchored directly */}
              <div className="bg-zinc-950/80 border border-zinc-900 p-5 rounded-xl space-y-3.5 font-mono text-xs">
                <span className="text-[8.5px] text-[#ff6b35] block tracking-widest uppercase font-bold border-b border-zinc-90 w-full pb-1.5">MAPPED DISCOVERY FINDINGS:</span>
                <div className="space-y-2.5">
                  {rapidsResult.findings.map((f: string, idx: number) => (
                    <div key={idx} className="bg-zinc-900/30 border border-zinc-850 p-3 rounded-lg flex gap-3 items-start leading-relaxed text-zinc-300">
                      <span className="text-[#ff6b35] font-extrabold text-[11px]">[{String(idx+1).padStart(2, "0")}]</span>
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* JEMMA // PROVENANCE REGISTRY & GATE COMPLIANCE (INTEGRATED ACTIVE AUDIT) */}
              <div className="bg-zinc-950 border border-cyan-800/80 rounded-xl p-5 space-y-4 shadow-lg font-mono text-xs" style={{ borderLeft: "4px solid #00e5ff" }}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#0D1F2D] pb-3">
                  <div>
                    <span className="font-mono text-[9px] text-cyan-400 font-bold tracking-widest uppercase block mb-1">JEMMA // DATA PROVENANCE REGISTRY AUDIT</span>
                    <p className="text-[10.5px] text-zinc-400 font-mono leading-relaxed font-semibold">
                      Enforces zero-simulation, non-fallback citation of verified live databases. Only registered <span className="text-cyan-400">DATA_SOURCES</span> satisfy findings.
                    </p>
                  </div>
                  <div className="shrink-0 flex items-center gap-2 bg-[#081520] border border-cyan-950 px-3 py-1.5 rounded-md">
                    <Database className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="text-[9px] text-cyan-300 font-bold uppercase tracking-wider">JEMMA ACTIVE</span>
                  </div>
                </div>

                {/* THE LIVE LIST OF STRUCTURED NUMERIC FINDINGS AND THEIR PROVENANCE CHECKS */}
                <div className="space-y-3">
                  <span className="text-[8px] text-zinc-600 tracking-wider uppercase font-extrabold block">LIVE IN-MEMORY PROVENANCE RESOLUTIONS:</span>
                  <div className="space-y-2.5">
                    {liveNumericFindings.map((finding: any) => {
                      const resVal = liveAuditResults.find(r => r.finding_id === finding.finding_id);
                      const isOk = resVal ? resVal.ok : false;

                      return (
                        <div key={finding.finding_id} className={`p-3.5 rounded-lg border transition-all ${isOk ? 'bg-[#061215]/20 border-cyan-950/60' : 'bg-red-950/15 border-red-900/60 animate-pulse'}`}>
                          <div className="flex justify-between items-start gap-4">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className={`border px-1.5 py-0.5 rounded text-[8.5px] font-extrabold font-mono ${isOk ? 'bg-zinc-900 border-zinc-800 text-zinc-400' : 'bg-red-950 border-red-800 text-red-400'}`}>
                                  {finding.finding_id}
                                </span>
                                <span className="text-[11px] font-semibold text-zinc-200">
                                  {finding.label}
                                </span>
                              </div>

                              <div className="text-[11.5px] font-bold text-cyan-400 font-mono pt-1">
                                VALUE: {finding.value} <span className="text-[10px] text-zinc-500 font-normal">{finding.unit}</span>
                              </div>

                              {finding.source ? (
                                <div className="text-[9px] text-[#8fa3ba] font-mono pt-1.5 flex flex-wrap gap-x-2 gap-y-1 items-center">
                                  <span>Registry: <strong className="text-cyan-300">{finding.source.registry}</strong></span>
                                  <span className="text-zinc-800">|</span>
                                  <span>Identifier: <strong className="text-zinc-300">{finding.source.identifier}</strong></span>
                                  {finding.source.note && (
                                    <>
                                      <span className="text-zinc-800">|</span>
                                      <span className="italic text-zinc-450">&quot;{finding.source.note}&quot;</span>
                                    </>
                                  )}
                                </div>
                              ) : finding.derivation ? (
                                <div className="text-[9px] text-[#8fa3ba] font-mono pt-1.5 flex flex-wrap gap-x-2 gap-y-1 items-center">
                                  <span className="text-emerald-500 font-semibold">[Derived Value]</span>
                                  <span>Method: <strong className="text-zinc-300">{finding.derivation.method}</strong></span>
                                  <span className="text-zinc-800">|</span>
                                  <span>Inputs: <strong className="text-emerald-300">[{finding.derivation.input_finding_ids.join(", ")}]</strong></span>
                                </div>
                              ) : null}
                            </div>

                            <div className="shrink-0 flex items-center pt-0.5 font-mono">
                              {isOk ? (
                                <div className="bg-emerald-950/20 border border-emerald-900/60 text-emerald-400 px-2 py-0.5 rounded flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider">
                                  <CheckCircle className="w-3 h-3 text-emerald-400" />
                                  <span>VERIFIED</span>
                                </div>
                              ) : (
                                <div className="bg-red-950/20 border border-red-900/60 text-red-400 px-2 py-0.5 rounded flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider">
                                  <AlertTriangle className="w-3 h-3 text-red-400 animate-bounce" />
                                  <span>BLOCKED</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {!isOk && resVal && (
                            <div className="mt-2.5 bg-red-950/30 border border-red-900/40 text-red-300 text-[9.5px] p-2 rounded leading-relaxed">
                              💀 <strong>Audit Failure Code:</strong> {resVal.reason}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ADVERSARIAL FAILURE SIMULATOR CONTROL */}
                <div className="bg-gradient-to-r from-[#110909] to-[#040608] p-4 border border-red-950/60 rounded-lg space-y-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      id="simProvRisk"
                      checked={injectProvenanceRisk}
                      onChange={(e) => {
                        setInjectProvenanceRisk(e.target.checked);
                        // Reset successful dispatch if playing with simulation
                        setJustDispatched(null);
                        setDispatchError(null);
                      }}
                      className="w-4 h-4 rounded border-red-900 text-red-500 focus:ring-red-500 cursor-pointer shrink-0 mt-0.5"
                    />
                    <div className="space-y-1">
                      <label htmlFor="simProvRisk" className="cursor-pointer text-[10.5px] font-bold text-red-400 select-none block uppercase tracking-wide">
                        ⚠️ Simulate Fabricated Provenance Attack
                      </label>
                      <p className="text-[10px] text-zinc-500 leading-normal font-semibold">
                        Temporarily appends an untruthful target finding sourced via <strong className="text-[#f59e0b]">INVESTOPEDIA</strong> (violating Doctrine rules that textbooks or general databases cannot satisfy live measurements). Watch JEMMA block dispatch.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cited Registered Authorities and sources */}
              <div className="bg-[#05080c]/30 border border-zinc-900 p-5 rounded-xl space-y-3.5 font-mono text-xs">
                <span className="text-[8.5px] text-zinc-550 block uppercase tracking-widest font-bold border-b border-zinc-900 pb-1.5">CITED REGISTERED THEORY/AUTHORITY DICTIONARIES</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {rapidsResult.citedAuthorities.map((auth: any, idx: number) => (
                    <div key={idx} className="bg-zinc-950 border border-zinc-900 p-3.5 rounded-lg space-y-1">
                      <span className="text-cyan-400 font-extrabold block text-[10px] uppercase tracking-wider">{auth.authority}</span>
                      <span className="text-[9.5px] text-zinc-500 leading-normal block">{auth.relevance}</span>
                    </div>
                  ))}
                  <div className="bg-[#120a06]/40 border border-amber-900/40 p-3 rounded-lg space-y-1">
                    <span className="text-[#f59e0b] font-extrabold block text-[9.5px] uppercase tracking-wider">Osterbrock & Ferland (AGN Science Workbook)</span>
                    <span className="text-[9px] text-zinc-500 leading-relaxed block">Rule 3 Enforced: Establishes textbook authority but strictly CANNOT satisfy measurement provenance.</span>
                  </div>
                </div>
              </div>

              {/* JEMMA: Friction Point active contradictions checklist (CRITICAL INTERACTIVE ACTION LAYER) */}
              <div className="bg-zinc-950 border border-amber-800/80 rounded-xl p-5 space-y-4 shadow-lg" style={{ borderLeft: "4px solid #f59e0b" }}>
                <div>
                  <span className="font-mono text-[9px] text-amber-400 font-bold tracking-widest uppercase block mb-1">JEMMA // DETECTED RISK & FRICTION CHECKS</span>
                  <p className="text-[11px] text-zinc-400 font-mono leading-relaxed font-semibold">
                    ⚡ JEMMA identified risk friction points below. You must actively audit and approve each checklist block to authorize CRYSTAL dispatch signature credentials.
                  </p>
                </div>

                <div className="space-y-2.5 pt-2">
                  {rapidsResult.compiledCognition.activeContradictions.map((con: string, idx: number) => (
                    <div key={idx} className="bg-[#120e06] border border-amber-900/30 p-3 rounded flex gap-3.5 items-start font-mono text-xs">
                      <input
                        type="checkbox"
                        id={`jc-${idx}`}
                        checked={!!verifiedFrictions[idx]}
                        onChange={() => {
                          const updated = { ...verifiedFrictions, [idx]: !verifiedFrictions[idx] };
                          setVerifiedFrictions(updated);
                          const allChecked = rapidsResult.compiledCognition.activeContradictions.every((_: any, i: number) => !!updated[i]);
                          setFrictionCleared(allChecked);
                        }}
                        className="rounded border-zinc-800 text-amber-500 focus:ring-amber-500 cursor-pointer h-4 w-4 shrink-0 mt-0.5"
                      />
                      <label htmlFor={`jc-${idx}`} className="cursor-pointer leading-relaxed select-none text-zinc-300 flex-1">
                        <span className="text-amber-500 font-bold mr-1.5">[CONTRADICTION #{idx + 1}]</span>
                        {con}
                      </label>
                    </div>
                  ))}
                </div>

                <div className="bg-zinc-900/40 p-3.5 border border-zinc-850 rounded-lg flex gap-3 items-center">
                  <input
                    type="checkbox"
                    id="masterCertify"
                    checked={frictionCleared}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setFrictionCleared(checked);
                      const updated: Record<string, boolean> = {};
                      rapidsResult.compiledCognition.activeContradictions.forEach((_: any, i: number) => {
                        updated[i] = checked;
                      });
                      setVerifiedFrictions(updated);
                    }}
                    className="w-4 h-4 rounded border-zinc-800 text-teal-500 focus:ring-teal-500 cursor-pointer shrink-0"
                  />
                  <label htmlFor="masterCertify" className="cursor-pointer text-[10.5px] font-mono text-zinc-300 select-none font-bold">
                    🛡️ Certify Auditor Judgment: &quot;I have audited all mapped friction points and authorize corresponding trajectory pathways.&quot;
                  </label>
                </div>
              </div>

              {/* Pathways selection (SIMON) */}
              <div className="space-y-4 pt-3 border-t border-zinc-900">
                <span className="font-mono text-[9px] text-zinc-550 block uppercase tracking-widest">
                  SIMON TRAJECTORY PATHWAYS FOR SOVEREIGN DECISION:
                </span>
                <div className="grid grid-cols-1 gap-4">
                  {rapidsResult.pathways.map((pathway: SimonPathway) => {
                    const color = PATHWAY_COLORS[pathway.type] || PATHWAY_COLORS.standard;
                    const isSelected = selectedPathwayId === pathway.id;

                    return (
                      <div
                        key={pathway.id}
                        onClick={() => {
                          if (!justDispatched) setSelectedPathwayId(pathway.id);
                        }}
                        style={{
                          background: isSelected ? color.bg : "rgba(10,15,20,0.6)",
                          borderColor: isSelected ? color.border : "#1f1f2e",
                          boxShadow: isSelected ? `0 0 15px ${color.glow}` : "none"
                        }}
                        className="border border-zinc-850 hover:scale-[1.001] transition duration-200 rounded-lg p-5 flex flex-col justify-between cursor-pointer"
                      >
                        <div className="flex justify-between items-start gap-4 mb-3">
                          <div>
                            <span className="font-mono text-[8px] uppercase tracking-widest font-extrabold" style={{ color: color.text }}>
                              Option {pathway.type} Pathway
                            </span>
                            <h5 className="font-bold text-sm text-zinc-200 mt-1 font-mono tracking-wide">{pathway.name}</h5>
                          </div>
                          <div className="shrink-0 flex items-center justify-center w-5 h-5 rounded-full border" style={{ borderColor: isSelected ? color.border : "#374151" }}>
                            {isSelected && <div className="w-2.5 h-2.5 rounded-full" style={{ background: color.border }} />}
                          </div>
                        </div>

                        <p className="text-zinc-400 text-xs leading-relaxed mb-4">{pathway.description}</p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono border-t border-zinc-900/60 pt-3">
                          <div>
                            <span className="text-[7.5px] text-emerald-400 uppercase font-bold block mb-1.5">Pathway Pros:</span>
                            <div className="space-y-1 text-zinc-300">
                              {pathway.pros.map((p, ix) => (
                                <div key={ix} className="flex gap-1.5 items-start">
                                  <span className="text-emerald-500 font-bold">+</span>
                                  <span>{p}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                          <div>
                            <span className="text-[7.5px] text-rose-450 uppercase font-bold block mb-1.5">Pathway Cons:</span>
                            <div className="space-y-1 text-zinc-300">
                              {pathway.cons.map((c, ix) => (
                                <div key={ix} className="flex gap-1.5 items-start">
                                  <span className="text-rose-500 font-bold">&middot;</span>
                                  <span>{c}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-zinc-900/40 text-[9px] font-mono text-zinc-550 flex items-baseline gap-2">
                          <span className="text-indigo-400 font-extrabold uppercase">GOVERNING RULE //</span>
                          <span className="font-semibold">{pathway.governingRule}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* OCTAGON Sovereignty Integrity Audit */}
              <div className="bg-zinc-950/80 border border-zinc-900 p-5 rounded-xl space-y-3.5 font-mono text-xs">
                <span className="text-[8.5px] text-zinc-555 block uppercase tracking-widest font-extrabold border-b border-zinc-90 w-full pb-1.5">OCTAGON SOVEREIGNTY REPORT</span>
                <div className="flex justify-between items-center bg-zinc-900/40 border border-zinc-850 p-4 rounded-lg flex-wrap gap-2.5">
                  <div>
                    <span className="text-[7.5px] text-zinc-600 uppercase block font-bold mb-1">AUDIT RULING CODE:</span>
                    <span className="text-emerald-400 font-bold border border-emerald-500/30 bg-emerald-950/15 px-3 py-1 rounded inline-block text-[10px] tracking-wide">
                      {rapidsResult.octagonAudit.complianceLevel}
                    </span>
                  </div>
                  <p className="text-[9.5px] text-zinc-500 max-w-sm leading-relaxed text-right sm:text-left">
                    Operator sovereignty guidelines evaluated deterministically. No automatic publishing modules resolved.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[7.5px] text-zinc-500 leading-none font-bold uppercase block tracking-wider">Guidelines inspected:</span>
                  {rapidsResult.octagonAudit.guidelinesChecked.map((g: string, i: number) => (
                    <div key={i} className="flex gap-2 items-center text-zinc-400">
                      <span className="text-zinc-650 font-bold">&middot;</span>
                      <span>{g}</span>
                    </div>
                  ))}
                </div>

                <p className="text-[10px] text-zinc-500 leading-relaxed bg-[#0a0c10] p-3 rounded-lg border border-zinc-900 italic">
                  🔒 Operator Sovereignty Directive: {rapidsResult.octagonAudit.operatorSovereigntyNotes}
                </p>
              </div>

              {/* CRYSTAL DISPATCH PORTAL */}
              {selectedPathwayId && (
                <div className="bg-zinc-950 border border-teal-500 rounded-xl p-5 shadow-xl relative overflow-hidden font-mono" style={{ borderLeft: "4px solid #2dd4bf" }}>
                  <div className="flex justify-between items-center border-b border-zinc-900 pb-2.5 mb-4 font-mono text-[9px] font-bold">
                    <span className="text-teal-400 uppercase tracking-widest">Crystal Bridge // Authorized Dispatch portal</span>
                    <span className="text-emerald-400">SOVEREIGN DIRECTIVES CONTROL</span>
                  </div>

                  {!justDispatched ? (
                    <div className="space-y-4 font-mono">
                      <p className="text-[11px] text-zinc-500 leading-relaxed">
                        Authorize selected pathway constraints into physical ledgers. Sign operation using digital credentials below.
                      </p>

                      {!frictionCleared && (
                        <div className="bg-[#120e06] border border-amber-900/30 rounded p-4 text-[10.5px] text-amber-300 leading-normal flex gap-3 items-start">
                          <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                          <div>
                            <span className="font-bold block uppercase mb-1">⚡ JEMMA PENDING VERIFICATION</span>
                            Risk contradictions remain unverified. Audit risk checkboxes in the JEMMA panel above to unlock dispatch credentials.
                          </div>
                        </div>
                      )}

                      {hasProvenanceViolation && (
                        <div className="bg-red-950/20 border border-red-900/40 rounded p-4 text-[10.5px] text-red-300 leading-normal flex gap-3 items-start">
                          <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 shrink-0 animate-bounce" />
                          <div>
                            <span className="font-bold block uppercase mb-1 text-red-400">🚨 JEMMA PROVENANCE VIOLATION DETECTED</span>
                            Operation fails closed. Sourcing of unsupported simulated, unverified target parameters (fabrications from INVESTOPEDIA) has been blocked. CRYSTAL dispatch is strictly offline.
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                          <label className="block text-[8px] text-zinc-600 uppercase tracking-wider mb-1.5 font-bold">OPERATOR NAME PRINT</label>
                          <div className="relative">
                            <User className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" />
                            <input
                              type="text"
                              value={operatorName}
                              onChange={(e) => setOperatorName(e.target.value)}
                              disabled={hasProvenanceViolation}
                              placeholder={hasProvenanceViolation ? "BLOCKED" : "e.g. Rodney L."}
                              className="w-full bg-[#05080c] border border-zinc-800 rounded pl-9 pr-3 py-2 text-xs text-zinc-200 outline-none focus:border-teal-500 disabled:opacity-30 disabled:cursor-not-allowed"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[8px] text-zinc-600 uppercase tracking-wider mb-1.5 font-bold">SECURED CRYPTOGRAPHY KEY SIGNATURE</label>
                          <div className="relative">
                            <Key className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" />
                            <input
                              type="text"
                              value={signatureKey}
                              onChange={(e) => setSignatureKey(e.target.value)}
                              disabled={hasProvenanceViolation}
                              placeholder={hasProvenanceViolation ? "DISPATCH_LOCKED" : "e.g. OP-KEYS-9982-SEALED"}
                              className="w-full bg-[#05080c] border border-zinc-800 rounded pl-9 pr-3 py-2 text-xs text-zinc-200 outline-none focus:border-teal-500 disabled:opacity-30 disabled:cursor-not-allowed"
                            />
                          </div>
                        </div>
                      </div>

                      {dispatchError && (
                        <div className="bg-red-950/15 border border-red-500/40 p-4 rounded-lg flex gap-3 text-red-400">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-extrabold uppercase text-[9.5px] block tracking-wide">GATEWAY CERTIFICATE ERROR</span>
                            <span className="text-[10px] text-zinc-300 block font-semibold mt-0.5">{dispatchError}</span>
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleCommitSealDispatch}
                        disabled={!operatorName.trim() || !signatureKey.trim() || !frictionCleared || hasProvenanceViolation}
                        className="w-full bg-gradient-to-r from-teal-900/60 to-emerald-950/60 border border-teal-500 hover:brightness-110 text-teal-300 py-3 rounded text-xs font-mono tracking-widest font-extrabold cursor-pointer transition disabled:opacity-15 disabled:cursor-not-allowed uppercase"
                      >
                        {hasProvenanceViolation ? "🔒 Dispatch Blocked by Provenance Violations" : "Seal Constraints & Commit Dispatch ➔"}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4 animate-fadeUp text-xs">
                      <div className="bg-emerald-950/15 border border-emerald-500/40 p-4 rounded-lg flex gap-3 items-start leading-normal">
                        <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                        <div>
                          <h6 className="font-bold text-emerald-400 uppercase text-[11px] tracking-wide">Dispatch Committed to Sovereign Ledger</h6>
                          <p className="text-[10px] text-zinc-500 font-mono mt-1">DISPATCH SECKEY ID: {justDispatched.id} // SEC-{justDispatched.signature}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-y-2 text-zinc-400 bg-zinc-900/10 p-4 border border-zinc-900 rounded font-mono">
                        <div>
                          <span className="text-[8px] text-zinc-600 block uppercase font-bold">Operator Identity</span>
                          <span className="font-semibold text-zinc-300">{justDispatched.operatorName}</span>
                        </div>
                        <div>
                          <span className="text-[8px] text-zinc-600 block uppercase font-bold">Authorized signature</span>
                          <span className="text-zinc-300 font-extrabold">{justDispatched.signature}</span>
                        </div>
                        <div className="col-span-2 pt-2 border-t border-zinc-900">
                          <span className="text-[8px] text-zinc-600 block uppercase font-bold">Targeted sovereign path directive</span>
                          <span className="text-emerald-400 font-bold">{justDispatched.directive}</span>
                        </div>
                        {justDispatched.dispatchToken && (
                          <div className="col-span-2 pt-2 border-t border-zinc-900 font-mono">
                            <span className="text-[8px] text-cyan-400 block uppercase font-bold">CRYSTAL JEMMA CERTIFIED DISPATCH TOKEN</span>
                            <span className="text-cyan-400 text-[9px] break-all block p-2 bg-black/60 border border-cyan-950/40 rounded select-all font-semibold font-mono mt-1 pr-1 border-dashed shadow-inner">
                              {justDispatched.dispatchToken}
                            </span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setAppState("aperture");
                          setObservation("");
                          setAetherResult(null);
                          setRapidsResult(null);
                          setCoverageResult(null);
                          setSpectraResult(null);
                          setSelectedPathwayId(null);
                          setJustDispatched(null);
                          setOperatorName("");
                          setSignatureKey("");
                        }}
                        className="w-full bg-zinc-900 border border-zinc-800 text-zinc-400 py-2.5 rounded hover:bg-zinc-850 hover:text-white cursor-pointer transition font-mono uppercase text-[10px] tracking-wider"
                      >
                        Start Next Design Checkpoint Inquiry &rarr;
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* DEEP TELEMETRY LAUNCH PAD SECTION */}
              <div className="border border-dashed border-zinc-800 rounded-xl p-5 text-center space-y-3 bg-zinc-950/20 font-mono">
                <Compass className="w-7 h-7 text-rose-500/80 mx-auto animate-pulse" />
                <h5 className="font-bold text-xs uppercase tracking-widest text-zinc-300">
                  {domainCategory === "Finance" ? "GC Commodities Spot & Macro Yield Matrices" : "Spectra-7 Live telemetry investigation platform"}
                </h5>
                <p className="text-[9.5px] text-zinc-600 leading-relaxed max-w-sm mx-auto">
                  De-aggregate spectra lines, orbital trajectories, or option skews into high density graphical visualization frames.
                </p>
                <button
                  type="button"
                  onClick={loadSpectraInvestigation}
                  className="bg-zinc-900 border border-rose-950/40 hover:border-rose-500 text-rose-400 hover:text-rose-300 px-5 py-2 rounded text-[10px] tracking-wider font-extrabold cursor-pointer transition inline-block uppercase"
                >
                  Launch Live Deep Investigation &rarr;
                </button>
              </div>

            </div>
          )}

          {/* STATE 5: SPECTRA (Deep Simulation/Telemetry Dashboards) */}
          {appState === "spectra" && (
            <div className="space-y-6 animate-fadeUp">
              <div className="bg-zinc-950/90 border border-[#ff6b35] p-5 rounded-xl space-y-5 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-44 h-44 bg-[#ff6b35]/[0.015] rounded-full filter blur-xl pointer-events-none" />

                <div className="flex justify-between items-center border-b border-zinc-900 pb-3 font-mono">
                  <div>
                    <span className="text-[7.5px] text-zinc-650 block uppercase tracking-widest font-extrabold mb-0.5">SPECTRA-7 MULTI-FEED DEEP INVESTIGATION PANEL</span>
                    <h4 className="font-extrabold text-xs text-rose-400 uppercase tracking-wider">{spectraResult?.title || "Evaluating physics bounds..."}</h4>
                  </div>
                  <span className="text-[8px] border border-rose-500/30 bg-rose-950/15 text-rose-400 px-2 py-0.5 rounded font-extrabold tracking-widest">LIVE HARVEST</span>
                </div>

                {!spectraReady ? (
                  <div className="p-12 text-center font-mono space-y-2">
                    <Compass className="w-8 h-8 text-rose-500 animate-spin mx-auto pb-1" />
                    <span className="font-bold block text-xs tracking-widest text-[#ff6b35]">HARVESTING DATA FROM SPACIAL SPECTROMETERS...</span>
                    <p className="text-[9.5px] text-zinc-600 leading-normal max-w-sm mx-auto">Connecting with NASA JPL horizons database and orbital telemetries. Mapping lines and wavelength indices.</p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Live Data points parameters list */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 font-mono">
                      {spectraResult.dataPoints.map((item: any, idx: number) => (
                        <div key={idx} className="bg-zinc-900/60 border border-zinc-900 p-3.5 rounded-lg space-y-1 relative" style={{ boxShadow: "inset 0 0 5px rgba(0,0,0,0.5)" }}>
                          <span className="text-[7px] text-zinc-550 block font-bold uppercase tracking-widest">{item.label}</span>
                          <span className="text-zinc-200 font-extrabold text-[11.5px] block truncate text-cyan-400">{item.value}</span>
                        </div>
                      ))}
                    </div>

                    <div className="bg-zinc-950 p-4 border border-zinc-900 rounded-lg space-y-3 font-mono text-xs">
                      <span className="text-[8px] text-[#ff6b35] block font-bold uppercase tracking-widest">De-Aggregated Spectrographic Findings:</span>
                      <div className="space-y-2 text-zinc-400">
                        {spectraResult.deepFindings.map((f: string, i: number) => (
                          <div key={i} className="flex gap-2.5 items-start leading-relaxed text-[11px]">
                            <span className="text-[#ff6b35] font-extrabold">⬡</span>
                            <span>{f}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Simulation graphics layout */}
                    <div className="bg-zinc-900/30 border border-zinc-900 p-4 rounded-lg font-mono">
                      <span className="text-[7.5px] text-zinc-600 block uppercase font-bold tracking-widest mb-3 border-b border-zinc-950 pb-2">INTEGRATED DOPPLER VECTOR SHEAR CHARTS (656NM AREA)</span>
                      
                      {domainCategory === "Finance" ? (
                        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 mt-2 h-14 items-end select-none">
                          {[30, 45, 60, 52, 41, 79, 88, 91, 54, 42, 60, 75, 84, 98, 92, 85].map((h, i) => (
                            <div key={i} className="flex-1 flex flex-col items-center">
                              <div className="w-full bg-gradient-to-t from-emerald-900 to-teal-400 border border-teal-500/30 rounded" style={{ height: `${(h/100)*40}px` }} />
                              <span className="text-[6.5px] text-zinc-650 block mt-1">D{i+1}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="flex gap-3 items-center justify-between mt-2 h-16 bg-[#040608] border border-zinc-950 px-4 rounded shadow-inner">
                          <span className="text-[10px] text-rose-500 font-extrabold">655.00nm</span>
                          <div className="flex-1 h-3 flex relative items-center justify-center">
                            <div className="absolute inset-x-0 h-0.5 bg-zinc-900 rounded" />
                            {/* Blueabsorption mark */}
                            <div className="absolute left-[30%] w-2 h-2.5 bg-blue-500 rounded border border-cyan-400" title="P Cygni Blue shift trough" />
                            {/* Central red peak */}
                            <div className="absolute left-[54%] w-3 h-3 bg-rose-600 rounded-full border border-red-500" title="Balmer emission centroid" />
                          </div>
                          <span className="text-[10px] text-rose-500 font-extrabold font-mono">658.00nm</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setAppState("result")}
                  className="w-full bg-zinc-900 border border-zinc-800 text-zinc-500 hover:text-zinc-300 py-3 rounded text-xs font-mono tracking-widest font-extrabold cursor-pointer transition uppercase"
                >
                  &larr; Return to Core Analysis Page
                </button>
              </div>
            </div>
          )}

        </section>

        {/* RIGHT VISUAL telemetry DECK */}
        <section className="lg:col-span-4 space-y-5 lg:sticky lg:top-6 h-auto lg:h-[calc(100vh-140px)] flex flex-col justify-between select-none shrink-0 z-10 bg-[#05080c]/98">
          
          <div className="bg-zinc-950/85 border border-zinc-900 rounded-xl p-4 flex-1 flex flex-col overflow-hidden min-h-[350px]">
             
             {/* Section header */}
             <div className="flex justify-between items-baseline border-b border-zinc-910 pb-3 shrink-0 mb-3">
               <div className="flex gap-2 items-center">
                 <Compass className="w-3.5 h-3.5 text-cyan-400 animate-spin" style={{ animationDuration: "12s" }} />
                 <span className="font-mono text-[9px] text-zinc-450 uppercase tracking-widest font-extrabold">3D Custody Spine</span>
               </div>
               <span className="font-mono text-[7px] text-zinc-650 tracking-wider">ALTITUDES</span>
             </div>

             {/* Rendering 3D THREE.js container */}
             <div className="flex-1 bg-slate-900/5 rounded relative border border-zinc-900/20 overflow-hidden">
               <ThreeCustodyCanvas activeLayerIndex={activeLayerIndex} domain={domainCategory} nvidiaCoordinates={rapidsResult?.nvidiaTelemetry?.tensorCoordinates} />

               {/* Floater overlay altitudes indexes lists */}
               <div className="absolute top-3 left-3 bg-zinc-950/90 border border-zinc-900 p-2 rounded text-[7.5px] font-mono text-zinc-500 uppercase tracking-wide leading-relaxed pointer-events-none space-y-0.5">
                  <div className="flex gap-2.5 justify-between">
                    <span>D1 Strategic</span>
                    <span className="text-emerald-400 font-bold">5.0 ALT</span>
                  </div>
                  <div className="flex gap-2.5 justify-between">
                    <span>H4 Structural</span>
                    <span className="text-cyan-400 font-bold">1.5 ALT</span>
                  </div>
                  <div className="flex gap-2.5 justify-between">
                    <span>M15 Tactical</span>
                    <span className="text-amber-400 font-bold">-2.0 ALT</span>
                  </div>
                  <div className="flex gap-2.5 justify-between">
                    <span>M5 Doorway</span>
                    <span className="text-rose-400 font-bold">-5.5 ALT</span>
                  </div>
               </div>
             </div>

             <span className="text-center font-mono text-[7px] text-zinc-600 tracking-widest uppercase block border-t border-zinc-910 pt-2 shrink-0 mt-3 select-none">
               Mouse drag orbit | Scroll Zoom enabled
             </span>
          </div>

          {/* Stepper active indicators visualizer panel */}
          <div className="bg-zinc-950/85 border border-zinc-900 rounded-xl p-4 shrink-0 space-y-3">
            <span className="font-mono text-[8.5px] text-zinc-520 uppercase tracking-widest block font-bold">ACTIVE PIPELINE STEP INTEGRATION:</span>
            <div className="grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-4 gap-2">
              {LAYERS.map((layer, idx) => {
                const isCompleted = idx < activeLayerIndex;
                const isCurrent = idx === activeLayerIndex;
                
                let boxColors = "bg-zinc-900/30 border-zinc-900 text-zinc-600";
                if (isCurrent) {
                  boxColors = "border-cyan-500 bg-cyan-950/20 text-cyan-400 font-bold animate-pulse";
                } else if (isCompleted) {
                  boxColors = "border-zinc-800 bg-zinc-950 text-emerald-400";
                }

                return (
                  <div
                    key={layer.id}
                    className={`border p-2 rounded text-center transition flex flex-col justify-center items-center ${boxColors}`}
                    title={`${layer.label}: ${layer.sub}`}
                  >
                    <span className="font-mono text-[9px] leading-none shrink-0">{layer.id.substring(0, 7)}</span>
                    <span className="text-[6.5px] text-zinc-600 border-t border-zinc-900 w-full mt-1.5 pt-1.5 whitespace-nowrap overflow-hidden text-ellipsis leading-none block select-none">
                      {layer.sub}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

        </section>

      </main>

      {/* FOOTER */}
      <footer className="relative z-20 border-t border-zinc-900 max-w-7xl w-full mx-auto px-6 py-4 flex flex-col md:flex-row justify-between items-center text-[10px] font-mono text-zinc-600 leading-relaxed font-semibold shrink-0">
        <span>&copy; {new Date().getFullYear()} PATHFINDER CONSTRAINED WORKFLOW ARCHITECTURE // GOLD</span>
        <span className="hover:text-zinc-400 cursor-pointer text-right">MAPPED GROUNDED DECISION MATRIX VALID. COMPLIANT.</span>
      </footer>

    </div>
  );
}
