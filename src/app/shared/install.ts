/** An iPhone or iPad. iPads say they are a Mac, but no Mac has a touch screen. */
export function isIos(nav: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'> = navigator): boolean {
  return /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
}

/**
 * On an iPhone, still in the browser. The app on the home screen keeps its own
 * data, apart from Safari's, so it is better installed before logging anything.
 */
export function canInstallOnIos(): boolean {
  return isIos() && !matchMedia('(display-mode: standalone)').matches;
}
