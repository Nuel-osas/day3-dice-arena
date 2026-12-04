// Every id the app and the agents use, and how each was checked.
export const NETWORK = 'testnet' as const;
export const CHAIN = 'sui:testnet' as const;
export const GRPC_URL = 'https://fullnode.testnet.sui.io:443';
export const GRAPHQL_URL = 'https://graphql.testnet.sui.io/graphql';
export const EXPLORER = 'https://suiscan.xyz/testnet';

// Published 4 Dec 2026 with Sui CLI 1.85.1, digest DNHu3wZ9EgzgrvavwMG8LjGjhgoq4zsZphPGpMVddbHZ
// (move/dice_arena/Published.toml records the same id).
export const PACKAGE_ID = '0xacbfe6d243dbaca574d5cc61ccdfcea364b8da2c4b80b6464b89a96b936ae1c5';

// The class arena, opened 4 Dec 2026 by the house key with `pnpm agents open 5`, digest
// Dr55tZ2i4zZ2979kSHygPk7emcVzcu3HxLpzzPa139Ej. Its admin cap is 0x101d9ecc...3f4c, held by the house key.
// `pnpm verify` reads it from chain and checks it is a Dice Arena of this package.
export const ARENA_ID = '0x9be0053efdffef4550b9a36e46d6cfb20139651b9bb06ebbef2edbe03e514a85';

export const ROUND_EVENT = `${PACKAGE_ID}::arena::RoundPlayedEvent`;
export const MIST_PER_SUI = 1_000_000_000n;
