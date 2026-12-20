# Der Jev

An Android app that scans text and answers multiple-choice questions. Take a photo or pick any
image, crop it, and the app reads the text on-device. For MCQs, a free reader extracts the first
question and its options, and a selectable decision model chooses the answer (with top picks for
multi-answer questions) through OpenRouter.

<img src="docs/home.png" width="320" alt="Der Jev home screen" />

## Features

- On-device OCR for English text.
- Themed in-app camera and crop screen with silent capture (no shutter sound or flash animation).
- Manual crop before OCR.
- Auto mode: one shutter tap takes a photo and gets the answer without cropping or tapping Answer.
- The reader extracts only the first multiple-choice question in reading order, with a selectable
  reader model.
- Selectable decider model (default `typesafe/jev-1.16`) with per-option probabilities when
  provided, per-question retry, and top-pick support for multi-answer questions.
- Inline save confirmations in Settings with TalkBack announcements and success haptics.
- Live OpenRouter limits in Settings: free-model remaining, key budget, and reset time.
- Optional WLED answer colors: light a local WLED matrix with the colors of the displayed answers
  over WebSocket with HTTP fallback.
- API key stored with Expo SecureStore.
- Android-only dark UI.

## Stack

- Expo SDK 58, React Native 0.88, TypeScript, Expo Router.
- Google ML Kit via `rn-mlkit-ocr` with the bundled Latin model.
- `expo-camera` for the in-app camera, `expo-image-picker` for gallery picks, and
  `expo-image-manipulator` for cropping and JPEG normalization.
- OpenRouter: selectable reader (default `meta/muse-ember-1.1:free`) and selectable decider
  (default `typesafe/jev-1.16`).
- `expo-secure-store` for the OpenRouter key and the reader model choice.

## Run it

The OCR engine is a native module, so this app does **not** run in Expo Go. Use a development
build on an Android device or emulator.

```bash
npm install
npm run android
```

`npm run android` generates the native project, compiles it, installs it, and starts Metro.

Other commands:

```bash
npm start                  # start Metro only (open the installed dev build)
npm run prebuild           # regenerate android/ from app.json
npx tsc --noEmit           # typecheck
npx expo lint              # lint
npm test                   # deterministic local eval (no API calls; Node 24)
```

Requirements: Node 20+ for app builds (Node 24 for the local eval), JDK 17, Android SDK
(platform 37, NDK 27), and an Android device or emulator running API 24 or newer.

## Build a release APK

```powershell
npx expo prebuild --platform android --clean
cd android
.\gradlew.bat assembleRelease --console=plain -PreactNativeArchitectures=arm64-v8a
```

The APK is at `android/app/build/outputs/apk/release/app-release.apk`.

The release build uses the Expo template debug key for local sideloading. Use your own keystore
before distributing the app.

## How it works

- `src/app/index.tsx` — the home screen: top bar, hero, scan sheet, action bar.
- `src/hooks/use-ocr-scanner.ts` — camera/gallery flow state, crop confirmation, image
  normalization, recovery, OCR calls, loading and error state.
- `src/components/CameraModal.tsx` — themed in-app camera with permissions, torch, and shutter.
- `src/components/CropModal.tsx` — themed crop screen with draggable box and corner handles.
- `src/lib/crop.ts` — crop rectangle math and source-pixel conversion.
- `src/lib/image.ts` — image normalization and cropping helpers.
- `src/hooks/use-answer.ts` — two-stage reader + decider requests, phases, cache, timeout.
- `src/lib/mcq.ts` — question/option/answer types, selection metadata, and normalization.
- `src/lib/reader.ts` — text reader that extracts the first multiple-choice question and options.
- `src/lib/reader-model.ts` — saved reader model choice.
- `src/lib/models.ts` — OpenRouter model list with search, sort, and paging.
- `src/lib/auto-mode.ts` — saved auto-mode flag.
- `src/lib/decider.ts` — Decisions API client, answer mapping, and multi-answer top-pick selection.
- `src/lib/decider-model.ts` — saved decider model choice.
- `src/lib/openrouter.ts` — shared OpenRouter HTTP and error layer.
- `src/lib/api-key.ts` — encrypted OpenRouter key storage.
- `src/lib/wled.ts` — WLED settings, color mapping, and state payloads.
- `src/lib/wled-client.ts` — WebSocket-first WLED client with HTTP fallback.
- `src/lib/wled-socket.ts` — persistent WLED WebSocket transport.
- `src/components/` - `BrandBar`, `ScanSheet`, `ResultSection`, `AnswerCard`,
  `QuestionAnswer`, `ActionBar`, `CameraModal`, `CropModal`, `ModelsCard`, `LimitsCard`,
  `ScanModeCard`, `WledCard`, `SaveFeedback`, `AboutCard`.
