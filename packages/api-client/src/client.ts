/**
 * One client for anything that is not the phone.
 *
 * Framework-free on purpose: no React, no React Native, no Next. The app has
 * its own data layer built around an offline mirror and a mutation queue; a
 * browser opening a link has neither and does not want them. What the two
 * genuinely share is @waves/core — the split maths, the balances, the money
 * types — and that is where sharing stops being a convenience and starts being
 * a correctness requirement (TDR §1).
 *
 * Authorization is not here. Every read goes to PostgREST under the caller's
 * own session and every RLS policy applies unchanged (ADR-013); a guest who
 * accepted an invite sees exactly the group they joined, because that is what
 * the database says, not because this file remembered to filter. The one thing
 * that carries authority is the invite token, and that is checked server-side
 * in the invite function.
 */

import type { Session, SupabaseClient } from '@supabase/supabase-js';

import {
  AuthMethod,
  checkPassword,
  OAuthMethod,
  planAuth,
  readIdentifier,
  accountDb,
  type BUSINESS_SCHEMA,
  SERVER_FUNCTIONS,
  type ServerFunction,
  type GroupUnits,
  type DeviceSession,
  type Viewer,
  localDay,
} from '@waves/core';

import type { AcceptedInvite, InvitePreview, Member } from './types';
import {
  type GroupRow,
  type GroupType,
  type ExportResult,
  type MemberRow,
  type ProfileRow,
  type PromoOutcome,
  type FoundPerson,
  type FeedbackInput,
  DEFAULT_DISCOVERY,
  readContactVisibility,
  type DiscoverySettings,
} from './rows';

const PROFILE_COLUMNS =
  'id, display_name, avatar_url, payment_rail, payment_handle, default_vpa, ' +
  'country_code, address, default_currency, locale, notification_prefs';

const GROUP_ROW_COLUMNS = `
  id, name, type, country_code, default_currency, simplify_debts, convert_to_group_currency,
  cover_emoji, cover_color, photo_path, units,
  start_date, end_date, time_zone, budget_minor, budget_currency,
  description, custom_tag, event_template, ledger_mode, category_budgets,
  archived_at, created_at, updated_seq
`;

// profiles is embedded by its FK column (profile_id): ghost_merges references
// both group_members and profiles, so PostgREST sees two group_members↔profiles
// relationships and an unqualified embed fails ("more than one relationship").
const MEMBER_ROW_COLUMNS = `
  id, group_id, profile_id, ghost_name, role, vpa, payment_rail, payment_handle, left_at,
  profile:profiles!profile_id ( id, display_name, avatar_url, default_vpa, payment_rail, payment_handle )
`;

const MEMBER_COLUMNS = `
  id, group_id, profile_id, ghost_name, left_at, role,
  profile:profiles!profile_id ( display_name )
`;

/** A client bound to the `business` schema; one bound to `public` does not fit this type. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type BusinessClient = SupabaseClient<any, 'public', typeof BUSINESS_SCHEMA>;

export interface WavesClientOptions {
  supabase: BusinessClient;
}

/**
 * Why an identity token was refused: somebody is already signed in, and
 * attaching Google to *them* is a link, which only the redirect flow can do.
 *
 * Exported because the sign-in screen matches on it to fall back quietly —
 * this is the one rejection that is not worth showing anybody.
 */
export const GOOGLE_CREDENTIAL_NEEDS_REDIRECT = 'google_credential_needs_redirect';

export class WavesApiError extends Error {
  constructor(
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'WavesApiError';
  }
}

