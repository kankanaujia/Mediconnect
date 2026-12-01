"use client";

import Lenis from "@studio-freight/lenis";
import { useEffect } from "react";

let activeLenis: Lenis | null = null;

/** Jumps to the top of the page. Native smooth scrolling is overridden by Lenis, so jump instantly and keep Lenis in sync. */
export function scrollToTop() {
  window.scrollTo({ top: 0, behavior: "instant" });
  activeLenis?.scrollTo(0, { immediate: true });
}

export default function SmoothScroll({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
   const lenis = new Lenis({
  duration: 1.4,
  smoothWheel: true,
});

    function raf(time: number) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }

    requestAnimationFrame(raf);
    activeLenis = lenis;

    return () => {
      activeLenis = null;
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}