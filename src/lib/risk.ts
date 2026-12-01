/**
 * Risk math for a single perpetual position, mirroring how Drift-style
 * isolated-margin liquidation works closely enough for a terminal display:
 *
 * - Maintenance margin requirement = notional * maintenanceMarginRatio
 * - Margin ratio = collateral / notional
 * - Liquidation price solves for the mark price at which the account equity
 *   (collateral + unrealized PnL) equals the maintenance requirement.
 *
 * The maintenance margin ratio used here scales with leverage tier the same
 * way Drift's does (roughly half the initial margin ratio of the tier).
 */

export interface RiskSnapshot {
  notionalUsd: number;
  unrealizedPnlUsd: number;
  equityUsd: number;
  /** equity / notional, percent */
  marginRatioPct: number;
  maintenanceMarginRatioPct: number;
  /** Mark price at which liquidation starts (null when no position) */
  liquidationPrice: number | null;
  /** Percent distance from mark to liquidation price (positive = safe) */
  distanceToLiquidationPct: number | null;
  /** 0 = safe, 1 = caution, 2 = danger */
  healthLevel: 0 | 1 | 2;
  /** Estimated funding cost/receipt per hour at current size, USD */
  fundingPerHourUsd: number;
  /** Estimated funding per day, USD */
  fundingPerDayUsd: number;
}

/** Maintenance margin ratio (fraction) for a leverage tier, Drift-style. */
export function maintenanceMarginRatio(maxLeverage: number): number {
  // Initial margin = 1 / leverage; maintenance is roughly half of that,
  // floored at 0.5% for the biggest markets.
  return Math.max(0.005, 0.5 / Math.max(1, maxLeverage));
}

export function computeRisk(
  position: {
    sizeBase: number;
    entryPrice: number;
    collateralUsd: number;
  },
  markPrice: number,
  maxLeverage: number,
  fundingRateHrPct: number,
): RiskSnapshot {
  const size = position.sizeBase;
  const notional = Math.abs(size) * markPrice;
  const upnl = size * (markPrice - position.entryPrice);
  const equity = position.collateralUsd + upnl;
  const mmr = maintenanceMarginRatio(maxLeverage);

  let liquidationPrice: number | null = null;
  let distancePct: number | null = null;

  if (size !== 0 && notional > 0) {
    // Solve equity(mark) = mmr * notional(mark):
    //   collateral + size*(m - entry) = mmr * |size| * m
    // Long  (size>0): m = (size*entry - collateral) / (size - mmr*size)
    // Short (size<0): symmetric with |size|.
    const s = Math.abs(size);
    if (size > 0) {
      const denom = s * (1 - mmr);
      liquidationPrice = (size * position.entryPrice - position.collateralUsd) / denom;
    } else {
      const denom = s * (1 - mmr);
      liquidationPrice = (s * position.entryPrice + position.collateralUsd) / denom;
    }
    if (liquidationPrice !== null && isFinite(liquidationPrice)) {
      if (liquidationPrice < 0) liquidationPrice = 0;
      distancePct =
        size > 0
          ? ((markPrice - liquidationPrice) / markPrice) * 100
          : ((liquidationPrice - markPrice) / markPrice) * 100;
    }
  }

  const marginRatioPct = notional > 0 ? (equity / notional) * 100 : 100;
  // Funding: longs pay when rate > 0, shorts receive; sign flips for shorts.
  const fundingPerHour = -(Math.sign(size) || 0) * notional * (fundingRateHrPct / 100);

  let health: 0 | 1 | 2 = 0;
  if (distancePct !== null) {
    if (distancePct < 10) health = 2;
    else if (distancePct < 25) health = 1;
  }

  return {
    notionalUsd: notional,
    unrealizedPnlUsd: upnl,
    equityUsd: equity,
    marginRatioPct,
    maintenanceMarginRatioPct: mmr * 100,
    liquidationPrice,
    distanceToLiquidationPct: distancePct,
    healthLevel: health,
    fundingPerHourUsd: fundingPerHour,
    fundingPerDayUsd: fundingPerHour * 24,
  };
}

export function fmtUsd(v: number, digits = 2): string {
  const sign = v < 0 ? '-' : '';
  return `${sign}$${Math.abs(v).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function fmtPct(v: number, digits = 2): string {
  return `${v >= 0 ? '+' : ''}${v.toFixed(digits)}%`;
}
