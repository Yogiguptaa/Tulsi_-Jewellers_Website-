/** CinematicIntro — a short, on-brand opening for the home page.
 *
 * It is a full-screen overlay (not a video file): the wordmark, a gold ornament
 * and the Hindi tagline fade in over deep maroon, then it leaves on its own
 * after a few seconds. It plays once per browser, can be skipped at any moment,
 * and can be replayed from the footer.
 *
 * Accessibility: it is decorative, so it disappears on a click or a key press,
 * it does not trap focus, and it is skipped entirely when the visitor prefers
 * reduced motion.
 */

"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

type Props = {
  /** Bilingual tagline shown beneath the wordmark. */
  tagline?: { en: string; hi: string };
};

const STORAGE_KEY = "tulsi_intro_shown";
const SESSION_KEY = "tulsi_intro_seen";
const REPLAY_EVENT = "tulsi:intro-replay";
const SHOW_MS = 4200;

function alreadyShown(): boolean {
  try {
    // A deliberate dismissal is permanent; otherwise it plays once per session.
    if (window.localStorage.getItem(STORAGE_KEY) === "dismissed") return true;
    return window.sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

export function CinematicIntro({ tagline }: Props) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(() => !alreadyShown());

  const dismiss = useCallback(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, "dismissed");
    } catch {
      // Private mode or storage disabled: the intro simply plays again next time.
    }
    setShown(false);
  }, []);

  // Mark it seen for this session, auto-close, and listen for a replay request.
  useEffect(() => {
    try {
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // Storage disabled: the intro simply plays again on the next page load.
    }
    const timer = window.setTimeout(() => setShown(false), SHOW_MS);
    const replay = () => setShown(true);
    window.addEventListener(REPLAY_EVENT, replay);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(REPLAY_EVENT, replay);
    };
  }, []);

  // A key press closes it, so nobody is stuck behind an overlay.
  useEffect(() => {
    if (!shown) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter" || event.key === " ") dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shown, dismiss]);

  // Unmount immediately when closed: a lingering invisible fixed layer would
  // swallow clicks on the page underneath.
  if (reduceMotion || !shown) return null;

  return (
    <motion.div
      key="intro"
      role="presentation"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-maroon"
      onClick={dismiss}
    >
          <button
            type="button"
            onClick={dismiss}
            aria-label="Close the introduction"
            className="absolute right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-champagne/40 text-champagne/80 transition-colors hover:bg-maroon-700 hover:text-champagne"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.8, ease: "easeOut" }}
            className="px-6 text-center"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.34em] text-gold-200">
              Trust · Tradition · Timeless Beauty
            </p>
            <p className="mt-4 font-[family-name:var(--font-display)] text-4xl leading-tight text-offwhite sm:text-6xl">
              Tulsi Jewellers
            </p>
            <span className="ornament mx-auto mt-5 text-gold-300" aria-hidden="true" />
            {tagline?.hi ? (
              <p className="mt-5 text-base italic text-champagne/90 sm:text-lg">{tagline.hi}</p>
            ) : null}
            {tagline?.en ? (
              <p className="mt-1 text-xs uppercase tracking-[0.2em] text-champagne/60">
                {tagline.en}
              </p>
            ) : null}
      </motion.div>
    </motion.div>
  );
}

/**
 * Footer control. The overlay listens on a window event, so the replay button
 * can stay a plain button without sharing React state with the overlay.
 */
export function useIntroReplay() {
  const handleReplay = useCallback(() => {
    window.dispatchEvent(new Event(REPLAY_EVENT));
  }, []);
  return { handleReplay };
}
