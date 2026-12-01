import { Keypair, LAMPORTS_PER_SOL, Connection } from '@solana/web3.js';
import fs from 'node:fs';

const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.WALLET_FILE, 'utf8'))));
const pub = kp.publicKey.toBase58();
const endpoints = [
  'https://solana-devnet.public.blastapi.io',
  'https://solana-devnet.api.onfinality.io/public',
  'https://solana-devnet.lava.build',
  'https://solana-devnet-rpc.allthatnode.com',
  'https://rpc.ankr.com/solana_devnet',
  'https://solana-devnet.g.alchemy.com/v2/demo',
  'https://devnet-poc.helius.xyz',
  'https://solana-devnet-json-rpc.p2p.org',
];
async function rpc(url, method, params, timeoutMs = 25000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: ctrl.signal,
    });
    const text = await res.text();
    return { status: res.status, text: text.slice(0, 300) };
  } finally { clearTimeout(t); }
}
await Promise.all(endpoints.map(async (url) => {
  try {
    const r = await rpc(url, 'requestAirdrop', [pub, LAMPORTS_PER_SOL]);
    console.log(url, '-> HTTP', r.status, r.text.replace(/\s+/g, ' '));
  } catch (e) {
    console.log(url, '-> ERR', String(e.message || e).slice(0, 120));
  }
}));
const main = new Connection('https://api.devnet.solana.com', 'confirmed');
console.log('balance after probe (SOL):', (await main.getBalance(new (await import('@solana/web3.js')).PublicKey(pub))) / LAMPORTS_PER_SOL);
