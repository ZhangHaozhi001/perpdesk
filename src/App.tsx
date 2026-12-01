import { useCallback, useEffect, useRef, useState } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import type { Candle, MarketInfo, OrderSide, PerpDataProvider, Position } from './lib/types';
import { DriftProvider } from './lib/driftProvider';
import { MockProvider } from './lib/mockProvider';
import MarketList from './components/MarketList';
import PriceChart from './components/PriceChart';
import OrderPanel from './components/OrderPanel';
import RiskPanel from './components/RiskPanel';
import PositionsTable from './components/PositionsTable';

export default function App() {
  const wallet = useWallet();
  const [provider, setProvider] = useState<PerpDataProvider | null>(null);
  const [providerNote, setProviderNote] = useState('Connecting to Drift devnet…');
  const [markets, setMarkets] = useState<MarketInfo[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [selected, setSelected] = useState('SOL-PERP');
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const providerRef = useRef<PerpDataProvider | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 6000);
  }, []);

  // (Re)create the data provider whenever the wallet connection changes.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const walletArg =
        wallet.connected && wallet.publicKey
          ? {
              publicKey: wallet.publicKey,
              signTransaction: wallet.signTransaction,
              signAllTransactions: wallet.signAllTransactions,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
            } as any
          : null;
      try {
        const live = new DriftProvider(walletArg);
        await live.connect();
        if (cancelled) return;
        providerRef.current = live;
        setProvider(live);
        setProviderNote(
          walletArg
            ? 'Live: Drift devnet program data · wallet connected'
            : 'Live: Drift devnet program data · read-only (connect a wallet to trade)',
        );
      } catch (e) {
        if (cancelled) return;
        const mock = new MockProvider();
        await mock.connect();
        providerRef.current = mock;
        setProvider(mock);
        setProviderNote(
          `Drift devnet unreachable (${(e as Error).message.slice(0, 80)}…) — showing DEMO data`,
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [wallet.connected, wallet.publicKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Poll markets + positions.
  useEffect(() => {
    if (!provider) return;
    let stop = false;
    const load = async () => {
      try {
        const [ms, ps] = await Promise.all([provider.getMarkets(), provider.getPositions()]);
        if (stop) return;
        setMarkets(ms);
        setPositions(ps);
        if (ms.length && !ms.some((m) => m.symbol === selected)) {
          setSelected(ms[0].symbol);
        }
      } catch {
        /* keep last good data */
      }
    };
    load();
    const id = setInterval(load, 4000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [provider]); // eslint-disable-line react-hooks/exhaustive-deps

  // Candles for the selected market.
  useEffect(() => {
    if (!provider) return;
    let stop = false;
    const load = async () => {
      const cs = await provider.getCandles(selected);
      if (!stop) setCandles(cs);
    };
    load();
    const id = setInterval(load, 15000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [provider, selected]);

  const market = markets.find((m) => m.symbol === selected) ?? null;
  const position = positions.find((p) => p.symbol === selected) ?? null;

  const place = useCallback(
    async (side: OrderSide, sizeBase: number, leverage: number) => {
      const p = providerRef.current;
      if (!p) return;
      setBusy(true);
      const res = await p.placeMarketOrder(selected, side, sizeBase, leverage);
      setBusy(false);
      showToast(res.message + (res.txSig ? ` · tx ${res.txSig.slice(0, 12)}…` : ''));
      const ps = await p.getPositions();
      setPositions(ps);
    },
    [selected, showToast],
  );

  const close = useCallback(
    async (symbol: string) => {
      const p = providerRef.current;
      if (!p) return;
      setBusy(true);
      const res = await p.closePosition(symbol);
      setBusy(false);
      showToast(res.message);
      const ps = await p.getPositions();
      setPositions(ps);
    },
    [showToast],
  );

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">PerpDesk</span>
          <span className="tagline">Perpetuals terminal on Drift · Solana devnet</span>
        </div>
        <div className="topbar-right">
          <span className={`net-badge ${provider?.live ? 'live' : 'demo'}`}>
            {provider?.live ? '● DEVNET LIVE' : '● DEMO DATA'}
          </span>
          <WalletMultiButton />
        </div>
      </header>
      <div className="status-line">{providerNote}</div>

      <main className="layout">
        <MarketList markets={markets} selected={selected} onSelect={setSelected} />
        <section className="center-col">
          <PriceChart candles={candles} symbol={selected} />
          <PositionsTable
            positions={positions}
            markets={markets}
            onClose={close}
            onSelect={setSelected}
          />
        </section>
        <aside className="right-col">
          <OrderPanel market={market} onPlace={place} busy={busy} />
          <RiskPanel position={position} market={market} />
        </aside>
      </main>

      <footer className="foot">
        PerpDesk — built for the Solana Perps &amp; Prediction Markets Hackathon. Devnet only:
        no real funds. Liquidation math is an estimate of Drift-style maintenance margin.
      </footer>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
