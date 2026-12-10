// Names for the class run's players, so the projector shows "coinflip-2" instead of 0x0dd1...96ca.
// Addresses only (public); the keys stay in agents/.keys.json on the machine that ran them.
export const LABELS: Record<string, string> = {
	'0x9ae21a452fbd2519981703e7e73246cbedc15c1bf2fe46e836d823928070b315': 'steady-1',
	'0x0dd12496f952e255c00902116560b3a7521955133a8edc05e57cf618739a96ca': 'coinflip-2',
	'0x72b7b082e921c7548cd107aa8e88ad0ff19cd216b9ed0f2902601d92ae4ac94d': 'longshot-3',
	'0x9d1cf7ab872e157992d2ef793dbc80cf2c5f514493922bab662c3c9b2a3a52ef': 'martingale-4',
	'0xaa56e720e91e629f95b8bc1f627801c0cfab650192c30a169895f785a509722e': 'steady-5',
	'0xfb4f84241db2450fba48516748ad2d15e9e85d9414f30a00778c5e87fe9d08f5': 'bold-6',
	'0x7d72f5d2baf964029d9700edbf59d06eb038eaed734ebf43e41222f676798f4b': 'streaky-7',
	'0xb38ddf50fea356e6b973e93e78d31f376de6fab9e09c3da55de9ea12fa270b8b': 'greedy-8',
	'0xce433b6bd4edc0b5650c16dfcc272fc9f7864b909fa58a2179f91a838cd4f2ed': 'careful-9',
	'0x052759e03ce24c82af1b74ee8f936bca248b13bc993dba792b5b41f8cf5ab992': 'house',
	'0x343bee15112d35168e0fb6edf0eef04ed89ec308919f62da246e1915a704d0de': 'browser-e2e',
};

export const short = (a: string) => `${a.slice(0, 6)}...${a.slice(-4)}`;
export const label = (a: string) => LABELS[a] ?? short(a);
export const isAgent = (a: string) => a in LABELS && !LABELS[a].startsWith('browser') && LABELS[a] !== 'house';
