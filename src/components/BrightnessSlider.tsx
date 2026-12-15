import { useState } from 'react';
import {
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { colors } from '@/theme';

const MIN_BRIGHTNESS = 1;
const MAX_BRIGHTNESS = 100;
const THUMB_SIZE = 24;

type Props = {
  value: number;
  onChange: (value: number) => void;
  onChangeComplete: (value: number) => void;
};

export function BrightnessSlider({ value, onChange, onChangeComplete }: Props) {
  const [width, setWidth] = useState(0);
  const clamped = Math.min(MAX_BRIGHTNESS, Math.max(MIN_BRIGHTNESS, Math.round(value)));
  const usableWidth = Math.max(1, width - THUMB_SIZE);
  const ratio = (clamped - MIN_BRIGHTNESS) / (MAX_BRIGHTNESS - MIN_BRIGHTNESS);

  const valueFromTouch = (event: GestureResponderEvent): number => {
    if (width <= 0) {
      return clamped;
    }

    const x = event.nativeEvent.locationX;
    const nextRatio = clamp((x - THUMB_SIZE / 2) / usableWidth, 0, 1);
    return MIN_BRIGHTNESS + Math.round(nextRatio * (MAX_BRIGHTNESS - MIN_BRIGHTNESS));
  };

  const handleLayout = (event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  };

  const handleGrant = (event: GestureResponderEvent) => {
    onChange(valueFromTouch(event));
  };

  const handleMove = (event: GestureResponderEvent) => {
    onChange(valueFromTouch(event));
  };

  const handleRelease = (event: GestureResponderEvent) => {
    const next = valueFromTouch(event);

    if (next !== clamped) {
      onChange(next);
    }

    onChangeComplete(next);
  };

  const handleTerminate = () => {
    onChangeComplete(clamped);
  };

  const handleAccessibilityAction = (event: AccessibilityActionEvent) => {
    const delta = event.nativeEvent.actionName === 'increment' ? 1 : -1;
    const next = clamp(clamped + delta, MIN_BRIGHTNESS, MAX_BRIGHTNESS);

    if (next === clamped) {
      return;
    }

    onChange(next);
    onChangeComplete(next);
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="WLED brightness"
      accessibilityValue={{
        min: MIN_BRIGHTNESS,
        max: MAX_BRIGHTNESS,
        now: clamped,
        text: `${clamped}%`,
      }}
      accessibilityActions={[
        { name: 'increment', label: 'Increase brightness' },
        { name: 'decrement', label: 'Decrease brightness' },
      ]}
      onAccessibilityAction={handleAccessibilityAction}
      onLayout={handleLayout}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={handleGrant}
      onResponderMove={handleMove}
      onResponderRelease={handleRelease}
      onResponderTerminate={handleTerminate}
      style={styles.container}
    >
      <View pointerEvents="none" style={styles.rail}>
        <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
      </View>
      <View pointerEvents="none" style={[styles.thumb, { left: ratio * usableWidth }]} />
    </View>
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

const styles = StyleSheet.create({
  container: {
    height: 44,
    justifyContent: 'center',
  },
  rail: {
    position: 'absolute',
    left: THUMB_SIZE / 2,
    right: THUMB_SIZE / 2,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: colors.lineStrong,
  },
  fill: {
    height: '100%',
    backgroundColor: colors.accent,
  },
  thumb: {
    position: 'absolute',
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    top: (44 - THUMB_SIZE) / 2,
    backgroundColor: colors.accent,
    borderWidth: 3,
    borderColor: colors.ink,
  },
});
