"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { bounds, type Scene } from "../../lib/blocks";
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
export function Stage({ scene, onTap, tapNames }: {
  scene: Scene;
  onTap?: (action: string) => void;
  /** Spoken names for blocks that can be tapped, so they can be reached without sight or touch. */
  tapNames?: (action: string, index: number) => string;
}) {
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

  const taps = onTap ? scene.blocks.filter((block) => block.tap) : [];
  const [left, top, width, height] = [box.left, box.top, box.width, box.height];
  return (
    <div className={`stage ${live ? "stage-live" : ""}`}>
      <FlatStage scene={scene} box={box} onTap={onTap} />
      <canvas ref={canvasRef} aria-hidden="true" />
      <svg className="stage-tags" ref={tagsRef} viewBox={`${left} ${-top} ${width} ${height}`} aria-hidden="true"><Tags scene={scene} /></svg>
      {taps.length > 0 && (
        <div className="unseen">
          {taps.map((block, index) => (
            <button
              type="button"
              onClick={() => onTap?.(block.tap!)}
              onFocus={() => stageRef.current?.highlight(block.id)}
              onBlur={() => stageRef.current?.highlight(null)}
              key={block.id}
            >
              {tapNames?.(block.tap!, index) ?? `${block.tag ?? ""} ${index + 1}`}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
