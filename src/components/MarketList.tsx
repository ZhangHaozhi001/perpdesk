import type { MarketInfo } from '../lib/types';
import { fmtPct, fmtUsd } from '../lib/risk';

export default function MarketList({
  markets,
  selected,
  onSelect,
}: {
  markets: MarketInfo[];
  selected: string;
  onSelect: (symbol: string) => void;
}) {
  return (
    <div className="panel market-list">
      <div className="panel-title">Markets · Drift Devnet</div>
      <div className="market-head">
        <span>Pair</span>
        <span>Price</span>
        <span>Funding/hr</span>
      </div>
      {markets.map((m) => (
        <button
          key={m.symbol}
          className={`market-row ${m.symbol === selected ? 'active' : ''}`}
          onClick={() => onSelect(m.symbol)}
        >
          <span className="m-symbol">
            {m.symbol}
            <small className={m.change24hPct >= 0 ? 'up' : 'down'}>
              {m.change24hPct !== 0 ? fmtPct(m.change24hPct) : '—'}
            </small>
          </span>
          <span>{fmtUsd(m.price, m.price >= 100 ? 1 : m.price >= 1 ? 2 : 4)}</span>
          <span className={m.fundingRateHrPct >= 0 ? 'up' : 'down'}>
            {fmtPct(m.fundingRateHrPct, 4)}
          </span>
        </button>
      ))}
      {markets.length === 0 && <div className="empty">Loading markets…</div>}
    </div>
  );
}
