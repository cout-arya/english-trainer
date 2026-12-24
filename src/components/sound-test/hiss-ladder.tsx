"use client";

import { useEffect, useRef } from "react";
import { HISS_RANGE } from "@/lib/speech/hiss";
import type { Sound } from "@/lib/words";

const { low, high } = HISS_RANGE;
const toPercent = (hz: number) =>
  Math.max(2, Math.min(98, ((high - hz) / (high - low)) * 100));

export type Mark = { id: string; hz: number; heard: Sound };

/** Shows how high each hiss sits: S near the top, SH lower down. */
export function HissLadder({
  marks,
  latest,
  analyser,
}: {
  marks: Mark[];
  latest: string | null;
  analyser: AnalyserNode | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const draw = canvas?.getContext("2d");
    if (!canvas || !draw) return;
    if (!analyser) {
      draw.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    const bins = new Uint8Array(analyser.frequencyBinCount);
    const binHz = analyser.context.sampleRate / analyser.fftSize;
    const rows = 56;
    draw.fillStyle = getComputedStyle(canvas).color;
    let frame = 0;
    const paint = () => {
      analyser.getByteFrequencyData(bins);
      draw.clearRect(0, 0, canvas.width, canvas.height);
      const rowHeight = canvas.height / rows;
      for (let row = 0; row < rows; row++) {
        const topHz = high - (row / rows) * (high - low);
        const from = Math.floor((topHz - (high - low) / rows) / binHz);
        const to = Math.ceil(topHz / binHz);
        let level = 0;
        for (let bin = from; bin < to; bin++) level = Math.max(level, bins[bin] ?? 0);
        const width = (Math.max(0, level - 60) / 195) * canvas.width;
        draw.fillRect(0, row * rowHeight, width, rowHeight - 2);
      }
      frame = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(frame);
  }, [analyser]);

  const lanes: { sound: Sound; label: string }[] = [
    { sound: "s", label: "Heard S" },
    { sound: "sh", label: "Heard SH" },
  ];

  return (
    <figure className="w-full">
      <div className="relative h-72 border-y-2 border-ink lg:h-[26rem]">
        <canvas
          ref={canvasRef}
          width={480}
          height={832}
          aria-hidden
          className="absolute inset-y-0 left-0 h-full w-1/2 text-live"
        />
        <span className="absolute left-0 top-2 text-sm">Higher hiss</span>
        <span className="absolute bottom-2 left-0 text-sm">Lower hiss</span>
        <div className="absolute inset-y-0 right-0 grid w-1/2 grid-cols-2">
          {lanes.map(({ sound }) => (
            <div key={sound} className="relative border-l border-line">
              {marks
                .filter((mark) => mark.heard === sound)
                .map((mark) => (
                  <span
                    key={mark.id}
                    title={`${mark.id}, ${(mark.hz / 1000).toFixed(1)} kHz`}
                    style={{ top: `${toPercent(mark.hz)}%` }}
                    className={`absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                      sound === "s" ? "bg-ess" : "bg-esh"
                    } ${mark.id === latest ? "h-2 w-12" : "h-1 w-7 opacity-55"}`}
                  />
                ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex text-sm font-bold">
        <span className="w-1/2" />
        {lanes.map(({ sound, label }) => (
          <span
            key={sound}
            className={`w-1/4 text-center ${sound === "s" ? "text-ess" : "text-esh"}`}
          >
            {label}
          </span>
        ))}
      </div>
      <figcaption className="mt-4 text-soft">
        S is a high hiss and SH is a lower one. When your two sounds are clear,
        the S marks sit above the SH marks.
      </figcaption>
    </figure>
  );
}
