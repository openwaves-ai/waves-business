// How an intro card's picture fits the room the wordmark, the text and the dots row leave.
const MIN_STAGE = 120;
const ART_MAX = 270;

export function introFit({ stage, windowWidth }: { stage: number; windowWidth: number }) {
  const showArt = stage >= MIN_STAGE;
  return {
    showArt,
    artSize: showArt ? Math.min(windowWidth - 80, ART_MAX, (stage - 8) / 0.86) : 0,
    // Stage 0 means the text itself overflows: the card scrolls as a last resort.
    needsScroll: stage <= 0,
  };
}

/**
 * The pager's frame. On iOS the pager (a SwiftUI paging scroll view) pushes its pages down by
 * the top safe area while JS lays them out from the box's top, so the cards' text ran a status
 * bar's height past the dots row. Pulling the pager up by the same inset puts each page where
 * JS drew it; the bottom is unchanged.
 */
export function pagerFrame(os: string, topInset: number) {
  if (os !== 'ios') return { flex: 1 } as const;
  return { position: 'absolute', top: -topInset, left: 0, right: 0, bottom: 0 } as const;
}
