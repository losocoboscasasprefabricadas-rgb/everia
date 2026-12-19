import * as THREE from "three";
import { ShapeUtils, Vector2 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { baseEstado, lots, lotAt, type Estado, type Lot } from "@/lib/everia";
import meta from "./ground-meta.json";

export type TourMode = "vuelo" | "suelo";

const M = meta.M;
const OX = meta.ox;
const OY = meta.oy;

export function worldOf(px: number, py: number) {
  return { x: (px - OX) * M, z: (py - OY) * M };
}

export function planOf(x: number, z: number) {
  return { x: x / M + OX, y: z / M + OY };
}

export function groundY(x: number, z: number) {
  const outer = Math.max(0, Math.max(Math.abs(x) - 340, Math.abs(z) - 200));
  const t = Math.min(1, outer / 220);
  const roll =
    Math.sin(x * 0.0052) * Math.cos(z * 0.0046) * 3.8 +
    Math.sin(x * 0.015 + 0.8) * Math.cos(z * 0.013) * 1.15;
  return t * roll;
}

type Rec = {
  lot: Lot;
  mesh: THREE.Mesh;
  sold: boolean;
  estado: Estado;
  cx: number;
  cz: number;
  poly: { x: number; z: number }[];
  ring: THREE.Mesh;
  fill: THREE.Mesh;
};

export type LabelPin = { id: string; text: string; x: number; y: number; sold: boolean; on: boolean };

export type Pose = {
  mode: TourMode;
  x: number;
  z: number;
  yaw: number;
  heading: number;
  tx: number;
  tz: number;
  speed: number;
};

function loadTex(url: string, repeat: boolean, linear = false) {
  return new Promise<THREE.Texture>((resolve, reject) => {
    new THREE.TextureLoader().load(
      url,
      (t) => {
        t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
        t.colorSpace = linear ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace;
        t.anisotropy = 16;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.magFilter = THREE.LinearFilter;
        t.needsUpdate = true;
        resolve(t);
      },
      undefined,
      () => reject(new Error(url)),
    );
  });
}

function hashId(id: string) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}

function dedupe(poly: { x: number; z: number }[]) {
  const out: { x: number; z: number }[] = [];
  for (const p of poly) {
    const prev = out[out.length - 1];
    if (prev && Math.hypot(prev.x - p.x, prev.z - p.z) < 0.08) continue;
    out.push(p);
  }
  if (out.length > 2 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].z - out[out.length - 1].z) < 0.08) {
    out.pop();
  }
  return out;
}

function triangulate(ring: { x: number; z: number }[]) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length;
    a += ring[i].x * ring[j].z - ring[j].x * ring[i].z;
  }
  const pts = a < 0 ? ring.slice().reverse() : ring.slice();
  const contour = pts.map((p) => new Vector2(p.x, p.z));
  let faces: number[][] = [];
  try {
    faces = ShapeUtils.triangulateShape(contour, []);
  } catch {
    faces = [];
  }
  if (!faces.length) {
    for (let i = 1; i < pts.length - 1; i++) faces.push([0, i, i + 1]);
  }
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(pts.length * 3);
  const uv = new Float32Array(pts.length * 2);
  pts.forEach((p, i) => {
    pos[i * 3] = p.x;
    pos[i * 3 + 1] = 0.1;
    pos[i * 3 + 2] = p.z;
    uv[i * 2] = p.x / 8;
    uv[i * 2 + 1] = p.z / 8;
  });
  const index = new Uint32Array(faces.length * 3);
  faces.forEach((f, i) => {
    index[i * 3] = f[0];
    index[i * 3 + 1] = f[1];
    index[i * 3 + 2] = f[2];
  });
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeVertexNormals();
  return geo;
}

