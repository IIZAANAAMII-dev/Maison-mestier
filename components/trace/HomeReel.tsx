"use client";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { homeReelMedia, mountHomeReel } from "../../lib/motion/homeReel";
import "./home-reel.css";

export default function HomeReel({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = root.current!;
    const media = window.matchMedia(homeReelMedia);
    let unmount: (() => void) | undefined;
    const update = () => {
      unmount?.();
      unmount = media.matches ? mountHomeReel(el) : undefined;
    };
    update();
    media.addEventListener("change", update);
    return () => { media.removeEventListener("change", update); unmount?.(); };
  }, []);
  return <div className="home-reel" ref={root}><div className="home-reel-stage">{children}</div></div>;
}
