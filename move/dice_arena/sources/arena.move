/// Dice Arena: a fully onchain dice game where players, human or agent, stake SUI
/// against a house bankroll.
///
/// A player picks a target from 1 to 5 and stakes SUI. One die is rolled with Sui's
/// onchain randomness. The player wins if the roll is above the target, and the
/// winner is paid from the bankroll in the same transaction. A lower target wins
/// more often and pays less; the payout is the fair odds minus the house edge.
///
/// ### Key Features:
///
/// - The roll happens inside a private entry function, so no other module can wrap
///   it and abort on a loss, and the generator never leaves the package
/// - Every check (stake limits, target, bankroll cover) runs before the roll
/// - The winning path does more work than the losing path, so a tight gas budget
///   cannot be used to throw away losing rolls
/// - Every round emits a flat event; the leaderboard is built from those events only
///
/// ### State Machine:
///
/// Open <-> Paused
module dice_arena::arena;

use sui::balance::{Self, Balance};
use sui::coin::{Self, Coin};
use sui::derived_object::{claim, derive_address};
use sui::event::emit;
use sui::random::{Random, RandomGenerator};
use sui::sui::SUI;

// === Structs ===

public struct Arena has key {
    id: UID,
    state: ArenaState,
    bankroll: Balance<SUI>,
    min_stake: u64,
    max_stake: u64,
    edge_bps: u64,
    rounds: u64,
    total_staked: u64,
    total_paid: u64,
}

public struct ArenaAdminCap has key, store {
    id: UID,
}

public struct ArenaAdminCapKey() has copy, drop, store;

// === Enums ===

public enum ArenaState has copy, drop, store {
    Open,
    Paused,
}

// === Events ===

public struct ArenaOpenedEvent has copy, drop {
    arena_id: ID,
    admin_cap_id: ID,
    bankroll: u64,
    min_stake: u64,
    max_stake: u64,
    edge_bps: u64,
}

public struct RoundPlayedEvent has copy, drop {
    arena_id: ID,
    round: u64,
    player: address,
    stake: u64,
    target: u8,
    roll: u8,
    won: bool,
    payout: u64,
    bankroll: u64,
}

public struct BankrollFundedEvent has copy, drop {
    arena_id: ID,
    funder: address,
    amount: u64,
    bankroll: u64,
}

public struct BankrollWithdrawnEvent has copy, drop {
    arena_id: ID,
    amount: u64,
    bankroll: u64,
}

public struct ArenaSettingsUpdatedEvent has copy, drop {
    arena_id: ID,
    is_open: bool,
    min_stake: u64,
    max_stake: u64,
    edge_bps: u64,
}

// === Constants ===

const DIE_SIDES: u8 = 6;
const MIN_TARGET: u8 = 1;
const MAX_TARGET: u8 = 5;
const BPS: u64 = 10_000;
const MAX_EDGE_BPS: u64 = 1_000;

// === Errors ===
// State errors (10-19)
#[error(code = 10)]
const EArenaPaused: vector<u8> = b"The arena is paused";
#[error(code = 11)]
const EArenaAlreadyOpen: vector<u8> = b"The arena is already open";
#[error(code = 12)]
const EArenaAlreadyPaused: vector<u8> = b"The arena is already paused";

// Validation errors (20-29)
#[error(code = 20)]
const ETargetOutOfRange: vector<u8> = b"Pick a target from 1 to 5";
#[error(code = 21)]
const EStakeTooLow: vector<u8> = b"The stake is below the arena minimum";
#[error(code = 22)]
const EStakeTooHigh: vector<u8> = b"The stake is above the arena maximum";
#[error(code = 23)]
const EEdgeTooHigh: vector<u8> = b"The house edge cannot be above 10 percent";
#[error(code = 24)]
const EInvalidLimits: vector<u8> = b"The minimum stake must be above zero and not above the maximum";

