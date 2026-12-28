import { describe, expect, it } from 'vitest';

import { escapeHtml } from '@/data/groupExportHtml';

// --- HTML template ---------------------------------------------------------

describe('renderGroupExportHtml', () => {
  it('escapeHtml handles the dangerous characters', () => {
    expect(escapeHtml('a & b < c > d "e" \'f\'')).toBe(
      'a &amp; b &lt; c &gt; d &quot;e&quot; &#39;f&#39;',
    );
  });
});
