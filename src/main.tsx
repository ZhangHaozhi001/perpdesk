import './polyfills';
import React, { useMemo } from 'react';
import ReactDOM from 'react-dom/client';
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { PhantomWalletAdapter } from '@solana/wallet-adapter-phantom';
import { SolflareWalletAdapter } from '@solana/wallet-adapter-solflare';
import '@solana/wallet-adapter-react-ui/styles.css';
import App from './App';
import './styles.css';

// The wallet-adapter packages ship types built against a newer React than
// the app uses; cast the providers so JSX type-checking passes. Runtime
// behaviour is unaffected.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CP = ConnectionProvider as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WP = WalletProvider as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WMP = WalletModalProvider as any;

function Root() {
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    [],
  );
  return (
    <CP endpoint="https://api.devnet.solana.com">
      <WP wallets={wallets} autoConnect={false}>
        <WMP>
          <App />
        </WMP>
      </WP>
    </CP>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
