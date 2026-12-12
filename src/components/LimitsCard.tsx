import { useCallback, useEffect, useRef, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getApiKey } from '@/lib/api-key';
import {
  formatClock,
  getOpenRouterLimits,
  isAbortError,
  OpenRouterRequestError,
  type OpenRouterLimits,
} from '@/lib/openrouter';
import { colors, radii } from '@/theme';

type LimitsStatus = 'loading' | 'ready' | 'error' | 'no-key';

const LIMITS_TIMEOUT_MS = 15_000;

function describeLimitsError(error: unknown, timedOut: boolean): string {
  if (timedOut) {
    return 'Checking limits timed out. Try again.';
  }

  if (error instanceof OpenRouterRequestError) {
    return error.message;
  }

  if (error instanceof TypeError) {
    return "Couldn't reach OpenRouter. Check your connection.";
  }

  console.warn('Could not check OpenRouter limits', error);
  return 'Could not check OpenRouter limits. Try again.';
}

function formatUsd(value: number): string {
  return `$${Math.max(0, value).toFixed(2)}`;
}

export function LimitsCard() {
  const [status, setStatus] = useState<LimitsStatus>('loading');
  const [limits, setLimits] = useState<OpenRouterLimits | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);

  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    controller.current?.abort();

    if (timeout.current) {
      clearTimeout(timeout.current);
      timeout.current = null;
    }

    const id = ++requestId.current;

    let apiKey: string | null = null;

    try {
      apiKey = await getApiKey();
    } catch (caught) {
      console.warn('Could not read the saved API key', caught);
    }

    if (requestId.current !== id) {
      return;
    }

    setStatus('loading');
    setError(null);

    if (!apiKey) {
      setLimits(null);
      setCheckedAt(null);
      setStatus('no-key');
      return;
    }

    const nextController = new AbortController();
    controller.current = nextController;

    let timedOut = false;
    timeout.current = setTimeout(() => {
      timedOut = true;
      nextController.abort();
    }, LIMITS_TIMEOUT_MS);

    try {
      const result = await getOpenRouterLimits(apiKey, nextController.signal);

      if (requestId.current !== id) {
        return;
      }

      setLimits(result);
      setCheckedAt(new Date());
      setStatus('ready');
    } catch (caught) {
      if (requestId.current !== id) {
        return;
      }

      if (!timedOut && isAbortError(caught)) {
        return;
      }

      setError(describeLimitsError(caught, timedOut));
      setStatus('error');
    } finally {
      if (timeout.current) {
        clearTimeout(timeout.current);
        timeout.current = null;
      }

      if (controller.current === nextController) {
        controller.current = null;
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => {
        void load();
      }, 0);

      // Refresh after returning from the OpenRouter dashboard or any app switch.
      const subscription = AppState.addEventListener('change', (next) => {
        if (next === 'active') {
          void load();
        }
      });

      return () => {
        clearTimeout(timer);
        subscription.remove();
      };
    }, [load])
  );

  useEffect(() => {
    return () => {
      requestId.current += 1;
      controller.current?.abort();

      if (timeout.current) {
        clearTimeout(timeout.current);
      }
    };
  }, []);

  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.title}>Limits</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh OpenRouter limits"
          accessibilityState={{ disabled: status === 'loading', busy: status === 'loading' }}
          disabled={status === 'loading'}
          hitSlop={6}
          onPress={() => void load()}
          style={({ pressed }) => [
            styles.refresh,
            pressed && styles.refreshPressed,
            status === 'loading' && styles.refreshDisabled,
          ]}
        >
          {status === 'loading' ? (
            <ActivityIndicator size="small" color={colors.accentInk} />
          ) : (
            <Ionicons name="refresh-outline" size={13} color={colors.accentInk} />
          )}
          <Text style={styles.refreshText}>Refresh</Text>
        </Pressable>
      </View>

      {status === 'loading' ? <Text style={styles.stateText}>Checking OpenRouter limits…</Text> : null}

      {status === 'no-key' ? (
        <Text style={styles.stateText}>Add an OpenRouter key to check limits.</Text>
      ) : null}

      {status === 'error' ? (
        <View>
          <Text style={styles.errorText}>{error ?? 'Could not check limits. Try again.'}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void load()}
            style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {status === 'ready' && limits ? <LimitsBody limits={limits} checkedAt={checkedAt} /> : null}
    </View>
  );
}

