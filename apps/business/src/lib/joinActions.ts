/**
 * What the invite screen offers, given who is looking (ADR-006 amendment,
 * 2026-10-11).
 *
 * Joining a shared group needs an account, so there is no "continue as guest"
 * and no silent anonymous join anywhere in this list. Signed out: sign up or
 * log in. A real account: join. (Core still names an anonymous session apart;
 * here `lib/auth` signs one out before a screen sees it, so it is signed out.)
 *
 * Kept pure, beside `joinGate` in @waves/core, so the rule is tested without
 * rendering the screen.
 */
import { JoinGate } from '@waves/core';

export type JoinAction = 'sign_up' | 'log_in' | 'join';

export function joinActions(gate: JoinGate): readonly JoinAction[] {
  switch (gate) {
    case JoinGate.Ready:
      return ['join'];
    case JoinGate.UpgradeGuest:
    case JoinGate.SignUpOrLogIn:
      return ['sign_up', 'log_in'];
  }
}

/** Where an account action leads. */
export function routeForJoinAction(action: Exclude<JoinAction, 'join'>): string {
  switch (action) {
    case 'sign_up':
      return '/sign-up';
    case 'log_in':
      return '/sign-in';
  }
}
