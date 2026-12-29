/**
 * The sign-up page — where a new person chooses how to start.
 *
 * Reached from "Create account" on the login screen. Same providers, phone and
 * email as login, but pointed at registering rather than returning. The screen is
 * the shared `AuthFlow`.
 */

import { AuthFlow } from '@/components/AuthFlow';

export default function SignUpScreen() {
  return <AuthFlow flow="signup" />;
}
