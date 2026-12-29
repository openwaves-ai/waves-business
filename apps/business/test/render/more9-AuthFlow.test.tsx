import { describe, expect, it, vi } from 'vitest';
import { AuthFlow } from '@/components/AuthFlow';
import { text } from './render';
vi.mock('@/lib/auth', () => ({
  useAuth: () => ({
    withPassword: vi.fn(),
    withGoogle: vi.fn(),
    withApple: vi.fn(),
    sendEmailOtp: vi.fn(),
    verifyEmailOtp: vi.fn(),
  }),
}));
vi.mock('@/lib/authErrorReset', () => ({ useClearAuthErrorOnForeground: vi.fn() }));

describe('AuthFlow main doors', () => {
  it('renders login and signup with their visible account actions', () => {
    expect(text(<AuthFlow flow="login" />)).toMatch(/email/i);
    expect(text(<AuthFlow flow="signup" />)).toMatch(/create account|sign up/i);
  });
});
