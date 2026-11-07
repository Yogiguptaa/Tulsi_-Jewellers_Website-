"use client";

import { useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import Photo from "@/components/catalogue/Photo";
import { imageFor, type MediaAsset } from "@/lib/catalogue/images";

/**
 * CraftVideo — one muted, looping workshop clip with a poster.
 *
 * Behaviour, in order of importance:
 *  • With no clip supplied (the current state — no genuinely hands-only
 *    goldsmith footage exists in the licensed library), it renders the poster
 *    photograph alone. No empty frame, no play button that does nothing.
 *  • `prefers-reduced-motion: reduce` keeps the poster and never downloads the
 *    video at all.
 *  • The video is muted, loops, plays inline and starts paused, so nothing
 *    plays sound by surprise and a phone does not download a large file on a
 *    data connection until the visitor presses play.
 *  • A visible pause/play button is always present when a clip exists.
 */
export default function CraftVideo({
  video,
  posterKey,
  alt,
  className = "",
  sizes = "(min-width: 1024px) 60vw, 92vw",
}: {
  /** Manifest video entry, or null when the showroom has supplied no clip. */
  video: MediaAsset | null;
  /** Manifest key for the still poster. */
  posterKey: string;
  alt: string;
  className?: string;
  sizes?: string;
}) {
  const reduceMotion = useReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const still = imageFor(posterKey);

  const canPlay = Boolean(video) && !reduceMotion;

  function toggle() {
    const element = videoRef.current;
    if (!element) return;
    if (element.paused) {
      void element.play();
    } else {
      element.pause();
    }
  }

  if (!canPlay) {
    return (
      <div className={`relative h-full w-full ${className}`}>
        <Photo image={still} alt={alt} sizes={sizes} className="h-full w-full object-cover" />
      </div>
    );
  }

  const type = video!.src.endsWith(".webm") ? "video/webm" : "video/mp4";
  const poster = video!.poster ? imageFor(video!.poster) : still;

  return (
    <div className={`group relative h-full w-full overflow-hidden ${className}`}>
      <video
        ref={videoRef}
        className="photo-warm h-full w-full object-cover"
        muted
        loop
        playsInline
        preload="none"
        poster={poster.src}
        aria-label={alt}
        width={video!.width}
        height={video!.height}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        <source src={video!.src} type={type} />
      </video>
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pause the craft clip" : "Play the craft clip"}
        className="absolute bottom-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-full border border-champagne/70 bg-maroon/85 text-champagne shadow-lift backdrop-blur transition-colors hover:bg-maroon"
      >
        {playing ? (
          <Pause className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Play className="h-5 w-5 translate-x-0.5" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
