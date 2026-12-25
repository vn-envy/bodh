import { bounds, project, type Block, type Scene, type Vec } from "../../lib/blocks";
import { Tags } from "./Tags";
import { INK, shadesOf } from "./palette";

type Point = Readonly<{ x: number; y: number }>;

const low = ({ at, size }: Block, axis: 0 | 1 | 2) => at[axis] - size[axis] / 2;
const high = ({ at, size }: Block, axis: 0 | 1 | 2) => at[axis] + size[axis] / 2;

/** Far blocks first. For boxes that do not overlap, one separating face is enough to decide. */
function behind(a: Block, b: Block) {
  const slack = 1e-6;
  if (high(a, 1) <= low(b, 1) + slack) return true;
  if (high(b, 1) <= low(a, 1) + slack) return false;
  if (high(a, 2) <= low(b, 2) + slack) return true;
  if (high(b, 2) <= low(a, 2) + slack) return false;
  return high(a, 0) <= low(b, 0) + slack;
}

function farToNear(blocks: readonly Block[]) {
  const waiting = [...blocks];
  const sorted: Block[] = [];
  while (waiting.length > 0) {
    const index = waiting.findIndex((candidate) => waiting.every((other) => other === candidate || !behind(other, candidate)));
    sorted.push(...waiting.splice(Math.max(0, index), 1));
  }
  return sorted;
}

const path = (points: readonly Point[]) => points.map(({ x, y }) => `${x.toFixed(2)},${(-y).toFixed(2)}`).join(" ");

function Solid({ block, onTap }: { block: Block; onTap?: (action: string) => void }) {
  const [x0, x1, y0, y1, z0, z1] = [low(block, 0), high(block, 0), low(block, 1), high(block, 1), low(block, 2), high(block, 2)];
  const at = (...point: Vec) => project(point);
  const { top, front, side } = shadesOf(block);
  const line = { stroke: INK, strokeWidth: 0.09, strokeLinejoin: "round" as const, strokeDasharray: block.look === "ghost" ? "0.3 0.22" : undefined, fillOpacity: block.look === "ghost" ? 0.35 : 1 };
  const tap = block.tap && onTap ? { onClick: () => onTap(block.tap!), style: { cursor: "pointer" } } : {};
  if (block.shape === "ball") {
    const centre = project(block.at);
    const radius = block.size[0] / 2;
    return (
      <g {...tap}>
        <circle cx={centre.x} cy={-centre.y} r={radius} fill={front} {...line} />
        <circle cx={centre.x - radius * 0.3} cy={-centre.y - radius * 0.35} r={radius * 0.26} fill={top} />
      </g>
    );
  }
  return (
    <g {...tap}>
      {/* A thin block gets a wider place to touch. */}
      {block.tap && x1 - x0 < 1 && <polygon points={path([at(x0, y1, z0), at(x1, y1, z0), at(x1, y0, z1), at(x0, y0, z1)])} fill="none" stroke="transparent" strokeWidth={1.4} pointerEvents="all" />}
      <polygon points={path([at(x0, y1, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y1, z1)])} fill={top} {...line} />
      <polygon points={path([at(x0, y0, z1), at(x1, y0, z1), at(x1, y1, z1), at(x0, y1, z1)])} fill={front} {...line} />
      <polygon points={path([at(x1, y0, z0), at(x1, y0, z1), at(x1, y1, z1), at(x1, y1, z0)])} fill={side} {...line} />
    </g>
  );
}

/** The same scene without WebGL: drawn at once, on the server, on any phone. */
export function FlatStage({ scene, box, onTap, named = false }: { scene: Scene; named?: boolean; box?: Readonly<{ left: number; top: number; width: number; height: number }>; onTap?: (action: string) => void }) {
  const edge = bounds(scene);
  const pad = 0.6;
  const view = box ?? { left: edge.left - pad, top: edge.top + pad, width: edge.right - edge.left + 2 * pad, height: edge.top - edge.bottom + 2 * pad };
  return (
    <svg className="flat-stage" viewBox={`${view.left} ${-view.top} ${view.width} ${view.height}`} aria-hidden="true">
      {farToNear(scene.blocks).map((block) => <Solid block={block} onTap={onTap} key={block.id} />)}
      {named && <Tags scene={scene} />}
    </svg>
  );
}
