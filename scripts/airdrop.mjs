import { Connection, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';
import fs from 'node:fs';

const file = process.env.WALLET_FILE;
const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, 'utf8'))));
const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
const pub = kp.publicKey;
console.log('wallet', pub.toBase58());
let bal = await connection.getBalance(pub);
console.log('balance before (SOL):', bal / LAMPORTS_PER_SOL);
const target = 2 * LAMPORTS_PER_SOL;
let attempt = 0;
while (bal < target && attempt < 8) {
  attempt++;
  try {
    const sig = await connection.requestAirdrop(pub, 1 * LAMPORTS_PER_SOL);
    await connection.confirmTransaction(sig, 'confirmed');
    console.log(`airdrop attempt ${attempt}: +1 SOL tx=${sig}`);
  } catch (e) {
    console.log(`airdrop attempt ${attempt} failed: ${e.message}`);
    await new Promise(r => setTimeout(r, 5000));
  }
  bal = await connection.getBalance(pub);
  console.log('balance now (SOL):', bal / LAMPORTS_PER_SOL);
}
console.log('FINAL balance (SOL):', bal / LAMPORTS_PER_SOL);
