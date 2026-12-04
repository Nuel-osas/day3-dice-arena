#[test_only]
module dice_arena::arena_tests;

use dice_arena::arena::{Self, Arena, ArenaAdminCap};
use std::unit_test::{assert_eq, destroy};
use sui::balance;
use sui::coin;
use sui::random;
use sui::sui::SUI;
use sui::test_scenario;

const SUI_MIST: u64 = 1_000_000_000;
const MIN_STAKE: u64 = 10_000_000;
const MAX_STAKE: u64 = 1_000_000_000;
const EDGE_BPS: u64 = 300;
const STAKE: u64 = 100_000_000;

// Seed "a" rolls a 6 (every target wins), seed "e" rolls a 1 (every target loses).
const WIN_SEED: vector<u8> = b"a";
const LOSE_SEED: vector<u8> = b"e";

fun new_arena(bankroll: u64, ctx: &mut TxContext): (Arena, ArenaAdminCap) {
    arena::new(balance::create_for_testing<SUI>(bankroll), MIN_STAKE, MAX_STAKE, EDGE_BPS, ctx)
}

fun play_seeded(arena: &mut Arena, stake: u64, target: u8, seed: vector<u8>, ctx: &TxContext) {
    let mut generator = random::new_generator_from_seed_for_testing(seed);
    arena.settle(balance::create_for_testing<SUI>(stake), target, &mut generator, ctx);
}

#[test]
fun test_payout_is_fair_odds_minus_edge() {
    assert_eq!(arena::payout_for(STAKE, 1, 0), 120_000_000);
    assert_eq!(arena::payout_for(STAKE, 3, 0), 200_000_000);
    assert_eq!(arena::payout_for(STAKE, 5, 0), 600_000_000);
    assert_eq!(arena::payout_for(STAKE, 1, EDGE_BPS), 116_400_000);
    assert_eq!(arena::payout_for(STAKE, 3, EDGE_BPS), 194_000_000);
    assert_eq!(arena::payout_for(STAKE, 5, EDGE_BPS), 582_000_000);
}

#[test]
fun test_win_pays_from_bankroll_in_the_same_round() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, cap) = new_arena(10 * SUI_MIST, ctx);
    play_seeded(&mut arena, STAKE, 5, WIN_SEED, ctx);
    assert_eq!(arena.bankroll(), 10 * SUI_MIST + STAKE - 582_000_000);
    assert_eq!(arena.rounds(), 1);
    assert_eq!(arena.total_staked(), STAKE);
    assert_eq!(arena.total_paid(), 582_000_000);
    destroy(arena);
    destroy(cap);
}

#[test]
fun test_loss_keeps_the_stake() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, cap) = new_arena(10 * SUI_MIST, ctx);
    play_seeded(&mut arena, STAKE, 1, LOSE_SEED, ctx);
    assert_eq!(arena.bankroll(), 10 * SUI_MIST + STAKE);
    assert_eq!(arena.rounds(), 1);
    assert_eq!(arena.total_paid(), 0);
    destroy(arena);
    destroy(cap);
}

#[test]
fun test_rounds_accumulate() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, cap) = new_arena(10 * SUI_MIST, ctx);
    5u64.do!(|_| play_seeded(&mut arena, STAKE, 3, LOSE_SEED, ctx));
    assert_eq!(arena.rounds(), 5);
    assert_eq!(arena.total_staked(), 5 * STAKE);
    assert_eq!(arena.bankroll(), 10 * SUI_MIST + 5 * STAKE);
    destroy(arena);
    destroy(cap);
}

#[test]
fun test_stake_at_both_limits_plays() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, cap) = new_arena(10 * SUI_MIST, ctx);
    play_seeded(&mut arena, MIN_STAKE, 1, LOSE_SEED, ctx);
    play_seeded(&mut arena, MAX_STAKE, 1, LOSE_SEED, ctx);
    assert_eq!(arena.rounds(), 2);
    destroy(arena);
    destroy(cap);
}

#[test]
fun test_open_shares_the_arena_and_returns_its_cap() {
    let admin = @0xA;
    let mut scenario = test_scenario::begin(admin);
    let cap = arena::open(
        coin::mint_for_testing<SUI>(5 * SUI_MIST, scenario.ctx()),
        MIN_STAKE,
        MAX_STAKE,
        EDGE_BPS,
        scenario.ctx(),
    );
    scenario.next_tx(admin);
    let mut arena = scenario.take_shared<Arena>();
    assert_eq!(arena.bankroll(), 5 * SUI_MIST);
    assert!(arena.is_open_state());
    let coin = arena.withdraw(&cap, SUI_MIST, scenario.ctx());
    assert_eq!(coin.value(), SUI_MIST);
    assert_eq!(arena.bankroll(), 4 * SUI_MIST);
    test_scenario::return_shared(arena);
    destroy(coin);
    destroy(cap);
    scenario.end();
}