- `src/app/settings.tsx` — API key setup, models, live limits, and privacy notes.
- `src/app/reader-model.tsx` — reader model picker screen.
- `src/app/decider-model.tsx` — decider model picker screen.
- `src/components/ModelPickerScreen.tsx` — shared model picker with search, sorting, and paging.
- `src/theme.ts` — colors, radii, the floating shadow, and the display font name.
- `docs/clean-ui-ux-guide.md` — UI/UX style guide.

Every picked image is normalized to a resized JPEG with `expo-image-manipulator` before it is
passed to ML Kit. That converts Samsung HEIC photos, strips unusual URI encodings, and keeps very
large camera images from overwhelming the recognizer. Camera shots and gallery picks open the
in-app crop screen first, so you can trim away anything outside the question before OCR runs.

The interface uses a dark charcoal palette with a coral accent. The hero heading is set in
Newsreader, bundled through `@expo-google-fonts/newsreader`; everything else uses the system sans
font. The bottom action bar is fixed in the layout, so it never covers a long result.

The OCR call uses the current `rn-mlkit-ocr` API:

```ts
import { recognizeText } from 'rn-mlkit-ocr';

const result = await recognizeText(imageUri, 'latin');
console.log(result.text); // full recognized text
```

Note: version 0.3.x exposes `recognizeText`, which resolves to `{ text, blocks }`. Older
examples that call `detectFromUri` and expect an array of blocks no longer match the package API.

## Answering MCQs with a decider

Decision models are not chat models. They cannot read a screenshot or parse arbitrary layouts.
The app therefore uses two stages:

1. A text reader reads the scanned text and extracts the first clear question and its options
   into JSON, plus whether multiple answers are requested and how many. Options may be labeled or
   unlabeled. The reader defaults to `meta/muse-ember-1.1:free` and can be changed in Settings.
2. The selected decider model receives one `choice` question through OpenRouter Decisions and
   returns the chosen option and, when the model provides them, confidence and probabilities for
   every option.

Before extraction, OCR lines are normalized so card badges and radio/letter marks become clean
option labels (`A)`, `B)`, etc.), and a deterministic fallback reconstructs questions/options if
the reader model misses or merges them. Deterministic wording cues such as “Select all that
apply” or “Which two” also detect multi-answer questions.

The app renders the question with the decider's chosen option and any probabilities the model
returns. For multi-answer questions it highlights up to the requested number of top options by
probability (default two), always including the decider's winning choice and falling back to the
single winner when probabilities are absent. Each question has its own **Retry** action, which
re-asks the selected decider for that question only and reuses the extracted text. The option
rows are display-only; they do not change the decider's answer. The decider does not explain its
answer; the card shows a "check before submitting" note.

### Decider model

Settings → Models → Decider opens a picker with search, Free/Fastest/Cheapest filters, and
pagination. It lists decision models supporting `/api/v1/decisions`, including `typesafe/jev-1.16`
(the default), Jev 1.14, and other OpenRouter decision models. The choice is stored on the device;
**Reset to default** returns to `typesafe/jev-1.16`. Changing the decider leaves existing answers
intact and applies to the next answer or retry.

Only the scanned text is sent, never the image. Free reader variants have request caps: 20/minute
and 50/day, or 1,000/day after about 10 credits purchased. If the cap is hit, the app shows an
error. Settings shows the live remaining daily count and the current key budget. Paid readers skip
the free-model cap and are billed to your OpenRouter account. The scanned text must contain the
option lines; clicked photos with unreadable OCR remain limited.

### Reader model