// Constraint errors (30-39)
#[error(code = 30)]
const EBankrollTooLow: vector<u8> = b"The bankroll cannot cover a win at this stake and target";
#[error(code = 31)]
const EWithdrawTooLarge: vector<u8> = b"The bankroll holds less than that";

// Reference errors (50-59)
#[error(code = 50)]
const EWrongAdminCap: vector<u8> = b"This admin cap belongs to another arena";

// === Public Functions ===

/// Opens a shared arena with a starting bankroll and returns its admin cap.
public fun open(
    bankroll: Coin<SUI>,
    min_stake: u64,
    max_stake: u64,
    edge_bps: u64,
    ctx: &mut TxContext,
): ArenaAdminCap {
    let (arena, cap) = new(bankroll.into_balance(), min_stake, max_stake, edge_bps, ctx);
    let event = ArenaOpenedEvent {
        arena_id: arena.id.to_inner(),
        admin_cap_id: cap.id.to_inner(),
        bankroll: arena.bankroll.value(),
        min_stake,
        max_stake,
        edge_bps,
    };
    transfer::share_object(arena);
    emit(event);
    cap
}

/// Plays one round. Private entry: callable only as a transaction command, never
/// from another module, and Sui allows only TransferObjects or MergeCoins after it.
entry fun play(
    arena: &mut Arena,
    stake: Coin<SUI>,
    target: u8,
    r: &Random,
    ctx: &mut TxContext,
) {
    let mut generator = r.new_generator(ctx);
    arena.settle(stake.into_balance(), target, &mut generator, ctx);
}

/// Anyone can add to the bankroll.
public fun fund(arena: &mut Arena, coin: Coin<SUI>, ctx: &TxContext) {
    let amount = coin.value();
    arena.bankroll.join(coin.into_balance());
    emit(BankrollFundedEvent {
        arena_id: arena.id.to_inner(),
        funder: ctx.sender(),
        amount,
        bankroll: arena.bankroll.value(),
    });
}

public fun withdraw(
    arena: &mut Arena,
    cap: &ArenaAdminCap,
    amount: u64,
    ctx: &mut TxContext,
): Coin<SUI> {
    arena.assert_admin(cap);
    assert!(amount <= arena.bankroll.value(), EWithdrawTooLarge);
    let coin = coin::from_balance(arena.bankroll.split(amount), ctx);
    emit(BankrollWithdrawnEvent {
        arena_id: arena.id.to_inner(),
        amount,
        bankroll: arena.bankroll.value(),
    });
    coin
}

public fun set_limits(
    arena: &mut Arena,
    cap: &ArenaAdminCap,
    min_stake: u64,
    max_stake: u64,
    edge_bps: u64,
) {
    arena.assert_admin(cap);
    assert_limits(min_stake, max_stake, edge_bps);
    arena.min_stake = min_stake;
    arena.max_stake = max_stake;
    arena.edge_bps = edge_bps;
    arena.emit_settings();
}

public fun pause(arena: &mut Arena, cap: &ArenaAdminCap) {
    arena.assert_admin(cap);
    assert!(arena.is_open_state(), EArenaAlreadyPaused);
    arena.state = ArenaState::Paused;
    arena.emit_settings();
}

public fun resume(arena: &mut Arena, cap: &ArenaAdminCap) {
    arena.assert_admin(cap);
    assert!(arena.is_paused_state(), EArenaAlreadyOpen);
    arena.state = ArenaState::Open;
    arena.emit_settings();
}

// === View Functions ===

/// What a win pays back in total, stake included: fair odds minus the house edge.
public fun payout_for(stake: u64, target: u8, edge_bps: u64): u64 {
    assert!(target >= MIN_TARGET && target <= MAX_TARGET, ETargetOutOfRange);
    let winning_faces = ((DIE_SIDES - target) as u128);
    let gross = (stake as u128) * (DIE_SIDES as u128) * ((BPS - edge_bps) as u128);
    (gross / (winning_faces * (BPS as u128))) as u64
}

