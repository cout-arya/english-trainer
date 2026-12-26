"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { check } from "../request";

/** Asks for the feedback on three rounds, and shows it when it is ready. */
export function ReviewMaker({ id }: { id: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const working = useRef(false);

  const make = useCallback(async () => {
    if (working.current) return;
    working.current = true;
    setError(null);
    try {
      await check(fetch(`/api/rounds/${id}/review`, { method: "POST" }));
      router.refresh();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      working.current = false;
    }
  }, [id, router]);

  useEffect(() => {
    // Waits a moment, because React runs effects twice during development.
    const timer = setTimeout(() => void make());
    return () => clearTimeout(timer);
  }, [make]);

  return error ? (
    <div className="mt-10 max-w-[60ch] border-l-4 border-ink pl-5 text-lg">
      <p role="alert"><strong>Your feedback is not ready.</strong> {error}</p>
      <button type="button" className="btn-quiet mt-3" onClick={() => void make()}>Try again</button>
    </div>
  ) : (
    <p role="status" className="mt-10 border-l-4 border-ink pl-5 text-lg">Reading your answer. This takes about 10 seconds.</p>
  );
}
