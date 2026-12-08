export const DIG_STATS = {
  careerVolumeBillions: 1.6,
  squareFeetSoldMillions: 12.7,
  states: 35,
  lowestCapRatePercent: 2.56,
  rankInCategoryOC: 1,
  closedDeals: 362,
} as const;

export const careerVolumeText = `$${DIG_STATS.careerVolumeBillions.toFixed(1)}B`;
export const squareFeetSoldText = `${DIG_STATS.squareFeetSoldMillions.toFixed(1)}M`;
export const statesText = `${DIG_STATS.states} States`;
export const statesPlusText = `${DIG_STATS.states}+ states`;
export const lowestCapRateText = `${DIG_STATS.lowestCapRatePercent.toFixed(2)}%`;
export const rankInCategoryText = `#${DIG_STATS.rankInCategoryOC}`;
