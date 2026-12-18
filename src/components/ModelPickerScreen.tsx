import { useCallback, useEffect, useRef, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '@/components/model-picker-styles';
import { fetchModels, type ModelKind, type ModelOption, type ModelSort } from '@/lib/models';
import { isAbortError, OpenRouterRequestError } from '@/lib/openrouter';
import { colors } from '@/theme';

const SEARCH_DELAY_MS = 300;

const SORT_OPTIONS: { key: ModelSort; label: string }[] = [
  { key: 'free', label: 'Free' },
  { key: 'fastest', label: 'Fastest' },
  { key: 'cheapest', label: 'Cheapest' },
];

type ListStatus = 'loading' | 'ready' | 'error';

type ModelPickerProps = {
  kind: ModelKind;
  title: string;
  kindLabel: string;
  defaultModel: string;
  getModel: () => Promise<string>;
  saveModel: (modelId: string) => Promise<void>;
  resetModel: () => Promise<void>;
};

export function ModelPickerScreen({
  kind,
  title,
  kindLabel,
  defaultModel,
  getModel,
  saveModel,
  resetModel,
}: ModelPickerProps) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<ModelSort>('free');
  const [currentModel, setCurrentModel] = useState(defaultModel);
  const [models, setModels] = useState<ModelOption[]>([]);
  const [status, setStatus] = useState<ListStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [nextOffset, setNextOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const requestId = useRef(0);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;

    getModel().then((model) => {
      if (active) {
        setCurrentModel(model);
      }
    });

    return () => {
      active = false;
    };
  }, [getModel]);

  const cancel = useCallback(() => {
    requestId.current += 1;
    controller.current?.abort();
    controller.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  const loadFirstPage = useCallback(
    async (search: string, nextSort: ModelSort) => {
      cancel();

      const id = requestId.current;
      const nextController = new AbortController();
      controller.current = nextController;

      setStatus('loading');
      setError(null);

      try {
        const page = await fetchModels(kind, {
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
    [cancel, kind]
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
      const page = await fetchModels(kind, {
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
  }, [hasMore, kind, loadingMore, nextOffset, query, sort, status]);

  const selectModel = useCallback(
    async (modelId: string) => {
      try {
        await saveModel(modelId);
        router.back();
      } catch {
        setError('Could not save the model on this device.');
      }
    },
    [saveModel]
  );

  const selectDefaultModel = useCallback(async () => {
    try {
      await resetModel();
      router.back();
    } catch {
      setError('Could not reset the model on this device.');
    }
  }, [resetModel]);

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
        <Text style={styles.headerTitle}>{title}</Text>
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
            kind={kind}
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
              accessibilityLabel={`Reset to the default ${kindLabel} model`}
              onPress={() => void selectDefaultModel()}
              style={({ pressed }) => [styles.reset, pressed && styles.resetPressed]}
            >
              <Ionicons name="refresh-outline" size={16} color={colors.accentInk} />
              <Text style={styles.resetText}>Reset to default</Text>
            </Pressable>
            <Text style={styles.resetHint}>{defaultModel}</Text>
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
  kind,
  selected,
  onPress,
}: {
  model: ModelOption;
  kind: ModelKind;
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
        <Text style={styles.rowMeta}>{describeModel(model, kind)}</Text>
      </View>
      {selected ? <Ionicons name="checkmark-circle" size={20} color={colors.accent} /> : null}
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

function describeModel(model: ModelOption, kind: ModelKind): string {
  const context = formatContext(model.contextLength);

  if (model.isFree) {
    return context ? `Free · ${context}` : 'Free';
  }

  if (kind === 'decider' && model.completionPrice === 0) {
    const price = `${formatPrice(model.promptPrice)} in per 1M`;
    return context ? `${price} · ${context}` : price;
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

  console.warn('Could not load models', error);
  return 'Could not load the model list. Try again.';
}
