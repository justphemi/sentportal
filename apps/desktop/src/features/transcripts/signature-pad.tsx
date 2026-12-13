"use client";

import { useRef, useState, type PointerEvent } from "react";
import { Button } from "../../components/button";
import styles from "./signature-pad.module.css";

const width = 480;
const height = 160;

// a box to sign in with a mouse, trackpad or pen. gives back a png data url
// of the drawing, or null once cleared.
export function SignaturePad({ onChange }: { readonly onChange: (dataUrl: string | null) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  const pointAt = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * width, y: ((event.clientY - box.top) / box.height) * height };
  };

  const start = (event: PointerEvent<HTMLCanvasElement>) => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    isDrawing.current = true;
    const { x, y } = pointAt(event);
    context.lineWidth = 2.5;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#0d0d0d";
    context.beginPath();
    context.moveTo(x, y);
  };

  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    const context = canvas.current?.getContext("2d");
    if (!isDrawing.current || !context) return;
    const { x, y } = pointAt(event);
    context.lineTo(x, y);
    context.stroke();
  };

  const end = () => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    setHasInk(true);
    onChange(canvas.current?.toDataURL("image/png") ?? null);
  };

  const clear = () => {
    canvas.current?.getContext("2d")?.clearRect(0, 0, width, height);
    setHasInk(false);
    onChange(null);
  };

  return (
    <div>
      <canvas
        ref={canvas}
        width={width}
        height={height}
        className={styles.pad}
        aria-label="Signature box: sign here"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
      />
      <div>
        <Button kind="quiet" disabled={!hasInk} onClick={clear}>
          Clear
        </Button>
      </div>
    </div>
  );
}
