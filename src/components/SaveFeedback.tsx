import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '@/theme';

type Props = {
  message: string;
};

export function SaveFeedback({ message }: Props) {
  return (
    <View style={styles.row}>
      <Ionicons name="checkmark-circle" size={16} color={colors.accent} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  text: {
    flexShrink: 1,
    color: colors.accentInk,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
});
