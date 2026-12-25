import { describe, expect, it } from 'vitest';
import { swipeDirection, titleSize } from './index';

describe('swipeDirection', () => {
  it.each([
    ['a long drag right', 111, 0, 2000, 'like'],
    ['a long drag left', -111, 0, 2000, 'dislike'],
    ['a long drag up', 0, -111, 2000, 'skip'],
    ['a quick flick right', 50, 5, 100, 'like'],
    ['a quick flick left', -50, 5, 100, 'dislike'],
    ['a quick flick up', 10, -50, 100, 'skip'],
    ['the longer side wins', 130, -120, 500, 'like'],
    ['a slow short drag', 100, 0, 2000, null],
    ['a tap that moved a little', 20, 0, 10, null],
    ['a drag down', 0, 300, 100, null],
    ['nothing at all', 0, 0, 0, null],
  ])('%s', (_name, dx, dy, ms, direction) => {
    expect(swipeDirection(dx, dy, ms)).toBe(direction);
  });
});

it('titleSize gives long titles smaller letters', () => {
  expect(['Mula', 'El castillo ambulante y otros', 'x'.repeat(60)].map(titleSize)).toEqual([
    'short',
    'medium',
    'long',
  ]);
});
