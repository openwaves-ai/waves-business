/**
 * The small tag a group wears wherever it is listed: "Trip", "Home",
 * "Couple"… and, for an Event group, the kind of event ("Wedding", "Birthday")
 * rather than the bare word "Event".
 *
 * Pure so the mapping is testable without React: it takes the strings it needs
 * and returns what to draw. A group typed `other`, or carrying no/unknown type,
 * gets no tag — "Other" says nothing a reader can use. An Event whose template
 * is unset or `other` falls back to the generic "Event" label.
 */



/** Longest custom tag — the same number as the `groups_custom_tag_shape` CHECK
 *  (supabase migration 20261006120000_group_custom_tag). */
export const GROUP_TAG_MAX = 24;

/**
 * A typed tag as the column should hold it: whitespace collapsed and trimmed,
 * capped at GROUP_TAG_MAX characters, and NULL rather than empty.
 */
export function normaliseGroupTag(raw: string | null | undefined): string | null {
  const collapsed = (raw ?? '').replace(/\s+/g, ' ').trim();
  if (!collapsed) return null;
  return Array.from(collapsed).slice(0, GROUP_TAG_MAX).join('').trim() || null;
}
