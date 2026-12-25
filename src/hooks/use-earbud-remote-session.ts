import { useEffect, useLayoutEffect, useRef } from 'react';
import { isEarbudRemoteAction, type EarbudRemoteAction } from '@/lib/earbud-remote-actions';
import { EarbudRemote } from '@/lib/earbud-remote-native';

type Options = {
  active: boolean;
  actions: readonly EarbudRemoteAction[];
  onAction: (action: EarbudRemoteAction) => void;
  onStopped: () => void;
  onStartError: (message: string) => void;
};

const START_ERROR = "Earbud remote couldn't start. Reinstall this build and try again.";
const MEDIA_BUSY_ERROR =
  "Earbud remote couldn't pause the other audio. Stop it and try arming again.";

export function useEarbudRemoteSession({
  active,
  actions,
  onAction,
  onStopped,
  onStartError,
}: Options) {
  const onActionRef = useRef(onAction);
  const onStoppedRef = useRef(onStopped);
  const onStartErrorRef = useRef(onStartError);

  useLayoutEffect(() => {
    onActionRef.current = onAction;
    onStoppedRef.current = onStopped;
    onStartErrorRef.current = onStartError;
  });

  useEffect(() => {
    if (!active) {
      return;
    }

    const actionSubscription = EarbudRemote.addActionListener((event) => {
      if (isEarbudRemoteAction(event.action)) {
        onActionRef.current(event.action);
      }
    });
    const stoppedSubscription = EarbudRemote.addStoppedListener(() => {
      onStoppedRef.current();
    });

    let cancelled = false;
    let started = false;

    const stopSession = async () => {
      try {
        await EarbudRemote.stopListening();
      } catch (caught) {
        console.warn('Could not stop the earbud remote', caught);
      }
    };

    const reportStartFailure = (message: string) => {
      actionSubscription.remove();
      stoppedSubscription.remove();

      if (!cancelled) {
        onStartErrorRef.current(message);
      }
    };

    const startSession = async () => {
      try {
        const listening = await EarbudRemote.startListening([...actions]);

        if (cancelled) {
          if (listening) {
            await stopSession();
          }
          return;
        }

        if (!listening) {
          reportStartFailure(MEDIA_BUSY_ERROR);
          return;
        }

        started = true;
      } catch (caught) {
        console.warn('Could not start the earbud remote', caught);
        reportStartFailure(START_ERROR);
      }
    };

    void startSession();

    return () => {
      cancelled = true;
      actionSubscription.remove();
      stoppedSubscription.remove();

      if (started) {
        started = false;
        void stopSession();
      }
    };
  }, [active, actions]);
}
