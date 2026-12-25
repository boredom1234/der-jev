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
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 28,
  },
  loading: {
    marginTop: 80,
  },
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
  cardBody: {
    marginTop: 8,
    color: colors.body,
    fontSize: 13,
    lineHeight: 19,
  },
  toggleRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  toggleText: {
    flex: 1,
    gap: 3,
  },
  label: {
    color: colors.ink,
    fontSize: 13.5,
    fontWeight: '600',
  },
  description: {
    color: colors.faint,
    fontSize: 11.5,
    lineHeight: 17,
  },
  linkButton: {
    minHeight: 44,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  linkText: {
    color: colors.accentInk,
    fontSize: 12.5,
    fontWeight: '600',
  },
  actionList: {
    marginTop: 12,
    gap: 8,
  },
  actionRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  actionRowSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: colors.accent,
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  actionLabel: {
    flex: 1,
    color: colors.body,
    fontSize: 13.5,
    fontWeight: '600',
  },
  actionLabelSelected: {
    color: colors.ink,
  },
  secondaryButton: {
    minHeight: 46,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.raised,
  },
  secondaryButtonText: {
    color: colors.ink,
    fontSize: 13.5,
    fontWeight: '600',
  },
  testSpinner: {
    marginTop: 12,
  },
  testMessage: {
    marginTop: 12,
    color: colors.muted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  testMessageMatch: {
    color: colors.accentInk,
  },
  testMessageMismatch: {
    color: colors.danger,
  },
  note: {
    marginTop: 9,
    color: colors.muted,
    fontSize: 12.5,
    lineHeight: 18,
  },
  error: {
    marginBottom: 12,
    color: colors.danger,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.8,
  },
  disabled: {
    opacity: 0.5,
  },
});
