import type { Drill } from "@/lib/drills";
import type { SoundResult } from "@/lib/speech/classify";

const MARKS: Record<SoundResult, string> = {
  clear: "",
  swapped: "underline decoration-wavy decoration-[0.06em] underline-offset-[0.16em]",
  unsure: "underline decoration-dotted decoration-[0.06em] underline-offset-[0.16em]",
};

/**
 * Shows the drill with S letters in blue and SH letters in red. After scoring,
 * swapped sounds get a wavy line and unsure ones a dotted line.
 */
export function DrillText({
  drill,
  results,
}: {
  drill: Drill;
  results: SoundResult[][] | null;
}) {
  return (
    <p
      data-testid="drill"
      className={`font-display font-bold leading-[1.2] tracking-tight ${
        drill.level === "phrase"
          ? "text-[clamp(2.5rem,8vw,5.5rem)]"
          : "text-[clamp(1.875rem,5vw,3.5rem)]"
      }`}
    >
      {drill.words.map((word, w) => {
        let sound = -1;
        return (
          <span key={w}>
            {w > 0 && " "}
            <span className="inline-block">
              {word.pieces.map((piece, p) => {
                if (!piece.sound) return <span key={p}>{piece.text}</span>;
                sound++;
                const result = results?.[w]?.[sound];
                return (
                  <span
                    key={p}
                    className={`${piece.sound === "s" ? "text-ess" : "text-esh"} ${
                      result ? MARKS[result] : ""
                    }`}
                  >
                    {piece.text}
                  </span>
                );
              })}
            </span>
          </span>
        );
      })}
    </p>
  );
}
