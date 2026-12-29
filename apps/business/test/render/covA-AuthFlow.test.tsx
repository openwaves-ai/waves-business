// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthFlow } from '@/components/AuthFlow';
import { activeStrings } from '@/i18n';
import { cleanup, flush, mount, press, type } from './covA-dom';

const s = vi.hoisted(() => ({
  phone: true,
  withPassword: vi.fn(),
  withGoogle: vi.fn(),
  withApple: vi.fn(),
  sendEmailOtp: vi.fn(),
  verifyEmailOtp: vi.fn(),
  push: vi.fn(),
  back: vi.fn(),
}));
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({
    withPassword: s.withPassword,
    withGoogle: s.withGoogle,
    withApple: s.withApple,
    sendEmailOtp: s.sendEmailOtp,
    verifyEmailOtp: s.verifyEmailOtp,
  }),
}));
vi.mock('@/lib/authErrorReset', () => ({ useClearAuthErrorOnForeground: vi.fn() }));
vi.mock('@/lib/phoneAuth', () => ({ phoneSignInAvailable: () => s.phone }));
vi.mock('@/lib/navigation', () => ({
  router: { push: s.push },
  useGoBack: () => s.back,
}));

const t = activeStrings();

beforeEach(() => {
  s.phone = true;
  for (const f of [
    s.withPassword,
    s.withGoogle,
    s.withApple,
    s.sendEmailOtp,
    s.verifyEmailOtp,
    s.push,
    s.back,
  ])
    f.mockReset();
});
afterEach(async () => {
  vi.useRealTimers();
  await cleanup();
});

describe('AuthFlow', () => {
  it('signs in with a password and follows a verify-email outcome', async () => {
    s.withPassword.mockResolvedValue({ verifyEmail: 'a@b.co' });
    const m = await mount(<AuthFlow flow="login" />);
    expect(m.text()).toContain(t.signIn.welcomeBack);
    // Nudges until both fields are usable.
    await type(t.signIn.password, 'short');
    expect(m.text()).toContain(t.signIn.enterEmailOrPhoneFirst);
    await type(t.signIn.identifier, 'a@b.co');
    expect(m.text()).toContain(t.signIn.passwordShort);
    await press(t.signIn.showPassword);
    await press(t.signIn.hidePassword);
    await type(t.signIn.password, 'longenough');
    await press('auth-submit');
    await flush();
    expect(s.withPassword).toHaveBeenCalledWith('a@b.co', 'longenough', 'sign_in', undefined);
    expect(s.push).toHaveBeenCalledWith({ pathname: '/verify-email', params: { email: 'a@b.co' } });
    await press(t.common.back);
    expect(s.back).toHaveBeenCalled();
    await press(t.language);
    expect(s.push).toHaveBeenCalledWith('/language');
  });

  it('routes a code link by what is in the field', async () => {
    const m = await mount(<AuthFlow flow="login" />);
    await press('auth-email-code');
    expect(m.text()).toContain(t.signIn.enterEmailOrPhoneFirst);
    await type(t.signIn.identifier, '+91 98765 43210');
    expect(m.text()).toContain(t.signIn.textMeACode);
    await press('auth-email-code');
    expect(s.push).toHaveBeenCalledWith({
      pathname: '/phone',
      params: { number: '+91 98765 43210' },
    });
    await press('auth-phone');
    expect(s.push).toHaveBeenCalledWith('/phone');
  });

  it('mails a code, verifies six digits, resends after the cool-down and goes back', async () => {
    s.sendEmailOtp.mockResolvedValue(undefined);
    s.verifyEmailOtp.mockResolvedValue(undefined);
    const m = await mount(<AuthFlow flow="signup" />);
    expect(m.text()).toContain(t.signIn.createAccount);
    await type(t.common.yourName, 'Asha');
    await type(t.signIn.emailAddress, 'asha@x.io');
    await press('auth-email-code');
    await flush();
    expect(s.sendEmailOtp).toHaveBeenCalledWith('asha@x.io', true, 'Asha');
    expect(m.text()).toContain(t.signIn.emailCodeSentTo.replace('{value}', 'asha@x.io'));
    expect(m.text()).toContain(t.signIn.resendIn.replace('{s}', '60'));
    await flush(1100);
    expect(m.text()).toContain(t.signIn.resendIn.replace('{s}', '59'));
    await type('auth-code', '123456');
    await flush();
    expect(s.verifyEmailOtp).toHaveBeenCalledWith('asha@x.io', '123456');
    await press('auth-verify');
    await press(t.signIn.usePasswordInstead);
    expect(m.text()).not.toContain(t.signIn.verify);
  });

  it('counts the resend cool-down down to zero', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    s.sendEmailOtp.mockResolvedValue(undefined);
    const m = await mount(<AuthFlow flow="login" />);
    await type(t.signIn.identifier, 'a@b.co');
    await press('auth-email-code');
    await flush();
    const { act } = await import('react');
    await act(async () => {
      vi.advanceTimersByTime(61_000);
    });
    expect(m.text()).toContain(t.signIn.resendCode);
    await press('auth-resend');
    await flush();
    expect(s.sendEmailOtp).toHaveBeenCalledTimes(2);
  });

  it('shows a friendly error when a provider fails', async () => {
    s.withGoogle.mockRejectedValue(new Error('network down'));
    const m = await mount(<AuthFlow flow="login" />);
    await press('auth-google');
    await flush();
    expect(m.text()).toMatch(
      new RegExp(
        t.signIn.couldNotSignIn.slice(0, 10) + '|' + t.misc.connectionProblem.slice(0, 10),
      ),
    );
  });

  // Mounted and settled, because the old offer was drawn only after an effect had answered.
  it.each(['login', 'signup'] as const)('offers no guest way in at %s', async (flow) => {
    const m = await mount(<AuthFlow flow={flow} />);
    await flush();
    expect(document.body.querySelector('[data-testid="auth-submit"]')).not.toBeNull();
    expect(document.body.querySelector('[data-testid="auth-guest"]')).toBeNull();
    expect(m.text()).not.toMatch(/guest|without (an )?account/i);
  });

  it('asks for an email when no phone door exists', async () => {
    s.phone = false;
    const m = await mount(<AuthFlow flow="login" />);
    await press('auth-email-code');
    expect(m.text()).toContain(t.signIn.enterEmailFirst);
    expect(document.body.querySelector('[data-testid="auth-phone"]')).toBeNull();
  });
});
