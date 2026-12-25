import type { SwipeDirection } from './types';

/** Dragging this far (px) always answers. */
export const SWIPE_DISTANCE = 110;
/** A quick flick answers too, from this distance (px) and speed (px/ms). */
const FLICK_DISTANCE = 40;
const FLICK_SPEED = 0.3;

/** What letting go of a card means, or null to put it back: right, left or up. */
export function swipeDirection(dx: number, dy: number, ms: number): SwipeDirection | null {
  const sideways = Math.abs(dx) >= Math.abs(dy);
  const distance = sideways ? Math.abs(dx) : -dy;
  const flick = distance > FLICK_DISTANCE && distance / Math.max(ms, 1) > FLICK_SPEED;
  if (distance <= SWIPE_DISTANCE && !flick) return null;
  if (!sideways) return 'skip';
  return dx > 0 ? 'like' : 'dislike';
}