public fun bankroll(arena: &Arena): u64 { arena.bankroll.value() }

public fun min_stake(arena: &Arena): u64 { arena.min_stake }

public fun max_stake(arena: &Arena): u64 { arena.max_stake }

public fun edge_bps(arena: &Arena): u64 { arena.edge_bps }

public fun rounds(arena: &Arena): u64 { arena.rounds }

public fun total_staked(arena: &Arena): u64 { arena.total_staked }

public fun total_paid(arena: &Arena): u64 { arena.total_paid }

public fun is_open_state(arena: &Arena): bool {
    match (&arena.state) {
        ArenaState::Open => true,
        _ => false,
    }
}

public fun is_paused_state(arena: &Arena): bool {
    match (&arena.state) {
        ArenaState::Paused => true,
        _ => false,
    }
}

// === Package Functions ===

public(package) fun new(
    bankroll: Balance<SUI>,
    min_stake: u64,
    max_stake: u64,
    edge_bps: u64,
    ctx: &mut TxContext,
): (Arena, ArenaAdminCap) {
    assert_limits(min_stake, max_stake, edge_bps);
    let mut arena = Arena {
        id: object::new(ctx),
        state: ArenaState::Open,
        bankroll,
        min_stake,
        max_stake,
        edge_bps,
        rounds: 0,
        total_staked: 0,
        total_paid: 0,
    };
    let cap = ArenaAdminCap { id: claim(&mut arena.id, ArenaAdminCapKey()) };
    (arena, cap)
}

/// The round itself. Takes the generator so tests can seed it; it never leaves the
/// package, so no caller can read its state and predict the roll.
public(package) fun settle(
    arena: &mut Arena,
    stake: Balance<SUI>,
    target: u8,
    generator: &mut RandomGenerator,
    ctx: &TxContext,
) {
    assert!(arena.is_open_state(), EArenaPaused);
    assert!(target >= MIN_TARGET && target <= MAX_TARGET, ETargetOutOfRange);
    let amount = stake.value();
    assert!(amount >= arena.min_stake, EStakeTooLow);
    assert!(amount <= arena.max_stake, EStakeTooHigh);
    let payout = payout_for(amount, target, arena.edge_bps);
    arena.bankroll.join(stake);
    assert!(arena.bankroll.value() >= payout, EBankrollTooLow);

    let roll = generator.generate_u8_in_range(1, DIE_SIDES);
    let won = roll > target;
    arena.rounds = arena.rounds + 1;
    arena.total_staked = arena.total_staked + amount;
    let paid = if (won) {
        arena.total_paid = arena.total_paid + payout;
        balance::send_funds(arena.bankroll.split(payout), ctx.sender());
        payout
    } else {
        0
    };

    emit(RoundPlayedEvent {
        arena_id: arena.id.to_inner(),
        round: arena.rounds,
        player: ctx.sender(),
        stake: amount,
        target,
        roll,
        won,
        payout: paid,
        bankroll: arena.bankroll.value(),
    });
}

// === Private Functions ===

fun assert_admin(arena: &Arena, cap: &ArenaAdminCap) {
    let expected = derive_address(arena.id.to_inner(), ArenaAdminCapKey());
    assert!(cap.id.to_address() == expected, EWrongAdminCap);
}

fun assert_limits(min_stake: u64, max_stake: u64, edge_bps: u64) {
    assert!(min_stake > 0 && min_stake <= max_stake, EInvalidLimits);
    assert!(edge_bps <= MAX_EDGE_BPS, EEdgeTooHigh);
}

fun emit_settings(arena: &Arena) {
    emit(ArenaSettingsUpdatedEvent {
        arena_id: arena.id.to_inner(),
        is_open: arena.is_open_state(),
        min_stake: arena.min_stake,
        max_stake: arena.max_stake,
        edge_bps: arena.edge_bps,
    });
}