function LimitsBody({ limits, checkedAt }: { limits: OpenRouterLimits; checkedAt: Date | null }) {
  const free = limits.freeDaily;
  const left = free ? Math.max(0, free.remaining) : null;
  const usedPercent =
    free && free.limit > 0 ? Math.min(100, Math.round((free.used / free.limit) * 100)) : 0;
  const limitReached = free !== null && left === 0;
  const budget = limits.effectiveBudgetRemaining ?? limits.limitRemaining;
  const checkedLabel = checkedAt
    ? `Checked ${formatClock(checkedAt.getTime())}`
    : 'Checked just now';

  return (
    <View>
      {free ? (
        <>
          <Text style={styles.statLabel}>Free-model requests today</Text>
          <Text style={[styles.statBig, limitReached && styles.statDanger]}>{left} left</Text>
          <Text style={styles.statMuted}>
            {free.used} of {free.limit} used · 20 per minute
          </Text>

          <View style={styles.barTrack}>
            <View
              style={[
                styles.barFill,
                limitReached && styles.barFillDanger,
                { width: `${usedPercent}%` },
              ]}
            />
          </View>

          <Text style={styles.note}>
            Resets at 00:00 UTC. Shared across free models on your account.
          </Text>

          {limitReached ? <Text style={styles.limitReached}>Daily limit reached.</Text> : null}

          {free.limit <= 50 ? (
            <Text style={styles.note}>
              Purchase about 10 credits to raise the daily ceiling to 1,000.
            </Text>
          ) : null}
        </>
      ) : (
        <Text style={styles.stateText}>Free-model limits are not reported for this key.</Text>
      )}

      <View style={styles.divider} />

      <View style={styles.row}>
        <Text style={styles.rowLabel}>Spending limit</Text>
        <Text style={styles.rowValue}>
          {budget === null ? 'Not set' : `${formatUsd(budget)} remaining`}
        </Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.rowLabel}>Spent today</Text>
        <Text style={styles.rowValue}>{formatUsd(limits.usageDaily)}</Text>
      </View>

      <Text style={styles.checkedAt}>{checkedLabel}</Text>

      <Pressable
        accessibilityRole="link"
        hitSlop={6}
        onPress={() => void Linking.openURL('https://openrouter.ai/settings/credits')}
        style={styles.link}
      >
        <Ionicons name="open-outline" size={14} color={colors.accentInk} />
        <Text style={styles.linkText}>View account balance on OpenRouter</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  refresh: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  refreshPressed: {
    opacity: 0.7,
  },
  refreshDisabled: {
    opacity: 0.5,
  },
  refreshText: {
    color: colors.accentInk,
    fontSize: 11.5,
    fontWeight: '600',
  },
  stateText: {
    color: colors.muted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  errorText: {
    color: colors.danger,
    fontSize: 12.5,
    lineHeight: 18,
  },
  retry: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  retryPressed: {
    opacity: 0.7,
  },
  retryText: {
    color: colors.accentInk,
    fontSize: 12.5,
    fontWeight: '600',
  },
  statLabel: {
    color: colors.muted,
    fontSize: 11.5,
    fontWeight: '500',
  },
  statBig: {
    marginTop: 2,
    color: colors.ink,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  statDanger: {
    color: colors.danger,
  },
  statMuted: {
    marginTop: 2,
    color: colors.muted,
    fontSize: 11.5,
  },
  barTrack: {
    height: 4,
    marginTop: 10,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: colors.line,
  },
  barFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  barFillDanger: {
    backgroundColor: colors.danger,
  },
  note: {
    marginTop: 8,
    color: colors.faint,
    fontSize: 10.5,
    lineHeight: 15,
  },
  limitReached: {
    marginTop: 6,
    color: colors.danger,
    fontSize: 11.5,
    fontWeight: '600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 14,
    backgroundColor: colors.line,
  },
  row: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLabel: {
    color: colors.muted,
    fontSize: 12.5,
  },
  rowValue: {
    flexShrink: 1,
    color: colors.ink,
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'right',
  },
  checkedAt: {
    marginTop: 12,
    color: colors.faint,
    fontSize: 10.5,
  },
  link: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  linkText: {
    color: colors.accentInk,
    fontSize: 12,
    fontWeight: '600',
  },
});
