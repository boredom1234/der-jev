import { useCallback, useEffect, useRef, type ComponentRef } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { AccessibilityInfo, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionBar } from '@/components/ActionBar';
import { AnswerCard } from '@/components/AnswerCard';
import { BrandBar } from '@/components/BrandBar';
import { CameraModal } from '@/components/CameraModal';
import { CropModal } from '@/components/CropModal';
import { RemoteShutterBar } from '@/components/RemoteShutterBar';
import { ScanSheet } from '@/components/ScanSheet';
import { useAnswer } from '@/hooks/use-answer';
import { useEarbudRemote } from '@/hooks/use-earbud-remote';
import { useOcrScanner } from '@/hooks/use-ocr-scanner';
import { collectAnswerLabels } from '@/lib/wled';
import { syncAnswerColors } from '@/lib/wled-client';
import { colors, fonts } from '@/theme';

export default function HomeScreen() {
  const scanner = useOcrScanner();
  const answer = useAnswer();
  const resetAnswer = answer.reset;
  const ask = answer.ask;
  const answerBusy = answer.status === 'loading' || answer.retryingIndex !== null;
  const remoteBusy = scanner.isBusy || scanner.cropSource !== null || answerBusy;
  const remote = useEarbudRemote({
    answerBusy,
    requestCapture: scanner.requestRemoteCapture,
    cancelCaptureRequest: scanner.cancelCaptureRequest,
  });
  const autoAnswerPending = scanner.autoAnswerPending;
  const consumeAutoAnswer = scanner.consumeAutoAnswer;
  const autoAnswerTriggered = useRef(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const answerRef = useRef<ComponentRef<typeof View>>(null);
  const previousAnswerStatus = useRef(answer.status);
  const answerLabels = answer.status === 'ready' ? collectAnswerLabels(answer.items) : '';

  const scrollToAnswer = useCallback(() => {
    const target = answerRef.current;
    const scroll = scrollRef.current;

    if (!target || !scroll) {
      return;
    }

    target.measureLayout(
      scroll,
      (_x, y) => {
        scroll.scrollTo({ y: Math.max(0, y - 12), animated: true });
      },
      () => undefined
    );
  }, []);

  useEffect(() => {
    autoAnswerTriggered.current = false;
    resetAnswer();
  }, [scanner.imageUri, scanner.text, resetAnswer]);

  useEffect(() => {
    if (!autoAnswerPending || scanner.status !== 'ready' || !scanner.text) {
      return;
    }

    if (autoAnswerTriggered.current) {
      return;
    }

    autoAnswerTriggered.current = true;
    consumeAutoAnswer();
    void ask(scanner.text);
    scrollToAnswer();
  }, [autoAnswerPending, scanner.status, scanner.text, consumeAutoAnswer, ask, scrollToAnswer]);

  useEffect(() => {
    const previous = previousAnswerStatus.current;
    previousAnswerStatus.current = answer.status;

    if (previous === answer.status) {
      return;
    }

    if (answer.status === 'ready') {
      AccessibilityInfo.announceForAccessibility('Answer ready for 1 question.');
      return;
    }

    if (answer.status === 'empty') {
      AccessibilityInfo.announceForAccessibility('No multiple-choice question found.');
      return;
    }

    if (answer.status === 'error') {
      AccessibilityInfo.announceForAccessibility('The answer request failed.');
      return;
    }

    if (answer.status === 'missing-key') {
      AccessibilityInfo.announceForAccessibility(
        'Add your OpenRouter key in Settings to answer a question.'
      );
    }
  }, [answer.status, answer.items.length]);

  useEffect(() => {
    if (answerLabels) {
      void syncAnswerColors(answerLabels);
    }
  }, [answerLabels]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <BrandBar onOpenSettings={() => router.push('/settings')} />

        <View style={styles.hero}>
          <View style={styles.mark}>
            <Ionicons name="scan" size={38} color={colors.accent} />
          </View>
          <Text style={styles.title}>
            Scan the question.{'\n'}Get the answer.
          </Text>
          <Text style={styles.lede}>
            Crop a multiple-choice question, read it on your phone, and let the decider answer. Plain
            text scanning still works for any image.
          </Text>
        </View>

        <ScanSheet
          imageUri={scanner.imageUri}
          text={scanner.text}
          status={scanner.status}
          error={scanner.error}
          notice={scanner.notice}
          onClear={scanner.clear}
          onRetry={scanner.retry}
        >
          {scanner.status === 'ready' ? (
            <View ref={answerRef} collapsable={false}>
              <AnswerCard
                status={answer.status}
                phase={answer.phase}
                items={answer.items}
                error={answer.error}
                retryingIndex={answer.retryingIndex}
                timings={answer.timings}
                retryTimings={answer.retryTimings}
                deciderModel={answer.deciderModel}
                onAsk={() => void answer.ask(scanner.text)}
                onRetryQuestion={(index) => void answer.retryQuestion(index)}
                onOpenSettings={() => router.push('/settings')}
              />
            </View>
          ) : null}
        </ScanSheet>

        <View style={styles.footer}>
          <Ionicons name="shield-checkmark-outline" size={14} color={colors.faint} />
          <Text style={styles.footerText}>OCR on your phone · Answers via OpenRouter</Text>
        </View>
      </ScrollView>

      {remote.enabled ? (
        <RemoteShutterBar
          action={remote.action}
          armed={remote.armed}
          busy={remoteBusy}
          error={remote.error}
          onArm={remote.arm}
          onDisarm={remote.disarm}
        />
      ) : null}

      <ActionBar
        isBusy={scanner.isBusy}
        hasImage={scanner.imageUri !== null}
        onCamera={scanner.openCamera}
        onGallery={scanner.pickFromLibrary}
      />

      <CameraModal
        visible={scanner.cameraOpen}
        captureRequestId={scanner.captureRequestId}
        onCaptureBegin={scanner.beginCapture}
        onCaptureEnd={scanner.endCapture}
        onCaptureRequestCancel={scanner.cancelCaptureRequest}
        onClose={scanner.closeCamera}
        onCaptured={scanner.capturePhoto}
      />

      <CropModal
        source={scanner.cropSource}
        onCancel={scanner.cancelCrop}
        onConfirm={scanner.confirmCrop}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  scroll: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 22,
  },
  hero: {
    marginTop: 30,
    marginBottom: 22,
    alignItems: 'center',
  },
  mark: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    color: colors.ink,
    fontFamily: fonts.display,
    fontSize: 38,
    lineHeight: 43,
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  lede: {
    marginTop: 10,
    maxWidth: 310,
    color: colors.muted,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  footer: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerText: {
    color: colors.faint,
    fontSize: 11.5,
    fontWeight: '500',
  },
});
