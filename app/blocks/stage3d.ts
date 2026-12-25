/**
 * The 3D stage. It is told what should be on the table (a Scene) and moves
 * blocks from where they are to where they should be, so a cut opens, a piece
 * slides, a stack settles. It keeps no state of its own about the lesson.
 */
import {
  AmbientLight, BackSide, BufferGeometry, Color, DataTexture, DirectionalLight, Mesh, MeshBasicMaterial, MeshToonMaterial,
  OrthographicCamera, PCFShadowMap, PlaneGeometry, Raycaster, RedFormat, Scene as World, ShadowMaterial, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { VIEW, corners, project, type Block, type Scene } from "../../lib/blocks";
import { INK, colorOf, shadesOf } from "./palette";

export type Box = Readonly<{ left: number; top: number; width: number; height: number }>;
export type Stage3D = Readonly<{
  show(scene: Scene, box: Box): void;
  highlight(id: string | null): void;
  resize(): void;
  dispose(): void;
}>;

type Pose = { x: number; y: number; z: number; sx: number; sy: number; sz: number };
type Piece = { block: Block; solid: Mesh; line: Mesh; now: Pose; from: Pose; to: Pose; start: number; leaving: boolean };

const MOVE = 460;
const LINE = 0.05;
/** The outline of the block the keyboard is on. */
const THICK = 0.2;
/** How near a tap must be, in pixels, for a finger that just misses a small block. */
const NEAR = 24;
const ease = (time: number) => 1 - (1 - time) ** 3;
const poseOf = (block: Block, scale = 1): Pose => ({ x: block.at[0], y: block.at[1], z: block.at[2], sx: scale, sy: scale, sz: scale });

export function createStage3D(canvas: HTMLCanvasElement, options: Readonly<{
  onTap(action: string): void;
  /** Called on every drawn frame so tags can follow their blocks. */
  onMove(spots: ReadonlyMap<string, Readonly<{ x: number; y: number }>>): void;
  still: boolean;
}>): Stage3D {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const world = new World();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);

  // The two lights add up to exactly 1, so a lit face is the palette colour and a shadow is a step darker.
  world.add(new AmbientLight("#ffffff", Math.PI * 0.76));
  const sun = new DirectionalLight("#ffffff", Math.PI * 0.24);
  sun.position.set(-9, 20, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 60 });
  sun.shadow.bias = -0.004;
  sun.shadow.normalBias = 0.12;
  world.add(sun);

  const table = new Mesh(new PlaneGeometry(200, 200), new ShadowMaterial({ color: "#6b4b32", opacity: 0.2 }));
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  world.add(table);

  const flat = new DataTexture(new Uint8Array([255]), 1, 1, RedFormat);
  flat.needsUpdate = true;

  const shapes = new Map<string, BufferGeometry>();
  const paints = new Map<string, MeshToonMaterial>();
  const ink = new MeshBasicMaterial({ color: INK, side: BackSide });
  const faint = new MeshBasicMaterial({ color: INK, side: BackSide, transparent: true, opacity: 0.6 });

  function shapeOf(block: Block, extra = 0) {
    const size = block.size.map((side) => side + extra * 2);
    const key = `${block.shape ?? "box"}:${size.map((side) => side.toFixed(3)).join("x")}`;
    let shape = shapes.get(key);
    if (!shape) {
      const [x, y, z] = size;
      shape = block.shape === "ball" ? new SphereGeometry(x / 2, 28, 20) : new RoundedBoxGeometry(x, y, z, 3, Math.min(0.1 + extra, Math.min(x, y, z) * 0.24));
      shapes.set(key, shape);
    }
    return shape;
  }

  function paintOf(block: Block) {
    const key = `${block.shape ?? "box"}:${block.tone}:${block.look ?? "solid"}`;
    let paint = paints.get(key);
    if (!paint) {
      const ghost = block.look === "ghost";
      paint = new MeshToonMaterial({ color: new Color(colorOf(block)), gradientMap: flat, transparent: ghost, opacity: ghost ? 0.3 : 1 });
      if (block.shape !== "ball") drawnFaces(paint, block);
      paints.set(key, paint);
    }
    return paint;
  }

  /** Top, front and side each get their own flat colour, and every edge is inked, just as on paper. */
  function drawnFaces(paint: MeshToonMaterial, block: Block) {
    const { top, front, side } = shadesOf(block);
    const line = block.look === "dim" || block.look === "ghost" ? "#9c8f8f" : INK;
    paint.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { paintTop: { value: new Color(top) }, paintFront: { value: new Color(front) }, paintSide: { value: new Color(side) }, paintLine: { value: new Color(line) } });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vFace;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFace = normal;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vFace;\nuniform vec3 paintTop, paintFront, paintSide, paintLine;")
        .replace("#include <color_fragment>", `#include <color_fragment>
          vec3 face = abs(normalize(vFace));
          vec3 paper = face.y > max(face.x, face.z) ? paintTop : face.z > face.x ? paintFront : paintSide;
          diffuseColor.rgb = mix(paintLine, paper, smoothstep(0.86, 0.97, max(face.x, max(face.y, face.z))));`);
    };
  }

  const pieces = new Map<string, Piece>();
  const wanted = { left: -8, right: 8, top: 6, bottom: -6 };
  const framed = { ...wanted };
  let frameFrom = { ...wanted };
  let frameStart = 0;
  let framedOnce = false;
  let box: Box = { left: -8, top: 6, width: 16, height: 12 };
  let peek = 0;
  let queued = 0;
  let lit: string | null = null;
  const duration = options.still ? 0 : MOVE;

  const request = () => { if (!queued) queued = requestAnimationFrame(draw); };

  function fit() {
    const wide = canvas.clientWidth || 1;
    const high = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(wide, high, false);
    // Same "fit inside" rule as an SVG viewBox, so both stages line up exactly.
    const unit = Math.max(box.width / wide, box.height / high);
    const [cx, cy] = [box.left + box.width / 2, box.top - box.height / 2];
    frameFrom = { ...framed };
    Object.assign(wanted, { left: cx - (wide * unit) / 2, right: cx + (wide * unit) / 2, top: cy + (high * unit) / 2, bottom: cy - (high * unit) / 2 });
    if (!framedOnce) {
      Object.assign(framed, wanted);
      frameFrom = { ...wanted };
      framedOnce = true;
    }
    frameStart = performance.now();
    request();
  }

  function aim() {
    const yaw = VIEW.yaw + peek;
    const away = 80;
    camera.position.set(Math.sin(yaw) * Math.cos(VIEW.pitch) * away, Math.sin(VIEW.pitch) * away, Math.cos(yaw) * Math.cos(VIEW.pitch) * away);
    camera.lookAt(0, 0, 0);
    Object.assign(camera, framed);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  function place(piece: Piece) {
    const { now, solid, line } = piece;
    solid.position.set(now.x, now.y, now.z);
    solid.scale.set(now.sx, now.sy, now.sz);
    line.position.copy(solid.position);
    line.scale.copy(solid.scale);
  }

  function draw(time: number) {
    queued = 0;
    let moving = false;
    const framing = duration ? Math.min(1, (time - frameStart) / duration) : 1;
    for (const side of ["left", "right", "top", "bottom"] as const) framed[side] = frameFrom[side] + (wanted[side] - frameFrom[side]) * ease(Math.max(0, framing));
    if (framing < 1) moving = true;

    for (const [id, piece] of pieces) {
      if (held?.piece === piece) continue;
      const progress = duration ? Math.min(1, Math.max(0, (time - piece.start) / duration)) : 1;
      const part = ease(progress);
      for (const key of ["x", "y", "z", "sx", "sy", "sz"] as const) piece.now[key] = piece.from[key] + (piece.to[key] - piece.from[key]) * part;
      // Pieces are lifted and set down, never dragged through each other.
      const far = Math.hypot(piece.to.x - piece.from.x, piece.to.z - piece.from.z);
      if (far > 0.5) piece.now.y += Math.sin(Math.PI * progress) * Math.min(2.2, 0.5 + far * 0.18);
      place(piece);
      if (progress < 1) moving = true;
      else if (piece.leaving) remove(id);
    }

    aim();
    renderer.render(world, camera);
    const spots = new Map<string, { x: number; y: number }>();
    for (const [id, { now, block }] of pieces) {
      const spot = project([now.x, now.y + (block.size[1] * now.sy) / 2, now.z], { yaw: VIEW.yaw + peek, pitch: VIEW.pitch });
      spots.set(id, spot);
    }
    options.onMove(spots);
    if (moving) request();
  }

  function remove(id: string) {
    const piece = pieces.get(id);
    if (!piece) return;
    world.remove(piece.solid, piece.line);
    pieces.delete(id);
  }

  const edgeOf = (block: Block) => shapeOf(block, lit === block.id ? THICK : LINE);
  function lineOf(block: Block) {
    return block.look === "dim" || block.look === "ghost" ? faint : ink;
  }

  function show(scene: Scene, next: Box) {
    const time = performance.now();
    const opening = !framedOnce;
    box = next;
    if (!scene.blocks.some((block) => block.id === lit && block.tap)) lit = null;
    const staying = new Set(scene.blocks.map((block) => block.id));
    const cutFrom = new Set(scene.blocks.map((block) => block.from).filter(Boolean));
    for (const [id, piece] of pieces) {
      if (staying.has(id) || piece.leaving) continue;
      // A block that became its own parts vanishes under them; anything else shrinks away.
      if (cutFrom.has(id) || [...cutFrom].some((from) => id.startsWith(from!))) { remove(id); continue; }
      Object.assign(piece, { leaving: true, from: { ...piece.now }, to: { ...piece.now, sx: 0.001, sy: 0.001, sz: 0.001 }, start: time });
    }
    scene.blocks.forEach((block, index) => {
      const old = pieces.get(block.id);
      const target = poseOf(block);
      const wait = duration ? Math.min(index * 18, 260) : 0;
      if (old && !old.leaving && (old.block.shape ?? "box") === (block.shape ?? "box")) {
        const ratio = block.size.map((side, axis) => old.block.size[axis] / side);
        old.solid.geometry = shapeOf(block);
        old.solid.material = paintOf(block);
        old.line.geometry = edgeOf(block);
        old.line.material = lineOf(block);
        const from = { ...old.now, sx: old.now.sx * ratio[0], sy: old.now.sy * ratio[1], sz: old.now.sz * ratio[2] };
        const moved = Math.hypot(from.x - target.x, from.y - target.y, from.z - target.z) > 0.01;
        Object.assign(old, { block, from, to: target, start: time + (moved ? wait : 0) });
        old.solid.castShadow = block.look !== "ghost";
        return;
      }
      if (old) remove(block.id);
      const solid = new Mesh(shapeOf(block), paintOf(block));
      const line = new Mesh(edgeOf(block), lineOf(block));
      solid.castShadow = block.look !== "ghost";
      solid.receiveShadow = true;
      solid.userData.id = block.id;
      world.add(solid, line);
      // Cut pieces start touching, so the seam is seen to open; new blocks grow in place.
      const from = opening ? target : block.from ? { ...target, sx: 1.06 } : poseOf(block, 0.001);
      const piece: Piece = { block, solid, line, now: { ...from }, from, to: target, start: time + (block.from ? 0 : wait), leaving: false };
      pieces.set(block.id, piece);
      place(piece);
    });
    fit();
  }

  /* -------------------------------------------------------------- touch */

  const ray = new Raycaster();
  let held: { piece: Piece | null; x: number; y: number; moved: boolean; origin: Pose | null } | null = null;

  function under(event: PointerEvent) {
    const edge = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((event.clientX - edge.left) / edge.width) * 2 - 1, -((event.clientY - edge.top) / edge.height) * 2 + 1), camera);
    const hit = ray.intersectObjects([...pieces.values()].filter((piece) => !piece.leaving).map((piece) => piece.solid))[0];
    const piece = hit ? pieces.get(hit.object.userData.id as string) ?? null : null;
    return piece?.block.tap ? piece : nearest(event.clientX - edge.left, event.clientY - edge.top);
  }

  /** The block to tap closest to a finger that touched none of them. */
  function nearest(x: number, y: number) {
    const unit = (framed.right - framed.left) / (canvas.clientWidth || 1);
    const view = { yaw: VIEW.yaw + peek, pitch: VIEW.pitch };
    let best: Piece | null = null;
    let least = NEAR;
    for (const piece of pieces.values()) {
      if (!piece.block.tap || piece.leaving) continue;
      const points = corners({ at: [piece.now.x, piece.now.y, piece.now.z], size: piece.block.size }).map((corner) => project(corner, view));
      const across = points.map((point) => (point.x - framed.left) / unit);
      const down = points.map((point) => (framed.top - point.y) / unit);
      const away = Math.hypot(Math.max(Math.min(...across) - x, 0, x - Math.max(...across)), Math.max(Math.min(...down) - y, 0, y - Math.max(...down)));
      if (away < least) [best, least] = [piece, away];
    }
    return best;
  }

  const down = (event: PointerEvent) => {
    const piece = under(event);
    held = { piece, x: event.clientX, y: event.clientY, moved: false, origin: piece ? { ...piece.now } : null };
    canvas.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent) => {
    if (!held) {
      canvas.style.cursor = under(event) ? "pointer" : "grab";
      return;
    }
    const [dx, dy] = [event.clientX - held.x, event.clientY - held.y];
    if (!held.moved && Math.hypot(dx, dy) < 8) return;
    held.moved = true;
    if (held.piece && held.origin) {
      const unit = (framed.right - framed.left) / canvas.clientWidth;
      const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(dx * unit);
      const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion).multiplyScalar(-dy * unit);
      const { now } = held.piece;
      now.x = held.origin.x + right.x + up.x;
      now.y = Math.max(held.origin.y + 1.2, held.origin.y + 1.2 + up.y);
      now.z = held.origin.z + right.z + up.z;
      place(held.piece);
    } else {
      peek = Math.max(-0.5, Math.min(0.5, -dx * 0.004));
    }
    request();
  };
  const up = (event: PointerEvent) => {
    if (!held) return;
    const { piece, moved } = held;
    held = null;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (piece) {
      // Let go and it goes home; the lesson decides where home is now.
      Object.assign(piece, { from: { ...piece.now }, start: performance.now() });
      if (event.type === "pointerup") options.onTap(piece.block.tap!);
    } else if (moved) {
      peek = 0;
    }
    request();
  };
  // A finger on a block lifts it; a finger on the empty table still scrolls the page.
  const grab = (event: TouchEvent) => { if (held?.piece) event.preventDefault(); };
  canvas.addEventListener("touchstart", grab, { passive: false });
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  return {
    show,
    highlight(id) {
      lit = id;
      for (const piece of pieces.values()) piece.line.geometry = edgeOf(piece.block);
      request();
    },
    resize: fit,
    dispose() {
      cancelAnimationFrame(queued);
      canvas.removeEventListener("touchstart", grab);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      shapes.forEach((shape) => shape.dispose());
      paints.forEach((paint) => paint.dispose());
      [ink, faint, flat].forEach((item) => item.dispose());
      table.geometry.dispose();
      renderer.dispose();
      // Give the memory back at once: the next question brings a new stage.
      renderer.forceContextLoss();
    },
  };
}