export function createWavesClient({ supabase }: WavesClientOptions) {
  // `supabase` itself is bound to the `business` schema by whoever made it.
  /**
   * PostgREST answers "you may not see this" with an empty list, not an error
   * — that is RLS doing its job. Only a real failure throws.
   */
  async function read<T>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
    const { data, error } = await query;
    if (error) throw new WavesApiError(String((error as { message?: string }).message ?? error));
    return (data ?? []) as T[];
  }

  /**
   * Invoke an edge function with a JSON body. Typed as `object`, not
   * `Record<string, unknown>`, so a typed request-shape (e.g. the shared
   * `ExpenseWriteBody` from @waves/core) is accepted without an index signature;
   * `invoke` serialises it to JSON either way.
   */
  async function callFunction<T>(name: ServerFunction, body: object): Promise<T> {
    const { data, error } = await supabase.functions.invoke(name, { body });
    if (error) throw await describeFunctionError(error);
    return data as T;
  }

  /**
   * A SECURITY DEFINER RPC. The table it writes is read-only to clients, so the
   * function is the only door and it checks the caller's right to knock — a
   * dispute filed under someone else's name, or a delete of an expense in a
   * group you are not in, is refused there, not here (ADR-013).
   */
  async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await supabase.rpc(name, args);
    if (error) throw new WavesApiError(String((error as { message?: string }).message ?? error));
    return data as T;
  }

  /** The same, for a function of the account shared with personal Waves (`public`). */
  async function accountRpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await accountDb(supabase).rpc(name, args);
    if (error) throw new WavesApiError(String((error as { message?: string }).message ?? error));
    return data as T;
  }

  /**
   * Who is signed in right now, in the shape @waves/core's `planAuth` reads.
   *
   * Asked fresh each time rather than remembered. Between one button and the
   * next an invite link opened in another tab may have minted a guest, and a
   * stale `nobody` here is the whole difference between upgrading that account
   * and quietly replacing it.
   */
  async function currentViewer(): Promise<Viewer> {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return { kind: 'nobody' };
    return user.is_anonymous === true
      ? { kind: 'guest', userId: user.id }
      : { kind: 'user', userId: user.id };
  }

  /**
   * Start a provider sign-in — and make it the *right* one.
   *
   * This was a single `signInWithOAuth` for a long time, whatever the session.
   * On the sign-in card that is correct, because there is nobody to lose. On
   * the two places the web client actually offers it — the guest banner and
   * the guest panel in settings, both of which say in so many words that
   * signing in is how you keep what you have — it was exactly backwards.
   * `signInWithOAuth` under an anonymous session does not attach the provider
   * to that account; it signs into a different one. The guest's groups are not
   * deleted, they are simply somebody else's now, and the anonymous session
   * that was the only route back has just been overwritten. Nothing errors,
   * and nothing on screen suggests anything happened at all.
   *
   * So the choice is not made here. `planAuth` makes it — @waves/core sets out
   * why at length — and this performs it: `linkIdentity` for anybody already
   * signed in, guest or not, and `signInWithOAuth` only for nobody.
   *
   * Both navigate the browser away, so there is no success to return. Note
   * what that costs the caller, because it is not obvious: `linkIdentity`
   * comes back to `redirectTo` with **no code**, since the session it just
   * attached an identity to is the one already in this browser. A callback
   * route that reads an empty redirect as a failure will therefore report an
   * error on the one path that worked.
   */
  async function startOAuth(method: OAuthMethod, redirectTo: string): Promise<void> {
    const isGoogle = method === OAuthMethod.Google;
    const action = planAuth(await currentViewer(), isGoogle ? AuthMethod.Google : AuthMethod.Apple);
    // A string enum is nominal to TypeScript and supabase-js wants its own
    // `Provider` union, so the one crossing between the two lives here.
    const provider = isGoogle ? 'google' : 'apple';
    const { error } =
      action.call === 'linkIdentity'
        ? await supabase.auth.linkIdentity({ provider, options: { redirectTo } })
        : await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) throw new WavesApiError(error.message);
  }

  return {
    /**
     * The real login (ADR-006 names Google among the upgrade providers). An
     * anonymous guest who does this keeps the same user id, so the groups and
     * expenses made as a guest come with them — which is `startOAuth`'s doing,
     * not something Supabase arranges on its own.
     *
     * Returns nothing useful: the call navigates the browser to Google, and
     * control does not come back here — it comes back to `redirectTo`.
     */
    async signInWithGoogle(redirectTo: string): Promise<void> {
      await startOAuth(OAuthMethod.Google, redirectTo);
    },

    /**
     * The same door, without leaving the page.
     *
     * `signInWithGoogle` above is a redirect: the browser goes to Supabase's
     * own domain, then to Google, then back. It works, and somebody watching
     * the address bar sees a hostname that is neither ours nor Google's on the
     * way to their own account. Google Identity Services avoids the whole trip
     * — its button or One Tap returns an **identity token** in the page, and
     * that token is what this exchanges. Nothing navigates; on success the
     * session simply exists.
     *
     * Two things this deliberately refuses to do.
     *
     * **It will not touch an existing session.** `signInWithIdToken` has no
     * `linkIdentity` form, so for a guest it would do precisely the damage
     * `startOAuth` exists to prevent (ADR-006): sign into a *different*
     * account and overwrite the anonymous session that was the only way back
     * to the first. `planAuth` is asked, and anything other than a plain
     * sign-in is refused here rather than handled — the caller has the
     * redirect flow, which links correctly, and is expected to use it.
     *
     * **It does not generate the nonce.** Google must be given the SHA-256 of
     * it before the token exists, so the pair is made where the sheet is
     * configured and the raw half is passed back here. Supabase hashes this
     * and compares, which is what stops a token obtained by some other site
     * from being a sign-in to Waves.
     */
    async signInWithGoogleCredential(idToken: string, nonce: string): Promise<void> {
      const action = planAuth(await currentViewer(), AuthMethod.Google);
      if (action.call !== 'signInWithOAuth') {
        throw new WavesApiError(GOOGLE_CREDENTIAL_NEEDS_REDIRECT);
      }
      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
        nonce,
      });
      if (error) throw new WavesApiError(error.message);
    },

    /**
     * The same door, through Apple.
     *
     * On a phone this is Apple's own sheet and an identity token
     * (`appleNativeSignIn` in the app); a browser has no sheet, so it is the
     * ordinary redirect Google already uses. Apple answers that one with
     * `response_mode=form_post` to Supabase's own `/auth/v1/callback`, which
     * then sends the browser on to `redirectTo` carrying the same one-time
     * code — so nothing downstream of here has to know which provider it was.
     *
     * One thing genuinely differs, and it stays invisible until somebody's
     * name is blank: Apple hands over a display name on the **first**
     * authorization only, and on the web that name is posted to Supabase
     * rather than to this client. There is no web equivalent of the app's
     * `persistAppleName`, and no second authorization to recover it from, so
     * somebody whose very first Waves sign-in was Apple-in-a-browser arrives
     * with a name still to fill in.
     */
    async signInWithApple(redirectTo: string): Promise<void> {
      await startOAuth(OAuthMethod.Apple, redirectTo);
    },

    /**
     * The passwordless email login, matching the phone's approach: a six-digit
     * code is mailed and typed back in (`verifyEmailCode`). The mail carries no
     * link at all (supabase/templates/_README.md), so `redirectTo` only matters
     * to a project still on Supabase's stock link template. No password to
     * store, forget or leak.
     */
    async signInWithEmail(email: string, redirectTo: string): Promise<void> {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: redirectTo },
      });
      if (error) throw new WavesApiError(error.message);
    },

    /** The code from that mail, typed back in: on success there is a session. */
    async verifyEmailCode(
      email: string,
      token: string,
      kind: 'email' | 'signup' = 'email',
    ): Promise<void> {
      // A password sign-up is confirmed with a 'signup' code, a sign-in mail with 'email'.
      const { error } = await supabase.auth.verifyOtp({ email, token, type: kind });
      if (!error) return;
      // An account that was never confirmed is mailed a sign-up code even when it
      // asked to sign in, so a rejected 'email' code gets one try as 'signup'.
      if (kind === 'email') {
        const retry = await supabase.auth.verifyOtp({ email, token, type: 'signup' });
        if (!retry.error) return;
      }
      throw new WavesApiError(error.message);
    },

    /**
     * Email (or phone) and a password. The one call this makes is decided by
     * `planAuth` in @waves/core, not here: a guest is upgraded **in place**
     * (ADR-006) with `updateUser` so the groups and money made as a guest come
     * with them, and only somebody with no account signs up or signs in fresh.
     * Getting that wrong strands a week of expenses on an account nobody can
     * reach — which is exactly why the choice is not left to the screen.
     *
     * `readIdentifier` and `checkPassword` throw `IdentityError` before any
     * round trip (bad address, too-short/too-common password); Supabase errors
     * become `WavesApiError`. Either way the caller shows the message.
     */
    async withPassword(
      identifier: string,
      password: string,
      intent: 'sign_in' | 'sign_up',
    ): Promise<{ confirmEmail: boolean }> {
      const who = readIdentifier(identifier);
      checkPassword(password);
      const method = who.kind === 'email' ? AuthMethod.EmailPassword : AuthMethod.PhonePassword;
      const credential = who.kind === 'email' ? { email: who.value } : { phone: who.value };

      const action = planAuth(await currentViewer(), method, intent);

      if (action.call === 'updateUser') {
        // The upgrade: same user id, so the groups stay put (ADR-006).
        const { error } = await supabase.auth.updateUser({ ...credential, password });
        if (error) throw new WavesApiError(error.message);
        return { confirmEmail: false };
      }

      const { data, error } =
        action.call === 'signUp'
          ? await supabase.auth.signUp({ ...credential, password })
          : await supabase.auth.signInWithPassword({ ...credential, password });
      if (error) throw new WavesApiError(error.message);
      // A new email account with confirmation on gets no session: a code was mailed.
      return { confirmEmail: action.call === 'signUp' && !data.session };
    },

    async signOut(): Promise<void> {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw new WavesApiError(error.message);
    },

    async session(): Promise<Session | null> {
      const { data } = await supabase.auth.getSession();
      return data.session;
    },

    /** True once a real identity is linked; a bare guest reads false. */
    async isGuest(): Promise<boolean> {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) return false;
      return user.is_anonymous === true;
    },

    /** Fires on sign-in / sign-out / token refresh. Returns an unsubscribe. */
    onAuthChange(handler: (session: Session | null) => void): () => void {
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        handler(session);
      });
      return () => data.subscription.unsubscribe();
    },

    async currentProfileId(): Promise<string | null> {
      const { data } = await supabase.auth.getSession();
      return data.session?.user.id ?? null;
    },

    /** What is behind the link, without joining anything. */
    previewInvite(token: string): Promise<InvitePreview> {
      return callFunction<InvitePreview>(SERVER_FUNCTIONS.inviteAccept, { token, mode: 'preview' });
    },

    /**
     * Joining. `claimMemberId` asks to take over a ghost somebody already
     * added, which is what keeps the expenses already filed against that name
     * (ADR-006) — without it the arrival becomes a second person and the group
     * has two of them.
     *
     * Asking is not joining: a claim comes back `pending` with no `memberId`
     * and waits on an admin of the group. Handing the place over on request
     * would let anybody holding the link inherit that name's whole history.
     */
    acceptInvite(input: {
      token: string;
      claimMemberId?: string | null;
      displayName?: string | null;
    }): Promise<AcceptedInvite> {
      return callFunction<AcceptedInvite>(SERVER_FUNCTIONS.inviteAccept, {
        ...input,
        mode: 'join',
      });
    },

    /** Who is in the group now. Somebody who left is not offered a share of it. */
    members(groupId: string): Promise<Member[]> {
      return read<Member>(
        supabase
          .from('group_members')
          .select(MEMBER_COLUMNS)
          .eq('group_id', groupId)
          .is('left_at', null)
          .order('created_at', { ascending: true }),
      );
    },

    /**
     * A short-lived URL for a party-only object — an expense attachment, a
     * settlement proof.
     *
     * Addressed by *subject* (the expense or settlement), not by path: the edge
     * function re-checks that the caller is a party to it before signing, so a
     * leaked key is not a readable object. These live only on R2, so the flag
     * does not apply: they always go through the edge function.
     */
    async restrictedImageUrl(
      bucket: string,
      subjectId: string,
      path: string | null,
    ): Promise<string | null> {
      if (!path) return null;
      try {
        const { data, error } = await supabase.functions.invoke(SERVER_FUNCTIONS.files, {
          body: { action: 'get', bucket, subjectId, path },
        });
        if (error) return null;
        return (data as { url?: string } | null)?.url ?? null;
      } catch {
        return null;
      }
    },

    // ───────────────────────────────────────────────────── dashboard ──
    // Every read here is unfiltered by group on purpose: RLS returns exactly
    // the rows this session may see (ADR-013), so "my groups" is "the groups"
    // and the client never guesses at membership.

    // A deleted group (A49) is a tombstone, not an archive: `waves_delete_group`
    // stamps `deleted_at` and leaves every row in place so the delete can travel
    // to other devices, and RLS goes on returning them to a member. So every
    // read of `groups` here has to say so — otherwise a deleted group comes back
    // looking exactly like a live one.
    myGroups(): Promise<GroupRow[]> {
      return read<GroupRow>(
        supabase
          .from('groups')
          .select(GROUP_ROW_COLUMNS)
          .is('archived_at', null)
          .is('deleted_at', null)
          .order('created_at', { ascending: false }),
      );
    },

    /** The whole row for one group, not the lean five columns `group` returns. */
    async groupRow(groupId: string): Promise<GroupRow | null> {
      const rows = await read<GroupRow>(
        supabase
          .from('groups')
          .select(GROUP_ROW_COLUMNS)
          .eq('id', groupId)
          .is('deleted_at', null)
          .limit(1),
      );
      return rows[0] ?? null;
    },

    /**
     * Change the group itself. A plain table update, which is deliberate: RLS
     * decides who may write these columns, and `role` is not among them —
     * promoting somebody goes through `setMemberRole`, where the last-admin
     * rule lives.
     *
     * `ifUpdatedSeq` makes the write conditional on the row still being the one
     * that was read. A settings *form* needs this in a way a single switch does
     * not: it carries every field, so saving a form filled in ten minutes ago
     * would put its stale currency and name back over whatever another admin
     * changed in between — a silent revert of somebody else's work. A trigger
     * bumps `updated_seq` on every write to the group, so a row that no longer
     * matches is exactly "somebody got here first", and the caller is told with
     * a `stale_revision` code rather than being let through.
     */
    async updateGroup(
      groupId: string,
      patch: Partial<{
        name: string | null;
        type: GroupType;
        cover_emoji: string | null;
        simplify_debts: boolean;
        default_currency: string;
        country_code: string | null;
        archived_at: string | null;
        start_date: string | null;
        end_date: string | null;
        description: string | null;
        custom_tag: string | null;
        cover_color: string | null;
        event_template: string | null;
        photo_path: string | null;
        /** `split` or `pool` (household Share-it mode); admin-only. */
        ledger_mode: 'split' | 'pool';
        /** Admin-only; the server validates the shape. */
        units: GroupUnits | null;
      }>,
      options: { ifUpdatedSeq?: number } = {},
    ): Promise<void> {
      const query = supabase.from('groups').update(patch).eq('id', groupId);
      if (options.ifUpdatedSeq === undefined) {
        // `select` for the same reason the conditional path below needs it: an
        // update that matched no row is not an error, so without asking for
        // the row back, "the policy refused this" and "saved" look identical.
        const { data, error } = await query.select('id');
        if (error)
          throw new WavesApiError(String((error as { message?: string }).message ?? error));
        if (!data || (data as unknown[]).length === 0) {
          throw new WavesApiError('That group could not be changed.');
        }
        return;
      }

      // `select` is what makes the result countable: without it PostgREST
      // returns no rows and a write that matched nothing is indistinguishable
      // from one that matched.
      const { data, error } = await query.eq('updated_seq', options.ifUpdatedSeq).select('id');
      if (error) throw new WavesApiError(String((error as { message?: string }).message ?? error));
      if (!data || (data as unknown[]).length === 0) {
        throw new WavesApiError('The group changed since it was opened.', 'stale_revision');
      }
    },

    /**
     * Delete a group for everybody. A tombstone rather than a row delete — the
     * ledger stays append-only (ADR-004) — and admin-only and settled-only are
     * enforced inside the RPC, so the two coded refusals below are what the
     * caller turns into a sentence.
     */
    deleteGroup(groupId: string): Promise<void> {
      return rpc<void>('waves_delete_group', { p_group_id: groupId });
    },

    /**
     * Add somebody who is not here yet: a name in the group, with expenses
     * filed against it, that a real person can later claim through an invite
     * (ADR-006). The contact is a hint for one invitation, never a contact book.
     */
    addGhostMember(input: {
      groupId: string;
      name: string;
      email?: string | null;
      phone?: string | null;
    }): Promise<string> {
      return rpc<string>('waves_add_ghost_member', {
        p_group_id: input.groupId,
        p_name: input.name.trim() || null,
        p_member_id: null,
        p_email: input.email?.trim() || null,
        p_phone: input.phone?.trim() || null,
      });
    },

    /**
     * A soft exit: the history stays, the person stops accruing new shares.
     *
     * The row is asked for back because of what silence would mean here. A
     * policy that refuses the update returns no error and no rows, so somebody
     * who was not removed would be told they had left — and would stop
     * watching a group that is still adding their shares.
     */
    async leaveGroup(memberId: string): Promise<void> {
      const { data, error } = await supabase
        .from('group_members')
        .update({ left_at: new Date().toISOString() })
        .eq('id', memberId)
        .select('id');
      if (error) throw new WavesApiError(String((error as { message?: string }).message ?? error));
      if (!data || (data as unknown[]).length === 0) {
        throw new WavesApiError('You were not removed from that group.');
      }
    },

    /**
     * The group's durable join token, made on first use (A47).
     *
     * One stable token per group — the WhatsApp model — so the same link and QR
     * can be shown again tomorrow rather than minting a fresh invite per person.
     */
    ensureGroupJoinToken(groupId: string): Promise<string> {
      return rpc<string>('waves_ensure_group_join_token', { p_group_id: groupId });
    },

    /** Rotate it. Admin only, and every copy already shared stops working. */
    resetGroupJoinToken(groupId: string): Promise<string> {
      return rpc<string>('waves_reset_group_join_token', { p_group_id: groupId });
    },

    /** Every member of every group I am in, keyed by group — one query. */
    async membersByGroup(): Promise<Map<string, MemberRow[]>> {
      const rows = await read<MemberRow>(
        supabase
          .from('group_members')
          .select(MEMBER_ROW_COLUMNS)
          .is('left_at', null)
          .order('created_at', { ascending: true }),
      );
      const byGroup = new Map<string, MemberRow[]>();
      for (const row of rows) {
        const list = byGroup.get(row.group_id);
        if (list) list.push(row);
        else byGroup.set(row.group_id, [row]);
      }
      return byGroup;
    },

    /**
     * Find one account by an exact email address or phone number.
     *
     * The narrowest search in the app, and the server keeps it that way: no
     * name search, no prefix, no browse, a daily ceiling per caller, and a
     * match only where that person left the matching channel discoverable.
     * Anything looser turns the user table into something a stranger can walk.
     *
     * Nothing found and "they are not findable that way" are the same answer
     * here because they are the same answer from the server. If the two looked
     * different, the setting would become the oracle it exists to close.
     */
    async findPerson(channel: 'email' | 'phone', value: string): Promise<FoundPerson | null> {
      const rows = await rpc<FoundPerson[] | null>('waves_find_person', {
        p_channel: channel,
        p_value: value,
      });
      return rows?.[0] ?? null;
    },

    // ─────────────────────────────────────────────────────── the inbox ──
    // Everything Waves has told this person, kept whether or not a push ever
    // landed. No profile filter: `notifications_select_own` decides whose inbox
    // this is, and a second, weaker check here would only invite disagreement.

    /**
     * The signed-in person's own profile row.
     *
     * Read by id rather than "the one row RLS returns", because RLS lets you
     * see other people you share a group with — a `.single()` over the table
     * would be a coin toss about whose name the settings page edits.
     */
    async myProfile(): Promise<ProfileRow | null> {
      const { data: auth } = await supabase.auth.getUser();
      const id = auth.user?.id;
      if (!id) return null;
      const rows = await read<ProfileRow>(
        accountDb(supabase).rpc('waves_my_profile').select(PROFILE_COLUMNS).eq('id', id).limit(1),
      );
      return rows[0] ?? null;
    },

    /**
     * Write to the signed-in person's own profile row.
     *
     * The trailing `.select('id')` is not decoration. supabase-js returns no
     * rows from an update by default, and an update that matched nothing is
     * not an error — so without it, a write that changed no row is
     * indistinguishable from one that changed a row, and the screen says
     * "Saved".
     *
     * That is not hypothetical here. The squashed baseline dropped the
     * new-user trigger (#667), so accounts exist whose `profiles` row was
     * never created; every one of them could set a name, a currency or a
     * payment handle, be told it was saved, and find it gone on reload. The
     * same fix landed for the discovery switches in #879; this is the other
     * caller of the same table.
     */
    async updateProfile(patch: Partial<ProfileRow>): Promise<void> {
      const { data: auth } = await supabase.auth.getUser();
      const id = auth.user?.id;
      if (!id) throw new WavesApiError('Not signed in');
      const { data, error } = await accountDb(supabase)
        .from('profiles')
        .update(patch)
        .eq('id', id)
        .select('id');
      if (error) throw new WavesApiError(String((error as { message?: string }).message ?? error));
      if (!data || (data as unknown[]).length === 0) {
        throw new WavesApiError('Your profile could not be found, so nothing was saved.');
      }
    },

    /**
     * Take the ledger away (ADR-012). The file is built server-side so the
     * browser and the phone produce the same bytes for the same data, rather
     * than each inventing a CSV dialect.
     */
    exportData(input: {
      groupId?: string;
      format: 'json' | 'csv' | 'pdf';
      csvSeparator?: string;
    }): Promise<ExportResult> {
      return callFunction<ExportResult>(SERVER_FUNCTIONS.exportData, {
        ...input,
        localDay: localDay(),
      });
    },

    /**
     * Redeem a promotion code.
     *
     * The grant is written by the function, never from here: `subscriptions`
     * is not writable by a client and the RPC is SECURITY DEFINER for exactly
     * that reason — a paywall a client can insert its own row into is a
     * paywall with a door in the back.
     */
    redeemPromo(code: string): Promise<PromoOutcome> {
      return accountRpc<PromoOutcome>('waves_redeem_promo', { p_code: code });
    },

    /**
     * Say something back to the people who made this.
     *
     * The RPC is SECURITY DEFINER over a table no client can read: feedback is
     * somebody else's to read, never to list back. It trims and truncates the
     * message itself and refuses an empty one, so the screen's own length check
     * is a courtesy rather than the rule.
     */
    async submitFeedback(input: FeedbackInput): Promise<void> {
      await accountRpc<string>('waves_submit_feedback', {
        p_message: input.message,
        p_kind: input.kind,
        p_rating: input.rating,
        p_app_version: input.appVersion,
        p_platform: input.platform,
      });
    },

    /**
     * How findable this person is, and how much of them shows.
     *
     * Read through the strict reader: the column carries a check constraint,
     * but a value that somehow escaped it must not be read as the more open
     * setting.
     */
    async discovery(): Promise<DiscoverySettings> {
      const { data: auth } = await supabase.auth.getUser();
      const id = auth.user?.id;
      if (!id) throw new WavesApiError('Not signed in');
      const rows = await read<{
        discoverable_by_phone: boolean | null;
        discoverable_by_email: boolean | null;
        contact_visibility: string | null;
      }>(
        accountDb(supabase)
          .from('profiles')
          .select('discoverable_by_phone, discoverable_by_email, contact_visibility')
          .eq('id', id)
          .limit(1),
      );
      const row = rows[0];
      return {
        discoverableByPhone: row?.discoverable_by_phone ?? DEFAULT_DISCOVERY.discoverableByPhone,
        discoverableByEmail: row?.discoverable_by_email ?? DEFAULT_DISCOVERY.discoverableByEmail,
        contactVisibility: readContactVisibility(row?.contact_visibility),
      };
    },

    async saveDiscovery(next: DiscoverySettings): Promise<void> {
      const { data: auth } = await supabase.auth.getUser();
      const id = auth.user?.id;
      if (!id) throw new WavesApiError('Not signed in');
      // The trailing `.select('id')` is not decoration: an update that matches
      // no row is not an error, and this account may genuinely have no profile
      // row — the
      // squashed baseline once dropped the new-user trigger and left exactly
      // that. Without asking for the row back, a write that changed nothing
      // reports success, and the screen says a privacy setting was saved that
      // was not. That is the same failing-open this file refuses elsewhere.
      const { data, error } = await accountDb(supabase)
        .from('profiles')
        .update({
          discoverable_by_phone: next.discoverableByPhone,
          discoverable_by_email: next.discoverableByEmail,
          contact_visibility: next.contactVisibility,
        })
        .eq('id', id)
        .select('id');
      if (error) throw new WavesApiError(String((error as { message?: string }).message ?? error));
      if (!data || data.length === 0) {
        throw new WavesApiError('Your profile could not be found, so nothing was saved.');
      }
    },

    /**
     * Every device on this account seen in the last three months, newest first.
     *
     * A browser is not one of them: only the phone app registers, so this list
     * is the phones. Reading it from a laptop is the useful direction — it is
     * where somebody goes when the phone is the thing they have lost.
     */
    async devices(): Promise<DeviceSession[]> {
      return (await accountRpc<DeviceSession[] | null>('waves_list_devices', {})) ?? [];
    },

    /**
     * Revoke every device except the one named, and tear down the sessions.
     *
     * Two halves, and both are needed. The RPC marks the rows revoked, which is
     * what the devices list reads; `signOut({ scope: 'others' })` ends the
     * actual sessions. Doing only the first leaves a signed-in phone that the
     * list calls revoked; doing only the second leaves a list that still shows
     * it as live.
     *
     * The browser has no device id of its own, so it passes a sentinel that
     * matches nothing and revokes all of them. That is not a loophole — the RPC
     * is scoped to the caller's own profile and can reach nobody else's rows.
     */
    async signOutOtherDevices(exceptDeviceId: string): Promise<number> {
      const revoked =
        (await accountRpc<number | null>('waves_sign_out_other_devices', {
          p_device_id: exceptDeviceId,
        })) ?? 0;
      const { error } = await supabase.auth.signOut({ scope: 'others' });
      if (error) throw new WavesApiError(error.message);
      return revoked;
    },

    /** How many businesses this person is in, for the page that deletes the account. */
    async businessCount(): Promise<number | null> {
      const { data: auth } = await supabase.auth.getUser();
      const id = auth.user?.id;
      if (!id) return null;
      const { count, error } = await supabase
        .from('group_members')
        .select('id', { count: 'exact', head: true })
        .eq('profile_id', id)
        .is('left_at', null);
      if (error) throw new WavesApiError(error.message);
      return count;
    },

    /**
     * Erase the person, keep the ledger.
     *
     * Through the `account-delete` edge function rather than the RPC directly,
     * because the two halves need two different keys. The function runs
     * `waves_delete_my_account` as the caller — every membership becomes an
     * unnamed ghost and the profile and everything personal hanging off it is
     * deleted — and then removes the auth identity with the service key, which
     * no client holds. The RPC alone would leave an account that could still
     * sign in to nothing.
     *
     * The caller signs out afterwards, and only once the data is gone.
     */
    deleteMyAccount(reason: string | null): Promise<{ memberships_anonymised?: number }> {
      return callFunction<{ memberships_anonymised?: number }>(SERVER_FUNCTIONS.accountDelete, {
        reason,
      });
    },
  };
}

export type WavesClient = ReturnType<typeof createWavesClient>;

/**
 * Supabase wraps a non-2xx response, so the server's own message is one layer
 * down. Surfacing "This link has expired" instead of "Edge Function returned a
 * non-2xx status code" is the difference between a person knowing what to do
 * and filing a bug.
 */
async function describeFunctionError(error: unknown): Promise<WavesApiError> {
  const context = (error as { context?: Response }).context;
  if (context && typeof context.json === 'function') {
    try {
      const body = (await context.json()) as { code?: string; message?: string };
      if (body?.message) return new WavesApiError(body.message, body.code);
    } catch {
      /* not JSON; fall through */
    }
  }
  return new WavesApiError(error instanceof Error ? error.message : String(error));
}
