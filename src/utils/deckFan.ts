// The fanned deck of cards CardSwap spreads in Overview (How I Design,
// Service Domains) and For You (Shipped): each card further back turned
// FAN_STEP degrees more about its foot; the front card level, so it keeps
// its stage's tilt.
export const DECK_SIZE = 6;
export const STEP_MS = 3400;
export const FAN_STEP = 2;
export const DECK_TILTS = Array.from({ length: DECK_SIZE }, (_, i) => i * FAN_STEP);
export const DECK_FAN = {
  cardDistance: 4, verticalDistance: 8, skewAmount: 0,
  tilts: DECK_TILTS, pivot: '20% 100%', delay: STEP_MS,
};
