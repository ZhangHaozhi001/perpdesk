import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';
import fs from 'node:fs';

const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.WALLET_FILE, 'utf8'))));
const pub = kp.publicKey;
const endpoints = [
  'https://solana-devnet.drpc.org',
  'https://devnet.solana.com',
  'https://solana-devnet.public.blastapi.io',
  'https://solana-devnet.api.onfinality.io/public',
  'https://solana-devnet.lava.build',
];
const race = (p, ms, label) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('soft-timeout ' + label)), ms))]);
for (const url of endpoints) {
  const c = new Connection(url, 'confirmed');
  try {
    const sig = await race(c.requestAirdrop(pub, LAMPORTS_PER_SOL), 45000, url);
    console.log(url, 'airdrop sig:', sig);
    await race(c.confirmTransaction(sig, 'confirmed'), 45000, url + ' confirm');
    const main = new Connection('https://api.devnet.solana.com', 'confirmed');
    const bal = await main.getBalance(pub);
    console.log(url, 'SUCCESS balance on main RPC:', bal / LAMPORTS_PER_SOL);
    if (bal > 0) break;
  } catch (e) {
    console.log(url, 'FAIL:', String(e.message).slice(0, 200));
  }
}
const main = new Connection('https://api.devnet.solana.com', 'confirmed');
console.log('FINAL balance (SOL):', (await main.getBalance(pub)) / LAMPORTS_PER_SOL);
process.exit(0);
