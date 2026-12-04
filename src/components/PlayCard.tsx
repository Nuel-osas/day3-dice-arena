// Play a round from your own wallet. Every rule shown here is read from the arena on chain.
import { useEffect, useState } from 'react';
import { suiBalance, type Arena } from '../lib/chain';
import { EXPLORER } from '../lib/config';
import { MAX_TARGET, MIN_TARGET, payoutFor, playTransaction, sui, winChance } from '../lib/game';
import { playRound, type Played, type Stage } from '../lib/sign';
import { useWallet } from '../lib/wallet';
import { Die } from './Die';

const STAGE: Record<Stage, string> = {
	building: 'Checking the round...',
	signing: 'Approve it in your wallet',
	executing: 'Sending...',
	waiting: 'Rolling on chain...',
};

export function PlayCard({ arena }: { arena: Arena | null }) {
	const { wallets, connected, connect, disconnect } = useWallet();
	const [target, setTarget] = useState(3);
	const [stakeSui, setStakeSui] = useState('0.01');
	const [stage, setStage] = useState<Stage | null>(null);
	const [result, setResult] = useState<Played | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [balance, setBalance] = useState<bigint | null>(null);

	useEffect(() => {
		if (!connected) return setBalance(null);
		let live = true;
		const load = () => suiBalance(connected.address).then((b) => live && setBalance(b)).catch(() => live && setBalance(null));
		load();
		const t = setInterval(load, 8000);
		return () => {
			live = false;
			clearInterval(t);
		};
	}, [connected, result]);

	const stake = /^\d*\.?\d{0,9}$/.test(stakeSui) && stakeSui !== '' && stakeSui !== '.' ? BigInt(Math.round(Number(stakeSui) * 1e9)) : null;
	const payout = arena && stake ? payoutFor(stake, target, arena.edgeBps) : null;
	const inLimits = !!arena && !!stake && stake >= arena.minStake && stake <= arena.maxStake;

	const roll = async () => {
		if (!connected || !stake) return;
		setError(null);
		setResult(null);
		try {
			setResult(await playRound(connected, playTransaction(stake, target), setStage));
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
		} finally {
			setStage(null);
		}
	};

	return (
		<div className="card play" data-testid="play">
			<div className="card-head">
				<span className="eyebrow">[ Play a round ]</span>
				{connected && (
					<span className="small muted" data-testid="connected">
						{connected.wallet.name} · {connected.address.slice(0, 6)}...{connected.address.slice(-4)}
						{balance !== null && ` · ${sui(balance)} SUI`}{' '}
						<button className="link" onClick={disconnect}>
							disconnect
						</button>
					</span>
				)}
			</div>

			{!connected ? (
				<div className="connect">
					<p className="muted">Connect a Sui wallet on testnet to roll against the house. You need a little testnet SUI from faucet.sui.io.</p>
					<div className="row">
						{wallets.map((w) => (
							<button key={w.name} onClick={() => connect(w).catch((e) => setError(String(e?.message ?? e)))}>
								<img src={w.icon} alt="" width={18} height={18} /> Connect {w.name}
							</button>
						))}
						{!wallets.length && <span className="muted small">No Sui wallet found in this browser. Install Slush and refresh.</span>}
					</div>
				</div>
			) : (
				<>
					<span className="label">Win if the die rolls above</span>
					<div className="targets">
						{Array.from({ length: MAX_TARGET - MIN_TARGET + 1 }, (_, i) => i + MIN_TARGET).map((t) => (
							<button key={t} className={t === target ? 'on' : ''} onClick={() => setTarget(t)} data-testid={`target-${t}`}>
								<b>{t}</b>
								<span>{Math.round(winChance(t) * 100)}%</span>
								<span>{arena ? `${(Number(payoutFor(1_000_000n, t, arena.edgeBps)) / 1e6).toFixed(2)}x` : ''}</span>
							</button>
						))}
					</div>
					<label className="label">
						Stake in SUI {arena && <span className="muted">({sui(arena.minStake, 2)} to {sui(arena.maxStake, 2)})</span>}
						<input value={stakeSui} onChange={(e) => setStakeSui(e.target.value.trim())} inputMode="decimal" data-testid="stake" />
					</label>
					<p className="small">
						{payout && stake ? (
							<>
								Wins {Math.round(winChance(target) * 100)}% of the time and pays back <b>{sui(payout)} SUI</b> (+{sui(payout - stake)}).
							</>
						) : (
							'Enter a stake.'
						)}
					</p>
					<button className="primary" disabled={!inLimits || !arena?.open || !!stage} onClick={roll} data-testid="roll">
						{stage ? STAGE[stage] : 'Roll the die'}
					</button>
				</>
			)}

			{result && (
				<div className={`result ${result.won ? 'win' : 'loss'}`} data-testid="result">
					<Die value={result.roll} size={64} tone={result.won ? 'win' : 'loss'} />
					<div>
						<b>{result.won ? `You won ${sui(result.payout)} SUI` : `You lost ${sui(result.stake)} SUI`}</b>
						<span className="small">
							Rolled {result.roll}, needed above {result.target}. Round {result.round.toString()}.
						</span>
						<a className="mono small" href={`${EXPLORER}/tx/${result.digest}`} target="_blank" rel="noreferrer" data-testid="result-digest">
							{result.digest}
						</a>
					</div>
				</div>
			)}
			{error && (
				<p className="error" data-testid="error">
					{error}
				</p>
			)}
		</div>
	);
}
