import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import * as Haptics from 'expo-haptics';

const SAVED_FEEDBACK_MS = 1800;

export function useSaveFeedback() {
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => {
    return clearTimer;
  }, [clearTimer]);

  const clearSaved = useCallback(() => {
    clearTimer();
    setSaved(false);
  }, [clearTimer]);

  const showSaved = useCallback(
    (message: string) => {
      clearTimer();
      setSaved(true);
      AccessibilityInfo.announceForAccessibility(message);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      timer.current = setTimeout(() => {
        timer.current = null;
        setSaved(false);
      }, SAVED_FEEDBACK_MS);
    },
    [clearTimer]
  );

  const showError = useCallback(
    (message: string) => {
      clearTimer();
      setSaved(false);
      AccessibilityInfo.announceForAccessibility(message);
    },
    [clearTimer]
  );

  return { saved, showSaved, showError, clearSaved };
}
