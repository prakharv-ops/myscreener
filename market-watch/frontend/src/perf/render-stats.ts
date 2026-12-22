/**
 * Counts cell renders so the "only changed cells re-render" requirement can be measured, not just claimed.
 * Open the app with ?stats=1 to see it live; otherwise it is switched off and costs one boolean check.
 */
export const statsEnabled = typeof location !== 'undefined' && new URLSearchParams(location.search).has('stats');

let cellRenders = 0;

export const countCellRender = (): void => {
  if (statsEnabled) cellRenders += 1;
};

export const readCellRenders = (): number => cellRenders;
