/**
 * Family groups on the web: everyone joins with their own Waves
 * account and a phone number verified by a code (migration
 * 20270408090000_family_verified_members). Nobody is added by name alone, so
 * these screens invite a phone number instead.
 *
 * English first (the standing rule for this phase): Tamil, Hindi and Arabic
 * carry the English as a placeholder until the translation pass. Owed:
 * every key in this file.
 */

export interface GroupsFamilyStrings {
  refusalNeedsAccount: string;
  refusalNeedsPhone: string;
  /** Joining by link. */
  joinNeedsPhoneTitle: string;
  joinNeedsPhoneBody: string;
}

export const groupsFamilyEn: GroupsFamilyStrings = {
  refusalNeedsAccount:
    'Family groups only have people with their own Waves account. Invite them by phone number instead.',
  refusalNeedsPhone:
    'Family members need a Waves account with a verified phone number. Add and verify yours in the Waves app, then try again.',
  joinNeedsPhoneTitle: 'This group needs a verified phone number',
  joinNeedsPhoneBody:
    'Family groups are for people with their own Waves account and a verified phone number. Add your number in the Waves app (Settings, Your account), then open this link again.',
};

// Placeholders until the translation pass (English-first phase).
export const groupsFamilyTa: GroupsFamilyStrings = groupsFamilyEn;
export const groupsFamilyHi: GroupsFamilyStrings = groupsFamilyEn;
export const groupsFamilyAr: GroupsFamilyStrings = groupsFamilyEn;

/** For `friendlyError`, which has no hook to read the strings through. */
export const groupsFamilyByLanguage: Record<string, GroupsFamilyStrings> = {};
