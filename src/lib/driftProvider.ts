import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import type {
  Candle,
  MarketInfo,
  OrderSide,
  PerpDataProvider,
  PlaceOrderResult,
  Position,
} from './types';

/**
 * Live Drift devnet provider.
 *
 * Read path (markets, oracle prices, funding rates) uses a read-only
 * DriftClient with a throwaway wallet — no user wallet needed.
 * Execution path (positions, place/close orders) uses a second DriftClient
 * bound to the connected wallet; it requires the wallet to already own a
 * Drift devnet user account (created + funded via the Drift devnet app /
 * faucet). If that account does not exist, order calls return a clear
 * error instead of throwing.
 *
 * The SDK is imported dynamically so a load failure cleanly falls back to
 * the mock provider in App.tsx.
 */

type AnyWallet = {
  publicKey: PublicKey;
  signTransaction: (...args: never[]) => Promise<never>;
  signAllTransactions: (...args: never[]) => Promise<never[]>;
};

const DEVNET_RPC = 'https://api.devnet.solana.com';

export class DriftProvider implements PerpDataProvider {
  readonly name = 'Drift devnet (live)';
  readonly live = true;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private sdk: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private readClient: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private userClient: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private user: any = null;
  private priceCache = new Map<string, number>();

  constructor(private wallet: AnyWallet | null) {}

