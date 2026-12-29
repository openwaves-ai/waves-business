/**
 * Who is signed in and what they are called to themselves, for `memberName` (a plain function with
 * no hook). Set by the auth and language providers.
 */
let viewerId: string | null = null;
let you = 'You';
export const setViewerProfileId = (id: string | null): void => {
  viewerId = id;
};
export const setYouLabel = (label: string): void => {
  you = label;
};
export const viewerLabel = (profileId: string | null | undefined): string | null =>
  profileId && profileId === viewerId ? you : null;
