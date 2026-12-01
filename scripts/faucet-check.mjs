import { Connection, PublicKey } from '@solana/web3.js';
import { getMint } from '@solana/spl-token';

const connection = new Connection('https://api.devnet.solana.com', 'confirmed');
const USDC = new PublicKey('8zGuJQqwhZafTah7Uc7Z4tXRnguqkn5KLFAP8oV6PHe2');
const mintInfo = await getMint(connection, USDC);
console.log('USDC mint authority:', mintInfo.mintAuthority?.toBase58());
console.log('USDC decimals:', mintInfo.decimals, 'supply:', mintInfo.supply.toString());
for (const pid of ['V4v1mQiAdLz4qwckEb45WqHYceYizoib39cDBHSWfaB', 'AmNeSW4UMPFBodCjEJD22G3kA8EraUGkhxr3GmdyEF4f']) {
  const programId = new PublicKey(pid);
  const [cfg] = PublicKey.findProgramAddressSync([Buffer.from('faucet_config'), USDC.toBuffer()], programId);
  const [auth] = PublicKey.findProgramAddressSync([Buffer.from('mint_authority'), USDC.toBuffer()], programId);
  const cfgInfo = await connection.getAccountInfo(cfg);
  const progInfo = await connection.getAccountInfo(programId);
  console.log(pid, '| program exists:', !!progInfo, '| faucet_config PDA:', cfg.toBase58(), 'exists:', !!cfgInfo, '| mint_authority PDA:', auth.toBase58(), '| matches mint authority:', mintInfo.mintAuthority?.equals(auth));
}
