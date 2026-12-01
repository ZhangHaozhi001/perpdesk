# PerpDesk

**PerpDesk is a perpetuals trading terminal on Solana devnet, built on Drift Protocol, with a live risk panel that makes liquidation price, margin health and funding cost impossible to ignore.**

Built for the Solana Foundation **Perps and Prediction Markets Hackathon** (main track).

## Live demo

**https://zhanghaozhi001.github.io/perpdesk/** — the terminal served as a static build. It reads live Drift devnet market data in the browser; if devnet is unreachable from your network it falls back to clearly-labelled demo data so the full flow still works.

## What it does

- **Market list** — every Drift devnet perpetual market with live oracle price and hourly funding rate, refreshed every few seconds.
- **Price chart** — candlestick view of the selected market with a last-price line.
- **Order panel** — market long/short with size input and a leverage slider (capped at each market's real max leverage); shows notional and required margin before you trade.
- **Positions** — open positions with entry, mark, estimated liquidation price and unrealized PnL; one-click close.
- **Risk panel (the differentiator)** — for the selected position:
  - Liquidation price and **distance-to-liquidation gauge** with SAFE / CAUTION / DANGER states
  - Margin ratio vs. maintenance requirement, equity and unrealized PnL
  - **Funding rate visualizer**: current hourly rate, APR equivalent, and exactly how much *your* position earns or bleeds per hour and per day at its current size

## Tech

- React + Vite + TypeScript front end
- `@drift-labs/sdk` against the **Drift devnet** program (read-only client for market data; wallet-bound client for order placement)
- Solana wallet adapter (Phantom / Solflare)
- Graceful offline fallback: if the devnet program is unreachable, the terminal switches to clearly-labelled demo data so it is always demonstrable

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build into dist/
```

## Trading on devnet

1. Connect Phantom or Solflare set to **devnet**.
2. Create a Drift account and get devnet collateral from the Drift devnet app / faucet (drift.trade devnet), and airdrop devnet SOL for fees.
3. Reconnect the wallet in PerpDesk — the order panel now routes real market orders to the Drift devnet program through the official SDK. No real funds are involved anywhere: devnet only.

## How this differs from a prediction market

PerpDesk is **trading infrastructure for perpetual futures** — continuous leveraged long/short markets with margin, funding payments and liquidation mechanics, aimed at active traders who need risk visibility. It is not a prediction market: there are no event outcomes, no fixed-expiry binary contracts, no group/social betting rounds and no pm-AMM. The product surface (order entry + position risk) and the underlying mechanics (Drift perps) are a different category from event-outcome markets.

## Layout

```
src/
  lib/
    types.ts          — Market / Position / provider interface
    driftProvider.ts  — live Drift devnet provider (SDK)
    mockProvider.ts   — offline demo-data fallback provider
    risk.ts           — liquidation price, margin ratio, funding math
  components/
    MarketList.tsx  PriceChart.tsx  OrderPanel.tsx
    RiskPanel.tsx   PositionsTable.tsx
  App.tsx  main.tsx  styles.css
```

## Disclaimer

Devnet only — prices, positions and orders carry no real value. Liquidation and funding figures are terminal-side estimates of Drift-style maintenance-margin mechanics, shown for risk awareness.
