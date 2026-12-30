import { useEffect, useRef, useState } from 'react';
import {
  NativeSyntheticEvent,
  StyleSheet,
  TextInput,
  TextInputKeyPressEventData,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const LENGTH = 4;

type OtpInputProps = {
  value: string;
  onChange: (code: string) => void;
  error?: boolean;
  success?: boolean;
  shakeKey?: number;
  disabled?: boolean;
  matchedCount?: number;
};

export function OtpInput({
  value,
  onChange,
  error = false,
  success = false,
  shakeKey = 0,
  disabled = false,
  matchedCount = 0,
}: OtpInputProps) {
  const inputs = useRef<(TextInput | null)[]>([]);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const digits = value.padEnd(LENGTH, ' ').slice(0, LENGTH).split('');
  const shakeX = useSharedValue(0);

  useEffect(() => {
    if (!shakeKey) return;
    shakeX.value = withSequence(
      withTiming(-12, { duration: 40 }),
      withTiming(12, { duration: 40 }),
      withTiming(-10, { duration: 40 }),
      withTiming(10, { duration: 40 }),
      withTiming(-6, { duration: 35 }),
      withTiming(0, { duration: 35 })
    );
  }, [shakeKey, shakeX]);

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const updateDigit = (index: number, char: string) => {
    const next = digits.map((d, i) => (i === index ? char : d === ' ' ? '' : d));
    const code = next.join('').replace(/\s/g, '').slice(0, LENGTH);
    onChange(code);

    if (char && index < LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    }
  };

  const handleChange = (index: number, text: string) => {
    const cleaned = text.replace(/\D/g, '');

    if (cleaned.length > 1) {
      const merged = (value.slice(0, index) + cleaned).slice(0, LENGTH);
      onChange(merged);
      const focusAt = Math.min(merged.length, LENGTH - 1);
      inputs.current[focusAt]?.focus();
      return;
    }

    updateDigit(index, cleaned);
  };

  const handleKeyPress = (
    index: number,
    e: NativeSyntheticEvent<TextInputKeyPressEventData>
  ) => {
    if (e.nativeEvent.key === 'Backspace' && !digits[index]?.trim() && index > 0) {
      updateDigit(index - 1, '');
      inputs.current[index - 1]?.focus();
    }
  };

  return (
    <Animated.View style={[styles.row, rowStyle]}>
      {Array.from({ length: LENGTH }).map((_, index) => {
        const filled = Boolean(digits[index]?.trim());
        const focused = focusedIndex === index && !success && !error && matchedCount === 0;
        const matched = matchedCount > index;
        const matching = success && matchedCount === index;

        return (
          <OtpCell
            key={index}
            filled={filled}
            focused={focused}
            error={error}
            matched={matched}
            matching={matching}
            value={digits[index]?.trim() ?? ''}
            editable={!disabled && !success}
            inputRef={(ref) => {
              inputs.current[index] = ref;
            }}
            onChangeText={(text) => handleChange(index, text)}
            onKeyPress={(e) => handleKeyPress(index, e)}
            onFocus={() => setFocusedIndex(index)}
          />
        );
      })}
    </Animated.View>
  );
}

type OtpCellProps = {
  value: string;
  filled: boolean;
  focused: boolean;
  error: boolean;
  matched: boolean;
  matching: boolean;
  editable: boolean;
  inputRef: (ref: TextInput | null) => void;
  onChangeText: (text: string) => void;
  onKeyPress: (e: NativeSyntheticEvent<TextInputKeyPressEventData>) => void;
  onFocus: () => void;
};

function OtpCell({
  value,
  filled,
  focused,
  error,
  matched,
  matching,
  editable,
  inputRef,
  onChangeText,
  onKeyPress,
  onFocus,
}: OtpCellProps) {
  const scale = useSharedValue(1);
  const progress = useSharedValue(0);
  const digitOut = useSharedValue(1);
  const checkIn = useSharedValue(0);

  // Pop when typing
  useEffect(() => {
    if (!filled || matched || matching) return;
    scale.value = withSequence(
      withSpring(1.14, { damping: 9, stiffness: 280 }),
      withSpring(1, { damping: 13, stiffness: 190 })
    );
  }, [filled, value, scale, matched, matching]);

  // Match cascade for this cell
  useEffect(() => {
    if (!matching && !matched) {
      progress.value = withTiming(0, { duration: 0 });
      digitOut.value = withTiming(1, { duration: 0 });
      checkIn.value = withTiming(0, { duration: 0 });
      return;
    }

    if (matching) {
      // 1) pop + start green fill
      scale.value = withSequence(
        withSpring(1.22, { damping: 8, stiffness: 260 }),
        withSpring(1.06, { damping: 11, stiffness: 180 })
      );
      progress.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) });

      // 2) digit shrinks away
      digitOut.value = withTiming(0, { duration: 140, easing: Easing.in(Easing.cubic) });

      // 3) checkmark pops in
      checkIn.value = withSequence(
        withTiming(0, { duration: 120 }),
        withSpring(1, { damping: 9, stiffness: 220 })
      );
      return;
    }

    // Already matched — settle
    progress.value = 1;
    digitOut.value = 0;
    checkIn.value = 1;
    scale.value = withSpring(1, { damping: 12, stiffness: 160 });
  }, [matching, matched, progress, digitOut, checkIn, scale]);

  const wrapStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const fillStyle = useAnimatedStyle(() => ({
    height: `${interpolate(progress.value, [0, 1], [0, 100], Extrapolation.CLAMP)}%`,
    opacity: interpolate(progress.value, [0, 0.12, 1], [0, 1, 1], Extrapolation.CLAMP),
  }));

  const borderStyle = useAnimatedStyle(() => {
    if (error) {
      return {
        borderColor: '#FF5C5C',
        shadowOpacity: 0.55,
        shadowColor: '#FF5C5C',
        shadowRadius: 12,
      };
    }
    if (matched || matching) {
      return {
        borderColor: '#34C759',
        shadowOpacity: interpolate(progress.value, [0, 1], [0.2, 0.85]),
        shadowColor: '#34C759',
        shadowRadius: interpolate(progress.value, [0, 1], [6, 18]),
      };
    }
    if (focused) {
      return {
        borderColor: '#F5A524',
        shadowOpacity: 0.65,
        shadowColor: '#F5A524',
        shadowRadius: 12,
      };
    }
    return {
      borderColor: filled ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.14)',
      shadowOpacity: 0,
      shadowColor: 'transparent',
      shadowRadius: 0,
    };
  });

  const digitStyle = useAnimatedStyle(() => ({
    opacity: digitOut.value,
    transform: [
      { scale: interpolate(digitOut.value, [0, 1], [0.5, 1], Extrapolation.CLAMP) },
      { translateY: interpolate(digitOut.value, [0, 1], [-8, 0], Extrapolation.CLAMP) },
    ],
  }));

  const checkStyle = useAnimatedStyle(() => ({
    opacity: checkIn.value,
    transform: [
      { scale: interpolate(checkIn.value, [0, 1], [0.35, 1], Extrapolation.CLAMP) },
    ],
  }));

  return (
    <Animated.View style={[styles.cellOuter, wrapStyle]}>
      <Animated.View style={[styles.cellWrap, filled && styles.cellFilled, borderStyle]}>
        <Animated.View style={[styles.liquidFill, fillStyle]} />
        <Animated.Text style={[styles.cellDigit, digitStyle]}>{value}</Animated.Text>
        <Animated.Text style={[styles.successMark, checkStyle]}>✓</Animated.Text>

        {!matched && !matching && (
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={onChangeText}
            onKeyPress={onKeyPress}
            onFocus={onFocus}
            editable={editable}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={LENGTH}
            selectTextOnFocus
            style={styles.cellInput}
          />
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  cellOuter: {
    width: 58,
    height: 58,
  },
  cellWrap: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 0 },
  },
  cellFilled: {
    backgroundColor: 'rgba(0, 0, 0, 0.32)',
  },
  liquidFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(52, 199, 89, 0.42)',
  },
  cellDigit: {
    position: 'absolute',
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '600',
    zIndex: 2,
  },
  cellInput: {
    ...StyleSheet.absoluteFillObject,
    color: 'transparent',
    fontSize: 22,
    fontWeight: '600',
    textAlign: 'center',
    zIndex: 3,
  },
  successMark: {
    position: 'absolute',
    color: '#34C759',
    fontSize: 26,
    fontWeight: '700',
    zIndex: 2,
    textShadowColor: 'rgba(52, 199, 89, 0.75)',
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 0 },
  },
});
