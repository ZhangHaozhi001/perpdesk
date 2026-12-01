import type { MarketInfo, Position } from '../lib/types';
import { computeRisk, fmtUsd } from '../lib/risk';

export default function PositionsTable({
  positions,
  markets,
  onClose,
  onSelect,
}: {
  positions: Position[];
  markets: MarketInfo[];
  onClose: (symbol: string) => void;
  onSelect: (symbol: string) => void;
}) {
  const bySymbol = new Map(markets.map((m) => [m.symbol, m]));
  return (
    <div className="panel positions">
      <div className="panel-title">Open Positions</div>
      {positions.length === 0 && <div className="empty">No open positions.</div>}
      {positions.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Market</th>
              <th>Side</th>
              <th>Size</th>
              <th>Entry</th>
              <th>Mark</th>
              <th>Liq. price</th>
              <th>uPnL</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {positions.map((p) => {
              const m = bySymbol.get(p.symbol);
              const mark = m?.price ?? p.entryPrice;
              const risk = m
                ? computeRisk(p, mark, m.maxLeverage, m.fundingRateHrPct)
                : null;
              return (
                <tr key={p.symbol} onClick={() => onSelect(p.symbol)}>
                  <td>
                    {p.symbol}
                    {p.isDemo && <span className="demo-tag">DEMO</span>}
                  </td>
                  <td className={p.sizeBase >= 0 ? 'up' : 'down'}>
                    {p.sizeBase >= 0 ? 'LONG' : 'SHORT'}
                  </td>
                  <td>{Math.abs(p.sizeBase).toFixed(3)}</td>
                  <td>{fmtUsd(p.entryPrice)}</td>
                  <td>{fmtUsd(mark)}</td>
                  <td>{risk?.liquidationPrice != null ? fmtUsd(risk.liquidationPrice) : '—'}</td>
                  <td className={(risk?.unrealizedPnlUsd ?? 0) >= 0 ? 'up' : 'down'}>
                    {risk ? fmtUsd(risk.unrealizedPnlUsd) : '—'}
                  </td>
                  <td>
                    <button
                      className="btn small"
                      onClick={(e) => {
                        e.stopPropagation();
                        onClose(p.symbol);
                      }}
                    >
                      Close
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
