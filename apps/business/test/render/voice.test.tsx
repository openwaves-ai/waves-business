import { describe, expect, it } from 'vitest';
import { LiveTranscript } from '@/components/voice/LiveTranscript';
import { SavedSummary } from '@/components/voice/SavedSummary';
import { VoiceFooter } from '@/components/voice/VoiceFooter';
import { statusText } from '@/components/voice/VoiceStage';
import { STRINGS_BY_LANGUAGE } from '@/i18n';

import { html, text } from './render';

const noop = () => {};

describe('voice helpers', () => {
  it('statusText returns a distinct non-empty line for every status', () => {
    const keys = [
      'ready',
      'starting',
      'listening',
      'processing',
      'noSpeech',
      'noAmount',
      'permission',
      'error',
      'expenseReady',
      'check',
      'saving',
      'saved',
    ] as const;
    const lines = keys.map((k) => statusText(STRINGS_BY_LANGUAGE.en, k));
    for (const l of lines) expect(l.length).toBeGreaterThan(0);
    expect(new Set(lines).size).toBe(keys.length);
  });
});

describe('voice components', () => {
  it('LiveTranscript is empty without words unless space is reserved', () => {
    expect(html(<LiveTranscript text="  " final={false} />)).toBe('');
    expect(html(<LiveTranscript text="" final={false} reserve />)).not.toBe('');
  });

  it('LiveTranscript labels interim vs final text and becomes editable when final', () => {
    const interim = html(<LiveTranscript text="paid five hundred" final={false} />);
    const final = html(<LiveTranscript text="paid five hundred" final onEdit={noop} />);
    expect(interim).toContain('paid five hundred');
    expect(final).toContain('paid five hundred');
    expect(interim).not.toBe(final);
  });

  it('VoiceFooter renders just a spacer without actions and both buttons with them', () => {
    expect(text(<VoiceFooter spec={{}} inset={10} />)).toBe('');
    const out = text(
      <VoiceFooter
        spec={{
          primary: { label: 'Save', onPress: noop, icon: 'checkmark' },
          secondary: { label: 'Cancel', onPress: noop },
        }}
        inset={0}
      />,
    );
    expect(out).toContain('Save');
    expect(out).toContain('Cancel');
  });

  it('SavedSummary shows the amount, detail, lead and edit link', () => {
    const out = html(
      <SavedSummary lead="Saved" amount="₹500" detail="Lunch · Goa" editLabel="Edit" onEdit={noop}>
        <span>extra</span>
      </SavedSummary>,
    );
    for (const s of ['Saved', '₹500', 'Lunch · Goa', 'aria-label="Edit"', 'extra'])
      expect(out).toContain(s);
    expect(html(<SavedSummary amount="₹1" detail="d" />)).not.toContain('aria-label="Edit"');
  });
});
