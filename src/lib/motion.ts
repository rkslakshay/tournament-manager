/** The curve of nearly every movement: quick to start, soft to stop. The same as --ease-out. */
export const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/** In milliseconds, the same as the --t-* durations in globals.css. */
export const T = { base: 280, move: 460, show: 760 } as const;

/** This person asked their device for less motion. */
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Plays an animation from code. Does nothing for those who prefer less motion. */
export function play(
  element: Element,
  frames: Keyframe[],
  options: KeyframeAnimationOptions,
): Animation | undefined {
  return still() ? undefined : element.animate(frames, { easing: EASE, ...options });
}

/** A number on its way from one value to another; `at` runs from 0 to 1. */
export function between(from: number, to: number, at: number): number {
  return Math.round(from + (to - from) * (1 - (1 - at) ** 3));
}
