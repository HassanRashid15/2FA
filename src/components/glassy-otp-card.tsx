import { BlurView } from 'expo-blur';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { OtpInput } from '@/components/otp-input';

const RESEND_SECONDS = 25;
const MASKED_EMAIL = 'al••••a@example.com';
const DEMO_CODE = '2468';
const MATCH_STEP_MS = 360;

type Status = 'idle' | 'loading' | 'success' | 'error';

function MailIcon() {
  return (
    <View style={styles.mailIconWrap}>
      <Text style={styles.mailGlyph}>✉</Text>
      <View style={styles.mailBadge} />
    </View>
  );
}

function TimerRing({ progress }: { progress: number }) {
  return (
    <View style={styles.timerRing}>
      <View style={[styles.timerFill, { opacity: 0.25 + progress * 0.75 }]} />
      <Text style={styles.timerGlyph}>↻</Text>
    </View>
  );
}

export function GlassyOtpCard() {
  const [code, setCode] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const [mounted, setMounted] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const [matchedCount, setMatchedCount] = useState(0);
  const autofillTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const verifyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const matchTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const statusRef = useRef<Status>('idle');
  statusRef.current = status;

  const enterY = useSharedValue(28);
  const enterOpacity = useSharedValue(0);
  const enterScale = useSharedValue(0.94);
  const celebrate = useSharedValue(1);

  const clearMatchTimers = () => {
    matchTimers.current.forEach(clearTimeout);
    matchTimers.current = [];
  };

  const playMatchCascade = () => {
    clearMatchTimers();
    setMatchedCount(0);
    for (let i = 1; i <= 4; i += 1) {
      const id = setTimeout(() => {
        setMatchedCount(i);
        if (i === 4) {
          celebrate.value = withSequence(
            withSpring(1.035, { damping: 10, stiffness: 200 }),
            withSpring(1, { damping: 12, stiffness: 160 })
          );
        }
      }, i * MATCH_STEP_MS);
      matchTimers.current.push(id);
    }
  };

  useEffect(() => {
    setMounted(true);
    enterOpacity.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
    enterY.value = withSpring(0, { damping: 16, stiffness: 120 });
    enterScale.value = withSpring(1, { damping: 14, stiffness: 140 });

    return () => {
      if (autofillTimer.current) clearTimeout(autofillTimer.current);
      if (verifyTimer.current) clearTimeout(verifyTimer.current);
      clearMatchTimers();
    };
  }, [enterOpacity, enterScale, enterY]);

  useEffect(() => {
    if (!mounted || secondsLeft <= 0 || status === 'success') return;
    const id = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [mounted, secondsLeft, status]);

  const cardStyle = useAnimatedStyle(() => ({
    opacity: enterOpacity.value,
    transform: [
      { translateY: enterY.value },
      { scale: enterScale.value * celebrate.value },
    ],
  }));

  const canResend = secondsLeft === 0;
  const timerLabel = `0:${String(secondsLeft).padStart(2, '0')}`;
  const timerProgress = secondsLeft / RESEND_SECONDS;
  const fullyMatched = matchedCount >= 4;
  const ready = code.length === 4 && status !== 'loading' && status !== 'success';
  const verifying = status === 'loading' || (status === 'success' && !fullyMatched);
  const busy = verifying;

  const resetFeedback = () => {
    if (status === 'error') {
      setStatus('idle');
      setErrorMessage('');
    }
  };

  const handleCodeChange = (next: string) => {
    setCode(next);
    resetFeedback();
  };

  const resetToIdle = () => {
    clearMatchTimers();
    setMatchedCount(0);
    setStatus('idle');
    statusRef.current = 'idle';
    setErrorMessage('');
    celebrate.value = 1;
  };

  const runVerify = (value: string) => {
    if (statusRef.current === 'loading') return;

    if (value.length < 4) {
      setStatus('error');
      setErrorMessage('Enter all 4 digits');
      setShakeKey((t) => t + 1);
      return;
    }

    setStatus('loading');
    statusRef.current = 'loading';
    setErrorMessage('');
    setMatchedCount(0);

    if (verifyTimer.current) clearTimeout(verifyTimer.current);
    verifyTimer.current = setTimeout(() => {
      if (value === DEMO_CODE) {
        setStatus('success');
        statusRef.current = 'success';
        playMatchCascade();
      } else {
        setCode('');
        setStatus('error');
        statusRef.current = 'error';
        setErrorMessage('Invalid code');
        setShakeKey((t) => t + 1);
        setMatchedCount(0);
      }
    }, 650);
  };

  const autofill = () => {
    if (verifying) return;
    if (autofillTimer.current) clearTimeout(autofillTimer.current);
    if (verifyTimer.current) clearTimeout(verifyTimer.current);
    resetToIdle();
    setCode('');

    const digits = DEMO_CODE.split('');
    let i = 0;

    const step = () => {
      i += 1;
      const next = digits.slice(0, i).join('');
      setCode(next);
      if (i < digits.length) {
        autofillTimer.current = setTimeout(step, 180);
      } else {
        autofillTimer.current = setTimeout(() => runVerify(DEMO_CODE), 280);
      }
    };

    autofillTimer.current = setTimeout(step, 80);
  };

  const tryWrong = () => {
    if (verifying) return;
    if (autofillTimer.current) clearTimeout(autofillTimer.current);
    if (verifyTimer.current) clearTimeout(verifyTimer.current);
    resetToIdle();
    setCode('0000');
    setTimeout(() => runVerify('0000'), 180);
  };

  const fillDemo = () => {
    if (verifying) return;
    if (autofillTimer.current) clearTimeout(autofillTimer.current);
    if (verifyTimer.current) clearTimeout(verifyTimer.current);
    resetToIdle();
    setCode(DEMO_CODE);
  };

  return (
    <View style={styles.stage}>
      <Animated.View style={[styles.shell, cardStyle]}>
        {mounted ? (
          <BlurView intensity={55} tint="dark" style={StyleSheet.absoluteFill} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.blurFallback]} />
        )}
        <View style={styles.glassOverlay} />

        <View style={styles.content}>
          <Animated.View
            entering={FadeInDown.delay(80).springify().damping(16)}
            style={styles.iconWrap}>
            <MailIcon />
          </Animated.View>

          <Animated.Text
            entering={FadeInDown.delay(140).springify().damping(16)}
            style={styles.title}>
            {fullyMatched ? 'Code verified' : 'Check your inbox'}
          </Animated.Text>
          <Animated.Text
            entering={FadeInDown.delay(200).springify().damping(16)}
            style={styles.subtitle}>
            {fullyMatched
              ? 'You’re all set — welcome back.'
              : status === 'success'
                ? 'Matching your code…'
                : `Enter the 4-digit code we sent to\n${MASKED_EMAIL}`}
          </Animated.Text>

          <Animated.View
            entering={FadeInDown.delay(260).springify().damping(16)}
            style={styles.otpWrap}>
            <OtpInput
              value={code}
              onChange={handleCodeChange}
              error={status === 'error'}
              success={status === 'success'}
              matchedCount={matchedCount}
              shakeKey={shakeKey}
              disabled={busy}
            />
            {status === 'error' ? (
              <Animated.Text
                entering={FadeIn.duration(180)}
                exiting={FadeOut.duration(120)}
                style={styles.errorText}>
                {errorMessage}
              </Animated.Text>
            ) : (
              <View style={styles.hintSpacer} />
            )}
          </Animated.View>

          <Animated.View
            entering={FadeInDown.delay(320).springify().damping(16)}
            style={styles.btnWrap}>
            <Pressable
              disabled={verifying || fullyMatched}
              style={({ pressed }) => [
                styles.verifyBtn,
                ready && styles.verifyBtnReady,
                fullyMatched && styles.verifyBtnSuccess,
                pressed && ready && styles.verifyBtnPressed,
                verifying && styles.verifyBtnLoading,
              ]}
              onPress={() => runVerify(code)}>
              {verifying ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.verifyText}>{fullyMatched ? 'Verified' : 'Verify code'}</Text>
              )}
            </Pressable>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(380).springify().damping(16)}>
            <Pressable
              disabled={!canResend || busy}
              onPress={() => {
                if (!canResend) return;
                setSecondsLeft(RESEND_SECONDS);
                resetToIdle();
                setCode('');
              }}
              style={styles.resendRow}>
              <View style={styles.resendInner}>
                <Text style={styles.resendText}>
                  {canResend ? "Didn't get a code? " : "Didn't get a code? Resend in "}
                  {!canResend && <Text style={styles.resendTimer}>{timerLabel}</Text>}
                  {canResend && <Text style={styles.resendAction}>Resend</Text>}
                </Text>
                {!canResend && <TimerRing progress={1 - timerProgress} />}
              </View>
            </Pressable>
          </Animated.View>
        </View>
      </Animated.View>

      <Animated.View
        entering={FadeInDown.delay(480).springify().damping(16)}
        style={styles.demoBar}>
        <DemoChip label={`Demo code ${DEMO_CODE}`} onPress={fillDemo} disabled={verifying} />
        <DemoChip label="Try wrong" onPress={tryWrong} disabled={verifying} />
        <DemoChip label="Autofill" onPress={autofill} disabled={verifying} accent />
      </Animated.View>
    </View>
  );
}

