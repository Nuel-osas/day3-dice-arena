import type { Arena, Round, Standing } from '../lib/chain';
import { EXPLORER } from '../lib/config';
import { sui } from '../lib/game';
import { isAgent, label } from '../lib/labels';
import { Die } from './Die';

export function Stats({ arena, players }: { arena: Arena | null; players: number }) {
	const cell = (k: string, v: string, testid?: string) => (
		<div className="stat" data-testid={testid}>
			<span className="eyebrow">{k}</span>
			<b>{v}</b>
		</div>
	);
	if (!arena) return <div className="stats muted">Reading the arena from Sui testnet...</div>;
	return (
		<div className="stats">
			{cell('Bankroll', `${sui(arena.bankroll)} SUI`, 'bankroll')}
			{cell('Rounds', arena.rounds.toString(), 'rounds')}
			{cell('Players', String(players))}
			{cell('Staked', `${sui(arena.totalStaked)} SUI`)}
			{cell('Paid back', `${sui(arena.totalPaid)} SUI`)}
			{cell('Stakes', `${sui(arena.minStake, 2)} to ${sui(arena.maxStake, 2)}`)}
			{cell('House edge', `${Number(arena.edgeBps) / 100}%`)}
			{cell('Status', arena.open ? 'Open' : 'Paused', 'status')}
		</div>
	);
}

export function LastRoll({ round }: { round: Round | undefined }) {
	if (!round) return <div className="card last muted">No rounds yet. The first roll shows here.</div>;
	return (
		<div className="card last" data-testid="last-roll">
			<Die value={round.roll} size={132} tone={round.won ? 'win' : 'loss'} />
			<div>
				<span className="eyebrow">[ Round {round.round.toString()} ]</span>
				<h2>
					{label(round.player)} rolled a {round.roll}
				</h2>
				<p className={round.won ? 'win' : 'loss'}>
					{round.won ? `Above ${round.target}: wins ${sui(round.payout)} SUI` : `Needed above ${round.target}: loses ${sui(round.stake)} SUI`}
				</p>
				<a className="mono small" href={`${EXPLORER}/tx/${round.digest}`} target="_blank" rel="noreferrer">
					{round.digest}
				</a>
			</div>
		</div>
	);
}

export function Leaderboard({ board, me }: { board: Standing[]; me?: string }) {
	return (
		<div className="card lb">
			<div className="card-head">
				<span className="eyebrow">[ Leaderboard ]</span>
				<span className="muted small">net = paid back minus staked, from round events only</span>
			</div>
			<table className="board" data-testid="leaderboard">
				<thead>
					<tr>
						<th>#</th>
						<th>Player</th>
						<th>Rounds</th>
						<th>Wins</th>
						<th>Staked</th>
						<th>Net SUI</th>
					</tr>
				</thead>
				<tbody>
					{board.map((s, i) => (
						<tr key={s.player} className={s.player === me ? 'me' : ''}>
							<td className="mono">{i + 1}</td>
							<td>
								<a href={`${EXPLORER}/account/${s.player}`} target="_blank" rel="noreferrer">
									{label(s.player)}
								</a>
								{isAgent(s.player) && <span className="tag">agent</span>}
								{s.player === me && <span className="tag you">you</span>}
							</td>
							<td className="mono">{s.rounds}</td>
							<td className="mono">
								{s.wins} <span className="muted pct">({Math.round((100 * s.wins) / s.rounds)}%)</span>
							</td>
							<td className="mono">{sui(s.staked)}</td>
							<td className={`mono ${s.net > 0n ? 'win' : s.net < 0n ? 'loss' : ''}`}>{s.net > 0n ? '+' : ''}{sui(s.net)}</td>
						</tr>
					))}
					{!board.length && (
						<tr>
							<td colSpan={6} className="muted">
								No rounds yet.
							</td>
						</tr>
					)}
				</tbody>
			</table>
		</div>
	);
}

export function Feed({ rounds, live }: { rounds: Round[]; live: boolean }) {
	return (
		<div className="card feed-card">
			<div className="card-head">
				<span className="eyebrow">[ Live rounds ]</span>
				<span className="muted small">{live ? 'streamed as they land' : 'polled every 4 seconds'}</span>
			</div>
			<ul className="feed" data-testid="feed">
				{rounds.map((r) => (
					<li key={r.round.toString()}>
						<Die value={r.roll} size={34} tone={r.won ? 'win' : 'loss'} />
						<span className="who">{label(r.player)}</span>
						<span className="mono muted">
							&gt;{r.target} · {sui(r.stake, 2)}
						</span>
						<a className={`mono ${r.won ? 'win' : 'loss'}`} href={`${EXPLORER}/tx/${r.digest}`} target="_blank" rel="noreferrer">
							{r.won ? `+${sui(r.payout - r.stake)}` : `-${sui(r.stake)}`}
						</a>
					</li>
				))}
			</ul>
		</div>
	);
}

export function Rules({ arena }: { arena: Arena | null }) {
	const edge = arena?.edgeBps ?? 300n;
	return (
		<div className="card rules-card">
			<div className="card-head">
				<span className="eyebrow">[ How a round works ]</span>
			</div>
			<p className="rules">
				Pick a target from 1 to 5 and stake SUI. One die is rolled with Sui's Random object inside a private entry function, so no contract can wrap the roll and
				no command can follow it to undo a loss. Above the target wins fair odds minus the {Number(edge) / 100}% edge, paid from the bankroll in the same
				transaction.
			</p>
			<table className="board odds">
				<thead>
					<tr>
						<th>Above</th>
						{[1, 2, 3, 4, 5].map((t) => (
							<th key={t}>{t}</th>
						))}
					</tr>
				</thead>
				<tbody>
					<tr>
						<td className="muted">Wins</td>
						{[1, 2, 3, 4, 5].map((t) => (
							<td key={t} className="mono">
								{6 - t}/6
							</td>
						))}
					</tr>
					<tr>
						<td className="muted">Pays</td>
						{[1, 2, 3, 4, 5].map((t) => (
							<td key={t} className="mono">
								{(Number((1_000_000n * 6n * (10_000n - edge)) / (BigInt(6 - t) * 10_000n)) / 1e6).toFixed(2)}x
							</td>
						))}
					</tr>
				</tbody>
			</table>
		</div>
	);
}
