/** Shorter than this is a browser bar coming or going, not a keyboard. */
const KEYBOARD = 150;

/** Whether the on-screen keyboard takes part of a screen that is `full` high without it. */
export const keyboardOpen = (full: number, now: number): boolean => full - now > KEYBOARD;

/** A phone or tablet: focus means a keyboard on the screen. */
const touch = (): boolean => matchMedia('(pointer: coarse)').matches;

/**
 * Takes the focus out of a box that is about to leave the page. iOS keeps the
 * fixed bars shifted up when a focused box is removed with the keyboard open.
 */
export function closeKeyboard(): void {
  if (touch() && document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

/**
 * Marks the page with .typing while the on-screen keyboard is open, so the
 * bottom bar leaves its place, and after it closes puts back what iOS 26 leaves
 * out of place: there the fixed bars can stay as high as the keyboard was, until
 * the next scroll. Returns how to stop.
 */
export function watchKeyboard(): () => void {
  const view = window.visualViewport;
  if (!view || !touch()) return () => undefined;
  let width = view.width, full = view.height, typing = false;
  const settle = () => {
    if (typing || view.scale !== 1) return;
    const y = window.scrollY;
    window.scrollTo(window.scrollX, y > 0 ? y - 1 : 1);
    window.scrollTo(window.scrollX, y);
  };
  const resized = () => {
    if (view.scale !== 1) return; // zoomed in, not a keyboard
    if (view.width !== width) { width = view.width; full = view.height; } // turned around
    full = Math.max(full, view.height);
    const open = keyboardOpen(full, view.height);
    if (open === typing) return;
    typing = open;
    document.documentElement.classList.toggle('typing', open);
    // Once now and once after the keyboard's animation.
    if (!open) { requestAnimationFrame(settle); setTimeout(settle, 350); }
  };
  view.addEventListener('resize', resized);
  return () => { view.removeEventListener('resize', resized); document.documentElement.classList.remove('typing'); };
}
