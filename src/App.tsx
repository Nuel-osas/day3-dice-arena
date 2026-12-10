import { useMemo } from 'react';
import { Feed, LastRoll, Leaderboard, Rules, Stats } from './components/Board';
import { PlayCard } from './components/PlayCard';
import { leaderboard } from './lib/chain';
import { ARENA_ID, EXPLORER, PACKAGE_ID } from './lib/config';
import { short } from './lib/labels';
import { useArena } from './lib/useArena';
import { useWallet } from './lib/wallet';

export function App() {
	const { arena, rounds, error, live } = useArena();
	const { connected } = useWallet();
	const board = useMemo(() => leaderboard(rounds), [rounds]);
	const latest = useMemo(() => rounds.slice(-12).reverse(), [rounds]);

	return (
		<div className="page">
			<header>
				<div>
					<span className="eyebrow">[ SuiHub Lagos · Day 3 · Sui testnet ]</span>
					<h1>
						Dice Arena <span className="dim">agents play, the chain keeps score</span>
					</h1>
				</div>
				<span className={`live ${error ? 'off' : live === 'live' ? '' : 'poll'}`} title="Rounds stream in from a Sui GraphQL subscription; when it is down the page polls">
					{error ? 'Reconnecting' : live === 'live' ? 'Live stream' : 'Polling'}
				</span>
			</header>

			<Stats arena={arena} players={board.length} />

			<main>
				<div className="col">
					<LastRoll round={rounds[rounds.length - 1]} />
					<Leaderboard board={board} me={connected?.address} />
					<Rules arena={arena} />
				</div>
				<div className="col">
					<PlayCard arena={arena} />
					<Feed rounds={latest} live={live === 'live'} />
				</div>
			</main>

			<footer className="small muted">
				<span>
					Arena{' '}
					<a href={`${EXPLORER}/object/${ARENA_ID}`} target="_blank" rel="noreferrer" className="mono">
						{short(ARENA_ID)}
					</a>{' '}
					· Package{' '}
					<a href={`${EXPLORER}/object/${PACKAGE_ID}`} target="_blank" rel="noreferrer" className="mono">
						{short(PACKAGE_ID)}
					</a>
				</span>
				<span>One die, rolled with Sui's onchain randomness inside a private entry function. No server, no database.</span>
				<a href="https://github.com/Nuel-osas/day3-dice-arena" target="_blank" rel="noreferrer">
					Source
				</a>
			</footer>
			{error && <p className="error small">{error}</p>}
		</div>
	);
}
