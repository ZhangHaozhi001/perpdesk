import { useMemo, useState } from 'react';
import type { MarketInfo, OrderSide } from '../lib/types';
import { fmtUsd } from '../lib/risk';

export default function OrderPanel({
  market,
  onPlace,
  busy,
}: {
  market: MarketInfo | null;
  onPlace: (side: OrderSide, sizeBase: number, leverage: number) => void;
  busy: boolean;
}) {
  const [size, setSize] = useState('10');
  const [leverage, setLeverage] = useState(5);

  const sizeNum = parseFloat(size) || 0;
  const maxLev = market?.maxLeverage ?? 20;
  const lev = Math.min(leverage, maxLev);
  const notional = market ? sizeNum * market.price : 0;
  const margin = lev > 0 ? notional / lev : 0;

  const levMarks = useMemo(() => [1, 2, 5, 10, 20].filter((v) => v <= maxLev), [maxLev]);

  return (
    <div className="panel order-panel">
      <div className="panel-title">Trade · Market Order</div>
      <label className="field">
        <span>Size ({market ? market.symbol.replace('-PERP', '') : '—'})</span>
        <input
          type="number"
          min="0"
          step="any"
          value={size}
          onChange={(e) => setSize(e.target.value)}
        />
      </label>
      <div className="notional-row">
        <span>Notional</span>
        <b>{fmtUsd(notional)}</b>
      </div>
      <div className="notional-row">
        <span>Margin required</span>
        <b>{fmtUsd(margin)}</b>
      </div>
      <label className="field">
        <span>Leverage · {lev}x (max {maxLev}x)</span>
        <input
          type="range"
          min={1}
          max={maxLev}
          step={1}
          value={lev}
          onChange={(e) => setLeverage(parseInt(e.target.value, 10))}
        />
        <div className="lev-marks">
          {levMarks.map((v) => (
            <button key={v} onClick={() => setLeverage(v)} className={lev === v ? 'on' : ''}>
              {v}x
            </button>
          ))}
        </div>
      </label>
      <div className="order-buttons">
        <button
          className="btn long"
          disabled={!market || busy || sizeNum <= 0}
          onClick={() => onPlace('long', sizeNum, lev)}
        >
          Long / Buy
        </button>
        <button
          className="btn short"
          disabled={!market || busy || sizeNum <= 0}
          onClick={() => onPlace('short', sizeNum, lev)}
        >
          Short / Sell
        </button>
      </div>
    </div>
  );
}