Settings → Models → Reader opens a model picker. It lists only chat models that support structured
JSON output and text-only responses, which the reader requires. The **Free**, **Fastest**, and
**Cheapest** chips map to OpenRouter's `max_price` and `sort` parameters, and the search box uses the
API's `q` parameter. The choice is stored on the device; **Reset to default** returns to
`meta/muse-ember-1.1:free`.

### Auto mode

Settings → Scanning → **Auto mode** makes the camera button a one-shot flow: tap the in-app shutter
once and the app reads the photo, extracts the first question, asks the decider, and scrolls to
the answer. It skips the crop screen and the **Answer with decider** tap.

- Skipping the crop means OCR reads the whole frame, so keep the question large and centered.
- Gallery picks are unchanged: they keep the crop screen and the manual answer.
- The flag is stored on the device and survives restarts.

### WLED answer colors

Settings → WLED → **Answer colors** optionally lights a local WLED device when answers appear.
Choose the device address (default `192.168.1.3`) and a 1%-100% brightness slider (default 25%).
Option colors map A/1 red, B/2 green, C/3 blue, D/4 yellow, and E/5 magenta. When multiple
options are selected for a multi-answer question, their distinct colors show as horizontal bands
on a 2D matrix (or equal blocks on a 1D strip), and the lights turn off after 3.5 seconds. The
app talks to WLED over a persistent local WebSocket with automatic HTTP fallback. Only the
answer colors are sent to the local WLED device; scanned text never leaves the phone for WLED.

### API key

Create a key at https://openrouter.ai/settings/keys, open Settings in the app, and save it. The key
is stored with `expo-secure-store` and is read only when you tap **Answer with decider**. It is never
logged or bundled in the APK. The default reader has no per-request charge; the selected decider
and any paid reader are billed to your OpenRouter account.

### Limitations

- Only the first multiple-choice question in reading order is answered; later questions in the
  same image are ignored.
- If the answer fails, retry it individually.
- The reader works from scanned text only. Radio buttons and layout that OCR drops cannot be recovered.
- If Android closes the app during the system gallery picker, the pending gallery image is
  recovered into the crop screen. An unsaved in-app camera shot is not recovered.
- Auto mode skips the crop, so OCR quality depends on how tightly you frame the question.
- A paid reader is billed per request; the picker shows each model's price.
- Only chat models that support strict structured output are listed as readers, and only decision
  models supporting `/api/v1/decisions` are listed as deciders. If a model cannot route, the answer
  card shows OpenRouter's own reason.
- Free readers and deciders are rate-limited and may occasionally return incomplete or malformed
  output; retry in that case. Some decision models omit probabilities or confidence, and some may
  reject question keys.
- OpenRouter's provider data policies may retain prompts.

## Configuration

`app.json` contains the relevant setup:

```json
[
  "rn-mlkit-ocr",
  {
    "ocrModels": ["latin"],
    "ocrUseBundled": true
  }
]
```

- `ocrModels` - `latin` covers English and most European languages. Der Jev bundles only `latin`
  and always scans in English. Supported values also include `devanagari`, `chinese`, `japanese`,
  `korean`, and `all`.
- `ocrUseBundled` — `true` ships the models inside the APK, so scanning works offline on the
  first run. Set it to `false` to download models on first use and keep the APK smaller.

After changing either option, rebuild the native app:

```bash
npx expo prebuild --platform android --clean
npm run android
```

The app requests camera permission only. Photo selection uses the system picker, so no storage
permission is required. Microphone permission is explicitly disabled in the camera and image
picker config.

### Release minification

`app.json` disables R8 for release builds:

```json
[
  "expo-build-properties",
  {
    "android": {
      "enableMinifyInReleaseBuilds": false
    }
  }
]
```

R8 currently breaks ML Kit's image loading in this setup (`InputImage` throws a null pointer
exception), even though the OCR model itself is bundled correctly. Keeping minification off is
what makes scanning work reliably on the device. Re-enable it only after verifying the OCR path
in a release build.

## Notes

- The language chips only appear when both bundled models are available. Switching the language
  re-runs OCR on the current image.
- If the native module is missing (for example, when opened in Expo Go), the app stays usable and
  shows a message explaining that a development build is required instead of crashing.
- `android/` is generated by Expo. Configure native behavior in `app.json`, not by editing files
  under `android/` by hand.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
