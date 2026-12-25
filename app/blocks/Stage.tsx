"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { bounds, type Scene } from "../../lib/blocks";
import { describe, placeOf } from "../../lib/describe";
import { t } from "../../lib/text";
import { useLanguage } from "../ui/language";
import { FlatStage } from "./FlatStage";
import { Tags } from "./Tags";
import type { Box, Stage3D } from "./stage3d";

function frameOf(scene: Scene): Box {
  const edge = bounds(scene);
  const [pad, least] = [0.45, 10];
  const wide = Math.max(least, edge.right - edge.left + pad * 2);
  const high = edge.top - edge.bottom + pad * 2;
  return { left: (edge.left + edge.right - wide) / 2, top: edge.top + pad, width: wide, height: high };
}

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Shows a scene. The flat drawing appears at once; the 3D stage fades in over it
 * when WebGL is there, and if it never is, nothing is lost.
 */
export function Stage({ scene, onTap, picked }: {
  scene: Scene;
  onTap?: (action: string) => void;
  /** What has been chosen so far, for questions where tapping again takes it back. */
  picked?: readonly string[];
}) {
  const { say } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tagsRef = useRef<SVGSVGElement>(null);
  const stageRef = useRef<Stage3D | null>(null);
  const tapRef = useRef(onTap);
  const [live, setLive] = useState(false);
  const box = useMemo(() => frameOf(scene), [scene]);
  const latest = useRef({ scene, box });

  useBrowserLayoutEffect(() => {
    tapRef.current = onTap;
    latest.current = { scene, box };
    stageRef.current?.show(scene, box);
  }, [scene, box, onTap]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!canvas || saveData) return;
    let gone = false;
    let watcher: ResizeObserver | null = null;
    import("./stage3d").then(({ createStage3D }) => {
      if (gone) return;
      const stage = createStage3D(canvas, {
        onTap: (action) => tapRef.current?.(action),
        still: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        onMove: (spots) => tagsRef.current?.querySelectorAll<SVGGElement>("[data-block]").forEach((tag) => {
          const spot = spots.get(tag.dataset.block!);
          if (spot) tag.setAttribute("transform", `translate(${spot.x.toFixed(3)} ${(-spot.y).toFixed(3)})`);
        }),
      });
      stageRef.current = stage;
      stage.show(latest.current.scene, latest.current.box);
      watcher = new ResizeObserver(() => stage.resize());
      watcher.observe(canvas);
      setLive(true);
      // A phone short of memory may take the 3D stage away for a while; the flat drawing stands in.
      canvas.addEventListener("webglcontextlost", () => { if (!gone) setLive(false); });
      canvas.addEventListener("webglcontextrestored", () => { stage.resize(); setLive(true); });
    }).catch(() => {
      // No WebGL here: the flat drawing stays, and taps work on it too.
    });
    return () => {
      gone = true;
      watcher?.disconnect();
      stageRef.current?.dispose();
      stageRef.current = null;
    };
  }, []);

  // Within a step a chosen block's button may go away; the focus then moves to its neighbour, not back to the top of the page.
  const choicesRef = useRef<HTMLDivElement>(null);
  const chosen = useRef<number | null>(null);
  useEffect(() => {
    const buttons = choicesRef.current?.querySelectorAll("button");
    if (chosen.current !== null && buttons?.length && (!document.activeElement || document.activeElement === document.body)) buttons[Math.min(chosen.current, buttons.length - 1)].focus({ preventScroll: true });
    chosen.current = null;
  }, [scene]);

  // One button for each choice, however many blocks it is made of, for a child who cannot see or touch the blocks.
  const taps = onTap ? scene.blocks.filter((block, index) => block.tap && scene.blocks.findIndex(({ tap }) => tap === block.tap) === index) : [];
  const nameOf = (tap: string, index: number) => {
    const tag = scene.blocks.find((block) => block.tap === tap && block.tag)?.tag;
    const place = placeOf(taps[index]);
    return `${tag ? `${tag}, ` : place ? `${say(place)}, ` : ""}${say(t(`टुकड़ा ${index + 1}`, `Piece ${index + 1}`))}`;
  };
  const [left, top, width, height] = [box.left, box.top, box.width, box.height];
  return (
    <div className={`stage ${live ? "stage-live" : ""}`}>
      <FlatStage scene={scene} box={box} onTap={onTap} />
      <canvas ref={canvasRef} aria-hidden="true" />
      <svg className="stage-tags" ref={tagsRef} viewBox={`${left} ${-top} ${width} ${height}`} aria-hidden="true"><Tags scene={scene} /></svg>
      <p className="unseen">{say(describe(scene))}</p>
      {taps.length > 0 && (
        <div className="unseen" ref={choicesRef}>
          {taps.map((block, index) => (
            <button
              type="button"
              aria-pressed={picked?.includes(block.tap!)}
              onClick={() => { chosen.current = index; onTap?.(block.tap!); }}
              onFocus={() => stageRef.current?.highlight(block.id)}
              onBlur={() => stageRef.current?.highlight(null)}
              key={block.id}
            >
              {nameOf(block.tap!, index)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
