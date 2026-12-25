import { requireOptionalNativeModule, type NativeModule } from 'expo-modules-core';
import type { EarbudRemoteAction } from '@/lib/earbud-remote-actions';

export type EarbudRemoteActionEvent = {
  action: unknown;
};

type EarbudRemoteEvents = {
  onAction(event: EarbudRemoteActionEvent): void;
  onStopped(): void;
};

type Subscription = {
  remove(): void;
};

declare class EarbudRemoteNativeModule extends NativeModule<EarbudRemoteEvents> {
  startListening(actions: EarbudRemoteAction[]): Promise<boolean>;
  stopListening(): Promise<void>;
}

const nativeModule = requireOptionalNativeModule<EarbudRemoteNativeModule>('EarbudRemote');

const noopSubscription: Subscription = {
  remove: () => undefined,
};

export const EarbudRemote = {
  addActionListener(listener: (event: EarbudRemoteActionEvent) => void): Subscription {
    return nativeModule?.addListener('onAction', listener) ?? noopSubscription;
  },

  addStoppedListener(listener: () => void): Subscription {
    return nativeModule?.addListener('onStopped', listener) ?? noopSubscription;
  },

  startListening(actions: EarbudRemoteAction[]): Promise<boolean> {
    if (!nativeModule) {
      return Promise.reject(new Error('Earbud remote is not available in this build.'));
    }

    return nativeModule.startListening(actions);
  },

  stopListening(): Promise<void> {
    return nativeModule?.stopListening() ?? Promise.resolve();
  },
};
