"use client";

import { useEffect, useRef, type RefObject } from "react";

interface PointerTiltOptions {
  /** Inclinaison maximale appliquée à la scène, en degrés. */
  maxTilt?: number;
}

/**
 * Suit le pointeur au-dessus d'un élément et publie sa position dans des
 * variables CSS. Aucun état React n'est mis à jour : le rendu reste stable et
 * l'animation est portée par le compositeur.
 *
 * Le suivi est désactivé au pointeur grossier et quand l'utilisateur demande
 * une réduction des animations.
 */
export function usePointerTilt<T extends HTMLElement>({
  maxTilt = 8,
}: PointerTiltOptions = {}): RefObject<T | null> {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }

    const coarsePointer = window.matchMedia("(pointer: coarse)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (coarsePointer.matches || reducedMotion.matches) {
      return;
    }

    let frame = 0;

    const publish = (tiltX: number, tiltY: number, pointerX: number, pointerY: number) => {
      element.style.setProperty("--tilt-x", tiltX.toFixed(2));
      element.style.setProperty("--tilt-y", tiltY.toFixed(2));
      element.style.setProperty("--pointer-x", `${pointerX.toFixed(1)}px`);
      element.style.setProperty("--pointer-y", `${pointerY.toFixed(1)}px`);
    };

    const schedule = (task: () => void) => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(task);
    };

    const handleMove = (event: PointerEvent) => {
      const bounds = element.getBoundingClientRect();
      if (bounds.width === 0 || bounds.height === 0) {
        return;
      }

      const offsetX = event.clientX - bounds.left;
      const offsetY = event.clientY - bounds.top;
      const ratioX = offsetX / bounds.width - 0.5;
      const ratioY = offsetY / bounds.height - 0.5;

      schedule(() => publish(-ratioY * maxTilt, ratioX * maxTilt, offsetX, offsetY));
    };

    const handleEnter = () => {
      element.dataset.pointer = "active";
    };

    const handleLeave = () => {
      delete element.dataset.pointer;
      schedule(() => publish(0, 0, 0, 0));
    };

    element.addEventListener("pointerenter", handleEnter);
    element.addEventListener("pointermove", handleMove);
    element.addEventListener("pointerleave", handleLeave);

    return () => {
      window.cancelAnimationFrame(frame);
      element.removeEventListener("pointerenter", handleEnter);
      element.removeEventListener("pointermove", handleMove);
      element.removeEventListener("pointerleave", handleLeave);
      delete element.dataset.pointer;
    };
  }, [maxTilt]);

  return ref;
}
