import { LABEL_ROOM, VIEW, lettering, project, type Block, type Scene } from "../../lib/blocks";
import { INK } from "./palette";

/** Half the seam between two pieces, so a name does not peep out where two pieces above it meet. */
const SEAM = 0.1;
const covers = (above: Block, below: Block) => above.id !== below.id && above.look !== "ghost"
  && above.at[1] - above.size[1] / 2 >= below.at[1] + below.size[1] / 2 - 0.05
  && Math.abs(above.at[0] - below.at[0]) < above.size[0] / 2 + SEAM
  && Math.abs(above.at[2] - below.at[2]) < above.size[2] / 2;

/** Where a tag sits: the middle of the top face, in the same units as the scene. */
export function tagSpot(at: Block["at"], high: number, view = VIEW) {
  return project([at[0], at[1] + high / 2, at[2]], view);
}

function Mark({ text, room }: { text: string; room: number }) {
  const { whole, top, bottom, size, wide } = lettering(text, room);
  if (!bottom) return <text style={{ fontSize: size }} y={size * 0.36}>{whole}</text>;
  const half = Math.max(top.length, bottom.length) * size * 0.34;
  const middle = wide / 2 - half;
  return (
    <>
      {whole && <text style={{ fontSize: size * 1.3 }} x={middle - half - size * (0.4 * whole.length + 0.12)} y={size * 0.46}>{whole}</text>}
      <text style={{ fontSize: size }} x={middle} y={-size * 0.14}>{top}</text>
      <line x1={middle - half} x2={middle + half} y1={0} y2={0} stroke={INK} strokeWidth={size * 0.09} />
      <text style={{ fontSize: size }} x={middle} y={size * 0.86}>{bottom}</text>
    </>
  );
}

/** Short names on blocks and free labels, drawn above either stage. */
export function Tags({ scene }: { scene: Scene }) {
  return (
    <>
      {scene.blocks.filter((block) => block.tag && !scene.blocks.some((other) => covers(other, block))).map((block) => {
        const spot = tagSpot(block.at, block.size[1]);
        return (
          <g className="tag" data-block={block.id} transform={`translate(${spot.x.toFixed(3)} ${(-spot.y).toFixed(3)})`} opacity={block.look === "dim" ? 0.55 : 1} key={block.id}>
            <Mark text={block.tag!} room={block.size[0] * Math.cos(VIEW.yaw) * 0.86} />
          </g>
        );
      })}
      {(scene.labels ?? []).map((label) => {
        const spot = project(label.at);
        return <g className="tag" transform={`translate(${spot.x.toFixed(3)} ${(-spot.y).toFixed(3)})`} key={label.id}><Mark text={label.text} room={LABEL_ROOM} /></g>;
      })}
    </>
  );
}
