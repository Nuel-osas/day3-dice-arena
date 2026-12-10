// The screen's view of the arena. Rounds arrive live from a GraphQL subscription (src/lib/live.ts),
// about a second after they execute. A slow poll stays on underneath: it loads the history at
// start, keeps the arena's counters fresh, and fills any gap, and it speeds up to every few
// seconds whenever the stream is down. Rounds are deduplicated by round number.
import { useEffect, useRef, useState } from 'react';
import { fetchRounds, readArena, type Arena, type Round } from './chain';
import { watchRounds, type LiveStatus } from './live';

export function useArena(everyMs = 4000, liveEveryMs = 15000) {
	const [arena, setArena] = useState<Arena | null>(null);
	const [rounds, setRounds] = useState<Round[]>([]);
	const [error, setError] = useState<string | null>(null);
	const [loaded, setLoaded] = useState(false);
	const [live, setLive] = useState<LiveStatus>('connecting');
	const liveRef = useRef<LiveStatus>('connecting');
	const cursor = useRef<string | null>(null);
	const busy = useRef(false);

	useEffect(() => {
		let stop = false;
		let timer: ReturnType<typeof setTimeout>;
		const add = (incoming: Round[]) =>
			setRounds((prev) => {
				const seen = new Set(prev.map((r) => r.round));
				const fresh = incoming.filter((r) => !seen.has(r.round));
				return fresh.length ? [...prev, ...fresh].sort((x, y) => Number(x.round - y.round)) : prev;
			});
		const keepNewest = (next: Arena) => setArena((a) => (a && a.rounds > next.rounds ? a : next));
		const refreshArena = () =>
			readArena()
				.then(keepNewest)
				.catch(() => {});

		// A round event carries the bankroll after it, so the counters move with the roll; a read a
		// moment later (the full node may not have the new version yet) confirms them from chain.
		const applyRound = (r: Round) =>
			setArena((a) =>
				a && r.round > a.rounds
					? { ...a, rounds: r.round, bankroll: r.bankroll, totalStaked: a.totalStaked + r.stake, totalPaid: a.totalPaid + r.payout }
					: a,
			);
		const unwatch = watchRounds(
			(r) => {
				add([r]);
				applyRound(r);
				setTimeout(refreshArena, 1500);
			},
			(s) => {
				liveRef.current = s;
				setLive(s);
			},
		);

		const tick = async () => {
			if (!busy.current) {
				busy.current = true;
				try {
					const [a, page] = await Promise.all([readArena(), fetchRounds(cursor.current)]);
					cursor.current = page.cursor;
					add(page.rounds);
					keepNewest(a);
					setError(null);
					setLoaded(true);
				} catch (e) {
					setError(e instanceof Error ? e.message : String(e));
				} finally {
					busy.current = false;
				}
			}
			if (!stop) timer = setTimeout(tick, liveRef.current === 'live' ? liveEveryMs : everyMs);
		};
		tick();
		return () => {
			stop = true;
			clearTimeout(timer);
			unwatch();
		};
	}, [everyMs, liveEveryMs]);

	return { arena, rounds, error, loaded, live };
}
