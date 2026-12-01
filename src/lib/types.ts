export interface MarketInfo {
  /** e.g. "SOL-PERP" */
  symbol: string;
  marketIndex: number;
  /** Oracle / mark price in USD */
  price: number;
  /** 24h change, percent */
  change24hPct: number;
  /** Funding rate per hour, percent (signed) */
  fundingRateHrPct: number;
  /** Open interest in USD */
  openInterestUsd: number;
  /** 24h volume in USD */
  volume24hUsd: number;
  /** Max leverage offered by the market */
  maxLeverage: number;
}

export interface Position {
  symbol: string;
  marketIndex: number;
  /** Signed size in base asset (positive = long, negative = short) */
  sizeBase: number;
  entryPrice: number;
  /** Collateral backing this view of the account, USD */
  collateralUsd: number;
  /** Accumulated funding payments, USD (positive = received) */
  fundingPnlUsd: number;
  /** True when this position comes from the demo/mock account */
  isDemo: boolean;
}

export interface Candle {
  time: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
}

export type OrderSide = 'long' | 'short';

export interface PlaceOrderResult {
  ok: boolean;
  message: string;
  txSig?: string;
}

/**
 * Data/execution layer. The UI only talks to this interface, so the live
 * Drift devnet provider and the offline mock provider are interchangeable.
 */
export interface PerpDataProvider {
  readonly name: string;
  /** True when prices come from the live Drift devnet program. */
  readonly live: boolean;
  connect(): Promise<void>;
  getMarkets(): Promise<MarketInfo[]>;
  getCandles(symbol: string, limit?: number): Promise<Candle[]>;
  getPositions(): Promise<Position[]>;
  placeMarketOrder(
    symbol: string,
    side: OrderSide,
    sizeBase: number,
    leverage: number,
  ): Promise<PlaceOrderResult>;
  closePosition(symbol: string): Promise<PlaceOrderResult>;
}
