import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useEarbudRemoteSession } from '@/hooks/use-earbud-remote-session';
import {
  DEFAULT_EARBUD_REMOTE_ACTION,
  getEarbudRemoteActionLabel,
  type EarbudRemoteAction,
} from '@/lib/earbud-remote-actions';
import { getEarbudRemoteSettings } from '@/lib/earbud-remote-settings';

type Options = {
  answerBusy: boolean;
  requestCapture: () => boolean;
  cancelCaptureRequest: () => void;
};

export function useEarbudRemote({
  answerBusy,
  requestCapture,
  cancelCaptureRequest,
}: Options) {
  const [enabled, setEnabled] = useState(false);
  const [action, setAction] = useState<EarbudRemoteAction>(DEFAULT_EARBUD_REMOTE_ACTION);
  const [armed, setArmedState] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const focused = useRef(false);
  const settingsReady = useRef(false);
  const armedRef = useRef(false);
  const enabledRef = useRef(false);
  const actionRef = useRef(action);
  const answerBusyRef = useRef(answerBusy);
  const requestCaptureRef = useRef(requestCapture);

  useLayoutEffect(() => {
    actionRef.current = action;
    answerBusyRef.current = answerBusy;
    requestCaptureRef.current = requestCapture;
  }, [action, answerBusy, requestCapture]);

  const setArmed = useCallback((nextArmed: boolean) => {
    armedRef.current = nextArmed;
    setArmedState(nextArmed);
  }, []);

  const disarm = useCallback(() => {
    setArmed(false);
    cancelCaptureRequest();
  }, [cancelCaptureRequest, setArmed]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      focused.current = true;
      settingsReady.current = false;
      setError(null);
      disarm();

      getEarbudRemoteSettings().then((settings) => {
        if (!active) {
          return;
        }

        enabledRef.current = settings.enabled;
        actionRef.current = settings.action;
        settingsReady.current = true;
        setEnabled(settings.enabled);
        setAction(settings.action);
      });

      return () => {
        active = false;
        focused.current = false;
        settingsReady.current = false;
        disarm();
      };
    }, [disarm])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        disarm();
      }
    });

    return () => subscription.remove();
  }, [disarm]);

  const handleAction = useCallback((received: EarbudRemoteAction) => {
    if (
      !armedRef.current ||
      !enabledRef.current ||
      received !== actionRef.current ||
      answerBusyRef.current
    ) {
      return;
    }

    if (!requestCaptureRef.current()) {
      return;
    }

    AccessibilityInfo.announceForAccessibility('Taking a photo from the earbud remote.');
  }, []);

  const handleNativeStopped = useCallback(() => {
    setArmed(false);
    cancelCaptureRequest();
  }, [cancelCaptureRequest, setArmed]);

  const handleStartError = useCallback(
    (message: string) => {
      disarm();
      setError(message);
      AccessibilityInfo.announceForAccessibility(message);
    },
    [disarm]
  );

  const sessionActions = useMemo(() => [action], [action]);

  useEarbudRemoteSession({
    active: armed && enabled,
    actions: sessionActions,
    onAction: handleAction,
    onStopped: handleNativeStopped,
    onStartError: handleStartError,
  });

  const arm = useCallback(() => {
    if (!focused.current || !settingsReady.current || !enabledRef.current) {
      return;
    }

    const actionLabel = getEarbudRemoteActionLabel(actionRef.current);

    setError(null);
    setArmed(true);
    AccessibilityInfo.announceForAccessibility(
      `Earbud remote armed. Press ${actionLabel} on your earbuds to take a photo.`
    );
  }, [setArmed]);

  const handleDisarm = useCallback(() => {
    const wasArmed = armedRef.current;

    setError(null);
    disarm();

    if (wasArmed) {
      AccessibilityInfo.announceForAccessibility('Earbud remote disarmed.');
    }
  }, [disarm]);

  return {
    enabled,
    action,
    armed,
    error,
    arm,
    disarm: handleDisarm,
  };
}
