// PerpDesk live-fire verification on Drift DEVNET ONLY.
// Mirrors src/lib/driftProvider.ts execution path: wallet-bound DriftClient,
// User, placePerpOrder with the same order params the app uses.
import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import fs from 'node:fs';
import BN from 'bn.js';
import {
  DriftClient, Wallet, User, TokenFaucet, initialize, BulkAccountLoader,
  convertToNumber, PRICE_PRECISION, BASE_PRECISION,
  QUOTE_PRECISION, OrderType, MarketType, PositionDirection, decodeName, encodeName,
} from '@drift-labs/sdk';

const FAUCET_PROGRAM_ID = new PublicKey('V4v1mQiAdLz4qwckEb45WqHYceYizoib39cDBHSWfaB');
const DEPOSIT_USDC = 1000; // devnet test USDC
const ORDER_SOL = 0.1;     // small SOL-PERP long

const kp = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.WALLET_FILE, 'utf8'))));
console.log('wallet:', kp.publicKey.toBase58());

const cfg = initialize({ env: 'devnet' });
const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
const solBal = (await connection.getBalance(kp.publicKey)) / 1e9;
console.log('SOL balance:', solBal);
if (solBal < 0.05) { console.log('ABORT: insufficient devnet SOL for fees/rent'); process.exit(2); }

const loader = new BulkAccountLoader(connection, 'confirmed', 1000);
const wallet = new Wallet(kp);
const client = new DriftClient({
  connection,
  wallet,
  programID: new PublicKey(cfg.DRIFT_PROGRAM_ID),
  accountSubscription: { type: 'polling', accountLoader: loader },
  env: 'devnet',
});
await client.subscribe();
console.log('drift client subscribed');

const userKey = await client.getUserAccountPublicKey(0);
console.log('user account pubkey:', userKey.toBase58());
const exists = await client.checkIfAccountExists(userKey);
console.log('user account exists:', exists);

if (!exists) {
  const usdcMint = new PublicKey(cfg.USDC_MINT_ADDRESS);
  const faucet = new TokenFaucet(connection, wallet, FAUCET_PROGRAM_ID, usdcMint);
  const amount = new BN(DEPOSIT_USDC).mul(QUOTE_PRECISION);
  console.log(`initializing user account + faucet mint + deposit ${DEPOSIT_USDC} devnet USDC ...`);
  const [txSig, userPubkey] = await client.initializeUserAccountForDevnet(
    0, encodeName('PerpDesk Live'), 0, faucet, amount
  );
  console.log('INIT+DEPOSIT tx:', txSig, 'user:', userPubkey.toBase58());
} else {
  await client.addUser(0);
}

const user = new User({
  driftClient: client,
  userAccountPublicKey: userKey,
  accountSubscription: { type: 'polling', accountLoader: loader },
});
await user.subscribe();

async function readSolPosition() {
  const acct = user.getUserAccount();
  const pos = acct.perpPositions.find(p => p.marketIndex === solIdx);
  if (!pos) return null;
  const base = convertToNumber(pos.baseAssetAmount, BASE_PRECISION);
  const quoteEntry = convertToNumber(pos.quoteEntryAmount, QUOTE_PRECISION);
  return { base, entry: base !== 0 ? Math.abs(quoteEntry / base) : 0 };
}
async function waitFor(cond, label, timeoutMs = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const v = await cond();
    if (v) return v;
    await new Promise(r => setTimeout(r, 3000));
  }
  throw new Error('timeout waiting for: ' + label);
}

// collateral readback
const usdcBal = convertToNumber(user.getTokenAmount(0), QUOTE_PRECISION);
console.log('Drift USDC collateral (spot 0):', usdcBal);

// SOL-PERP market
const perpMarkets = client.getPerpMarketAccounts();
const solMarket = perpMarkets.find(pm => decodeName(pm.name) === 'SOL-PERP');
if (!solMarket) { console.log('ABORT: SOL-PERP not found'); process.exit(3); }
const solIdx = solMarket.marketIndex;
const oracle = client.getOracleDataForPerpMarket(solIdx);
const oraclePrice = convertToNumber(oracle.price, PRICE_PRECISION);
console.log(`SOL-PERP marketIndex=${solIdx} oracle price=${oraclePrice}`);

const before = await readSolPosition();
console.log('position before:', JSON.stringify(before));

// ---- OPEN long (same params as app placeMarketOrder) ----
const openTx = await client.placePerpOrder({
  orderType: OrderType.MARKET,
  marketType: MarketType.PERP,
  marketIndex: solIdx,
  direction: PositionDirection.LONG,
  baseAssetAmount: client.convertToPerpPrecision(ORDER_SOL),
  reduceOnly: false,
});
console.log('OPEN tx:', openTx);
const opened = await waitFor(async () => {
  const p = await readSolPosition();
  return p && Math.abs(p.base) > 0 ? p : null;
}, 'position after open');
console.log(`POSITION OPEN: size=${opened.base} SOL entry=${opened.entry} oracleAtOpen=${oraclePrice}`);

// ---- CLOSE (same as app closePosition: opposite market order, full size) ----
const closeTx = await client.placePerpOrder({
  orderType: OrderType.MARKET,
  marketType: MarketType.PERP,
  marketIndex: solIdx,
  direction: opened.base > 0 ? PositionDirection.SHORT : PositionDirection.LONG,
  baseAssetAmount: client.convertToPerpPrecision(Math.abs(opened.base)),
  reduceOnly: false,
});
console.log('CLOSE tx:', closeTx);
await waitFor(async () => {
  const p = await readSolPosition();
  return !p || p.base === 0 ? true : null;
}, 'position flat after close');
const after = await readSolPosition();
console.log('position after close:', JSON.stringify(after));
const usdcAfter = convertToNumber(user.getTokenAmount(0), QUOTE_PRECISION);
console.log('Drift USDC collateral after:', usdcAfter);
console.log('RESULT: openTx=%s closeTx=%s openSize=%s entry=%s flat=%s', openTx, closeTx, opened.base, opened.entry, !after || after.base === 0);

await user.unsubscribe();
await client.unsubscribe();
process.exit(0);
