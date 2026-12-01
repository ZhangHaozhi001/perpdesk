import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import { DriftClient, Wallet, initialize, BulkAccountLoader, FUNDING_RATE_PRECISION } from '@drift-labs/sdk';
const cfg = initialize({ env: 'devnet' });
const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
const client = new DriftClient({ connection, wallet: new Wallet(Keypair.generate()), programID: new PublicKey(cfg.DRIFT_PROGRAM_ID), accountSubscription: { type: 'polling', accountLoader: new BulkAccountLoader(connection, 'confirmed', 1000) }, env: 'devnet' });
await client.subscribe();
console.log('FUNDING_RATE_PRECISION =', FUNDING_RATE_PRECISION.toString());
for (const idx of [0, 1, 2]) {
  const pm = client.getPerpMarketAccount(idx);
  console.log('idx', idx,
    'lastFundingRate', pm.amm.lastFundingRate.toString(),
    'lastFundingRateLong', pm.amm.lastFundingRateLong.toString(),
    'lastFundingRateShort', pm.amm.lastFundingRateShort.toString(),
    'fundingPeriod', pm.amm.fundingPeriod.toString());
}
await client.unsubscribe();
process.exit(0);