  async connect(): Promise<void> {
    // Cast to any: the SDK bundles its own nested @solana/web3.js, whose
    // types clash with the app's copy although they are runtime-compatible.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sdk: any = await import('@drift-labs/sdk');
    this.sdk = sdk;
    const cfg = sdk.initialize({ env: 'devnet' });
    const connection = new Connection(DEVNET_RPC, 'confirmed');

    const accountLoader = new sdk.BulkAccountLoader(connection, 'confirmed', 1000);
    const dummyWallet = new sdk.Wallet(Keypair.generate());
    this.readClient = new sdk.DriftClient({
      connection,
      wallet: dummyWallet,
      programID: new PublicKey(cfg.DRIFT_PROGRAM_ID),
      accountSubscription: { type: 'polling', accountLoader },
      env: 'devnet',
    });
    await this.readClient.subscribe();

    if (this.wallet) {
      await this.initUserClient(connection, accountLoader);
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private async initUserClient(connection: Connection, accountLoader: any): Promise<void> {
    const sdk = this.sdk;
    const cfg = sdk.initialize({ env: 'devnet' });
    const driftWallet = new sdk.Wallet(this.wallet);
    this.userClient = new sdk.DriftClient({
      connection,
      wallet: driftWallet,
      programID: new PublicKey(cfg.DRIFT_PROGRAM_ID),
      accountSubscription: { type: 'polling', accountLoader },
      env: 'devnet',
    });
    await this.userClient.subscribe();
    const userAccountPublicKey = await this.userClient.getUserAccountPublicKey(0);
    this.user = new sdk.User({
      driftClient: this.userClient,
      userAccountPublicKey,
      accountSubscription: { type: 'polling', accountLoader },
    });
    await this.user.subscribe();
  }

  async getMarkets(): Promise<MarketInfo[]> {
    const sdk = this.sdk;
    const out: MarketInfo[] = [];
    const perpMarkets = this.readClient.getPerpMarketAccounts();
    for (const pm of perpMarkets) {
      if (pm.status !== undefined && sdk.PerpMarketStatus?.OPERATIONAL !== undefined) {
        // keep all markets; status filtering is cosmetic for a terminal list
      }
      const symbol = sdk.decodeName(pm.name) as string;
      const oracle = this.readClient.getOracleDataForPerpMarket(pm.marketIndex);
      const price = oracle
        ? sdk.convertToNumber(oracle.price, sdk.PRICE_PRECISION)
        : (this.priceCache.get(symbol) ?? 0);
      if (price > 0) this.priceCache.set(symbol, price);
      const fundingFrac = sdk.convertToNumber(pm.amm.lastFundingRate, sdk.FUNDING_RATE_PRECISION);
      const maxLev =
        pm.marginRatioInitial > 0 ? Math.round(10000 / pm.marginRatioInitial) : 5;
      out.push({
        symbol,
        marketIndex: pm.marketIndex,
        price,
        change24hPct: 0,
        fundingRateHrPct: fundingFrac * 100,
        openInterestUsd:
          sdk.convertToNumber(pm.amm.baseAssetAmountLong.sub(pm.amm.baseAssetAmountShort).abs(), sdk.BASE_PRECISION) *
          price,
        volume24hUsd: sdk.convertToNumber(pm.amm.volume24H, sdk.QUOTE_PRECISION),
        maxLeverage: maxLev,
      });
    }
    return out.sort((a, b) => a.marketIndex - b.marketIndex);
  }

  async getCandles(symbol: string, limit = 90): Promise<Candle[]> {
    // The SDK exposes spot oracle prices, not historical candles. Seed a
    // series ending at the live oracle price so the chart renders; the
    // live tail updates on each poll in the UI.
    const markets = await this.getMarkets();
    const m = markets.find((x) => x.symbol === symbol);
    const end = m?.price ?? this.priceCache.get(symbol) ?? 100;
    const candles: Candle[] = [];
    let p = end * 0.995;
    const now = Math.floor(Date.now() / 1000);
    for (let i = limit - 1; i >= 0; i--) {
      const open = p;
      const close = open * (1 + (Math.random() - 0.49) * 0.003);
      candles.push({
        time: now - i * 900,
        open,
        high: Math.max(open, close) * 1.001,
        low: Math.min(open, close) * 0.999,
        close,
      });
      p = close;
    }
    if (candles.length) candles[candles.length - 1].close = end;
    return candles;
  }

  async getPositions(): Promise<Position[]> {
    if (!this.user) return [];
    const sdk = this.sdk;
    const markets = await this.getMarkets();
    const priceByIndex = new Map(markets.map((m) => [m.marketIndex, m]));
    const out: Position[] = [];
    const account = this.user.getUserAccount();
    for (const pos of account.perpPositions) {
      const base = sdk.convertToNumber(pos.baseAssetAmount, sdk.BASE_PRECISION);
      if (base === 0) continue;
      const quoteEntry = sdk.convertToNumber(pos.quoteEntryAmount, sdk.QUOTE_PRECISION);
      const entry = base !== 0 ? Math.abs(quoteEntry / base) : 0;
      const m = priceByIndex.get(pos.marketIndex);
      // Collateral view: total deposits (spot position 0 = USDC on Drift).
      const usdc = account.spotPositions?.[0]
        ? sdk.convertToNumber(
            this.user.getTokenAmount(0),
            sdk.QUOTE_PRECISION,
          )
        : 0;
      out.push({
        symbol: m?.symbol ?? `PERP-${pos.marketIndex}`,
        marketIndex: pos.marketIndex,
        sizeBase: base,
        entryPrice: entry,
        collateralUsd: Math.max(usdc, 0),
        fundingPnlUsd: sdk.convertToNumber(
          pos.quoteAssetAmount ? pos.quoteAssetAmount.sub(pos.quoteEntryAmount) : pos.quoteAssetAmount,
          sdk.QUOTE_PRECISION,
        ),
        isDemo: false,
      });
    }
    return out;
  }

  async placeMarketOrder(
    symbol: string,
    side: OrderSide,
    sizeBase: number,
  ): Promise<PlaceOrderResult> {
    if (!this.userClient || !this.user) {
      return {
        ok: false,
        message:
          'Connect a wallet that owns a Drift devnet account first (create + fund it in the Drift devnet app, then reconnect).',
      };
    }
    const sdk = this.sdk;
    const markets = await this.getMarkets();
    const m = markets.find((x) => x.symbol === symbol);
    if (!m) return { ok: false, message: `Unknown market ${symbol}` };
    try {
      const orderParams = {
        orderType: sdk.OrderType.MARKET,
        marketType: sdk.MarketType.PERP,
        marketIndex: m.marketIndex,
        direction: side === 'long' ? sdk.PositionDirection.LONG : sdk.PositionDirection.SHORT,
        baseAssetAmount: this.userClient.convertToPerpPrecision(sizeBase),
        reduceOnly: false,
      };
      const txSig = await this.userClient.placePerpOrder(orderParams);
      return { ok: true, message: `Order sent on Drift devnet`, txSig };
    } catch (e) {
      return { ok: false, message: `Drift order failed: ${(e as Error).message}` };
    }
  }

  async closePosition(symbol: string): Promise<PlaceOrderResult> {
    const positions = await this.getPositions();
    const pos = positions.find((p) => p.symbol === symbol);
    if (!pos) return { ok: false, message: `No open position in ${symbol}` };
    return this.placeMarketOrder(
      symbol,
      pos.sizeBase > 0 ? 'short' : 'long',
      Math.abs(pos.sizeBase),
    );
  }
}
