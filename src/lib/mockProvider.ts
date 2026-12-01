import type {
  Candle,
  MarketInfo,
  OrderSide,
  PerpDataProvider,
  PlaceOrderResult,
  Position,
} from './types';

/**
 * Offline fallback provider. Used automatically when the Drift devnet
 * program cannot be reached (or no RPC is configured), so the terminal is
 * always demonstrable. Prices random-walk around realistic anchors and are
 * clearly labelled "DEMO DATA" in the UI.
 */

const ANCHORS: Record<string, number> = {
  'SOL-PERP': 212.4,
  'BTC-PERP': 97400,
  'ETH-PERP': 3412,
  'JUP-PERP': 0.82,
  'WIF-PERP': 1.94,
};

const livePrices: Record<string, number> = { ...ANCHORS };

const MARKETS: MarketInfo[] = Object.entries(ANCHORS).map(([symbol, price], i) => ({
  symbol,
  marketIndex: i,
  price,
  change24hPct: [2.84, 1.12, -0.94, 5.31, -3.42][i],
  fundingRateHrPct: [0.0012, 0.0009, 0.001, -0.0004, 0.0021][i],
  openInterestUsd: [148_000_000, 392_000_000, 121_000_000, 18_000_000, 26_000_000][i],
  volume24hUsd: [512_000_000, 890_000_000, 240_000_000, 31_000_000, 44_000_000][i],
  maxLeverage: [20, 20, 20, 10, 10][i],
}));

let demoPositions: Position[] = [
  {
    symbol: 'SOL-PERP',
    marketIndex: 0,
    sizeBase: 42,
    entryPrice: 205.1,
    collateralUsd: 1250,
    fundingPnlUsd: 3.18,
    isDemo: true,
  },
];

function tick() {
  for (const k of Object.keys(livePrices)) {
    livePrices[k] *= 1 + (Math.random() - 0.5) * 0.0012;
  }
}

export class MockProvider implements PerpDataProvider {
  readonly name = 'Mock (offline demo data)';
  readonly live = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  async connect(): Promise<void> {
    if (!this.timer) this.timer = setInterval(tick, 1500);
  }

  async getMarkets(): Promise<MarketInfo[]> {
    return MARKETS.map((m) => ({ ...m, price: livePrices[m.symbol] }));
  }

  async getCandles(symbol: string, limit = 90): Promise<Candle[]> {
    const end = livePrices[symbol] ?? 100;
    const candles: Candle[] = [];
    let p = end * (1 - 0.01 * Math.random());
    const now = Math.floor(Date.now() / 1000);
    for (let i = limit - 1; i >= 0; i--) {
      const open = p;
      const close = open * (1 + (Math.random() - 0.48) * 0.004);
      const high = Math.max(open, close) * (1 + Math.random() * 0.0015);
      const low = Math.min(open, close) * (1 - Math.random() * 0.0015);
      candles.push({ time: now - i * 900, open, high, low, close });
      p = close;
    }
    // Pin the last close to the current live price so chart and ticker agree.
    if (candles.length) candles[candles.length - 1].close = end;
    return candles;
  }

  async getPositions(): Promise<Position[]> {
    return demoPositions.map((p) => ({ ...p }));
  }

  async placeMarketOrder(
    symbol: string,
    side: OrderSide,
    sizeBase: number,
  ): Promise<PlaceOrderResult> {
    const price = livePrices[symbol];
    if (!price) return { ok: false, message: `Unknown market ${symbol}` };
    const signed = side === 'long' ? sizeBase : -sizeBase;
    const existing = demoPositions.find((p) => p.symbol === symbol);
    if (existing) {
      const newSize = existing.sizeBase + signed;
      if (Math.sign(newSize) !== Math.sign(existing.sizeBase) && newSize !== 0) {
        existing.entryPrice = price;
      }
      existing.sizeBase = newSize;
      if (newSize === 0) demoPositions = demoPositions.filter((p) => p !== existing);
    } else {
      const idx = MARKETS.find((m) => m.symbol === symbol)?.marketIndex ?? 0;
      demoPositions.push({
        symbol,
        marketIndex: idx,
        sizeBase: signed,
        entryPrice: price,
        collateralUsd: Math.abs(sizeBase * price) / 5,
        fundingPnlUsd: 0,
        isDemo: true,
      });
    }
    return {
      ok: true,
      message: `Demo fill: ${side} ${sizeBase} ${symbol} @ ${price.toFixed(2)} (no real order sent)`,
    };
  }

  async closePosition(symbol: string): Promise<PlaceOrderResult> {
    const before = demoPositions.length;
    demoPositions = demoPositions.filter((p) => p.symbol !== symbol);
    return before !== demoPositions.length
      ? { ok: true, message: `Demo position ${symbol} closed` }
      : { ok: false, message: `No demo position in ${symbol}` };
  }
}
