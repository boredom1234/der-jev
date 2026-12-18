import { useCallback, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DEFAULT_DECIDER_MODEL } from '@/lib/decider';
import { getDeciderModel } from '@/lib/decider-model';
import { DEFAULT_READER_MODEL } from '@/lib/reader';
import { getReaderModel } from '@/lib/reader-model';
import { colors, radii } from '@/theme';

export function ModelsCard() {
  const [readerModel, setReaderModel] = useState(DEFAULT_READER_MODEL);
  const [deciderModel, setDeciderModel] = useState(DEFAULT_DECIDER_MODEL);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      Promise.all([getReaderModel(), getDeciderModel()]).then(([reader, decider]) => {
        if (active) {
          setReaderModel(reader);
          setDeciderModel(decider);
        }
      });

      return () => {
        active = false;
      };
    }, [])
  );

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Models</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Reader model: ${readerModel}. Change reader model`}
        onPress={() => router.push('/reader-model')}
        style={({ pressed }) => [styles.modelRow, pressed && styles.modelRowPressed]}
      >
        <View style={styles.modelText}>
          <Text style={styles.infoLabel}>Reader</Text>
          <Text style={styles.modelValue}>{readerModel}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </Pressable>

      {readerModel.endsWith(':free') ? null : (
        <Text style={styles.cardNote}>Paid reader: each scan uses your OpenRouter credits.</Text>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Decider model: ${deciderModel}. Change decider model`}
        onPress={() => router.push('/decider-model')}
        style={({ pressed }) => [styles.modelRow, pressed && styles.modelRowPressed]}
      >
        <View style={styles.modelText}>
          <Text style={styles.infoLabel}>Decider</Text>
          <Text style={styles.modelValue}>{deciderModel}</Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </Pressable>

      {deciderModel.endsWith(':free') ? null : (
        <Text style={styles.cardNote}>Paid decider: each scan uses your OpenRouter credits.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 14,
    padding: 16,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sheet,
  },
  cardTitle: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  modelRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  modelRowPressed: {
    opacity: 0.8,
  },
  modelText: {
    flex: 1,
    gap: 3,
  },
  infoLabel: {
    color: colors.muted,
    fontSize: 12.5,
  },
  modelValue: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  cardNote: {
    marginTop: 10,
    color: colors.faint,
    fontSize: 11.5,
    lineHeight: 17,
  },
});
