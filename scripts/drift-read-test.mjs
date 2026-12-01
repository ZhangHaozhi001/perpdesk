import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import { DriftClient, Wallet, initialize, BulkAccountLoader, convertToNumber, PRICE_PRECISION, FUNDING_RATE_PRECISION, decodeName } from '@drift-labs/sdk';

const cfg = initialize({ env: 'devnet' });
const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
const loader = new BulkAccountLoader(connection, 'confirmed', 1000);
const client = new DriftClient({
  connection,
  wallet: new Wallet(Keypair.generate()),
  programID: new PublicKey(cfg.DRIFT_PROGRAM_ID),
  accountSubscription: { type: 'polling', accountLoader: loader },
  env: 'devnet',
});
const t0 = Date.now();
await client.subscribe();
console.log('subscribed in', Date.now() - t0, 'ms');
const markets = client.getPerpMarketAccounts();
console.log('perp markets:', markets.length);
for (const pm of markets.slice(0, 5)) {
  const oracle = client.getOracleDataForPerpMarket(pm.marketIndex);
  const price = oracle ? convertToNumber(oracle.price, PRICE_PRECISION) : -1;
  const funding = convertToNumber(pm.amm.lastFundingRate, FUNDING_RATE_PRECISION);
  console.log(decodeName(pm.name), 'idx', pm.marketIndex, 'price', price.toFixed(4), 'funding/hr %', (funding * 100).toFixed(5), 'maxLev', Math.round(10000 / pm.marginRatioInitial));
}
await client.unsubscribe();
process.exit(0);
