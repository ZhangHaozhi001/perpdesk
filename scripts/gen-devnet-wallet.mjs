import { Keypair } from '@solana/web3.js';
import fs from 'node:fs';
import path from 'node:path';

const dir = process.env.WALLET_DIR;
const file = path.join(dir, 'devnet-wallet.json');
if (fs.existsSync(file)) {
  const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, 'utf8'))));
  console.log('EXISTS', kp.publicKey.toBase58());
  process.exit(0);
}
const kp = Keypair.generate();
fs.writeFileSync(file, JSON.stringify(Array.from(kp.secretKey)), { mode: 0o600 });
fs.chmodSync(file, 0o600);
console.log('CREATED', kp.publicKey.toBase58());
