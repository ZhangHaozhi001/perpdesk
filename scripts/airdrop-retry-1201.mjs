// Round-2 devnet SOL airdrop retry. DEVNET ONLY.
import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';
import fs from 'node:fs';

const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.WALLET_FILE, 'utf8'))));
const pub = kp.publicKey;
console.log('wallet:', pub.toBase58());

const main = new Connection('https://api.devnet.solana.com', 'confirmed');
const bal0 = (await main.getBalance(pub)) / LAMPORTS_PER_SOL;
console.log('balance before:', bal0, 'SOL');
if (bal0 >= 0.5) { console.log('ENOUGH: skip airdrop'); process.exit(0); }

const endpoints = [
  'https://api.devnet.solana.com',
  'https://rpc.ankr.com/solana_devnet',
  'https://solana-devnet.g.alchemy.com/v2/demo',
  'https://solana-devnet-rpc.publicnode.com',
  'https://endpoints.omniatech.io/v1/sol/devnet/public',
  'https://devnet.solana.com',
  'https://solana-devnet.public.blastapi.io',
  'https://devnet-dedicated.rpcpool.com',
];

for (const url of endpoints) {
  try {
    const conn = new Connection(url, { commitment: 'confirmed', confirmTransactionInitialTimeout: 90000 });
    console.log('trying airdrop via', url, '...');
    const sig = await conn.requestAirdrop(pub, 1 * LAMPORTS_PER_SOL);
    console.log('AIRDROP SIG via', url, ':', sig);
    const latest = await main.getLatestBlockhash('confirmed');
    await main.confirmTransaction({ signature: sig, ...latest }, 'confirmed');
    const bal = (await main.getBalance(pub)) / LAMPORTS_PER_SOL;
    console.log('balance after:', bal, 'SOL');
    if (bal >= 0.5) process.exit(0);
  } catch (e) {
    console.log('FAIL', url, '=>', String(e.message || e).slice(0, 220));
  }
}
const balEnd = (await main.getBalance(pub)) / LAMPORTS_PER_SOL;
console.log('final balance:', balEnd, 'SOL');
process.exit(balEnd >= 0.5 ? 0 : 4);
