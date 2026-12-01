import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';
import fs from 'node:fs';

const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.WALLET_FILE, 'utf8'))));
const pub = kp.publicKey;
const endpoints = [
  'https://solana-devnet.publicnode.com',
  'https://endpoints.omniatech.io/v1/sol/devnet/public',
  'https://devnet.solana.com',
  'https://solana-devnet.drpc.org',
  'https://api.devnet.solana.com',
];
for (const url of endpoints) {
  const c = new Connection(url, 'confirmed');
  try {
    const bal0 = await c.getBalance(pub);
    if (bal0 > 0) { console.log(url, 'already funded:', bal0 / LAMPORTS_PER_SOL); break; }
    const sig = await c.requestAirdrop(pub, LAMPORTS_PER_SOL);
    await c.confirmTransaction(sig, 'confirmed');
    const bal = await c.getBalance(pub);
    console.log(url, 'SUCCESS tx=', sig, 'balance=', bal / LAMPORTS_PER_SOL);
    if (bal > 0) break;
  } catch (e) {
    console.log(url, 'FAIL:', String(e.message).slice(0, 220));
  }
}
const main = new Connection('https://api.devnet.solana.com', 'confirmed');
console.log('main RPC balance (SOL):', (await main.getBalance(pub)) / LAMPORTS_PER_SOL);
