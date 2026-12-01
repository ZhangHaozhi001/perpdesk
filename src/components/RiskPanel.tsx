import type { MarketInfo, Position } from '../lib/types';
import { computeRisk, fmtPct, fmtUsd } from '../lib/risk';

const HEALTH = [
  { label: 'SAFE', cls: 'safe' },
  { label: 'CAUTION', cls: 'caution' },
  { label: 'DANGER', cls: 'danger' },
] as const;

export default function RiskPanel({
  position,
  market,
}: {
  position: Position | null;
  market: MarketInfo | null;
}) {
  if (!position || !market) {
    return (
      <div className="panel risk-panel">
        <div className="panel-title">Risk Panel</div>
        <div className="empty">
          No open position in the selected market. Open one to see live liquidation risk,
          margin health and funding cost.
        </div>
      </div>
    );
  }

  const risk = computeRisk(position, market.price, market.maxLeverage, market.fundingRateHrPct);
  const health = HEALTH[risk.healthLevel];
  // Gauge: distance-to-liquidation mapped onto 0..50%+ scale.
  const gaugePct =
    risk.distanceToLiquidationPct === null
      ? 100
      : Math.max(0, Math.min(100, (risk.distanceToLiquidationPct / 50) * 100));

  return (
    <div className="panel risk-panel">
      <div className="panel-title">
        Risk Panel · {position.symbol}
        <span className={`health-badge ${health.cls}`}>{health.label}</span>
      </div>

      <div className="risk-hero">
        <div>
          <span className="risk-label">Liquidation price</span>
          <b className="risk-big">
            {risk.liquidationPrice !== null ? fmtUsd(risk.liquidationPrice) : '—'}
          </b>
        </div>
        <div>
          <span className="risk-label">Distance to liq.</span>
          <b className="risk-big">
            {risk.distanceToLiquidationPct !== null
              ? `${risk.distanceToLiquidationPct.toFixed(1)}%`
              : '—'}
          </b>
        </div>
      </div>

      <div className="gauge">
        <div
          className={`gauge-fill ${health.cls}`}
          style={{ width: `${gaugePct}%` }}
        />
      </div>

      <div className="risk-grid">
        <div>
          <span>Margin ratio</span>
          <b>{risk.marginRatioPct.toFixed(2)}%</b>
        </div>
        <div>
          <span>Maintenance req.</span>
          <b>{risk.maintenanceMarginRatioPct.toFixed(2)}%</b>
        </div>
        <div>
          <span>Equity</span>
          <b>{fmtUsd(risk.equityUsd)}</b>
        </div>
        <div>
          <span>Unrealized PnL</span>
          <b className={risk.unrealizedPnlUsd >= 0 ? 'up' : 'down'}>
            {fmtUsd(risk.unrealizedPnlUsd)}
          </b>
        </div>
      </div>

      <div className="funding-box">
        <div className="panel-subtitle">Funding rate visualizer</div>
        <div className="funding-rate">
          <span>Current rate</span>
          <b className={market.fundingRateHrPct >= 0 ? 'down' : 'up'}>
            {fmtPct(market.fundingRateHrPct, 4)} / hr
          </b>
        </div>
        <div className="funding-rate">
          <span>APR equivalent</span>
          <b>{fmtPct(market.fundingRateHrPct * 24 * 365, 1)}</b>
        </div>
        <div className="funding-rate">
          <span>Your funding / hr</span>
          <b className={risk.fundingPerHourUsd >= 0 ? 'up' : 'down'}>
            {fmtUsd(risk.fundingPerHourUsd, 4)}
          </b>
        </div>
        <div className="funding-rate">
          <span>Your funding / day</span>
          <b className={risk.fundingPerDayUsd >= 0 ? 'up' : 'down'}>
            {fmtUsd(risk.fundingPerDayUsd)}
          </b>
        </div>
        <p className="funding-note">
          {market.fundingRateHrPct >= 0
            ? 'Positive funding: longs pay shorts. A long position bleeds the amount above every hour.'
            : 'Negative funding: shorts pay longs. A short position bleeds the amount above every hour.'}
        </p>
      </div>
    </div>
  );
}