#[test]
fun test_admin_controls() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, cap) = new_arena(SUI_MIST, ctx);
    arena.fund(coin::mint_for_testing<SUI>(SUI_MIST, ctx), ctx);
    assert_eq!(arena.bankroll(), 2 * SUI_MIST);
    arena.set_limits(&cap, 1, 2 * SUI_MIST, 1_000);
    assert_eq!(arena.edge_bps(), 1_000);
    assert_eq!(arena.max_stake(), 2 * SUI_MIST);
    arena.pause(&cap);
    assert!(arena.is_paused_state());
    arena.resume(&cap);
    assert!(arena.is_open_state());
    destroy(arena);
    destroy(cap);
}

#[test, expected_failure(abort_code = arena::EArenaPaused)]
fun test_play_while_paused_aborts() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, cap) = new_arena(10 * SUI_MIST, ctx);
    arena.pause(&cap);
    play_seeded(&mut arena, STAKE, 3, WIN_SEED, ctx);
    abort
}

#[test, expected_failure(abort_code = arena::ETargetOutOfRange)]
fun test_target_zero_aborts() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, _cap) = new_arena(10 * SUI_MIST, ctx);
    play_seeded(&mut arena, STAKE, 0, WIN_SEED, ctx);
    abort
}

#[test, expected_failure(abort_code = arena::ETargetOutOfRange)]
fun test_target_six_aborts() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, _cap) = new_arena(10 * SUI_MIST, ctx);
    play_seeded(&mut arena, STAKE, 6, WIN_SEED, ctx);
    abort
}

#[test, expected_failure(abort_code = arena::EStakeTooLow)]
fun test_stake_below_min_aborts() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, _cap) = new_arena(10 * SUI_MIST, ctx);
    play_seeded(&mut arena, MIN_STAKE - 1, 3, WIN_SEED, ctx);
    abort
}

#[test, expected_failure(abort_code = arena::EStakeTooHigh)]
fun test_stake_above_max_aborts() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, _cap) = new_arena(10 * SUI_MIST, ctx);
    play_seeded(&mut arena, MAX_STAKE + 1, 3, WIN_SEED, ctx);
    abort
}

#[test, expected_failure(abort_code = arena::EBankrollTooLow)]
fun test_bankroll_that_cannot_cover_a_win_aborts_before_the_roll() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, _cap) = new_arena(STAKE, ctx);
    // A win at target 5 pays 582_000_000; the bankroll plus stake is 200_000_000.
    play_seeded(&mut arena, STAKE, 5, LOSE_SEED, ctx);
    abort
}

#[test, expected_failure(abort_code = arena::EWithdrawTooLarge)]
fun test_withdraw_more_than_bankroll_aborts() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, cap) = new_arena(SUI_MIST, ctx);
    let _coin = arena.withdraw(&cap, SUI_MIST + 1, ctx);
    abort
}

#[test, expected_failure(abort_code = arena::EWrongAdminCap)]
fun test_cap_of_another_arena_aborts() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, _cap) = new_arena(SUI_MIST, ctx);
    let (_other, other_cap) = new_arena(SUI_MIST, ctx);
    let _coin = arena.withdraw(&other_cap, 1, ctx);
    abort
}

#[test, expected_failure(abort_code = arena::EEdgeTooHigh)]
fun test_edge_above_ten_percent_aborts() {
    let ctx = &mut tx_context::dummy();
    let (_arena, _cap) = arena::new(balance::create_for_testing<SUI>(SUI_MIST), 1, 2, 1_001, ctx);
    abort
}

#[test, expected_failure(abort_code = arena::EInvalidLimits)]
fun test_zero_min_stake_aborts() {
    let ctx = &mut tx_context::dummy();
    let (_arena, _cap) = arena::new(balance::create_for_testing<SUI>(SUI_MIST), 0, 2, EDGE_BPS, ctx);
    abort
}

#[test, expected_failure(abort_code = arena::EInvalidLimits)]
fun test_min_above_max_aborts() {
    let ctx = &mut tx_context::dummy();
    let (_arena, _cap) = arena::new(balance::create_for_testing<SUI>(SUI_MIST), 3, 2, EDGE_BPS, ctx);
    abort
}

#[test, expected_failure(abort_code = arena::EArenaAlreadyPaused)]
fun test_pause_twice_aborts() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, cap) = new_arena(SUI_MIST, ctx);
    arena.pause(&cap);
    arena.pause(&cap);
    abort
}

#[test, expected_failure(abort_code = arena::EArenaAlreadyOpen)]
fun test_resume_when_open_aborts() {
    let ctx = &mut tx_context::dummy();
    let (mut arena, cap) = new_arena(SUI_MIST, ctx);
    arena.resume(&cap);
    abort
}