export class EveriaWorld {
  private static generation = 0;
  private readonly generation = ++EveriaWorld.generation;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(52, 1, 0.12, 9000);
  mode: TourMode = "vuelo";
  private readonly keys = new Set<string>();
  private qa: Set<string> | null = null;
  private yaw = 0.15;
  private pitch = -0.08;
  private heading = 0.35;
  private tilt = 1.02;
  private dist = 460;
  private readonly target = new THREE.Vector3(8, 0, 6);
  private px = 0;
  private pz = 0;
  private bob = 0;
  speed = 0;
  private moved = 0;
  private goal: { x: number; z: number; dist: number; tilt: number } | null = null;
  private autoFlight = true;
  private autoWalk = true;
  private readonly byId = new Map<string, Rec>();
  private readonly lotMeshes: THREE.Mesh[] = [];
  private hedge: THREE.Mesh | null = null;
  private readonly wind = { value: 0 };
  private readonly leafBeds: { x: number; z: number }[] = [];
  private farTrunks: THREE.InstancedMesh | null = null;
  private farFlares: THREE.InstancedMesh | null = null;
  private farCrowns: THREE.InstancedMesh | null = null;
  private nearTrunks: THREE.InstancedMesh | null = null;
  private nearCrowns: THREE.InstancedMesh | null = null;
  private nearBranches: THREE.InstancedMesh | null = null;
  private treeSpots: { x: number; y: number; z: number; s: number; sy: number }[] = [];
  private lodClock = 1;
  private readonly lodM = new THREE.Matrix4();
  private readonly lodQ = new THREE.Quaternion();
  private readonly lodS = new THREE.Vector3();
  private readonly lodP = new THREE.Vector3();
  private gravel: THREE.InstancedMesh | null = null;
  private curbs: THREE.InstancedMesh | null = null;
  private roadGrid: Uint8Array | null = null;
  private gravelAx = 1e9;
  private gravelAz = 1e9;
  private readonly gravelM = new THREE.Matrix4();
  private readonly gravelQ = new THREE.Quaternion();
  private readonly gravelS = new THREE.Vector3();
  private readonly gravelP = new THREE.Vector3();
  private readonly gravelE = new THREE.Euler();
  private readonly gravelC = new THREE.Color();
  private driftMesh: THREE.InstancedMesh | null = null;
  private readonly driftP = new Float32Array(90 * 3);
  private readonly driftV = new Float32Array(90 * 3);
  private readonly driftLife = new Float32Array(90);
  private readonly driftSpin = new Float32Array(90);
  private readonly driftSeed = new Float32Array(90);
  private readonly driftM = new THREE.Matrix4();
  private readonly driftQ = new THREE.Quaternion();
  private readonly driftE = new THREE.Euler();
  private readonly driftS = new THREE.Vector3();
  private readonly driftPos = new THREE.Vector3();
  private readonly driftTint = new THREE.Color();
  private windBus: { ctx: AudioContext; gain: GainNode; tone: BiquadFilterNode; step: AudioBuffer } | null = null;
  private stepClock = 0;
  private dustMesh: THREE.InstancedMesh | null = null;
  private readonly dustLife = new Float32Array(48);
  private readonly dustVel = new Float32Array(48 * 3);
  private readonly dustAt = new Float32Array(48 * 3);
  private readonly dustM = new THREE.Matrix4();
  private readonly dustQ = new THREE.Quaternion();
  private readonly dustS = new THREE.Vector3();
  private readonly dustV = new THREE.Vector3();
  private selected: Rec | null = null;
  private readonly hoverGeo = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({
      color: 0xf0d48a,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  );
  private readonly sun: THREE.DirectionalLight;
  private readonly ray = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly timer = new THREE.Timer();
  private readonly tmp = new THREE.Vector3();
  private stick = { x: 0, y: 0 };
  private lookStick = { x: 0, y: 0 };
  private drag: { x: number; y: number; btn: number; moved: boolean; cx: number; cy: number } | null = null;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch: { d: number; a: number; mx: number; my: number } | null = null;
  private lastClick = 0;
  private probeRef: Window["__controlsTest"] | null = null;
  private alive = true;
  private panVel = new THREE.Vector2();
  private orbitVel = new THREE.Vector2();
  private dragging = false;
  readonly polys: { id: string; sold: () => boolean; estado: () => Estado; pts: { x: number; z: number }[] }[] = [];
  private readonly ringMat: Record<Estado, THREE.MeshBasicMaterial> = {
    disponible: new THREE.MeshBasicMaterial({ color: "#1f7a3a" }),
    separado: new THREE.MeshBasicMaterial({ color: "#d67a14" }),
    vendido: new THREE.MeshBasicMaterial({ color: "#b02a20" }),
  };
  private readonly fillMat: Record<"separado" | "vendido", THREE.MeshBasicMaterial> = {
    separado: new THREE.MeshBasicMaterial({
      color: "#d67a14",
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    vendido: new THREE.MeshBasicMaterial({
      color: "#b02a20",
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  };

  onLabels: (pins: LabelPin[]) => void = () => {};
  onFrame: (pose: Pose) => void = () => {};
  onSelect: (id: string | null) => void = () => {};

  private constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene.background = new THREE.Color("#9ec4e4");
    this.scene.fog = new THREE.Fog("#9ec4e4", 200, 2400);
    this.sun = new THREE.DirectionalLight("#fff6e6", 1.62);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.00025;
    this.sun.shadow.normalBias = 0.045;
    this.sun.shadow.intensity = 0.16;
    this.sun.shadow.radius = 10;
    this.scene.add(this.sun, this.sun.target);
    const fill = new THREE.DirectionalLight("#e7f2ff", 0.72);
    fill.position.set(-120, 90, -50);
    this.scene.add(fill);
    this.scene.add(new THREE.HemisphereLight("#eef6ff", "#cbb894", 1.15));
    this.hoverGeo.position.y = 0.05;
    this.hoverGeo.renderOrder = 3;
    this.hoverGeo.visible = false;
    this.scene.add(this.hoverGeo);
  }

  static async mount(canvas: HTMLCanvasElement) {
    const previous = (canvas as HTMLCanvasElement & { __everiaWorld?: EveriaWorld }).__everiaWorld;
    previous?.dispose();
    const world = new EveriaWorld(canvas);
    (canvas as HTMLCanvasElement & { __everiaWorld?: EveriaWorld }).__everiaWorld = world;
    await world.build();
    if (!world.alive || (canvas as HTMLCanvasElement & { __everiaWorld?: EveriaWorld }).__everiaWorld !== world) {
      world.dispose();
      return world;
    }
    world.bind();
    world.resize();
    world.timer.connect(document);
    world.renderer.setAnimationLoop(() => world.frame());
    if (world.generation !== EveriaWorld.generation) {
      world.dispose();
      return world;
    }
    const probe = {
      getYaw: () => world.yaw,
      getSpeed: () => world.speed,
      getX: () => world.px,
      getZ: () => world.pz,
      getMode: () => world.mode,
      getHeading: () => world.heading,
      getDist: () => world.dist,
      getAutoFlight: () => world.autoFlight,
      getAutoWalk: () => world.autoWalk,
      setKeys: (codes: string[]) => {
        world.qa = new Set(codes);
      },
      setMode: (m: TourMode) => world.setMode(m),
      setFlight: (x: number, z: number, dist: number, tilt: number, heading: number) => {
        world.mode = "vuelo";
        world.target.set(x, 0, z);
        world.dist = dist;
        world.tilt = tilt;
        world.heading = heading;
        world.goal = null;
        world.autoFlight = false;
      },
      setStreet: (x: number, z: number, yaw: number) => {
        world.mode = "suelo";
        world.px = x;
        world.pz = z;
        world.yaw = yaw;
        world.pitch = -0.08;
        world.autoWalk = false;
      },
      focus: (id: string) => world.focus(id),
      gravel: () => world.gravel?.count ?? -1,
      curbs: () => world.curbs?.count ?? -1,
      onRoad: (x: number, z: number) => world.onRoad(x, z),
    };
    window.__controlsTest = probe;
    world.probeRef = probe;
    return world;
  }

  dispose() {
    this.alive = false;
    this.renderer.setAnimationLoop(null);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    const canvas = this.canvas as HTMLCanvasElement & { __everiaWorld?: EveriaWorld };
    if (canvas.__everiaWorld === this) delete canvas.__everiaWorld;
    if (this.windBus) {
      void this.windBus.ctx.close();
      this.windBus = null;
    }
    if (window.__controlsTest === this.probeRef) delete window.__controlsTest;
  }

  private pixelRatio() {
    const cap = window.innerWidth < 820 ? 1.35 : 2;
    return Math.min(window.devicePixelRatio || 1, cap);
  }

  setStick(x: number, y: number) {
    this.stick.x = x;
    this.stick.y = y;
    if (Math.hypot(x, y) > 0.12) this.autoWalk = false;
  }

  setLook(x: number, y: number) {
    this.lookStick.x = x;
    this.lookStick.y = y;
  }

  holdOpening() {
    this.goal = null;
    this.autoFlight = false;
  }

  beginFlight() {
    this.mode = "vuelo";
    this.goal = null;
    this.target.set(8, 0, 6);
    this.dist = 460;
    this.tilt = 1.02;
    this.heading = 0.35;
    this.autoFlight = true;
    this.applyFog();
  }

  setMode(mode: TourMode) {
    if (mode === this.mode) return;
    if (mode === "suelo") {
      if (this.dist > 260) {
        this.px = -70;
        this.pz = 36;
        this.yaw = -1.57;
        this.pitch = -0.22;
      } else {
        const spot = this.nearestRoad(this.target.x, this.target.z) ?? this.nearestRoad(0, 0);
        if (spot) {
          this.px = spot.x;
          this.pz = spot.z;
        }
        this.pitch = -0.12;
      }
      this.mode = "suelo";
      this.autoWalk = true;
      this.lodClock = 1;
      this.renderer.setPixelRatio(this.pixelRatio());
      this.resize();
      this.applyFog();
    } else {
      this.target.set(this.px, 0, this.pz);
      this.dist = Math.max(this.dist, 70);
      this.tilt = 0.95;
      this.mode = "vuelo";
      this.autoFlight = true;
      this.lodClock = 1;
      this.renderer.setPixelRatio(this.pixelRatio());
      this.resize();
      this.applyFog();
    }
    this.goal = null;
  }

  private applyFog() {
    const fog = this.scene.fog as THREE.Fog;
    if (this.mode === "suelo") {
      fog.color.set("#b7d4f2");
      fog.near = 260;
      fog.far = 2800;
    } else {
      fog.color.set("#8eb8dc");
      fog.near = 1600;
      fog.far = 12000;
    }
    (this.scene.background as THREE.Color).copy(fog.color);
  }

  setEstado(id: string, estado: Estado) {
    const rec = this.byId.get(id);
    if (!rec || rec.estado === estado) return;
    rec.estado = estado;
    rec.sold = estado === "vendido";
    rec.ring.material = this.ringMat[estado];
    if (estado === "disponible") rec.fill.visible = false;
    else {
      rec.fill.visible = true;
      rec.fill.material = this.fillMat[estado];
    }
  }

  setSold(id: string, vendido: boolean) {
    this.setEstado(id, vendido ? "vendido" : "disponible");
  }

  isSold(id: string) {
    return this.byId.get(id)?.sold ?? false;
  }

  focus(id: string) {
    const rec = this.byId.get(id);
    if (!rec) return;
    this.selected = rec;
    this.hoverGeo.geometry = rec.mesh.geometry;
    this.hoverGeo.visible = true;
    if (this.mode === "vuelo") {
      this.goal = { x: rec.cx, z: rec.cz, dist: 58, tilt: 0.82 };
      this.autoFlight = false;
    } else {
      const spot = this.nearestRoad(rec.cx, rec.cz);
      if (spot) {
        this.px = spot.x;
        this.pz = spot.z;
        this.yaw = Math.atan2(-(rec.cx - spot.x), -(rec.cz - spot.z));
      }
      this.autoWalk = false;
    }
    this.onSelect(id);
  }

  clearSelection() {
    this.selected = null;
    this.hoverGeo.visible = false;
    this.onSelect(null);
  }

  private nearestRoad(x: number, z: number) {
    if (!this.blocked(x, z)) return { x, z };
    for (let r = 2; r < 80; r += 2) {
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (!this.blocked(px, pz)) return { x: px, z: pz };
      }
    }
    return null;
  }

  private blocked(x: number, z: number) {
    const p = planOf(x, z);
    if (lotAt(p.x, p.y)) return true;
    const s = 1.05;
    return (
      !!lotAt(p.x + s / M, p.y) ||
      !!lotAt(p.x - s / M, p.y) ||
      !!lotAt(p.x, p.y + s / M) ||
      !!lotAt(p.x, p.y - s / M)
    );
  }

  private async build() {
    const [grass, dirt, soil, leaf, leafN, dirtN, grassN, mask, card, tuft, canopy, frond, bark, sprig, dirtR] = await Promise.all([
      loadTex("/everia/tex/grass.jpg?v=3", true),
      loadTex("/everia/tex/gravel.jpg?v=3", true),
      loadTex("/everia/tex/soil.jpg?v=3", true),
      loadTex("/everia/tex/hedge.jpg?v=4", true),
      loadTex("/everia/tex/leaf-normal.png?v=8", true, true),
      loadTex("/everia/tex/gravel-normal.jpg?v=3", true, true),
      loadTex("/everia/tex/grass-normal.png?v=3", true, true),
      loadTex("/everia/tex/dirt-mask.png", false, true),
      loadTex("/everia/tex/hedge-card.png?v=4", false),
      loadTex("/everia/tex/tuft.png?v=4", false),
      loadTex("/everia/tex/canopy.png?v=3", false),
      loadTex("/everia/tex/frond.png?v=3", false),
      loadTex("/everia/tex/bark.jpg?v=4", true),
      loadTex("/everia/tex/sprig.png?v=3", false),
      loadTex("/everia/tex/gravel-rough.jpg?v=3", true, true),
    ]);
    bark.repeat.set(1.6, 2.4);
    this.sky();
    this.ground(grass, dirt, dirtN, mask, grassN, dirtR);
    this.lots(grass, soil);
    this.hedges(leaf, leafN, card);
    this.hedgeCards(card);
    this.sprouts(sprig);
    this.drift(sprig);
    this.dressing(tuft);
    this.gravelBed(mask);
    this.trees(canopy, frond, bark);
    this.crops();
    this.landmarks();
    this.horizon();
    this.highway();
    this.understory(tuft);
    this.px = -70;
    this.pz = 36;
    this.yaw = -1.57;
    this.pitch = -0.22;
    this.mode = "vuelo";
    this.target.set(8, 0, 6);
    this.dist = 460;
    this.tilt = 1.02;
    this.heading = 0.35;
    this.renderer.setPixelRatio(this.pixelRatio());
    this.stepLod(1);
    this.stepGravel(true);
    this.wires();
    this.dustField();
  }

  private sky() {
    const geo = new THREE.SphereGeometry(4200, 28, 16);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vDir = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: `
        varying vec3 vDir;
        void main() {
          float h = clamp(normalize(vDir - cameraPosition).y, 0.0, 1.0);
          vec3 zenith = vec3(0.16, 0.42, 0.84);
          vec3 mid = vec3(0.40, 0.66, 0.92);
          vec3 horizon = vec3(0.78, 0.88, 0.96);
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
          col = mix(col, zenith, smoothstep(0.12, 0.72, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const dome = new THREE.Mesh(geo, mat);
    dome.frustumCulled = false;
    dome.renderOrder = -1;
    this.scene.add(dome);
    this.scene.background = new THREE.Color("#3d78c9");
  }

  private ground(
    grass: THREE.Texture,
    dirt: THREE.Texture,
    dirtN: THREE.Texture,
    mask: THREE.Texture,
    grassN: THREE.Texture,
    dirtR: THREE.Texture,
  ) {
    const geo = new THREE.PlaneGeometry(5600, 5600, 80, 80);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, groundY(pos.getX(i), pos.getZ(i)));
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: grass, roughness: 0.96, metalness: 0 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.dirtMap = { value: dirt };
      shader.uniforms.dirtN = { value: dirtN };
      shader.uniforms.dirtR = { value: dirtR };
      shader.uniforms.maskMap = { value: mask };
      shader.uniforms.bMin = { value: new THREE.Vector2(meta.minX, meta.minZ) };
      shader.uniforms.bSpan = { value: new THREE.Vector2(meta.maxX - meta.minX, meta.maxZ - meta.minZ) };
      shader.uniforms.grassN = { value: grassN };
      shader.vertexShader =
        "varying vec3 vWpos;\nuniform sampler2D maskMap;\nuniform vec2 bMin;\nuniform vec2 bSpan;\nfloat everiaRoad(vec2 uv){ if(uv.x<=0.0||uv.x>=1.0||uv.y<=0.0||uv.y>=1.0) return 0.0; return texture2D(maskMap, uv).r; }\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `
          vec3 w0 = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vec2 muv = (w0.xz - bMin) / bSpan;
          float road = everiaRoad(vec2(muv.x, 1.0 - muv.y));
          float lane = w0.x * 1.05 + w0.z * 0.18;
          float rutA = exp(-(lane - 0.62) * (lane - 0.62) * 7.0);
          float rutB = exp(-(lane + 0.7) * (lane + 0.7) * 7.0);
          transformed.y -= road * (0.02 + 0.04 * max(rutA, rutB));
          #include <project_vertex>
          vWpos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          `,
        );
      shader.fragmentShader =
        "uniform sampler2D dirtMap;\nuniform sampler2D dirtN;\nuniform sampler2D dirtR;\nuniform sampler2D grassN;\nuniform sampler2D maskMap;\nuniform vec2 bMin;\nuniform vec2 bSpan;\nvarying vec3 vWpos;\nfloat everiaEdge;\nfloat everiaRoad(vec2 uv){ if(uv.x<=0.0||uv.x>=1.0||uv.y<=0.0||uv.y>=1.0) return 0.0; return texture2D(maskMap, uv).r; }\n" +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
          vec4 grassCol = texture2D(map, vWpos.xz * 0.78);
          vec4 grassFar = texture2D(map, vWpos.xz * 0.2 + 2.0);
          grassCol = mix(grassFar, grassCol, 0.82);
          grassCol.rgb *= vec3(0.98, 1.04, 0.92);
          vec4 dirtNear = texture2D(dirtMap, vWpos.xz * 0.32);
          vec4 dirtFar = texture2D(dirtMap, vWpos.xz * 0.13 + vec2(4.2, 1.7));
          vec4 dirtCol = mix(dirtFar, dirtNear, 0.94);
          vec2 muv = (vWpos.xz - bMin) / bSpan;
          vec2 flip = vec2(muv.x, 1.0 - muv.y);
          vec2 texel = 1.6 / bSpan;
          float road = everiaRoad(flip);
          float roadE = everiaRoad(flip + vec2(texel.x, 0.0));
          float roadN = everiaRoad(flip + vec2(0.0, texel.y));
          float edgeX = abs(roadE - road);
          float edgeZ = abs(roadN - road);
          float ns = edgeZ / (edgeX + edgeZ + 0.0001);
          float across = mix(vWpos.x, vWpos.z, ns);
          float along = mix(vWpos.z, vWpos.x, ns);
          float roadSoft = road * 2.2;
          roadSoft += everiaRoad(flip + vec2(texel.x * 1.15, 0.0));
          roadSoft += everiaRoad(flip - vec2(texel.x * 1.15, 0.0));
          roadSoft += everiaRoad(flip + vec2(0.0, texel.y * 1.15));
          roadSoft += everiaRoad(flip - vec2(0.0, texel.y * 1.15));
          roadSoft += everiaRoad(flip + vec2(texel.x * 1.8, texel.y * 1.8)) * 0.55;
          roadSoft += everiaRoad(flip + vec2(-texel.x * 1.8, texel.y * 1.8)) * 0.55;
          roadSoft += everiaRoad(flip + vec2(texel.x * 1.8, -texel.y * 1.8)) * 0.55;
          roadSoft += everiaRoad(flip + vec2(-texel.x * 1.8, -texel.y * 1.8)) * 0.55;
          roadSoft /= 6.4;
          float rutPhase = across * 0.48 + sin(along * 0.07) * 0.35;
          float d1 = sin(rutPhase) - 0.25;
          float d2 = sin(rutPhase) + 0.45;
          float rut = exp(-d1 * d1 * 10.0) + exp(-d2 * d2 * 10.0);
          rut = clamp(rut, 0.0, 1.0);
          dirtCol.rgb *= vec3(1.12, 1.0, 0.88);
          dirtCol.rgb *= mix(1.0, 0.9, rut * smoothstep(0.4, 0.85, roadSoft));
          float lane = vWpos.x * 1.05 + vWpos.z * 0.18;
          float rutA = exp(-(lane - 0.62) * (lane - 0.62) * 7.0);
          float rutB = exp(-(lane + 0.7) * (lane + 0.7) * 7.0);
          float track = max(rutA, rutB);
          dirtCol.rgb *= mix(vec3(1.0), vec3(0.82, 0.62, 0.48), track * 0.18 * smoothstep(0.35, 0.85, roadSoft));
          everiaEdge = smoothstep(0.18, 0.82, roadSoft);
          vec4 sampledDiffuseColor = mix(grassCol, dirtCol, everiaEdge);
          float dry = smoothstep(0.55, 0.9, fract(sin(dot(floor(vWpos.xz * 0.05), vec2(3.1, 8.7))) * 43758.5));
          sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, sampledDiffuseColor.rgb * vec3(1.05, 0.98, 0.82), dry * (1.0 - everiaEdge) * 0.18);
          diffuseColor *= sampledDiffuseColor;
          `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
          #include <normal_fragment_maps>
          vec3 gn = texture2D(grassN, vWpos.xz * 0.78).xyz * 2.0 - 1.0;
          vec3 dn = texture2D(dirtN, vWpos.xz * 0.32).xyz * 2.0 - 1.0;
          gn.xy *= 0.9;
          dn.xy *= 3.2;
          vec3 tn = mix(gn, dn, everiaEdge);
          vec3 wN = normalize(vec3(tn.x, 1.0, tn.y));
          normal = normalize(mix(normal, normalize(mat3(viewMatrix) * wN), mix(0.42, 0.78, everiaEdge)));
          `,
          )
          .replace(
            "#include <roughnessmap_fragment>",
            `
          #include <roughnessmap_fragment>
          float roadRough = texture2D(dirtR, vWpos.xz * 0.32).r;
          roughnessFactor = mix(roughnessFactor, roadRough, everiaEdge);
          `,
          );
    };
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  private lots(grass: THREE.Texture, soil: THREE.Texture) {
    const mat = new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.soilMap = { value: soil };
      shader.vertexShader =
        "attribute vec3 kind;\nvarying vec3 vKind;\nvarying vec3 vW;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\n vKind = kind; vW = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        );
      shader.fragmentShader =
        "uniform sampler2D soilMap;\nvarying vec3 vKind;\nvarying vec3 vW;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
          vec4 grassCol = texture2D(map, vW.xz * 0.72);
          vec4 soilCol = texture2D(soilMap, vW.xz * 0.45);
          float bare = clamp(vKind.r, 0.0, 1.0);
          float soilPatch = smoothstep(0.32, 0.78, fract(sin(dot(floor(vW.xz * 0.42), vec2(3.1, 8.7))) * 43758.5));
          bare = clamp(bare * 0.72 + soilPatch * 0.28, 0.0, 1.0);
          vec3 pasture = grassCol.rgb;
          vec3 earth = soilCol.rgb;
          vec3 albedo = mix(pasture, earth, bare);
          albedo = mix(albedo, vec3(0.55, 0.29, 0.2), step(0.5, vKind.g) * 0.22);
          float mottl = 0.92 + 0.1 * sin(vW.x * 0.31 + vKind.r * 6.0) * cos(vW.z * 0.27);
          vec4 sampledDiffuseColor = vec4(albedo * mottl, 1.0);
          diffuseColor *= sampledDiffuseColor;
          `,
        );
    };
    const rowMat = new THREE.MeshStandardMaterial({ color: "#2f6b30", roughness: 0.92 });
    const rowDummy = new THREE.Object3D();
    const rowMatrices: THREE.Matrix4[] = [];
    for (const lot of lots) {
      const poly = dedupe(lot.poly.map(([x, y]) => worldOf(x, y)));
      if (poly.length < 3) continue;
      let geo: THREE.BufferGeometry;
      try {
        geo = triangulate(poly);
      } catch {
        continue;
      }
      const h = hashId(lot.id);
      const kind = h % 5;
      const bareBase = kind <= 1 ? 0.84 : kind === 2 ? 0.48 : 0.16;
      const rows = 0;
      const axis = (h >> 3) & 1;
      const pos = geo.attributes.position;
      const col = new Float32Array(pos.count * 3);
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minZ = Math.min(minZ, z);
        maxZ = Math.max(maxZ, z);
        const n = Math.sin(x * 0.41 + bareBase * 8) * Math.cos(z * 0.36) * 0.5 + 0.5;
        col[i * 3] = Math.min(1, Math.max(0, bareBase * 0.85 + n * 0.28));
        col[i * 3 + 1] = 0;
        col[i * 3 + 2] = axis;
      }
      geo.setAttribute("kind", new THREE.BufferAttribute(col, 3));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.userData = { kind: "lot", id: lot.id };
      if (rows && rowMatrices.length < 2200) {
        const w = maxX - minX;
        const d = maxZ - minZ;
        const alongX = w >= d;
        const span = alongX ? d : w;
        const length = (alongX ? w : d) * 0.78;
        const nRows = Math.max(2, Math.min(14, Math.floor(span / 1.5)));
        for (let r = 0; r < nRows; r++) {
          const t = (r + 0.5) / nRows;
          rowDummy.position.set(alongX ? (minX + maxX) / 2 : minX + t * w, 0.12, alongX ? minZ + t * d : (minZ + maxZ) / 2);
          rowDummy.scale.set(alongX ? length : 0.55, 0.06 + (r % 3) * 0.015, alongX ? 0.55 : length);
          rowDummy.updateMatrix();
          rowMatrices.push(rowDummy.matrix.clone());
        }
      }
      let cx = 0;
      let cz = 0;
      for (const p of poly) {
        cx += p.x;
        cz += p.z;
      }
      cx /= poly.length;
      cz /= poly.length;
      const estado = baseEstado(lot);
      const ring = new THREE.Mesh(edgeRibbon(poly, 0.22), this.ringMat[estado]);
      ring.position.y = 0.22;
      ring.renderOrder = 4;
      const fill = new THREE.Mesh(geo, estado === "separado" ? this.fillMat.separado : this.fillMat.vendido);
      fill.position.y = 0.08;
      fill.visible = estado !== "disponible";
      fill.renderOrder = 3;
      const rec: Rec = { lot, mesh, sold: estado === "vendido", estado, cx, cz, poly, ring, fill };
      this.byId.set(lot.id, rec);
      this.lotMeshes.push(mesh);
      this.polys.push({ id: lot.id, pts: poly, sold: () => rec.sold, estado: () => rec.estado });
      this.scene.add(mesh);
      this.scene.add(ring);
      this.scene.add(fill);
    }
    if (rowMatrices.length) {
      const rowsMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), rowMat, rowMatrices.length);
      rowMatrices.forEach((m, i) => rowsMesh.setMatrixAt(i, m));
      rowsMesh.castShadow = true;
      rowsMesh.receiveShadow = true;
      rowsMesh.userData = { kind: "block" };
      this.scene.add(rowsMesh);
    }
  }



  private hedges(leaf: THREE.Texture, leafN: THREE.Texture, _card: THREE.Texture) {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const seen = new Set<string>();
    const seenCorner = new Set<string>();
    const q = (n: number) => Math.round(n * 4) / 4;
    const profile: [number, number][] = [
      [-0.46, 0.0],
      [-0.72, 0.02],
      [-0.86, 0.16],
      [-0.9, 0.5],
      [-0.9, 1.62],
      [-0.78, 1.9],
      [-0.4, 2.02],
      [-0.12, 2.06],
      [0, 2.08],
      [0.12, 2.06],
      [0.4, 2.02],
      [0.78, 1.9],
      [0.9, 1.62],
      [0.9, 0.5],
      [0.86, 0.16],
      [0.72, 0.02],
      [0.46, 0.0],
    ];

    const addEdge = (ax: number, az: number, bx: number, bz: number) => {
      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 0.45 || len > 80) return;
      const keyA = `${q(ax)},${q(az)}`;
      const keyB = `${q(bx)},${q(bz)}`;
      const key = keyA < keyB ? `${keyA}|${keyB}` : `${keyB}|${keyA}`;
      if (seen.has(key)) return;
      seen.add(key);
      const tx = dx / len;
      const tz = dz / len;
      const sx = -tz;
      const sz = tx;
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const roadPos = !lotAt(planOf(mx + sx * 0.85, mz + sz * 0.85).x, planOf(mx + sx * 0.85, mz + sz * 0.85).y);
      const roadNeg = !lotAt(planOf(mx - sx * 0.85, mz - sz * 0.85).x, planOf(mx - sx * 0.85, mz - sz * 0.85).y);
      const ext = 0.06;
      const start = -ext;
      const end = len + ext;
      const steps = Math.max(1, Math.round((end - start) / 1.05));
      const base = positions.length / 3;
      for (let s = 0; s <= steps; s++) {
        const d = start + ((end - start) * s) / steps;
        const wob = Math.sin(d * 1.4 + ax * 0.05) * 0.012;
        const hs = 0.94 + Math.sin((ax + tx * d) * 0.09 + (az + tz * d) * 0.06) * 0.055;
        for (let p = 0; p < profile.length; p++) {
          const side = profile[p][0] + wob;
          const py = profile[p][1] * hs;
          const prev = profile[Math.max(0, p - 1)];
          const next = profile[Math.min(profile.length - 1, p + 1)];
          const tSide = next[0] - prev[0];
          const tUp = next[1] - prev[1];
          const tLen = Math.hypot(tSide, tUp) || 1;
          const nSide = -tUp / tLen;
          const nUp = tSide / tLen;
          positions.push(ax + tx * d + sx * side, py, az + tz * d + sz * side);
          normals.push(sx * nSide, nUp, sz * nSide);
          const street = Math.abs(side) < 0.16 ? roadPos || roadNeg : side > 0 ? roadPos : roadNeg;
          const rep = street ? 5.6 : 3.2;
          uvs.push(d * rep, py * rep);
          const shade = 0.94 + 0.08 * Math.min(1, py / 1.6);
          const tint = 0.97 + 0.05 * Math.sin(d * 0.7 + ax * 0.02);
          colors.push(shade * tint, shade * tint, shade * tint);
        }
      }
      const cols = profile.length;
      for (let s = 0; s < steps; s++) {
        for (let p = 0; p < cols - 1; p++) {
          const i0 = base + s * cols + p;
          indices.push(i0, i0 + 1, i0 + cols, i0 + 1, i0 + cols + 1, i0 + cols);
        }
      }
    };

    const addCorner = (prev: { x: number; z: number }, v: { x: number; z: number }, next: { x: number; z: number }) => {
      const t1x = v.x - prev.x;
      const t1z = v.z - prev.z;
      const t2x = next.x - v.x;
      const t2z = next.z - v.z;
      const l1 = Math.hypot(t1x, t1z);
      const l2 = Math.hypot(t2x, t2z);
      if (l1 < 0.45 || l2 < 0.45 || l1 > 80 || l2 > 80) return;
      const ck = `${q(v.x)},${q(v.z)}`;
      if (seenCorner.has(ck)) return;
      seenCorner.add(ck);
      const ax = t1x / l1;
      const az = t1z / l1;
      const bx = t2x / l2;
      const bz = t2z / l2;
      const ang = Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
      if (Math.abs(ang) < 0.22 || Math.abs(Math.abs(ang) - Math.PI) < 0.12) return;
      const slices = Math.max(3, Math.ceil(Math.abs(ang) / 0.32));
      const hs = 0.94 + Math.sin(v.x * 0.09 + v.z * 0.06) * 0.055;
      const base = positions.length / 3;
      for (let s = 0; s <= slices; s++) {
        const a = (ang * s) / slices;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const tx = ax * cos - az * sin;
        const tz = ax * sin + az * cos;
        const sx = -tz;
        const sz = tx;
        for (let p = 0; p < profile.length; p++) {
          const side = profile[p][0];
          const py = profile[p][1] * hs;
          const prevP = profile[Math.max(0, p - 1)];
          const nextP = profile[Math.min(profile.length - 1, p + 1)];
          const tSide = nextP[0] - prevP[0];
          const tUp = nextP[1] - prevP[1];
          const tLen = Math.hypot(tSide, tUp) || 1;
          positions.push(v.x + sx * side, py, v.z + sz * side);
          normals.push(sx * (-tUp / tLen), tSide / tLen, sz * (-tUp / tLen));
          uvs.push((s / slices) * 1.4, py * 2.1);
          colors.push(0.96, 0.98, 0.94);
        }
      }
      const cols = profile.length;
      for (let s = 0; s < slices; s++) {
        for (let p = 0; p < cols - 1; p++) {
          const i0 = base + s * cols + p;
          indices.push(i0, i0 + 1, i0 + cols, i0 + 1, i0 + cols + 1, i0 + cols);
        }
      }
    };

    for (const rec of this.byId.values()) {
      const poly = rec.poly;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        addEdge(a.x, a.z, b.x, b.z);
        const prev = poly[(i + poly.length - 1) % poly.length];
        addCorner(prev, a, b);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.normalizeNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: leaf,
      normalMap: leafN,
      normalScale: new THREE.Vector2(0.9, 0.9),
      color: "#ffffff",
      roughness: 0.7,
      metalness: 0,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.wind;
      shader.vertexShader = "uniform float uTime;\nvarying vec3 vWpos_hedge;\n" + shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        float elev = smoothstep(0.15, 2.05, transformed.y);
        elev *= elev;
        float gust = sin(uTime * 0.78 + transformed.x * 0.33 + transformed.z * 0.17);
        float gust2 = sin(uTime * 0.36 + transformed.z * 0.11 + 1.4);
        transformed.x += (gust * 0.72 + gust2 * 0.28) * elev * 0.18;
        transformed.z += gust * elev * 0.11;
        transformed.y += gust2 * elev * 0.025;
        #include <project_vertex>
        vWpos_hedge = (modelMatrix * vec4(transformed, 1.0)).xyz;
        `,
      );
      shader.fragmentShader = "varying vec3 vWpos_hedge;\n" + shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
        #include <color_fragment>
        float speckle = fract(sin(dot(floor(vWpos_hedge.xz * 46.0 + vWpos_hedge.y * 20.0), vec2(19.1, 73.4))) * 43758.5);
        float pore = fract(sin(dot(floor(vWpos_hedge.xz * 92.0 + vWpos_hedge.y * 48.0), vec2(12.9, 47.3))) * 43758.5);
        float baseAo = smoothstep(0.0, 0.55, vWpos_hedge.y);
        float leafVar = 0.97 + 0.1 * fract(sin(dot(floor(vWpos_hedge.xz * 2.2 + 2.0), vec2(4.1, 9.3))) * 43758.5);
        float crown = smoothstep(0.9, 1.9, vWpos_hedge.y);
        float fleck = smoothstep(0.55, 0.9, speckle);
        diffuseColor.rgb *= leafVar * mix(0.97, 1.05, baseAo) * mix(0.94, 1.08, pore);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 1.12, 0.95), fleck * 0.4 + crown * 0.22);
        `,
      ).replace(
        "#include <roughnessmap_fragment>",
        `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor * mix(0.78, 1.08, speckle), 0.55, 0.9);
        `,
      );
    };
    const hedge = new THREE.Mesh(geo, mat);
    hedge.castShadow = true;
    hedge.receiveShadow = false;
    hedge.userData = { kind: "block" };
    this.hedge = hedge;
    this.scene.add(hedge);
  }

  private hedgeCards(card: THREE.Texture) {
    const geo = new THREE.PlaneGeometry(1.35, 1.72);
    const mat = new THREE.MeshStandardMaterial({
      map: card,
      color: "#ffffff",
      alphaTest: 0.28,
      roughness: 0.68,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => this.sway(shader, 0.18, 0.72, 0.42);
    const mesh = new THREE.InstancedMesh(geo, mat, 18000);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const tint = new THREE.Color();
    const seen = new Set<string>();
    const qq = (n: number) => Math.round(n * 4) / 4;
    let n = 0;
    const place = (x: number, y: number, z: number, yaw: number, sc: number, hue: number) => {
      if (n >= 18000) return;
      pos.set(x, y, z);
      quat.setFromAxisAngle(up, yaw);
      scl.set(sc * 1.1, sc * (1.02 + (n % 5) * 0.035), 1);
      m4.compose(pos, quat, scl);
      mesh.setMatrixAt(n, m4);
      tint.setHSL(0.28 + hue, 0.38, 0.86 + (n % 4) * 0.02);
      mesh.setColorAt(n, tint);
      n++;
    };
    for (const rec of this.byId.values()) {
      const poly = rec.poly;
      for (let i = 0; i < poly.length && n < 14000; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.8 || len > 80) continue;
        const ka = `${qq(a.x)},${qq(a.z)}`;
        const kb = `${qq(b.x)},${qq(b.z)}`;
        const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const tx = dx / len;
        const tz = dz / len;
        const sx = -tz;
        const sz = tx;
        const mx = (a.x + b.x) * 0.5;
        const mz = (a.z + b.z) * 0.5;
        for (const side of [-1, 1]) {
          const ox = mx + sx * side * 0.9;
          const oz = mz + sz * side * 0.9;
          if (lotAt(planOf(ox, oz).x, planOf(ox, oz).y)) continue;
          const yaw = Math.atan2(sx * side, sz * side);
          const steps = Math.max(1, Math.floor(len / 0.42));
          for (let k = 0; k < steps && n < 18000; k++) {
            const along = ((k + 0.5) / steps - 0.5) * len;
            const x = mx + tx * along + sx * side * 1.02;
            const z = mz + tz * along + sz * side * 1.02;
            const sc = 1.05 + (k % 3) * 0.06;
            place(x, 0.55, z, yaw, sc * 0.9, (k % 4) * 0.008);
            place(x, 1.15, z, yaw + ((k % 5) - 2) * 0.1, sc, (k % 4) * 0.01);
            place(x, 1.7, z, yaw + 0.15, sc * 0.82, (k % 3) * 0.01);
            if (k % 2 === 0) place(x, 1.15, z, yaw + 1.2, sc * 0.75, 0.015);
          }
        }
      }
    }
    for (const rec of this.byId.values()) {
      const poly = rec.poly;
      for (let i = 0; i < poly.length && n < 18000; i++) {
        const prev = poly[(i + poly.length - 1) % poly.length];
        const v = poly[i];
        const next = poly[(i + 1) % poly.length];
        const ck = `${qq(v.x)},${qq(v.z)}`;
        if (seen.has(ck)) continue;
        seen.add(ck);
        const ax = v.x - prev.x;
        const az = v.z - prev.z;
        const bx = next.x - v.x;
        const bz = next.z - v.z;
        const l1 = Math.hypot(ax, az);
        const l2 = Math.hypot(bx, bz);
        if (l1 < 0.45 || l2 < 0.45) continue;
        const ang = Math.atan2((ax / l1) * (bz / l2) - (az / l1) * (bx / l2), (ax / l1) * (bx / l2) + (az / l1) * (bz / l2));
        if (Math.abs(ang) < 0.22) continue;
        const sx = -(az / l1);
        const sz = ax / l1;
        for (const side of [-1, 1]) {
          const ox = v.x + sx * side * 0.9;
          const oz = v.z + sz * side * 0.9;
          if (lotAt(planOf(ox, oz).x, planOf(ox, oz).y)) continue;
          const yaw = Math.atan2(sx * side, sz * side);
          for (let s = 0; s <= 3 && n < 18000; s++) {
            const a = yaw + (ang * s) / 3;
            const ox2 = v.x + Math.sin(a) * 1.0;
            const oz2 = v.z + Math.cos(a) * 1.0;
            place(ox2, 0.7 + (s % 2) * 0.45, oz2, a, 1.05, 0.01);
            place(ox2, 1.45, oz2, a + 0.2, 0.9, 0.012);
          }
        }
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.scene.add(mesh);
  }

  private sway(
    shader: { uniforms: Record<string, { value: unknown }>; vertexShader: string },
    amp: number,
    speed: number,
    floor = 0,
  ) {
    shader.uniforms.uTime = this.wind;
    shader.vertexShader =
      "uniform float uTime;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        vec3 swayP = transformed;
        float swayH = transformed.y;
        #ifdef USE_INSTANCING
          swayP = instanceMatrix[3].xyz;
          swayH += instanceMatrix[3].y;
        #endif
        float bend = max(smoothstep(0.05, 2.35, swayH), ${floor.toFixed(2)});
        float gust = sin(uTime * ${speed.toFixed(2)} + swayP.x * 0.41 + swayP.z * 0.27);
        float gust2 = sin(uTime * ${(speed * 1.7).toFixed(2)} + swayP.z * 0.17 + 1.8);
        transformed.x += (gust * 0.75 + gust2 * 0.25) * bend * ${amp.toFixed(3)};
        transformed.z += (gust * 0.55 + gust2 * 0.2) * bend * ${(amp * 0.72).toFixed(3)};
        #include <project_vertex>
        `,
      );
  }

  private liftCanopy(shader: { fragmentShader: string }) {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
        #include <map_fragment>
        diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.02)), vec3(0.42));
        diffuseColor.rgb *= vec3(0.55, 0.92, 0.32);
      `,
    );
  }

  private sprouts(map: THREE.Texture) {
    const geo = new THREE.PlaneGeometry(0.028, 0.046);
    geo.translate(0, 0.02, 0);
    const max = 20000;
    const mat = new THREE.MeshStandardMaterial({
      map,
      alphaTest: 0.28,
      roughness: 0.62,
      side: THREE.DoubleSide,
      color: "#ffffff",
    });
    mat.onBeforeCompile = (shader) => this.sway(shader, 0.14, 1.45, 0.62);
    const mesh = new THREE.InstancedMesh(geo, mat, max);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const roll = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const outward = new THREE.Vector3();
    const zAxis = new THREE.Vector3(0, 0, 1);
    const seen = new Set<string>();
    const qq = (n: number) => Math.round(n * 4) / 4;
    const segs: { ax: number; az: number; len: number; tx: number; tz: number; sx: number; sz: number; sign: number }[] = [];
    let total = 0;
    for (const rec of this.byId.values()) {
      const poly = rec.poly;
      for (let i = 0; i < poly.length; i++) {
        const p0 = poly[i];
        const p1 = poly[(i + 1) % poly.length];
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.7 || len > 80) continue;
        const ka = `${qq(p0.x)},${qq(p0.z)}`;
        const kb = `${qq(p1.x)},${qq(p1.z)}`;
        const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const tx = dx / len;
        const tz = dz / len;
        const sx = -tz;
        const sz = tx;
        const mx = (p0.x + p1.x) * 0.5;
        const mz = (p0.z + p1.z) * 0.5;
        const plus = !lotAt(planOf(mx + sx * 0.85, mz + sz * 0.85).x, planOf(mx + sx * 0.85, mz + sz * 0.85).y);
        const minus = !lotAt(planOf(mx - sx * 0.85, mz - sz * 0.85).x, planOf(mx - sx * 0.85, mz - sz * 0.85).y);
        let sign = 0;
        if (plus && !minus) sign = 1;
        else if (minus && !plus) sign = -1;
        else if (plus && minus) sign = 2;
        else continue;
        segs.push({ ax: p0.x, az: p0.z, len, tx, tz, sx, sz, sign });
        total += len;
      }
    }
    const bands = [0.38, 0.92, 1.46, 1.98];
    const spacing = Math.max(0.07, (total * bands.length) / max);
    let n = 0;
    for (const seg of segs) {
      const steps = Math.max(1, Math.round(seg.len / spacing));
      for (let s = 0; s < steps && n < max; s++) {
        const d = ((s + 0.35) * seg.len) / steps;
        const side = seg.sign === 2 ? (s % 2 === 0 ? 1 : -1) : seg.sign;
        for (let b = 0; b < bands.length && n < max; b++) {
          if (b === 0 && (s + seg.sign) % 3 === 0) continue;
          const crown = b === bands.length - 1;
          const y = bands[b] + ((s * 3 + b) % 5) * 0.015;
          const out = crown ? 0.16 + (s % 4) * 0.04 : 0.5 + (s % 5) * 0.018;
          pos.set(seg.ax + seg.tx * d + seg.sx * side * out, y, seg.az + seg.tz * d + seg.sz * side * out);
          outward.set(seg.sx * side, crown ? 1.1 : 0.28, seg.sz * side).normalize();
          q.setFromUnitVectors(zAxis, outward);
          roll.setFromAxisAngle(outward, ((s * 13 + b * 5) % 17) * 0.18);
          q.multiply(roll);
          const sc = 0.42 + ((s + b) % 6) * 0.05;
          scl.set(sc, sc * (0.86 + (b % 3) * 0.08), sc);
          m4.compose(pos, q, scl);
          mesh.setMatrixAt(n, m4);
          mesh.setColorAt(n, new THREE.Color().setHSL(0.3 + (s % 4) * 0.01, 0.42, 0.8 + (b % 3) * 0.04));
          if (crown && this.leafBeds.length < 420 && (s + b) % 3 === 0) this.leafBeds.push({ x: pos.x, z: pos.z });
          n++;
        }
      }
    }
    mesh.count = n;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.userData = { kind: "dress" };
    this.scene.add(mesh);
  }

  private drift(map: THREE.Texture) {
    const beds = this.leafBeds;
    if (beds.length < 8) return;
    const geo = new THREE.PlaneGeometry(0.09, 0.055);
    const mat = new THREE.MeshStandardMaterial({
      map,
      alphaTest: 0.3,
      roughness: 0.55,
      side: THREE.DoubleSide,
      color: "#ffffff",
    });
    const count = this.driftLife.length;
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.userData = { kind: "dress" };
    for (let i = 0; i < count; i++) this.seedLeaf(i, Math.random() * 4);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.driftMesh = mesh;
    this.scene.add(mesh);
  }

  private seedLeaf(i: number, age: number) {
    const bed = this.leafBeds[(Math.random() * this.leafBeds.length) | 0];
    const o = i * 3;
    const vx = 0.6 + Math.random() * 1.1;
    const vz = (Math.random() - 0.45) * 0.9;
    this.driftP[o] = bed.x + vx * age;
    this.driftP[o + 1] = 1.85 + Math.random() * 0.9;
    this.driftP[o + 2] = bed.z + vz * age;
    this.driftV[o] = vx;
    this.driftV[o + 1] = 0.55 + Math.random() * 0.9;
    this.driftV[o + 2] = vz;
    this.driftLife[i] = 3.2 + Math.random() * 4.2;
    this.driftSpin[i] = Math.random() * Math.PI * 2;
    this.driftSeed[i] = Math.random() * 20;
  }

  private stepDrift(dt: number) {
    const mesh = this.driftMesh;
    if (!mesh || this.leafBeds.length < 8) return;
    const t = this.wind.value;
    const gust = 0.72 + 0.5 * Math.sin(t * 0.33) + 0.18 * Math.sin(t * 0.91);
    const n = this.driftLife.length;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      this.driftLife[i] -= dt;
      const seed = this.driftSeed[i];
      this.driftV[o] += (1.7 * gust - this.driftV[o]) * dt * 0.9;
      this.driftV[o + 1] += (Math.sin(t * 5.4 + seed) * 2.1 - 0.28) * dt;
      this.driftV[o + 2] += (Math.sin(t * 2.4 + seed * 1.7) * 0.9 - this.driftV[o + 2] * 0.35) * dt;
      this.driftP[o] += this.driftV[o] * dt;
      this.driftP[o + 1] += this.driftV[o + 1] * dt;
      this.driftP[o + 2] += this.driftV[o + 2] * dt;
      this.driftSpin[i] += dt * (3.2 + (seed % 3));
      if (this.driftLife[i] <= 0 || this.driftP[o + 1] < 0.06) {
        this.seedLeaf(i, 0);
        continue;
      }
      const fade = this.driftLife[i] < 0.7 ? this.driftLife[i] / 0.7 : 1;
      this.driftE.set(Math.sin(t * 7.5 + seed) * 0.9, Math.atan2(this.driftV[o], this.driftV[o + 2] || 0.001), this.driftSpin[i]);
      this.driftQ.setFromEuler(this.driftE);
      const sc = (0.75 + (seed % 1) * 0.35) * fade;
      this.driftS.set(sc, sc * 0.72, 1);
      this.driftPos.set(this.driftP[o], this.driftP[o + 1], this.driftP[o + 2]);
      this.driftM.compose(this.driftPos, this.driftQ, this.driftS);
      mesh.setMatrixAt(i, this.driftM);
      this.driftTint.setHSL(0.28 + (i % 5) * 0.01, 0.5, 0.42 + (i % 3) * 0.08);
      mesh.setColorAt(i, this.driftTint);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  private armWind() {
    const start = () => {
      if (this.windBus || !this.alive) return;
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const seconds = 3;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let brown = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        brown = brown * 0.985 + white * 0.035;
        data[i] = brown * 2.4;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const tone = ctx.createBiquadFilter();
      tone.type = "bandpass";
      tone.frequency.value = 480;
      tone.Q.value = 0.55;
      const air = ctx.createBiquadFilter();
      air.type = "highpass";
      air.frequency.value = 180;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(air);
      air.connect(tone);
      tone.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      void ctx.resume();
      const stepSeconds = 0.12;
      const step = ctx.createBuffer(1, Math.floor(ctx.sampleRate * stepSeconds), ctx.sampleRate);
      const grit = step.getChannelData(0);
      for (let i = 0; i < grit.length; i++) {
        const env = Math.exp(-i / (ctx.sampleRate * 0.03));
        grit[i] = (Math.random() * 2 - 1) * env;
      }
      this.windBus = { ctx, gain, tone, step };
      gain.gain.linearRampToValueAtTime(0.028, ctx.currentTime + 0.8);
    };
    this.canvas.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);
  }

  private stepWind() {
    const bus = this.windBus;
    if (!bus) return;
    const t = this.wind.value;
    const gust = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 0.29)) * (0.65 + 0.35 * Math.sin(t * 0.11 + 1.3));
    const now = bus.ctx.currentTime;
    bus.gain.gain.setTargetAtTime(0.016 + gust * 0.028, now, 0.35);
    bus.tone.frequency.setTargetAtTime(260 + gust * 520, now, 0.4);
  }

  private stepFoot(dt: number) {
    const bus = this.windBus;
    if (!bus) return;
    if (this.mode !== "suelo" || this.speed < 0.45) {
      this.stepClock = 0;
      return;
    }
    this.stepClock -= dt;
    if (this.stepClock > 0) return;
    this.stepClock = THREE.MathUtils.clamp(3.5 / this.speed, 0.28, 0.52);
    const ctx = bus.ctx;
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = bus.step;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 340 + Math.random() * 240;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.12);
  }

  private dustField() {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const g = c.getContext("2d");
    if (!g) return;
    const grd = g.createRadialGradient(32, 32, 1, 32, 32, 30);
    grd.addColorStop(0, "rgba(255,236,206,0.95)");
    grd.addColorStop(0.42, "rgba(196,156,102,0.35)");
    grd.addColorStop(1, "rgba(196,156,102,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      color: "#e4d0ae",
      opacity: 0.72,
    });
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, this.dustLife.length);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    mesh.count = this.dustLife.length;
    this.dustMesh = mesh;
    this.scene.add(mesh);
  }

  private puff(i: number) {
    const o = i * 3;
    const side = (Math.random() - 0.5) * 0.85;
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    const bx = Math.sin(this.yaw);
    const bz = Math.cos(this.yaw);
    this.dustAt[o] = this.px + bx * 0.28 + rx * side;
    this.dustAt[o + 1] = groundY(this.px, this.pz) + 0.08 + Math.random() * 0.12;
    this.dustAt[o + 2] = this.pz + bz * 0.28 + rz * side;
    const kick = 0.35 + Math.random() * 0.7;
    this.dustVel[o] = bx * kick + (Math.random() - 0.5) * 0.25;
    this.dustVel[o + 1] = 0.22 + Math.random() * 0.5;
    this.dustVel[o + 2] = bz * kick + (Math.random() - 0.5) * 0.25;
    this.dustLife[i] = 0.4 + Math.random() * 0.5;
  }

  private stepDust(dt: number) {
    const mesh = this.dustMesh;
    if (!mesh) return;
    const walking = this.mode === "suelo" && this.speed > 0.4;
    this.dustQ.copy(this.camera.quaternion);
    let spawned = 0;
    const budget = walking ? 3 : 0;
    let alive = 0;
    for (let i = 0; i < this.dustLife.length; i++) {
      if (this.dustLife[i] <= 0) {
        if (spawned < budget) {
          this.puff(i);
          spawned++;
        } else {
          this.dustS.set(0, 0, 0);
          this.dustV.set(0, -4, 0);
          this.dustM.compose(this.dustV, this.dustQ, this.dustS);
          mesh.setMatrixAt(i, this.dustM);
          continue;
        }
      }
      const o = i * 3;
      this.dustLife[i] -= dt;
      this.dustVel[o + 1] -= dt * 0.28;
      this.dustAt[o] += this.dustVel[o] * dt;
      this.dustAt[o + 1] += this.dustVel[o + 1] * dt;
      this.dustAt[o + 2] += this.dustVel[o + 2] * dt;
      const k = Math.max(0, this.dustLife[i] / 0.55);
      const s = (0.22 + (i % 5) * 0.05) * k;
      this.dustS.set(s, s, s);
      this.dustV.set(this.dustAt[o], this.dustAt[o + 1], this.dustAt[o + 2]);
      this.dustM.compose(this.dustV, this.dustQ, this.dustS);
      mesh.setMatrixAt(i, this.dustM);
      alive++;
    }
    mesh.visible = this.mode === "suelo" && alive > 0;
    mesh.instanceMatrix.needsUpdate = true;
  }

  private dressing(tuft: THREE.Texture) {
    const a = new THREE.PlaneGeometry(0.48, 0.82);
    a.translate(0, 0.41, 0);
    const b = a.clone();
    b.rotateY(Math.PI / 3);
    const c = a.clone();
    c.rotateY(-Math.PI / 3);
    const grassGeo = mergeGeometries([a, b, c]);
    if (!grassGeo) return;
    const grassN = 1600;
    const stoneN = 780;
    const grassMat = new THREE.MeshStandardMaterial({
      map: tuft,
      alphaTest: 0.35,
      roughness: 0.88,
      side: THREE.DoubleSide,
      color: "#ffffff",
    });
    grassMat.onBeforeCompile = (shader) => this.sway(shader, 0.1, 1.35, 0.7);
    const grass = new THREE.InstancedMesh(grassGeo, grassMat, grassN);
    const rockGeo = new THREE.DodecahedronGeometry(0.5, 0);
    rockGeo.scale(1.2, 0.48, 0.92);
    const stones = new THREE.InstancedMesh(
      rockGeo,
      new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, metalness: 0.02 }),
      stoneN,
    );
    grass.receiveShadow = true;
    stones.receiveShadow = true;
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const seen = new Set<string>();
    const qq = (n: number) => Math.round(n * 4) / 4;
    let gi = 0;
    let si = 0;
    for (const rec of this.byId.values()) {
      const poly = rec.poly;
      for (let i = 0; i < poly.length; i++) {
        const p0 = poly[i];
        const p1 = poly[(i + 1) % poly.length];
        const dx = p1.x - p0.x;
        const dz = p1.z - p0.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.8 || len > 80) continue;
        const ka = `${qq(p0.x)},${qq(p0.z)}`;
        const kb = `${qq(p1.x)},${qq(p1.z)}`;
        const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const tx = dx / len;
        const tz = dz / len;
        const sx = -tz;
        const sz = tx;
        const mx = (p0.x + p1.x) / 2;
        const mz = (p0.z + p1.z) / 2;
        for (const side of [-1, 1]) {
          const ox = mx + sx * side * 0.62;
          const oz = mz + sz * side * 0.62;
          const plan = planOf(ox, oz);
          const inside = !!lotAt(plan.x, plan.y);
          const gate = (i * 3 + (side < 0 ? 1 : 0) + Math.round(mx * 2)) % 5;
          if (inside && gate !== 0) continue;
          if (gi < grassN) {
            const along = ((i * 13 + side * 5) % 9) * 0.11 - 0.44;
            const gx = ox + tx * along;
            const gz = oz + tz * along;
            const sc = (inside ? 0.62 : 0.85 + (i % 3) * 0.16) * (0.85 + (gate % 3) * 0.08);
            pos.set(gx, groundY(gx, gz), gz);
            q.setFromAxisAngle(up, i * 0.7 + side);
            scl.set(sc, sc * (0.72 + (i % 4) * 0.1), sc);
            m4.compose(pos, q, scl);
            grass.setMatrixAt(gi, m4);
            const dry = (i + side) % 7 === 0;
            grass.setColorAt(
              gi,
              dry
                ? new THREE.Color().setHSL(0.14, 0.45, 0.62)
                : new THREE.Color().setHSL(0.26, 0.42, 0.62 + (i % 3) * 0.06),
            );
            gi++;
          }
          if (!inside && si < stoneN) {
            const dist = 1.05 + (i % 5) * 0.42;
            const along = ((i * 5) % 11) * 0.18 - 0.9;
            const rx = mx + sx * side * dist + tx * along;
            const rz = mz + sz * side * dist + tz * along * 0.4;
            const rp = planOf(rx, rz);
            if (lotAt(rp.x, rp.y)) continue;
            if (Math.abs(rx) > 330 || Math.abs(rz) > 200) continue;
            const rs = 0.045 + (i % 7) * 0.022;
            pos.set(rx, groundY(rx, rz) + rs * 0.22, rz);
            q.setFromEuler(new THREE.Euler(i * 0.4, i * 0.9, side * 0.3));
            scl.set(rs * (1.1 + (i % 3) * 0.35), rs * 0.62, rs * (0.85 + (i % 4) * 0.2));
            m4.compose(pos, q, scl);
            stones.setMatrixAt(si, m4);
            const gray = i % 5 === 0;
            stones.setColorAt(
              si,
              gray
                ? new THREE.Color().setHSL(0.08, 0.08, 0.42 + (i % 3) * 0.06)
                : new THREE.Color().setHSL(0.07, 0.48, 0.32 + (i % 4) * 0.05),
            );
            si++;
          }
        }
      }
    }
    grass.count = gi;
    stones.count = si;
    if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
    if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
    grass.userData = { kind: "dress" };
    stones.userData = { kind: "dress" };
    this.scene.add(grass, stones);
  }

  private gravelBed(mask: THREE.Texture) {
    const canvas = document.createElement("canvas");
    const n = 512;
    canvas.width = n;
    canvas.height = n;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const image = mask.image as CanvasImageSource | undefined;
    if (!ctx || !image) return;
    ctx.drawImage(image, 0, 0, n, n);
    const pixels = ctx.getImageData(0, 0, n, n).data;
    const grid = new Uint8Array(n * n);
    for (let i = 0; i < grid.length; i++) grid[i] = pixels[i * 4] > 140 ? 1 : 0;
    this.roadGrid = grid;
    const curb = new THREE.BoxGeometry(0.46, 0.12, 0.16);
    const curbs = new THREE.InstancedMesh(
      curb,
      new THREE.MeshStandardMaterial({ color: "#e7e2d8", roughness: 0.92 }),
      900,
    );
    curbs.count = 0;
    curbs.receiveShadow = true;
    curbs.castShadow = true;
    curbs.frustumCulled = false;
    this.gravel = null;
    this.curbs = curbs;
    this.scene.add(curbs);
  }

  private onRoad(x: number, z: number) {
    const grid = this.roadGrid;
    if (!grid) return false;
    const u = (x - meta.minX) / (meta.maxX - meta.minX);
    const v = (z - meta.minZ) / (meta.maxZ - meta.minZ);
    if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return false;
    const px = Math.min(511, (u * 512) | 0);
    const py = Math.min(511, (v * 512) | 0);
    return grid[py * 512 + px] === 1;
  }

  private blocksStreet(x: number, z: number) {
    if (this.onRoad(x, z)) return true;
    return (
      this.onRoad(x + 2.4, z) ||
      this.onRoad(x - 2.4, z) ||
      this.onRoad(x, z + 2.4) ||
      this.onRoad(x, z - 2.4)
    );
  }

  private stepGravel(force: boolean) {
    const curbs = this.curbs;
    if (!curbs || !this.roadGrid || this.mode !== "suelo") return;
    const dx = this.px - this.gravelAx;
    const dz = this.pz - this.gravelAz;
    if (!force && dx * dx + dz * dz < 3 * 3) return;
    this.gravelAx = this.px;
    this.gravelAz = this.pz;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    let c = 0;
    for (let a = -4; a <= 48 && c < 900; a += 0.48) {
      for (const side of [-1, 1]) {
        if (c >= 900) break;
        let b = side * 1.2;
        let x = this.px + fx * a + rx * b;
        let z = this.pz + fz * a + rz * b;
        let guard = 0;
        while (this.onRoad(x, z) && guard < 16) {
          b += side * 0.35;
          x = this.px + fx * a + rx * b;
          z = this.pz + fz * a + rz * b;
          guard++;
        }
        if (guard === 0 || this.onRoad(x, z)) continue;
        const px = this.px + fx * a + rx * (b - side * 0.18);
        const pz = this.pz + fz * a + rz * (b - side * 0.18);
        if (this.onRoad(px, pz)) continue;
        this.gravelP.set(px, groundY(px, pz) + 0.05, pz);
        this.gravelE.set(0, Math.atan2(rx, rz), 0);
        this.gravelQ.setFromEuler(this.gravelE);
        this.gravelS.set(1, 1, 1);
        this.gravelM.compose(this.gravelP, this.gravelQ, this.gravelS);
        curbs.setMatrixAt(c, this.gravelM);
        c++;
      }
    }
    curbs.count = c;
    curbs.instanceMatrix.needsUpdate = true;
  }

  private trees(canopy: THREE.Texture, frondMap: THREE.Texture, bark: THREE.Texture) {
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.38, 4.6, 7);
    trunkGeo.translate(0, 2.3, 0);
    const flareGeo = new THREE.CylinderGeometry(0.46, 0.62, 0.42, 6);
    flareGeo.translate(0, 0.2, 0);
    const planes: THREE.BufferGeometry[] = [];
    const cards: [number, number, number, number, number][] = [
      [0, 5.1, 0, 8.8, 6.4],
      [-1.9, 5.5, 0.5, 5.6, 4.4],
      [2.1, 5.3, -0.5, 5.4, 4.2],
      [0.2, 7.1, 0.2, 4.6, 3.4],
      [-0.8, 4.1, 1.2, 4.2, 3.1],
      [1.5, 4.3, -1.1, 3.8, 2.9],
    ];
    for (const [x, y, z, w, h] of cards) {
      const g = new THREE.PlaneGeometry(w, h);
      g.translate(x, y, z);
      planes.push(g);
      const r1 = g.clone();
      r1.rotateY(Math.PI / 2);
      planes.push(r1);
      const r2 = g.clone();
      r2.rotateY(Math.PI / 4);
      planes.push(r2);
    }
    const crownGeo = mergeGeometries(planes) ?? planes[0];
    const n = 180;
    const trunkMat = new THREE.MeshStandardMaterial({ map: bark, color: "#efe2d2", roughness: 0.86 });
    trunkMat.onBeforeCompile = (shader) => this.sway(shader, 0.1, 0.42, 0);
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
    const flares = new THREE.InstancedMesh(
      flareGeo,
      new THREE.MeshStandardMaterial({ map: bark, color: "#c4a080", roughness: 0.92 }),
      n,
    );
    const crownMat = new THREE.MeshStandardMaterial({
      map: canopy,
      alphaTest: 0.22,
      roughness: 0.7,
      side: THREE.DoubleSide,
      color: "#ffffff",
    });
    crownMat.onBeforeCompile = (shader) => {
      this.sway(shader, 0.34, 0.62, 0);
      this.liftCanopy(shader);
    };
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, n);
    trunks.castShadow = false;
    flares.castShadow = false;
    crowns.castShadow = false;
    const m4 = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    const posv = new THREE.Vector3();
    const spots: { x: number; z: number; s: number }[] = [];
    for (let i = 0; i < 64; i++) {
      spots.push({
        x: -820 + Math.sin(i * 0.85) * 36,
        z: -780 + i * 24,
        s: 1.05 + (i % 5) * 0.22,
      });
    }
    for (let i = 0; i < 70; i++) {
      const x = -250 + ((i * 67) % 500);
      const z = -140 + ((i * 41) % 280);
      if (this.blocksStreet(x, z)) continue;
      const p = planOf(x, z);
      if (!lotAt(p.x, p.y)) continue;
      spots.push({ x, z, s: 0.9 + (i % 5) * 0.16 });
    }
    for (let i = 0; i < 420 && spots.length < n; i++) {
      const a = i * 2.399;
      const r = 360 + (i % 23) * 26;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r * 0.9;
      if (Math.abs(x) < 360 && Math.abs(z) < 220) continue;
      if (x > 300 && x < 360) continue;
      const p = planOf(x, z);
      if (lotAt(p.x, p.y)) continue;
      spots.push({ x, z, s: 0.7 + (i % 7) * 0.2 });
    }
    this.treeSpots = [];
    spots.slice(0, n).forEach((spot, i) => {
      const y = groundY(spot.x, spot.z);
      const sy = spot.s * (0.86 + (i % 3) * 0.1);
      posv.set(spot.x, y, spot.z);
      scl.set(spot.s, sy, spot.s);
      m4.compose(posv, quat, scl);
      trunks.setMatrixAt(i, m4);
      flares.setMatrixAt(i, m4);
      crowns.setMatrixAt(i, m4);
      crowns.setColorAt(i, new THREE.Color().setRGB(0.98 + (i % 3) * 0.01, 1, 0.92));
      this.treeSpots.push({ x: spot.x, y, z: spot.z, s: spot.s, sy });
    });
    const placed = Math.min(spots.length, n);
    trunks.count = placed;
    flares.count = placed;
    crowns.count = placed;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    this.scene.add(trunks, flares, crowns);
    this.farTrunks = trunks;
    this.farFlares = flares;
    this.farCrowns = crowns;

    const nearN = 12;
    const nearTrunkGeo = new THREE.CylinderGeometry(0.2, 0.46, 5.1, 10);
    nearTrunkGeo.translate(0, 2.55, 0);
    const nearPlanes: THREE.BufferGeometry[] = [];
    const clumps: [number, number, number, number, number][] = [
      [0, 5.2, 0, 2.8, 2.2],
      [-1.15, 5.6, 0.35, 2.4, 1.9],
      [1.2, 5.45, -0.4, 2.3, 1.85],
      [0.25, 6.7, 0.15, 2.1, 1.6],
      [-0.7, 4.45, 0.95, 2.2, 1.7],
      [0.85, 4.35, -0.9, 2.0, 1.55],
      [-1.45, 6.15, -0.55, 1.8, 1.4],
      [1.5, 6.05, 0.7, 1.8, 1.45],
    ];
    for (const [x, y, z, w, h] of clumps) {
      const g = new THREE.PlaneGeometry(w, h);
      g.translate(x, y, z);
      nearPlanes.push(g);
      const r1 = g.clone();
      r1.rotateY(Math.PI / 2);
      nearPlanes.push(r1);
      const r2 = g.clone();
      r2.rotateY(Math.PI / 5);
      nearPlanes.push(r2);
    }
    const nearCrownGeo = mergeGeometries(nearPlanes) ?? nearPlanes[0];
    const branchBits: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.CylinderGeometry(0.035, 0.07, 1.5, 5);
      g.translate(0, 0.75, 0);
      g.rotateZ(0.45 + (i % 2) * 0.35);
      g.rotateY((i / 5) * Math.PI * 2);
      g.translate(0, 3.15, 0);
      branchBits.push(g);
    }
    const branchGeo = mergeGeometries(branchBits) ?? branchBits[0];
    const nearCrownMat = crownMat.clone();
    nearCrownMat.onBeforeCompile = (shader) => {
      this.sway(shader, 0.46, 0.7, 0);
      this.liftCanopy(shader);
    };
    const nearTrunkMat = new THREE.MeshStandardMaterial({ map: bark, color: "#efe2d2", roughness: 0.84 });
    nearTrunkMat.onBeforeCompile = (shader) => this.sway(shader, 0.14, 0.48, 0);
    const branchMat = new THREE.MeshStandardMaterial({ map: bark, color: "#c4a080", roughness: 0.9 });
    branchMat.onBeforeCompile = (shader) => this.sway(shader, 0.22, 0.66, 0);
    this.nearTrunks = new THREE.InstancedMesh(nearTrunkGeo, nearTrunkMat, nearN);
    this.nearBranches = new THREE.InstancedMesh(branchGeo, branchMat, nearN);
    this.nearCrowns = new THREE.InstancedMesh(nearCrownGeo, nearCrownMat, nearN);
    this.nearTrunks.castShadow = true;
    this.nearBranches.castShadow = true;
    this.nearCrowns.castShadow = true;
    this.nearTrunks.count = 0;
    this.nearBranches.count = 0;
    this.nearCrowns.count = 0;
    this.scene.add(this.nearTrunks, this.nearBranches, this.nearCrowns);

    const palmTrunk = new THREE.CylinderGeometry(0.11, 0.22, 7.2, 6);
    palmTrunk.translate(0, 3.6, 0);
    const fronds: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.PlaneGeometry(4.4, 2.6);
      g.translate(0, 1.15, 0);
      g.rotateY((i / 3) * Math.PI);
      g.translate(0, 6.9, 0);
      fronds.push(g);
    }
    const frondGeo = mergeGeometries(fronds) ?? new THREE.PlaneGeometry(1, 2);
    const palms = 24;
    const palmTrunkMat = new THREE.MeshStandardMaterial({ map: bark, color: "#e7d7c0", roughness: 0.84 });
    palmTrunkMat.onBeforeCompile = (shader) => this.sway(shader, 0.22, 0.5, 0);
    const pTrunks = new THREE.InstancedMesh(palmTrunk, palmTrunkMat, palms);
    const frondMat = new THREE.MeshStandardMaterial({
      map: frondMap,
      alphaTest: 0.3,
      roughness: 0.62,
      side: THREE.DoubleSide,
      color: "#ffffff",
    });
    frondMat.onBeforeCompile = (shader) => {
      this.sway(shader, 0.7, 0.58, 0);
      this.liftCanopy(shader);
    };
    const pFronds = new THREE.InstancedMesh(frondGeo, frondMat, palms);
    pTrunks.castShadow = true;
    pFronds.castShadow = true;
    const palmSpots: [number, number, boolean][] = [
      [-62, 50, true],
      [-28, 22, true],
      [18, 56, true],
      [54, 30, true],
      [-96, 38, true],
      [96, 62, true],
      [150, -360, false],
      [168, -340, false],
      [132, -390, false],
      [40, -240, false],
      [210, -180, false],
      [250, 80, false],
      [-200, 260, false],
      [180, 180, false],
      [230, -80, false],
      [-250, 80, false],
      [110, -420, false],
      [190, -300, false],
    ];
    let palmN = 0;
    for (const [x, z, onLot] of palmSpots) {
      const plan = planOf(x, z);
      if (!onLot && lotAt(plan.x, plan.y)) continue;
      if (onLot && !lotAt(plan.x, plan.y)) continue;
      if (this.blocksStreet(x, z)) continue;
      const s = onLot ? 1.35 : 0.9 + (palmN % 4) * 0.1;
      posv.set(x, groundY(x, z), z);
      scl.set(s, s, s);
      m4.compose(posv, quat, scl);
      pTrunks.setMatrixAt(palmN, m4);
      pFronds.setMatrixAt(palmN, m4);
      palmN++;
    }
    pTrunks.count = palmN;
    pFronds.count = palmN;
    this.scene.add(pTrunks, pFronds);
  }

  private stepLod(dt: number) {
    const far = this.farTrunks;
    const flares = this.farFlares;
    const crowns = this.farCrowns;
    const nearT = this.nearTrunks;
    const nearB = this.nearBranches;
    const nearC = this.nearCrowns;
    if (!far || !flares || !crowns || !nearT || !nearB || !nearC) return;
    this.lodClock += dt;
    if (this.lodClock < 0.25) return;
    this.lodClock = 0;
    const cx = this.mode === "suelo" ? this.px : this.camera.position.x;
    const cz = this.mode === "suelo" ? this.pz : this.camera.position.z;
    const yaw = this.mode === "suelo" ? this.yaw : this.heading;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const reach = this.mode === "suelo" ? 42 : Math.min(80, Math.max(28, this.dist * 0.22));
    const cap = this.mode === "suelo" ? 10 : 4;
    const ranked: { i: number; d: number }[] = [];
    for (let i = 0; i < this.treeSpots.length; i++) {
      const spot = this.treeSpots[i];
      const dx = spot.x - cx;
      const dz = spot.z - cz;
      const d = Math.hypot(dx, dz);
      if (d > reach) continue;
      const face = (dx * fx + dz * fz) / (d || 1);
      if (face < -0.25) continue;
      ranked.push({ i, d });
    }
    ranked.sort((a, b) => a.d - b.d);
    const picked = new Set(ranked.slice(0, cap).map((row) => row.i));
    for (let i = 0; i < this.treeSpots.length; i++) {
      const spot = this.treeSpots[i];
      const hidden = picked.has(i);
      this.lodP.set(spot.x, spot.y, spot.z);
      this.lodS.set(hidden ? 0 : spot.s, hidden ? 0 : spot.sy, hidden ? 0 : spot.s);
      this.lodM.compose(this.lodP, this.lodQ, this.lodS);
      far.setMatrixAt(i, this.lodM);
      flares.setMatrixAt(i, this.lodM);
      crowns.setMatrixAt(i, this.lodM);
    }
    far.instanceMatrix.needsUpdate = true;
    flares.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    let k = 0;
    for (const row of ranked) {
      if (k >= cap) break;
      const spot = this.treeSpots[row.i];
      this.lodP.set(spot.x, spot.y, spot.z);
      this.lodS.set(spot.s, spot.sy, spot.s);
      this.lodM.compose(this.lodP, this.lodQ, this.lodS);
      nearT.setMatrixAt(k, this.lodM);
      nearB.setMatrixAt(k, this.lodM);
      nearC.setMatrixAt(k, this.lodM);
      nearC.setColorAt(k, new THREE.Color().setRGB(1, 1, 0.94));
      k++;
    }
    nearT.count = k;
    nearB.count = k;
    nearC.count = k;
    nearT.instanceMatrix.needsUpdate = true;
    nearB.instanceMatrix.needsUpdate = true;
    nearC.instanceMatrix.needsUpdate = true;
    if (nearC.instanceColor) nearC.instanceColor.needsUpdate = true;
  }

  private crops() {
    const make = (w: number, d: number, x: number, z: number, freq: number) => {
      const geo = new THREE.PlaneGeometry(w, d);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          dark: { value: new THREE.Color("#2f6a34") },
          leaf: { value: new THREE.Color("#6fbf52") },
          soil: { value: new THREE.Color("#a56b3a") },
          freq: { value: freq },
        },
        vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `
          varying vec3 vW; uniform vec3 dark; uniform vec3 leaf; uniform vec3 soil; uniform float freq;
          void main(){
            float row = 0.5 + 0.5 * sin(vW.x * freq);
            vec3 col = mix(dark, leaf, smoothstep(0.15, 0.8, row));
            float gap = smoothstep(0.86, 0.98, fract(vW.x * freq * 0.16));
            col = mix(col, soil, gap * 0.85);
            float fogM = smoothstep(1400.0, 4600.0, length(vW - cameraPosition));
            col = mix(col, vec3(0.62, 0.72, 0.62), fogM);
            gl_FragColor = vec4(col, 1.0);
          }`,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, 0.22, z);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };
    make(460, 280, 30, -640, 16.0);
    make(240, 200, 160, -610, 12.0);
  }

  private landmarks() {
    const stone = new THREE.MeshStandardMaterial({ color: "#cbb89a", roughness: 0.88 });
    const step = (x: number, z: number, y: number, w: number, h: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), stone);
      m.position.set(x, y + h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
      return y + h;
    };
    const pyr = (x: number, z: number, base: number, h: number) => {
      let y = groundY(x, z);
      const tiers = 5;
      for (let i = 0; i < tiers; i++) {
        const w = base * (1 - i / (tiers + 0.35));
        y = step(x, z, y, w, h / tiers);
      }
    };
    pyr(96, -330, 28, 18);
    pyr(138, -286, 16, 11);
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(22, 40),
      new THREE.MeshStandardMaterial({ color: "#2a8eab", roughness: 0.08, metalness: 0.35 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(168, groundY(168, -410) + 0.12, -410);
    this.scene.add(water);
    const wood = new THREE.MeshStandardMaterial({ color: "#8a572f", roughness: 0.8 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(34, 7.5, 11), wood);
    hull.position.set(156, groundY(156, -368) + 4.2, -368);
    hull.rotation.y = 0.55;
    hull.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.4, 5.4, 4), wood);
    roof.scale.set(2.5, 1, 1.1);
    roof.rotation.y = Math.PI / 4 + 0.55;
    roof.position.copy(hull.position);
    roof.position.y += 5.6;
    this.scene.add(hull, roof);
    const mk = (text: string, x: number, y: number, z: number) => {
      const c = document.createElement("canvas");
      c.width = 512;
      c.height = 128;
      const g = c.getContext("2d");
      if (!g) return;
      g.fillStyle = "rgba(23,21,19,0.72)";
      g.beginPath();
      g.roundRect(8, 24, 496, 80, 18);
      g.fill();
      g.fillStyle = "#f4efe6";
      g.font = "600 54px Outfit, sans-serif";
      g.fillText(text, 36, 80);
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }),
      );
      sprite.position.set(x, y, z);
      sprite.scale.set(26, 6.5, 1);
      this.scene.add(sprite);
    };
    mk("Pirámides", 112, 28, -310);
    mk("Arca", 156, 18, -368);
  }

  private wires() {
    const spots: { x: number; z: number }[] = [];
    for (let x = -180; x <= 190; x += 32) {
      let zLo = 0;
      let zHi = 0;
      let open = false;
      let bestLo = 0;
      let bestHi = 0;
      let best = 99;
      const close = () => {
        const mid = (zLo + zHi) / 2;
        const score = Math.abs(mid - 34);
        if (score < best) {
          best = score;
          bestLo = zLo;
          bestHi = zHi;
        }
        open = false;
      };
      for (let z = 16; z <= 56; z += 0.4) {
        if (this.onRoad(x, z)) {
          if (!open) {
            open = true;
            zLo = z;
          }
          zHi = z;
        } else if (open) close();
      }
      if (open) close();
      if (best > 18) continue;
      const edge = bestHi - bestLo > 16 ? 29.2 : bestLo;
      spots.push({ x, z: edge - 1.15 });
    }
    if (spots.length < 2) return;
    const poleMat = new THREE.MeshStandardMaterial({ color: "#c2bdb4", roughness: 0.86, metalness: 0.02 });
    const armMat = new THREE.MeshStandardMaterial({ color: "#6e6a64", roughness: 0.45, metalness: 0.55 });
    const wireMat = new THREE.MeshStandardMaterial({ color: "#2a2a2a", roughness: 0.32, metalness: 0.72 });
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.12, 9.6, 6);
    const armGeo = new THREE.BoxGeometry(0.08, 0.07, 1.65);
    const tops: THREE.Vector3[] = [];
    for (const s of spots) {
      const y = groundY(s.x, s.z);
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(s.x, y + 4.8, s.z);
      pole.castShadow = true;
      const arm = new THREE.Mesh(armGeo, armMat);
      arm.position.set(s.x, y + 8.5, s.z);
      arm.castShadow = true;
      this.scene.add(pole, arm);
      tops.push(new THREE.Vector3(s.x, y + 8.5, s.z));
    }
    for (let i = 0; i < tops.length - 1; i++) {
      const a = tops[i];
      const b = tops[i + 1];
      for (const oz of [-0.6, 0, 0.6]) {
        const p0 = new THREE.Vector3(a.x, a.y + 0.06, a.z + oz);
        const p2 = new THREE.Vector3(b.x, b.y + 0.06, b.z + oz);
        const mid = p0.clone().lerp(p2, 0.5);
        mid.y -= Math.min(0.9, p0.distanceTo(p2) * 0.02);
        const tube = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, mid, p2), 8, 0.012, 4, false);
        this.scene.add(new THREE.Mesh(tube, wireMat));
      }
    }
  }

  private horizon() {
    const geo = new THREE.PlaneGeometry(3200, 1500, 120, 28);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const green = new THREE.Color("#1f4c2c");
    const rock = new THREE.Color("#c2b29a");
    const face = new THREE.Color("#8a6244");
    const haze = new THREE.Color("#a9bcc8");
    let peakY = 0;
    let peakX = 0;
    let peakZ = 0;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const peak = Math.exp(-((lx - 40) * (lx - 40)) / 160000) * Math.exp(-(lz * lz) / 280000) * 860;
      const shoulder = Math.exp(-((lx + 480) * (lx + 480)) / 200000) * Math.exp(-((lz - 160) * (lz - 160)) / 220000) * 480;
      const ridge = Math.max(0, Math.sin(lx * 0.003) * 90) + Math.max(0, Math.cos(lz * 0.004 + 0.4) * 40);
      const fade = Math.min(1, Math.max(0, (1100 - lx) / 700));
      const h = (peak + shoulder + ridge * 0.3) * fade;
      pos.setY(i, h);
      if (h > peakY) {
        peakY = h;
        peakX = lx;
        peakZ = lz;
      }
      const rockT = Math.min(1, Math.max(0, (h - 280) / 520));
      const cliffT = Math.min(1, Math.max(0, (h - 140) / 220)) * (1.0 - rockT);
      const c = green.clone().lerp(face, cliffT * 0.85).lerp(rock, rockT).lerp(haze, 0.18 + rockT * 0.12);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const range = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    );
    range.position.set(-2300, -6, 20);
    this.scene.add(range);
    const poleMat = new THREE.MeshStandardMaterial({ color: "#d5dbe0", roughness: 0.4, metalness: 0.45 });
    for (const dz of [-18, 0, 16]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 64, 6), poleMat);
      pole.position.set(-2300 + peakX, peakY + 16, 20 + peakZ + dz);
      this.scene.add(pole);
    }

    const cliffGeo = new THREE.PlaneGeometry(1800, 110, 70, 8);
    const cp = cliffGeo.attributes.position;
    const cc = new Float32Array(cp.count * 3);
    const soilC = new THREE.Color("#a78462");
    const bush = new THREE.Color("#2c5a30");
    for (let i = 0; i < cp.count; i++) {
      const y = cp.getY(i);
      cp.setZ(i, Math.sin(cp.getX(i) * 0.018) * 18 + Math.sin(cp.getX(i) * 0.006) * 28 + (y > 20 ? 8 : -6));
      const t = Math.min(1, Math.max(0, (y + 55) / 110));
      const c = soilC.clone().lerp(bush, t);
      cc[i * 3] = c.r;
      cc[i * 3 + 1] = c.g;
      cc[i * 3 + 2] = c.b;
    }
    cliffGeo.setAttribute("color", new THREE.BufferAttribute(cc, 3));
    cliffGeo.computeVertexNormals();
    const cliff = new THREE.Mesh(
      cliffGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
    );
    cliff.rotation.y = Math.PI / 2;
    cliff.position.set(-640, 42, 10);
    cliff.receiveShadow = true;
    this.scene.add(cliff);

    const townMat = new THREE.MeshStandardMaterial({ color: "#efe8dc", roughness: 0.86 });
    const townN = 240;
    const town = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), townMat, townN);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let i = 0; i < townN; i++) {
      const col = i % 20;
      const row = Math.floor(i / 20);
      const x = -1280 + row * 38 + ((i * 13) % 14);
      const z = -480 + col * 48 + ((i * 9) % 16);
      const tower = i % 19 === 0;
      const h = tower ? 26 + (i % 5) * 7 : 4 + (i % 8) * 1.7;
      p.set(x, h / 2, z);
      s.set(12 + (i % 5) * 4, h, 10 + (i % 4) * 3.5);
      m4.compose(p, q, s);
      town.setMatrixAt(i, m4);
      const roof = !tower && i % 7 === 0;
      town.setColorAt(
        i,
        roof
          ? new THREE.Color("#b5523a")
          : tower
            ? new THREE.Color("#f3f0e8")
            : new THREE.Color().setHSL(0.08, 0.1, 0.72 + (i % 5) * 0.04),
      );
    }
    if (town.instanceColor) town.instanceColor.needsUpdate = true;
    this.scene.add(town);

    const river = new THREE.Mesh(
      new THREE.PlaneGeometry(1700, 64),
      new THREE.MeshStandardMaterial({ color: "#8d7a58", roughness: 0.55, metalness: 0.04 }),
    );
    river.rotation.x = -Math.PI / 2;
    river.position.set(-500, 0.25, 860);
    this.scene.add(river);

    const label = (text: string, x: number, y: number, z: number, w: number) => {
      const c = document.createElement("canvas");
      c.width = 640;
      c.height = 160;
      const g = c.getContext("2d");
      if (!g) return;
      g.fillStyle = "rgba(23,21,19,0.5)";
      g.beginPath();
      g.roundRect(12, 36, 616, 96, 20);
      g.fill();
      g.fillStyle = "#f4efe6";
      g.font = "600 64px Outfit, sans-serif";
      g.fillText(text, 40, 104);
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }),
      );
      sprite.position.set(x, y, z);
      sprite.scale.set(w, w * 0.25, 1);
      this.scene.add(sprite);
    };
    label("Tauramena", -1100, 70, 20, 42);
  }

  private highway() {
    const asphalt = new THREE.MeshStandardMaterial({ color: "#4a4e52", roughness: 0.78 });
    const paint = new THREE.MeshBasicMaterial({ color: "#e6d48a" });
    const south = new THREE.Mesh(new THREE.BoxGeometry(18, 0.08, 2400), asphalt);
    south.position.set(348, 0.06, 0);
    south.receiveShadow = true;
    const southLine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 2300), paint);
    southLine.position.set(348, 0.12, 0);
    const east = new THREE.Mesh(new THREE.BoxGeometry(980, 0.08, 11), asphalt);
    east.position.set(-40, 0.07, -470);
    east.receiveShadow = true;
    const eastLine = new THREE.Mesh(new THREE.BoxGeometry(920, 0.02, 0.16), paint);
    eastLine.position.set(-40, 0.13, -470);
    this.scene.add(south, southLine, east, eastLine);

    const wall = new THREE.MeshStandardMaterial({ color: "#efe6d6", roughness: 0.9 });
    const roofMat = new THREE.MeshStandardMaterial({ color: "#b5523a", roughness: 0.8 });
    const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wall, 22);
    const roofs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), roofMat, 22);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let i = 0; i < 22; i++) {
      const x = 390 + (i % 3) * 16;
      const z = -520 + i * 48;
      const h = 3.2 + (i % 3) * 0.8;
      p.set(x, h / 2, z);
      s.set(8 + (i % 2) * 3, h, 7);
      m4.compose(p, q, s);
      houses.setMatrixAt(i, m4);
      p.set(x, h + 0.35, z);
      s.set(9, 0.7, 8);
      m4.compose(p, q, s);
      roofs.setMatrixAt(i, m4);
      houses.setColorAt(i, new THREE.Color().setHSL(0.08, 0.12, 0.82 + (i % 4) * 0.03));
    }
    if (houses.instanceColor) houses.instanceColor.needsUpdate = true;
    houses.castShadow = true;
    roofs.castShadow = true;
    this.scene.add(houses, roofs);
    const carMat = new THREE.MeshStandardMaterial({ color: "#e4e0d8", roughness: 0.55 });
    const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), carMat, 16);
    for (let i = 0; i < 16; i++) {
      const lane = i % 2 === 0 ? -4.2 : 4.2;
      p.set(348 + lane, 0.85, -900 + i * 120);
      s.set(1.8, 0.75, 4.1);
      m4.compose(p, q, s);
      cars.setMatrixAt(i, m4);
      cars.setColorAt(i, new THREE.Color(["#f2f2f0", "#c23b32", "#1d3c78", "#d8b43a", "#2c2c2c"][i % 5]));
    }
    if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
    this.scene.add(cars);
  }

  private understory(tuft: THREE.Texture) {
    const blade = new THREE.PlaneGeometry(0.55, 0.8);
    blade.translate(0, 0.4, 0);
    const bladeB = blade.clone();
    bladeB.rotateY(Math.PI / 2);
    const geo = mergeGeometries([blade, bladeB]);
    if (!geo) return;
    const mat = new THREE.MeshStandardMaterial({
      map: tuft,
      color: "#f4f6e8",
      alphaTest: 0.4,
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => this.sway(shader, 0.11, 1.2, 0.7);
    const n = 640;
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    const shrubGeo = new THREE.IcosahedronGeometry(0.7, 1);
    const shrubMat = new THREE.MeshStandardMaterial({ color: "#3f6d34", roughness: 0.9 });
    shrubMat.onBeforeCompile = (shader) => this.sway(shader, 0.08, 0.55, 0.85);
    const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, 80);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    let placed = 0;
    let bushes = 0;
    for (let i = 0; i < 5000 && (placed < n || bushes < 80); i++) {
      const x = -620 + ((i * 53) % 1280) - 200;
      const z = -520 + ((i * 97) % 1180) - 180;
      if (Math.abs(x) < 340 && Math.abs(z) < 200) continue;
      if (x > 300 && x < 370) continue;
      if (z < -450 && z > -495) continue;
      const plan = planOf(x, z);
      if (lotAt(plan.x, plan.y)) continue;
      const sc = 0.7 + (i % 6) * 0.12;
      p.set(x, groundY(x, z), z);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i);
      s.set(sc, 0.65 + (i % 4) * 0.12, sc);
      m4.compose(p, q, s);
      if (placed < n && i % 2 === 0) {
        mesh.setMatrixAt(placed, m4);
        placed++;
      } else if (bushes < 80 && i % 17 === 0) {
        s.set(sc * 1.3, sc * 0.9, sc * 1.2);
        m4.compose(p, q, s);
        shrubs.setMatrixAt(bushes, m4);
        shrubs.setColorAt(bushes, new THREE.Color().setHSL(0.26, 0.38, 0.28 + (i % 4) * 0.04));
        bushes++;
      }
    }
    mesh.count = placed;
    shrubs.count = bushes;
    if (shrubs.instanceColor) shrubs.instanceColor.needsUpdate = true;
    this.scene.add(mesh, shrubs);
  }

  private bind() {
    this.armWind();
    const el = this.canvas;
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    el.addEventListener("pointerdown", (e) => {
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic clicks have no capture */
      }
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.goal = null;
      this.dragging = true;
      this.panVel.set(0, 0);
      this.orbitVel.set(0, 0);
      if (this.pointers.size === 1) {
        this.drag = { x: e.clientX, y: e.clientY, btn: e.button, moved: false, cx: e.clientX, cy: e.clientY };
      } else {
        this.drag = null;
        this.capturePinch();
      }
    });
    el.addEventListener("pointermove", (e) => {
      if (!this.pointers.has(e.pointerId)) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size >= 2) {
        this.movePinch();
        return;
      }
      if (!this.drag) return;
      const dx = e.clientX - this.drag.x;
      const dy = e.clientY - this.drag.y;
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
      if (Math.hypot(e.clientX - this.drag.cx, e.clientY - this.drag.cy) > 6) this.drag.moved = true;
      if (this.mode === "vuelo") {
        if (this.drag.moved) this.autoFlight = false;
        if (this.drag.btn === 2 || e.shiftKey) this.orbit(dx, dy);
        else this.pan(dx, dy);
      } else {
        this.yaw -= dx * 0.0045;
        this.pitch = Math.max(-0.55, Math.min(1.05, this.pitch - dy * 0.0035));
      }
    });
    const end = (e: PointerEvent) => {
      const was = this.drag;
      this.pointers.delete(e.pointerId);
      this.drag = null;
      this.pinch = null;
      if (this.pointers.size === 0) this.dragging = false;
      if (was && !was.moved && was.btn === 0) this.clickAt(was.cx, was.cy);
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        if (this.mode !== "vuelo") return;
        const prev = this.dist;
        this.dist = Math.min(2200, Math.max(14, this.dist * Math.exp(e.deltaY * 0.00105)));
        this.autoFlight = false;
        const hit = this.groundPoint(e.clientX, e.clientY);
        if (hit && prev > 1) {
          const k = 1 - this.dist / prev;
          this.target.x += (hit.x - this.target.x) * k;
          this.target.z += (hit.z - this.target.z) * k;
        }
        this.goal = null;
      },
      { passive: false },
    );
    window.addEventListener("keydown", (e) => {
      this.qa = null;
      this.keys.add(e.code);
      if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === "KeyV") this.setMode("vuelo");
      if (e.code === "KeyC") this.setMode("suelo");
      if (e.code === "Escape") this.clearSelection();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(el.parentElement ?? el);
  }

  private capturePinch() {
    const pts = [...this.pointers.values()];
    if (pts.length < 2) return;
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    this.pinch = {
      d: Math.hypot(dx, dy),
      a: Math.atan2(dy, dx),
      mx: (pts[0].x + pts[1].x) / 2,
      my: (pts[0].y + pts[1].y) / 2,
    };
  }

  private movePinch() {
    const pts = [...this.pointers.values()];
    if (pts.length < 2 || !this.pinch || this.mode !== "vuelo") return;
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    const d = Math.hypot(dx, dy) || 1;
    const a = Math.atan2(dy, dx);
    const mx = (pts[0].x + pts[1].x) / 2;
    const my = (pts[0].y + pts[1].y) / 2;
    this.dist = Math.min(2200, Math.max(14, this.dist * (this.pinch.d / d)));
    this.autoFlight = false;
    let da = a - this.pinch.a;
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    this.heading -= da;
    this.tilt = Math.max(0.12, Math.min(1.28, this.tilt + (my - this.pinch.my) * 0.004));
    this.pan(this.pinch.mx - mx, this.pinch.my - my);
    this.pinch = { d, a, mx, my };
  }

  private pan(dx: number, dy: number) {
    const scale = this.dist * 0.00125;
    const fx = -Math.sin(this.heading);
    const fz = -Math.cos(this.heading);
    const rx = Math.cos(this.heading);
    const rz = -Math.sin(this.heading);
    const vx = -(rx * dx + fx * dy) * scale;
    const vz = -(rz * dx + fz * dy) * scale;
    this.target.x += vx;
    this.target.z += vz;
    this.panVel.set(vx, vz);
  }

  private orbit(dx: number, dy: number) {
    const hy = -dx * 0.005;
    const ty = dy * 0.004;
    this.heading += hy;
    this.tilt = Math.max(0.18, Math.min(1.25, this.tilt + ty));
    this.orbitVel.set(hy, ty);
  }

  private groundPoint(cx: number, cy: number) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    const hit = new THREE.Vector3();
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit);
  }

  private clickAt(cx: number, cy: number) {
    const now = performance.now();
    const dbl = now - this.lastClick < 280;
    this.lastClick = now;
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    const targets = this.mode === "vuelo" || !this.hedge ? this.lotMeshes : [...this.lotMeshes, this.hedge];
    const hits = this.ray.intersectObjects(targets, false);
    const hit = hits[0];
    if (dbl && this.mode === "vuelo") {
      this.dist = Math.max(22, this.dist * 0.62);
      if (hit?.object.userData.kind === "lot") {
        const rec = this.byId.get(hit.object.userData.id as string);
        if (rec) this.target.set(rec.cx, 0, rec.cz);
      }
    }
    if (!hit || hit.object.userData.kind !== "lot") return;
    this.focus(hit.object.userData.id as string);
  }

  private held() {
    return this.qa ?? this.keys;
  }

  private frame() {
    if (!this.alive) return;
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    this.wind.value += dt;
    this.stepDrift(dt);
    this.stepWind();
    const held = this.held();
    if (this.mode === "vuelo") this.stepFlight(dt, held);
    else this.stepWalk(dt, held);
    this.stepFoot(dt);
    this.placeCamera();
    this.stepDust(dt);
    this.stepLod(dt);
    this.stepGravel(false);
    this.aimSun();
    this.renderer.render(this.scene, this.camera);
    this.emitLabels();
    this.onFrame(this.pose());
  }

  private stepFlight(dt: number, held: Set<string>) {
    const driven =
      held.has("KeyW") ||
      held.has("KeyA") ||
      held.has("KeyS") ||
      held.has("KeyD") ||
      held.has("ArrowUp") ||
      held.has("ArrowDown") ||
      held.has("ArrowLeft") ||
      held.has("ArrowRight") ||
      held.has("KeyQ") ||
      held.has("KeyE") ||
      held.has("KeyR") ||
      held.has("KeyF");
    if (driven) {
      this.autoFlight = false;
      this.goal = null;
    }
    if (this.autoFlight && !this.goal && !this.dragging) {
      this.heading += 0.065 * dt;
      const floor = 92;
      if (this.dist > floor) this.dist = Math.max(floor, this.dist - 12 * dt);
      this.target.x += (0 - this.target.x) * Math.min(1, dt * 0.22);
      this.target.z += (0 - this.target.z) * Math.min(1, dt * 0.22);
    }
    if (this.goal) {
      this.target.x += (this.goal.x - this.target.x) * Math.min(1, dt * 3.2);
      this.target.z += (this.goal.z - this.target.z) * Math.min(1, dt * 3.2);
      this.dist += (this.goal.dist - this.dist) * Math.min(1, dt * 3.2);
      this.tilt += (this.goal.tilt - this.tilt) * Math.min(1, dt * 3.2);
    }
    if (!this.dragging && !this.goal) {
      this.target.x += this.panVel.x;
      this.target.z += this.panVel.y;
      const damp = Math.pow(0.08, dt);
      this.panVel.multiplyScalar(damp);
      this.heading += this.orbitVel.x;
      this.tilt = Math.max(0.18, Math.min(1.25, this.tilt + this.orbitVel.y));
      this.orbitVel.multiplyScalar(damp);
    }
    const f = { x: -Math.sin(this.heading), z: -Math.cos(this.heading) };
    const r = { x: Math.cos(this.heading), z: -Math.sin(this.heading) };
    let mx = 0;
    let mz = 0;
    if (held.has("KeyW") || held.has("ArrowUp")) {
      mx += f.x;
      mz += f.z;
    }
    if (held.has("KeyS") || held.has("ArrowDown")) {
      mx -= f.x;
      mz -= f.z;
    }
    if (held.has("KeyD") || held.has("ArrowRight")) {
      mx += r.x;
      mz += r.z;
    }
    if (held.has("KeyA") || held.has("ArrowLeft")) {
      mx -= r.x;
      mz -= r.z;
    }
    const sp = this.dist * 0.45 * dt;
    this.target.x += mx * sp;
    this.target.z += mz * sp;
    if (held.has("KeyQ")) this.heading += 0.7 * dt;
    if (held.has("KeyE")) this.heading -= 0.7 * dt;
    if (held.has("KeyR")) this.tilt = Math.max(0.12, this.tilt - 0.45 * dt);
    if (held.has("KeyF")) this.tilt = Math.min(1.28, this.tilt + 0.45 * dt);
    this.speed = 0;
  }

  private stepWalk(dt: number, held: Set<string>) {
    this.yaw -= this.lookStick.x * 2.2 * dt;
    this.pitch = Math.max(-0.55, Math.min(1.05, this.pitch - this.lookStick.y * 1.6 * dt));
    const driven =
      held.has("KeyW") ||
      held.has("KeyA") ||
      held.has("KeyS") ||
      held.has("KeyD") ||
      held.has("ArrowUp") ||
      held.has("ArrowDown") ||
      held.has("ArrowLeft") ||
      held.has("ArrowRight") ||
      Math.hypot(this.stick.x, this.stick.y) > 0.12;
    if (driven) this.autoWalk = false;
    if (this.autoWalk && !driven) {
      this.stepAutoStreet(dt);
      return;
    }
    const forwardX = -Math.sin(this.yaw);
    const forwardZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    let mx = this.stick.x;
    let mz = this.stick.y;
    if (held.has("KeyW") || held.has("ArrowUp")) mz -= 1;
    if (held.has("KeyS") || held.has("ArrowDown")) mz += 1;
    if (held.has("KeyD") || held.has("ArrowRight")) mx += 1;
    if (held.has("KeyA") || held.has("ArrowLeft")) mx -= 1;
    const mag = Math.hypot(mx, mz);
    let ix = 0;
    let iz = 0;
    if (mag > 0.04) {
      const scale = mag > 1 ? 1 / mag : 1;
      ix = (forwardX * -mz + rightX * mx) * scale;
      iz = (forwardZ * -mz + rightZ * mx) * scale;
    }
    const sprint = held.has("ShiftLeft") || held.has("ShiftRight") ? 1.85 : 1;
    const speed = 8.5 * sprint;
    const dx = ix * speed * dt;
    const dz = iz * speed * dt;
    const nx = this.px + dx;
    const nz = this.pz + dz;
    if (!this.blocked(nx, nz)) {
      this.px = nx;
      this.pz = nz;
    } else if (!this.blocked(nx, this.pz)) this.px = nx;
    else if (!this.blocked(this.px, nz)) this.pz = nz;
    const moving = Math.hypot(dx, dz) > 0.0001;
    if (moving) this.bob += dt * 10;
    this.moved = Math.hypot(dx, dz);
    this.speed = dt > 0 ? this.moved / dt : 0;
  }

  private roadClear(yaw: number, dist: number) {
    const x = this.px - Math.sin(yaw) * dist;
    const z = this.pz - Math.cos(yaw) * dist;
    return this.onRoad(x, z) && !this.blocked(x, z);
  }

  private stepAutoStreet(dt: number) {
    if (!this.onRoad(this.px, this.pz)) {
      const spot = this.nearestRoad(this.px, this.pz);
      if (spot) {
        this.px = spot.x;
        this.pz = spot.z;
      }
    }
    let yaw = this.yaw;
    if (!this.roadClear(this.yaw, 4)) {
      let best = this.yaw;
      let bestScore = -1;
      for (let i = 0; i < 16; i++) {
        const off = (i / 16) * Math.PI * 2;
        let reach = 0;
        for (const d of [1.6, 3.2, 5.4, 8]) {
          if (this.roadClear(this.yaw + off, d)) reach = d;
          else break;
        }
        const turn = Math.min(off, Math.PI * 2 - off);
        const score = reach - turn * 0.55;
        if (score > bestScore) {
          bestScore = score;
          best = this.yaw + off;
        }
      }
      if (bestScore > 0.5) yaw = best;
    }
    let da = yaw - this.yaw;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const maxTurn = 1.5 * dt;
    this.yaw += Math.max(-maxTurn, Math.min(maxTurn, da));
    const speed = 4.4;
    const dx = -Math.sin(this.yaw) * speed * dt;
    const dz = -Math.cos(this.yaw) * speed * dt;
    const nx = this.px + dx;
    const nz = this.pz + dz;
    if (this.onRoad(nx, nz) && !this.blocked(nx, nz)) {
      this.px = nx;
      this.pz = nz;
    }
    this.bob += dt * 8;
    this.moved = Math.hypot(dx, dz);
    this.speed = dt > 0 ? this.moved / dt : 0;
  }

  private placeCamera() {
    if (this.mode === "vuelo") {
      const ch = this.dist * Math.sin(this.tilt);
      const cy = this.dist * Math.cos(this.tilt);
      this.camera.position.set(
        this.target.x + Math.sin(this.heading) * ch,
        Math.max(2.2, this.target.y + cy),
        this.target.z + Math.cos(this.heading) * ch,
      );
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(this.target.x, 0, this.target.z);
      this.camera.fov = 50;
    } else {
      const y = 1.64 + groundY(this.px, this.pz) + Math.sin(this.bob) * 0.035;
      const cp = Math.cos(this.pitch);
      const sp = Math.sin(this.pitch);
      this.camera.position.set(this.px, y, this.pz);
      this.camera.fov = 56;
      this.camera.lookAt(
        this.px - Math.sin(this.yaw) * cp,
        y + sp,
        this.pz - Math.cos(this.yaw) * cp,
      );
    }
    const far = this.mode === "vuelo" ? 12000 : 9000;
    if (this.camera.far !== far) this.camera.far = far;
    this.camera.updateProjectionMatrix();
  }

  private aimSun() {
    const f = this.mode === "suelo" ? this.tmp.set(this.px, 0, this.pz) : this.target;
    const r = this.mode === "suelo" ? 42 : Math.min(220, Math.max(48, this.dist * 0.42));
    this.sun.position.set(f.x + 78, 104, f.z + 46);
    this.sun.target.position.set(f.x, 0, f.z);
    const cam = this.sun.shadow.camera;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 20;
    cam.far = 420;
    cam.updateProjectionMatrix();
  }

  private labelClock = 1;

  private emitLabels() {
    this.labelClock += 1;
    const maxD = this.mode === "suelo" ? 36 : this.dist < 70 ? 48 : this.dist < 140 ? 28 : 0;
    if (!this.selected && maxD === 0) {
      if (this.labelClock % 20 === 0) this.onLabels([]);
      return;
    }
    if (this.labelClock % 2 !== 0) return;
    const rect = this.canvas.getBoundingClientRect();
    const pins: LabelPin[] = [];
    const origin = this.camera.position;
    const maxD2 = maxD * maxD;
    const near: Rec[] = [];
    for (const rec of this.byId.values()) {
      if (rec === this.selected) {
        near.push(rec);
        continue;
      }
      const dx = rec.cx - origin.x;
      const dz = rec.cz - origin.z;
      if (dx * dx + dz * dz <= maxD2) near.push(rec);
    }
    near.sort((a, b) => {
      const da = (a.cx - origin.x) ** 2 + (a.cz - origin.z) ** 2;
      const db = (b.cx - origin.x) ** 2 + (b.cz - origin.z) ** 2;
      return da - db;
    });
    const cap = this.mode === "suelo" ? 7 : 12;
    const placed: { x: number; y: number }[] = [];
    const consider = this.selected ? [this.selected, ...near.filter((r) => r !== this.selected)] : near;
    for (const rec of consider) {
      if (pins.length >= cap && rec !== this.selected) continue;
      this.tmp.set(rec.cx, 2.4, rec.cz).project(this.camera);
      if (this.tmp.z > 1) continue;
      const x = (this.tmp.x * 0.5 + 0.5) * rect.width;
      const y = (-this.tmp.y * 0.5 + 0.5) * rect.height;
      if (x < -40 || y < -40 || x > rect.width + 40 || y > rect.height + 40) continue;
      if (rec !== this.selected && placed.some((p) => Math.hypot(p.x - x, p.y - y) < 86)) continue;
      placed.push({ x, y });
      const price = rec.lot.precio ? `${Math.round(rec.lot.precio / 1_000_000)} M` : "—";
      pins.push({
        id: rec.lot.id,
        text: `Mz ${rec.lot.mz} · ${rec.lot.n} · $${price}`,
        x,
        y,
        sold: rec.sold,
        on: rec === this.selected,
      });
    }
    this.onLabels(pins);
  }

  pose(): Pose {
    return {
      mode: this.mode,
      x: this.px,
      z: this.pz,
      yaw: this.yaw,
      heading: this.heading,
      tx: this.target.x,
      tz: this.target.z,
      speed: this.speed,
    };
  }

  resize() {
    const parent = this.canvas.parentElement;
    const w = parent?.clientWidth || window.innerWidth;
    const h = parent?.clientHeight || window.innerHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }
}

function edgeRibbon(poly: { x: number; z: number }[], width: number) {
  const positions: number[] = [];
  const n = poly.length;
  const half = width * 0.5;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * half;
    const nz = (dx / len) * half;
    positions.push(
      a.x + nx, 0, a.z + nz,
      a.x - nx, 0, a.z - nz,
      b.x + nx, 0, b.z + nz,
      a.x - nx, 0, a.z - nz,
      b.x - nx, 0, b.z - nz,
      b.x + nx, 0, b.z + nz,
    );
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      getX?: () => number;
      getZ?: () => number;
      setKeys?: (codes: string[]) => void;
      setMode?: (m: TourMode) => void;
      setFlight?: (x: number, z: number, dist: number, tilt: number, heading: number) => void;
      setStreet?: (x: number, z: number, yaw: number) => void;
      focus?: (id: string) => void;
    };
  }
}
