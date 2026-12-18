import { StyleSheet } from 'react-native';
import { colors, radii } from '@/theme';

export const styles = StyleSheet.create({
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
