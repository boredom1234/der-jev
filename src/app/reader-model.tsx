import { useCallback, useEffect, useRef, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DEFAULT_READER_MODEL } from '@/lib/reader';
import { getReaderModel, resetReaderModel, saveReaderModel } from '@/lib/reader-model';
import {
  fetchReaderModels,
  type ReaderModelOption,
  type ReaderModelSort,
} from '@/lib/models';
import { isAbortError, OpenRouterRequestError } from '@/lib/openrouter';
import { colors, radii } from '@/theme';

const SEARCH_DELAY_MS = 300;

const SORT_OPTIONS: { key: ReaderModelSort; label: string }[] = [
  { key: 'free', label: 'Free' },
  { key: 'fastest', label: 'Fastest' },
  { key: 'cheapest', label: 'Cheapest' },
];

type ListStatus = 'loading' | 'ready' | 'error';

export default function ReaderModelScreen() {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<ReaderModelSort>('free');
  const [currentModel, setCurrentModel] = useState(DEFAULT_READER_MODEL);
  const [models, setModels] = useState<ReaderModelOption[]>([]);
  const [status, setStatus] = useState<ListStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [nextOffset, setNextOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;

    getReaderModel().then((model) => {
      if (active) {
        setCurrentModel(model);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const cancel = useCallback(() => {
    requestId.current += 1;
    controller.current?.abort();
    controller.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  const loadFirstPage = useCallback(
    async (search: string, nextSort: ReaderModelSort) => {
      cancel();

      const id = requestId.current;
      const nextController = new AbortController();
      controller.current = nextController;

      setStatus('loading');
      setError(null);

      try {
        const page = await fetchReaderModels({
          query: search,
          sort: nextSort,
          offset: 0,
          signal: nextController.signal,
        });

        if (requestId.current !== id) {
          return;
        }

        setModels(page.models);
        setNextOffset(page.nextOffset);
        setHasMore(page.hasMore);
        setStatus('ready');
      } catch (caught) {
        if (requestId.current !== id || isAbortError(caught)) {
          return;
        }

        setError(describeModelsError(caught));
        setStatus('error');
      } finally {
        if (controller.current === nextController) {
          controller.current = null;
        }
      }
    },
    [cancel]
  );

  useEffect(() => {
    const search = query.trim();
    const timer = setTimeout(() => {
      void loadFirstPage(search, sort);
    }, search ? SEARCH_DELAY_MS : 0);

    return () => clearTimeout(timer);
  }, [query, sort, loadFirstPage]);

  const loadMore = useCallback(async () => {
    if (status !== 'ready' || loadingMore || !hasMore) {
      return;
    }

    const id = ++requestId.current;
    const nextController = new AbortController();
    controller.current?.abort();
    controller.current = nextController;
    setLoadingMore(true);

    try {
      const page = await fetchReaderModels({
        query: query.trim(),
        sort,
        offset: nextOffset,
        signal: nextController.signal,
      });

      if (requestId.current !== id) {
        return;
      }

      setModels((current) => [
        ...current,
        ...page.models.filter((model) => !current.some((entry) => entry.id === model.id)),
      ]);
      setNextOffset(page.nextOffset);
      setHasMore(page.hasMore);
      setError(null);
    } catch (caught) {
      if (requestId.current !== id || isAbortError(caught)) {
        return;
      }

      setError(describeModelsError(caught));
    } finally {
      if (controller.current === nextController) {
        controller.current = null;
      }

      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, nextOffset, query, sort, status]);

  const selectModel = useCallback(async (modelId: string) => {
    try {
      await saveReaderModel(modelId);
      router.back();
    } catch {
      setError('Could not save the model on this device.');
    }
  }, []);

  const selectDefaultModel = useCallback(async () => {
    try {
      await resetReaderModel();
      router.back();
    } catch {
      setError('Could not reset the model on this device.');
    }
  }, []);

  const retryFirstPage = useCallback(() => {
    void loadFirstPage(query.trim(), sort);
  }, [loadFirstPage, query, sort]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          onPress={goBack}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>Reader model</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.controls}>
        <View style={styles.searchRow}>
          <Ionicons name="search" size={16} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search models"
            placeholderTextColor={colors.faint}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            selectionColor={colors.accent}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={8}
              onPress={() => setQuery('')}
            >
              <Ionicons name="close-circle" size={17} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.chips}>
          {SORT_OPTIONS.map((option) => {
            const active = option.key === sort;

            return (
              <Pressable
                key={option.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setSort(option.key)}
                style={({ pressed }) => [
                  styles.chip,
                  active ? styles.chipActive : styles.chipIdle,
                  pressed && styles.chipPressed,
                ]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        data={models}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ModelRow
            model={item}
            selected={item.id === currentModel}
            onPress={() => void selectModel(item.id)}
          />
        )}
        ListHeaderComponent={
          <View style={styles.currentSection}>
            <Text style={styles.sectionTitle}>Current</Text>
            <View style={styles.currentRow}>
              <Text style={styles.currentId} numberOfLines={1}>
                {currentModel}
              </Text>
              <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
            </View>
          </View>
        }
        ListFooterComponent={
          <View>
            {loadingMore ? (
              <ActivityIndicator size="small" color={colors.accent} style={styles.moreLoading} />
            ) : null}

            {error && status === 'ready' && models.length > 0 ? (
              <Text style={styles.footerError}>{error}</Text>
            ) : null}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reset to the default reader model"
              onPress={() => void selectDefaultModel()}
              style={({ pressed }) => [styles.reset, pressed && styles.resetPressed]}
            >
              <Ionicons name="refresh-outline" size={16} color={colors.accentInk} />
              <Text style={styles.resetText}>Reset to default</Text>
            </Pressable>
            <Text style={styles.resetHint}>{DEFAULT_READER_MODEL}</Text>
          </View>
        }
        ListEmptyComponent={
          <EmptyState status={status} error={error} query={query} onRetry={retryFirstPage} />
        }
        contentContainerStyle={styles.listContent}
        style={styles.list}
        keyboardShouldPersistTaps="handled"
        onEndReached={() => void loadMore()}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function ModelRow({
  model,
  selected,
  onPress,
}: {
  model: ReaderModelOption;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        selected && styles.rowSelected,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={styles.rowText}>
        <Text style={styles.rowName} numberOfLines={1}>
          {model.name}
        </Text>
        <Text style={styles.rowId} numberOfLines={1}>
          {model.id}
        </Text>
        <Text style={styles.rowMeta}>{describeModel(model)}</Text>
      </View>
      {selected ? (
        <Ionicons name="checkmark-circle" size={20} color={colors.accent} />
      ) : null}
    </Pressable>
  );
}

function EmptyState({
  status,
  error,
  query,
  onRetry,
}: {
  status: ListStatus;
  error: string | null;
  query: string;
  onRetry: () => void;
}) {
  if (status === 'loading') {
    return (
      <View style={styles.state}>
        <ActivityIndicator size="small" color={colors.accent} />
        <Text style={styles.stateText}>Loading models…</Text>
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View style={styles.state}>
        <Text style={styles.errorText}>{error ?? 'Could not load models. Try again.'}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={onRetry}
          style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
        >
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const search = query.trim();

  return (
    <Text style={styles.stateText}>
      {search ? `No models match “${search}”.` : 'No models are available right now.'}
    </Text>
  );
}

function goBack() {
  if (router.canGoBack()) {
    router.back();
    return;
  }

  router.replace('/settings');
}

function describeModel(model: ReaderModelOption): string {
  const context = formatContext(model.contextLength);

  if (model.isFree) {
    return context ? `Free · ${context}` : 'Free';
  }

  const price = `${formatPrice(model.promptPrice)} in, ${formatPrice(
    model.completionPrice
  )} out per 1M`;

  return context ? `${price} · ${context}` : price;
}

function formatPrice(perToken: number): string {
  const perMillion = perToken * 1_000_000;

  if (perMillion >= 0.1) {
    return `$${perMillion.toFixed(2)}`;
  }

  return `$${Number(perMillion.toFixed(4))}`;
}

function formatContext(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${Math.round(tokens / 1_000_000)}M ctx`;
  }

  if (tokens >= 1000) {
    return `${Math.round(tokens / 1000)}K ctx`;
  }

  return '';
}

function describeModelsError(error: unknown): string {
  if (error instanceof OpenRouterRequestError) {
    return error.message;
  }

  if (error instanceof TypeError) {
    return "Couldn't reach OpenRouter. Check your connection.";
  }

  console.warn('Could not load reader models', error);
  return 'Could not load the model list. Try again.';
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    color: colors.ink,
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 40,
  },
  controls: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingBottom: 6,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  searchInput: {
    flex: 1,
    height: 44,
    color: colors.ink,
    fontSize: 14,
  },
  chips: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  chip: {
    minHeight: 32,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  chipIdle: {
    backgroundColor: colors.raised,
    borderColor: colors.line,
  },
  chipActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  chipPressed: {
    opacity: 0.75,
  },
  chipText: {
    color: colors.body,
    fontSize: 12.5,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.canvas,
  },
  listContent: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 28,
  },
  list: {
    flex: 1,
  },
  currentSection: {
    marginBottom: 10,
  },
  sectionTitle: {
    marginBottom: 6,
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  currentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.sheet,
  },
  currentId: {
    flexShrink: 1,
    color: colors.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sheet,
  },
  rowSelected: {
    borderColor: colors.accent,
  },
  rowPressed: {
    opacity: 0.8,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowName: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '600',
  },
  rowId: {
    color: colors.muted,
    fontSize: 11.5,
  },
  rowMeta: {
    marginTop: 2,
    color: colors.faint,
    fontSize: 11,
  },
  state: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 28,
  },
  stateText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  errorText: {
    color: colors.danger,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  retry: {
    paddingHorizontal: 14,
    paddingVertical: 8,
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
  moreLoading: {
    marginVertical: 12,
  },
  footerError: {
    marginVertical: 10,
    color: colors.danger,
    fontSize: 12,
    textAlign: 'center',
  },
  reset: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  resetPressed: {
    opacity: 0.7,
  },
  resetText: {
    color: colors.accentInk,
    fontSize: 12.5,
    fontWeight: '600',
  },
  resetHint: {
    marginBottom: 4,
    color: colors.faint,
    fontSize: 10.5,
    textAlign: 'center',
  },
});
