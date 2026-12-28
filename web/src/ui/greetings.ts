// The lead line of the pause menu's Home page (ui/menu.ts `pause`): one of a few, picked at random each time. The plain line is
// always first, so it still turns up. Pure, so web/test/home-text.test.mjs can check it. To add a line: a string here.

export const PAUSED = [
  'Take your time. Press Esc or Resume when you are ready.',
  'Take your time. Nothing here is on fire. Yet.',
  'Your world saved itself. You can stop checking.',
  'No enemies here. The only thing coming for you is a backlog.',
];

/** One line; `random` is a number from 0 up to (not including) 1. */
export function greeting(random: number = Math.random()): string {
  return PAUSED[Math.min(PAUSED.length - 1, Math.floor(random * PAUSED.length))];
}
