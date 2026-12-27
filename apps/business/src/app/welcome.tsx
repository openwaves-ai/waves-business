/**
 * The door: the first screen after the splash for a signed-out person.
 *
 * It says what the app is for, then offers the ways in: one primary provider button (Apple on
 * iOS, Google elsewhere), the other under it, phone and email as tiles. The language globe sits in
 * the header whenever there is no back chevron, so somebody who opened the app in a script they
 * cannot read can change it from the first frame.
 */

import { useEffect, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from 'expo-router';
import { ActivityIndicator, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { Callout, directionalIcon, iconSize, Row, Text, useTheme } from '@waves/ui';

import { BusinessMark } from '@/components/BusinessMark';
import { LegalLine } from '@/components/LegalLine';
import { AppleMark, GoogleMark } from '@/components/SocialTile';
import { LANGUAGE_NAMES, useStrings } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { friendlyError } from '@/lib/errors';
import { router } from '@/lib/navigation';
import { useClearAuthErrorOnForeground } from '@/lib/authErrorReset';
import { useSessionLost } from '@/lib/sessionLost';
import { COMPACT_TYPE_CAP } from '@/lib/typeCap';
import { useReducedMotion } from '@/lib/reducedMotion';
import { phoneSignInAvailable } from '@/lib/phoneAuth';
import { useGuestSigninAllowed } from '@/lib/flags';

/** How long after mount the words start arriving. The scatter is already
    landing by then, so the two overlap rather than queue. */
const START_MS = 140;

/** How far the headline and the ways in travel as they arrive. Enough to read
    as a rise, small enough that nothing is ever far from where it lands. */
const RISE = 14;

/** The door's typeface, embedded (assets/fonts, OFL): the headline in its
    ExtraBold, the lines under it in Medium. */
const DISPLAY = 'PlusJakartaSans-ExtraBold';
const BODY = 'PlusJakartaSans-Medium';

/** What a business gets, drawn only where the screen has room for all three. */
const FEATURES = [
  { icon: 'calendar-outline', key: 'doorAttendance' },
  { icon: 'cash-outline', key: 'doorWages' },
  { icon: 'document-text-outline', key: 'doorBills' },
] as const;
const FEATURES_MIN_HEIGHT = 190;
/** Buttons stretched across a tablet are hard to read as buttons. */
const DOOR_WIDTH = 480;

export default function WelcomeScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { t, language } = useStrings();
  const { withGoogle, withApple, continueAsGuest } = useAuth();
  const guestAllowed = useGuestSigninAllowed();
  // The room between the words and the sheet, measured: 0 means the content overflows.
  const [stage, setStage] = useState(0);
  const needsScroll = stage <= 0;
  const showFeatures = stage >= FEATURES_MIN_HEIGHT;
  // The navigation of this screen, not the imperative router: expo-router 58
  // throws if the router is asked anything before the first render finishes.
  const navigation = useNavigation();
  const canGoBack = navigation.canGoBack();

  // The same busy/error pair the auth sheet keeps: one provider round-trip at a
  // time, and whatever comes back said in words rather than in the SDK's.
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionLost = useSessionLost();
  const [guestBusy, setGuestBusy] = useState(false);
  useClearAuthErrorOnForeground(() => setError(null), busy);

  const reduceMotion = useReducedMotion();

  // The door composes itself: the headline rises over the picture, then the
  // ways in. The order is the reading order, a third of a second apart, so the
  // screen arrives the way somebody reads it rather than all at once. The
  // splash's own field lifts just before this, so the two read as one move.
  const heroIn = useSharedValue(reduceMotion ? 1 : 0);
  const waysIn = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) return;
    const rise = (delay: number) =>
      withDelay(delay, withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }));
    heroIn.value = rise(START_MS);
    waysIn.value = rise(START_MS + 120);
  }, [heroIn, reduceMotion, waysIn]);

  const heroStyle = useAnimatedStyle(() => ({
    opacity: heroIn.value,
    transform: [{ translateY: (1 - heroIn.value) * RISE }],
  }));
  const waysStyle = useAnimatedStyle(() => ({
    opacity: waysIn.value,
    transform: [{ translateY: (1 - waysIn.value) * RISE }],
  }));

  const run = (action: () => Promise<unknown>): void => {
    void (async () => {
      setBusy(true);
      setError(null);
      try {
        await action();
      } catch (caught) {
        setError(
          friendlyError(
            caught,
            t.signIn.couldNotSignIn,
            'auth.signIn',
            t.misc.connectionProblem,
            t.misc.tooManyTries,
            t.misc.tooManyTriesWait,
          ),
        );
      } finally {
        setBusy(false);
      }
    })();
  };

  // Apple leads on iOS — its guidelines want it at least as prominent as the
  // alternatives, and App Store guideline 4.8 requires it beside Google there.
  // Google leads everywhere else, where Apple is only a browser fallback.
  const appleFirst = Platform.OS === 'ios';

  const signInWith = (provider: 'google' | 'apple') =>
    run(provider === 'apple' ? withApple : withGoogle);
  const first: 'google' | 'apple' = appleFirst ? 'apple' : 'google';
  const second: 'google' | 'apple' = appleFirst ? 'google' : 'apple';
  const labelFor = (provider: 'google' | 'apple') =>
    provider === 'apple' ? t.signIn.continueApple : t.signIn.continueGoogle;

  return (
    <View style={{ flex: 1, backgroundColor: theme.color.brandSoft }}>
      {/* Top only: the white sheet runs to the screen's bottom edge, under the
          home indicator, and pads itself clear of it (no strip of colour below). */}
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        {/* Last resort for tiny screens or huge text: scroll rather than clip. */}
        <ScrollView
          bounces={false}
          scrollEnabled={needsScroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {/* The header: back when there is somewhere to go back to, otherwise
            the language; and Skip, which is the guest way in. */}
          <Row
            style={{
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: theme.spacing.lg,
            }}
          >
            {canGoBack ? (
              <HeaderGlyph
                label={t.common.back}
                icon={directionalIcon('chevron-back')}
                onPress={() => router.back()}
              />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t.language}
                onPress={() => router.push('/language')}
                hitSlop={8}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  height: 48,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Ionicons name="globe-outline" size={20} color={theme.color.text} />
                <Text
                  maxFontSizeMultiplier={COMPACT_TYPE_CAP}
                  style={{ fontSize: 15, fontWeight: '600', color: theme.color.text }}
                >
                  {LANGUAGE_NAMES[language].own}
                </Text>
                <Ionicons name="chevron-down" size={16} color={theme.color.text} />
              </Pressable>
            )}
            {guestAllowed ? (
              <Pressable
                testID="welcome-skip"
                accessibilityRole="button"
                accessibilityLabel={t.signIn.continueGuest}
                accessibilityState={{ disabled: busy }}
                disabled={busy}
                onPress={() =>
                  run(async () => {
                    setGuestBusy(true);
                    try {
                      await continueAsGuest();
                    } finally {
                      setGuestBusy(false);
                    }
                  })
                }
                hitSlop={8}
                style={({ pressed }) => ({
                  height: 48,
                  paddingHorizontal: 16,
                  borderRadius: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  backgroundColor: 'rgba(255,255,255,0.8)',
                  opacity: busy && !guestBusy ? 0.45 : pressed ? 0.7 : 1,
                })}
              >
                {guestBusy ? <ActivityIndicator size="small" color={theme.color.text} /> : null}
                <Text
                  maxFontSizeMultiplier={COMPACT_TYPE_CAP}
                  numberOfLines={1}
                  style={{
                    fontSize: 14,
                    fontWeight: '700',
                    color: theme.color.text,
                    flexShrink: 1,
                  }}
                >
                  {t.signIn.continueGuest}
                </Text>
              </Pressable>
            ) : null}
          </Row>

          {/* The words, rising into place. */}
          <Animated.View
            style={[
              doorColumn,
              { paddingHorizontal: theme.spacing.xl, paddingTop: 12, gap: 8 },
              heroStyle,
            ]}
          >
            <BusinessMark />
            <Text
              maxFontSizeMultiplier={COMPACT_TYPE_CAP}
              style={{
                fontFamily: DISPLAY,
                fontSize: 32,
                lineHeight: 40,
                color: theme.color.text,
                letterSpacing: -0.8,
                marginTop: 12,
              }}
            >
              {t.signIn.doorTitle}
            </Text>
            <Text
              maxFontSizeMultiplier={COMPACT_TYPE_CAP}
              style={{
                fontFamily: BODY,
                fontSize: 16,
                lineHeight: 23,
                color: theme.color.textMuted,
              }}
            >
              {t.signIn.doorBody}
            </Text>
          </Animated.View>

          <View
            onLayout={(event) => setStage(event.nativeEvent.layout.height)}
            style={[doorColumn, { flex: 1, justifyContent: 'center' }]}
          >
            {showFeatures ? (
              <View style={{ gap: 14, paddingHorizontal: theme.spacing.xl }}>
                {FEATURES.map(({ icon, key }) => (
                  <Row key={key} style={{ alignItems: 'center', gap: 14 }}>
                    <View style={markDisc}>
                      <Ionicons name={icon} size={20} color={theme.color.brand} />
                    </View>
                    <Text
                      maxFontSizeMultiplier={COMPACT_TYPE_CAP}
                      style={{
                        flex: 1,
                        fontFamily: BODY,
                        fontSize: 15,
                        lineHeight: 21,
                        color: theme.color.text,
                      }}
                    >
                      {t.signIn[key]}
                    </Text>
                  </Row>
                ))}
              </View>
            ) : null}
          </View>

          {/* The ways in, on a white sheet that rises over the picture's foot. */}
          <Animated.View
            style={[
              {
                backgroundColor: theme.color.bg,
                borderTopLeftRadius: 32,
                borderTopRightRadius: 32,
                paddingHorizontal: theme.spacing.xl,
                paddingTop: 16,
                paddingBottom: theme.spacing.sm + insets.bottom,
              },
              waysStyle,
            ]}
          >
            <View style={[doorColumn, { gap: 9 }]}>
              {error ? <Callout tone="negative">{error}</Callout> : null}
              {sessionLost && !error ? (
                <Callout tone="negative">{t.signOutSheet.sessionLost}</Callout>
              ) : null}

              <Pressable
                testID="welcome-provider"
                accessibilityRole="button"
                accessibilityLabel={labelFor(first)}
                accessibilityState={{ disabled: busy }}
                disabled={busy}
                onPress={() => signInWith(first)}
                style={({ pressed }) => ({ opacity: busy ? 0.5 : pressed ? 0.9 : 1 })}
              >
                <View style={[{ backgroundColor: theme.color.buttonPrimary }, providerRow]}>
                  <View style={markDisc}>
                    {first === 'apple' ? (
                      <AppleMark size={20} color="#000000" />
                    ) : (
                      <GoogleMark size={20} />
                    )}
                  </View>
                  <Text
                    maxFontSizeMultiplier={COMPACT_TYPE_CAP}
                    style={{
                      flex: 1,
                      textAlign: 'center',
                      fontSize: 15,
                      fontWeight: '700',
                      color: theme.color.onButtonPrimary,
                    }}
                  >
                    {labelFor(first)}
                  </Text>
                  <Ionicons
                    name={directionalIcon('chevron-forward')}
                    size={20}
                    color={theme.color.onButtonPrimary}
                  />
                </View>
              </Pressable>

              <Pressable
                testID={`auth-${second}`}
                accessibilityRole="button"
                accessibilityLabel={labelFor(second)}
                accessibilityState={{ disabled: busy }}
                disabled={busy}
                onPress={() => signInWith(second)}
                style={({ pressed }) => [
                  providerRow,
                  {
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: theme.color.border,
                    opacity: busy ? 0.5 : pressed ? 0.9 : 1,
                  },
                ]}
              >
                <View style={[markDisc, { backgroundColor: 'transparent' }]}>
                  {second === 'apple' ? (
                    <AppleMark size={24} color="#000000" />
                  ) : (
                    <GoogleMark size={20} />
                  )}
                </View>
                <Text
                  maxFontSizeMultiplier={COMPACT_TYPE_CAP}
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    fontSize: 15,
                    fontWeight: '700',
                    color: theme.color.text,
                  }}
                >
                  {labelFor(second)}
                </Text>
                <Ionicons
                  name={directionalIcon('chevron-forward')}
                  size={20}
                  color={theme.color.text}
                />
              </Pressable>

              <Row style={{ alignItems: 'center', gap: 12, marginVertical: 2 }}>
                <View style={{ flex: 1, height: 1, backgroundColor: theme.color.border }} />
                <Text
                  maxFontSizeMultiplier={COMPACT_TYPE_CAP}
                  style={{ fontSize: 14, color: theme.color.textMuted }}
                >
                  {t.signIn.orContinueWithCap}
                </Text>
                <View style={{ flex: 1, height: 1, backgroundColor: theme.color.border }} />
              </Row>

              <Row style={{ gap: 12 }}>
                {/* Only where the build can actually do it: Firebase sends the code,
                and a binary made before it existed would draw a dead door. */}
                {phoneSignInAvailable() ? (
                  <WayTile
                    testID="auth-phone"
                    icon="call-outline"
                    label={t.signIn.providerPhone}
                    accessibilityLabel={t.signIn.continuePhone}
                    disabled={busy}
                    onPress={() => router.push('/phone')}
                  />
                ) : null}
                <WayTile
                  testID="auth-email"
                  icon="mail-outline"
                  label={t.signIn.providerEmail}
                  accessibilityLabel={t.signIn.continueEmail}
                  disabled={busy}
                  onPress={() => router.push('/sign-up')}
                />
              </Row>

              <LegalLine
                textStyle={{
                  color: theme.color.textMuted,
                  fontSize: 13,
                  lineHeight: 18,
                  marginTop: 2,
                }}
              />

              <View
                style={{
                  height: 1,
                  backgroundColor: theme.color.border,
                  marginHorizontal: 40,
                  marginTop: 4,
                }}
              />

              <Row style={{ justifyContent: 'center', alignItems: 'center', gap: 8 }}>
                <Text
                  maxFontSizeMultiplier={COMPACT_TYPE_CAP}
                  style={{ fontSize: 16, color: theme.color.textMuted }}
                >
                  {t.signIn.haveAccountPrompt}
                </Text>
                <Pressable
                  testID="welcome-sign-in"
                  accessibilityRole="button"
                  accessibilityLabel={t.signIn.signInAction}
                  accessibilityState={{ disabled: busy }}
                  disabled={busy}
                  onPress={() => router.push('/sign-in')}
                  hitSlop={8}
                  style={({ pressed }) => ({
                    minHeight: 48,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Text
                    maxFontSizeMultiplier={COMPACT_TYPE_CAP}
                    style={{ fontSize: 17, fontWeight: '800', color: theme.color.brand }}
                  >
                    {t.signIn.signInAction}
                  </Text>
                  <Ionicons
                    name={directionalIcon('arrow-forward')}
                    size={18}
                    color={theme.color.brand}
                  />
                </Pressable>
              </Row>
            </View>
          </Animated.View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

/** Phone or Email: a white tile with its glyph and one word. */
function WayTile({
  testID,
  icon,
  label,
  accessibilityLabel,
  disabled,
  onPress,
}: {
  testID: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: 48,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.color.border,
        backgroundColor: '#FFFFFF',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
      })}
    >
      <Ionicons name={icon} size={20} color={theme.color.brand} />
      <Text
        maxFontSizeMultiplier={COMPACT_TYPE_CAP}
        style={{ fontSize: 15, fontWeight: '700', color: theme.color.text }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Both provider pills share their shape: 56 tall, the mark on a disc at the
 *  leading edge, the label centred, a chevron trailing. */
const providerRow = {
  height: 48,
  borderRadius: 12,
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  paddingStart: 6,
  paddingEnd: 20,
  gap: 8,
};
const doorColumn = { width: '100%' as const, maxWidth: DOOR_WIDTH, alignSelf: 'center' as const };
const markDisc = {
  width: 36,
  height: 36,
  borderRadius: 18,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  backgroundColor: '#FFFFFF',
};

/** A 44pt header glyph on the brand field — back, or the language globe. */
function HeaderGlyph({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={12}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Ionicons name={icon} size={iconSize.lg} color={theme.color.text} />
    </Pressable>
  );
}