function DemoChip({
  label,
  onPress,
  disabled,
  accent,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accent?: boolean;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.demoChip,
        accent && styles.demoChipAccent,
        pressed && styles.demoChipPressed,
        disabled && styles.demoChipDisabled,
      ]}>
      <Text style={[styles.demoChipText, accent && styles.demoChipTextAccent]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stage: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 18,
  },
  shell: {
    width: '100%',
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.32)',
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 18 },
    elevation: 16,
  },
  blurFallback: {
    backgroundColor: 'rgba(28, 30, 38, 0.78)',
  },
  glassOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(22, 24, 32, 0.38)',
  },
  content: {
    paddingHorizontal: 28,
    paddingTop: 32,
    paddingBottom: 28,
    alignItems: 'center',
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    marginBottom: 20,
  },
  mailIconWrap: {
    position: 'relative',
  },
  mailGlyph: {
    color: '#FFFFFF',
    fontSize: 20,
    lineHeight: 22,
  },
  mailBadge: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF3B30',
    borderWidth: 1.5,
    borderColor: 'rgba(20, 22, 28, 0.9)',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.4,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.62)',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 28,
  },
  otpWrap: {
    marginBottom: 16,
    alignSelf: 'stretch',
    minHeight: 86,
  },
  errorText: {
    marginTop: 12,
    color: '#FF8E8E',
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '500',
  },
  hintSpacer: {
    height: 25,
    marginTop: 12,
  },
  btnWrap: {
    alignSelf: 'stretch',
  },
  verifyBtn: {
    alignSelf: 'stretch',
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  verifyBtnReady: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  verifyBtnSuccess: {
    backgroundColor: 'rgba(52, 199, 89, 0.28)',
    borderColor: 'rgba(52, 199, 89, 0.45)',
  },
  verifyBtnLoading: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  verifyBtnPressed: {
    opacity: 0.85,
  },
  verifyText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  resendRow: {
    marginTop: 18,
  },
  resendInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  resendText: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 13,
    textAlign: 'center',
  },
  resendTimer: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontWeight: '600',
  },
  resendAction: {
    color: '#F5A524',
    fontWeight: '700',
  },
  timerRing: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  timerFill: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 7,
    backgroundColor: '#F5A524',
  },
  timerGlyph: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '700',
  },
  demoBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  demoChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  demoChipAccent: {
    borderColor: 'rgba(245, 165, 36, 0.55)',
    backgroundColor: 'rgba(245, 165, 36, 0.16)',
  },
  demoChipPressed: {
    opacity: 0.8,
  },
  demoChipDisabled: {
    opacity: 0.45,
  },
  demoChipText: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontSize: 12,
    fontWeight: '600',
  },
  demoChipTextAccent: {
    color: '#F5A524',
  },
});
