# Der Jev — Agent Notes

Der Jev is an Android-only Expo app. It scans text with Google ML Kit on the device and can answer
multiple-choice questions with a selectable text reader (free by default) plus a selectable
decision model through OpenRouter.

## Stack

- Expo SDK 58, React Native 0.88, TypeScript (strict), Expo Router.
- Google ML Kit via `rn-mlkit-ocr`, with the bundled `latin` model.
- OpenRouter:
  - Reader: selectable in Settings, default `meta/muse-ember-1.1:free`. Extracts questions and
    options from scanned text.
  - Decider: selectable decision model, default `typesafe/jev-1.16` — returns a typed choice and
    optional probabilities/confidence.
- `expo-secure-store` for the user's OpenRouter API key, reader model choice, and decider model
  choice.
- `expo-camera` for the in-app camera screen and photo capture.
- `expo-image-manipulator` for JPEG normalization and cropping.
- `expo-image-picker` for gallery picking only (no system camera or system crop UI).
- `expo-constants` for the app version and build shown in the About card. `expo-constants` and
  `expo-linking` are required peers of `expo-router`; do not remove them as unused.
- `minimatch` is overridden to `^11.0.8` under `@expo/fingerprint` in `package.json` because
  Expo 58's fingerprint package pins the vulnerable 10.x line. Keep the override until
  `@expo/fingerprint` ships with `minimatch` 11.

## Do not trust training data for Expo

Expo changes between SDK releases. Read `package.json` and the versioned docs before touching an
Expo, EAS, or React Native API:

- https://docs.expo.dev/versions/v58.0.0/
- https://docs.expo.dev/llms.txt

Do not guess API names.

## Commands

This project uses npm (`package-lock.json`).

```bash
npx expo install <package>   # use for Expo/React Native packages
npx expo start               # Metro
npx expo run:android         # development build on a device
npx tsc --noEmit             # typecheck
npx expo lint                # lint
npx expo-doctor              # dependency and config check
```

Release APK (Windows):

```powershell
npx expo prebuild --platform android --clean
cd android
.\gradlew.bat assembleRelease --console=plain -PreactNativeArchitectures=arm64-v8a
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`.

## Project layout

- `src/app/index.tsx` — home screen, auto-answer trigger, scroll to the answer card, and
  screen-reader announcements for answer states.
- `src/app/settings.tsx` — API key, models, scanning, limits, privacy, and About/version.
- `src/app/reader-model.tsx` — reader model picker wrapper.
- `src/app/decider-model.tsx` — decider model picker wrapper.
- `src/app/_layout.tsx` — root layout, font loading, status bar.
- `src/hooks/use-ocr-scanner.ts` — in-app camera/gallery modal state, crop confirmation, auto mode,
  image normalization, gallery pending-result recovery, ML Kit OCR.
- `src/hooks/use-answer.ts` — reader + decider pipeline, phases, retry, timeout, and per-call
  timings.
- `src/hooks/use-save-feedback.ts` — transient save confirmation state, timer cleanup, TalkBack
  announcement, and success haptic shared by the Settings save buttons.
- `src/lib/reader.ts` — reader request for the first multiple-choice question, default model,
  JSON validation, selection metadata, and extraction fallback.
- `src/lib/ocr-text.ts` — OCR line normalization and deterministic fallback question parser.
- `src/lib/reader-model.ts` — SecureStore reader model selection.
- `src/lib/decider-model.ts` — SecureStore decider model selection.
- `src/lib/wled.ts` — optional WLED answer colors: SecureStore settings, label-to-color
  mapping, and matrix/strip segment payload.
- `src/lib/wled-socket.ts` — persistent WLED WebSocket transport, frame-size limits, serialized
  sends, acknowledgment handling, and reconnect/close lifecycle.
- `src/lib/wled-client.ts` — best-effort WLED client: WebSocket-first state updates with HTTP
  fallback, cached device info, retry, auto-off timer, and failure diagnostics.
- `src/lib/models.ts` — OpenRouter model list request and mapping for reader/chat and
  decider/decisions filters.
- `src/lib/crop.ts` — normalized crop rectangle math and source-pixel conversion.
- `src/lib/image.ts` — shared JPEG normalization for uncropped and cropped images.
- `src/lib/auto-mode.ts` — SecureStore auto-mode flag.
- `src/lib/decider.ts` — Decisions API request (v1), answer mapping, and top-pick use.
- `src/lib/answer-selection.ts` — pure top-pick selection from option probabilities, shared with
  the local eval.
- `src/lib/openrouter.ts` — shared HTTP and error layer.
- `src/lib/mcq.ts` — question/option/answer types and normalization.
- `src/lib/api-key.ts` — SecureStore key handling.
- `src/components/` — `BrandBar`, `ScanSheet`, `ResultSection`, `AnswerCard`,
  `QuestionAnswer`, `ActionBar`, `CameraModal`, `CropModal`, `ModelPickerScreen`,
  `ModelsCard`, `LimitsCard`, `ScanModeCard`, `WledCard`, `AboutCard`.
- `src/components/SaveFeedback.tsx` — inline checkmark confirmation shown after a successful save.
- `src/theme.ts` — colors, radii, shadow, display font, and shared `plurals`/`formatDuration`
  helpers.
- `CHANGELOG.md` — release history.

## Product rules

- Android only. Do not add iOS or web targets.
- The image is never uploaded. Only scanned text is sent to OpenRouter.
- OCR stays on-device with ML Kit and is English only. Do not add a language selector.
- The decider returns a choice and optional probabilities/confidence, not prose. Do not claim it
  explains its answers. Use generic "decider" wording in the UI; show the selected model ID in the
  Answer card pill and Models card.
- The reader can be changed in Settings. Only list models that support `structured_outputs`
  (strict JSON) and text-only output; other models fail at answer time.
- The decider can be changed in Settings (default `typesafe/jev-1.16`). List only models with
  `output_modalities=decisions` and `endpoints=/api/v1/decisions`; do not send
  `supported_parameters=structured_outputs` for deciders. Models may omit probabilities/confidence,
  and some may reject question keys; surface OpenRouter's own error message.
- Free reader variants are rate-limited: 20 requests/minute, 50/day, or 1,000/day with about 10
  credits purchased. Paid readers use the account balance instead.
- The reader model list comes from `GET /api/v1/models` and needs no API key.
- A selected model can still fail routing with a 404 when no provider accepts the request. Show
  OpenRouter's own message; do not hide it behind a generic error.
- The camera and crop screens are in-app (`CameraModal`, `CropModal`) and use the app theme.
  Camera capture is silent (`shutterSound: false`, `animateShutter={false}`). Manual camera shots
  and gallery picks open the in-app crop screen before OCR.
- Auto mode is a Settings flag. Camera captures skip the crop screen and answer automatically after
  one shutter tap; gallery picks stay manual and keep the crop screen. Auto mode must not add extra
  requests when OCR is empty or the capture is cancelled.
- Settings shows live OpenRouter limits from `GET /api/v1/key`: free-model requests used/remaining,
  the daily reset, the key/budget remaining, and spend today. The card refreshes when Settings gains
  focus and when the app resumes, so returning from the OpenRouter dashboard updates it.
- Answer timings are client-side wall-clock durations around the awaited reader and decider calls.
  Show a duration only when that call resolves; a cached reader call has no reader duration. Do not
  present these numbers as server-reported latency.
- The free-model daily counter is account-wide and resets at 00:00 UTC. The per-minute limit is
  only reported by OpenRouter on a 429.
- The account credit balance needs a management key. Do not put a management key in the app; link
  to the OpenRouter dashboard instead.
- Announce answer states (ready, empty, error, missing key) with `AccessibilityInfo` for screen
  readers. Text buttons use `minHeight` so they grow with font scale; compact fixed-height badges
  cap at `maxFontSizeMultiplier={1.3}`.
- Do not add fake controls or placeholder UI.
- WLED answer colors are opt-in in Settings (default off) with an editable host defaulting to
  `192.168.1.3`. Only answer colors go to the local WLED device; scanned text never goes to WLED.
  Colors map A/1, B/2, C/3, D/4, and E/5 to red, green, blue, yellow, and magenta; unique colors
  show in A→E order as horizontal bands on a 2D matrix (or equal blocks on a 1D strip) using WLED
  segments. Answer
  brightness is a saved slider from 1% to 100% (default 25%, converted to WLED 0–255).
  The lights turn off 3.5 seconds after the latest answer colors. Requests are best-effort with a
  4s timeout, one retry, cached `/json/si`, connection-close headers, and no user-facing error. Only
  existing extra segments are deleted. `app.json` enables app-wide cleartext HTTP for this, so a
  native rebuild is required after changing it.

## Code rules

- TypeScript strict. Avoid `any` unless there is no reasonable alternative.
- Use the existing theme tokens and local `StyleSheet` styles.
- Keep components readable. Extract subcomponents when a file grows past roughly 300 lines.
- Use clear names. Add comments only for non-obvious decisions.
- Avoid dead code, duplicated strings, and unnecessary dependencies.
- Run `npx tsc --noEmit` and `npx expo lint` before finishing.
- Run `npm test` for the deterministic local eval (no API calls): selection hints, OCR fallback
  metadata, normalization, top-pick selection, and WLED frame limits.
- Test native/OCR changes on a real Android device.

## Security

- Never commit API keys, `.env` files, keystores, or the OpenRouter key.
- The user enters their own key; it is stored with `expo-secure-store`.
- Never log the key or include it in error messages.
- The app does not include a bundled API key.

## OCR and answering notes

- Use `recognizeText(uri, 'latin')` from `rn-mlkit-ocr`. The old `detectFromUri`
  API is not part of version 0.3.x.
- The reader uses `POST https://openrouter.ai/api/v1/chat/completions` with the selected model.
- The picker requests `GET /api/v1/models` with `supported_parameters=structured_outputs`,
  `endpoints=/api/v1/chat/completions`, `output_modalities=text` for readers; decider pickers use
  `endpoints=/api/v1/decisions`, `output_modalities=decisions` (no `supported_parameters`; the
  endpoint filter excludes extraction-only models such as `cloudflare/clairic`). Both use
  server-side `sort`/`q` and 60-row offsets, and keep only the expected output modality list
  (`['text']` or `['decisions']`). Fastest maps to `latency-low-to-high`; Free maps to throughput
  with `max_price=0`. Pagination keeps loading when `total_count` is absent and a full 60-row page
  comes back.
- The extraction cache is keyed by reader model and scanned text, so changing the reader re-reads
  the same scan. Changing the decider leaves displayed answers intact and applies to the next ask
  or retry.
- The in-app camera does not leave the app, so there is no external-camera crash marker. Gallery
  picks still use `ImagePicker.getPendingResultAsync()`; if Android restarts the app during the
  system picker, a recovered asset opens in the crop screen with a notice. A camera shot lost to
  process death is not recovered.
- Auto mode is read at capture time in `capturePhoto`. Auto camera captures call `applyAsset` on
  the full photo; manual camera and gallery picks open `CropModal`, then `confirmCrop` applies the
  cropped JPEG. `useOcrScanner` sets `autoAnswerPending` when OCR finds text, `index.tsx` consumes
  it once with a ref guard, calls `answer.ask`, and scrolls to the **answer card** with
  `measureLayout` + `scrollTo` (not `scrollToEnd`, which lands on the scanned text). Do not trigger
  an answer when OCR is empty or the capture/picker was cancelled.
- `CropModal` keeps the crop rectangle normalized to the source image so it stays correct at any
  screen size. `toImageCrop` converts it to source pixels before `expo-image-manipulator` crops.
  Gallery images with EXIF rotation must be checked on device after changing crop math.
- The decider uses `POST https://openrouter.ai/api/v1/decisions`. It is a Decisions model, not a
  chat model. Do not switch it to chat completions.
- Reader responses are validated and normalized in `src/lib/mcq.ts`. Decider choices are matched
  to option labels case-insensitively; probabilities and confidence are optional. OCR radio-button
  artifacts such as `OA`, `O B`, or `0C` are normalized to their real option labels (`A`, `B`, `C`).
- `src/lib/ocr-text.ts` preprocesses OCR lines before the reader request: standalone/circle labels
  are attached to the following option text, radio/plain label sequences become `A) ...` lines, and
  a deterministic fallback reconstructs questions/options when the reader omits or merges options.
  Card layouts with SCENARIO context and badge labels are covered; do not remove this fallback
  without a replacement validation path.
- Only the first multiple-choice question in reading order is answered. The reader prompt,
  strict schema (`maxItems: 1`), and deterministic slice before fallback comparison enforce it.
  Use singular question/answer wording in UI copy.
- Multi-answer questions use reader metadata (`multiSelect`/`selectionCount`) plus explicit
  deterministic selection cues; cues override reader metadata when present. Keep the existing
  Decisions `choice` request (do not switch to `multi_choice`) and rank options only by the
  `probabilities` map: always include the winning choice, honor explicit counts, otherwise cap
  at 2, and fall back to the winner when probabilities are missing. `confidence` is a
  concentration score on Choice, not per-option correctness.
- WLED answer colors collect labels from all selected options; `McqAnswer.selectedOptions`
  replaces the old singular `option`.
- A failed question should not hide the other answers. Retry only the affected question.
- Answer timings use `performance.now()` around the awaited reader/decider calls. Retry timings are
  keyed by question index and cleared when that retry starts; they are set only when an answer
  returns.

## Release build rules

- Keep `android.enableMinifyInReleaseBuilds` set to `false` in `app.json` through
  `expo-build-properties`. R8 breaks ML Kit image loading in this setup (`ERR_IMAGE`).
- Bump `version` in `app.json` and `package.json`, and `android.versionCode` in `app.json`.
- Bump before running `expo prebuild`, so the generated Android project carries the new version.
- Update `CHANGELOG.md` for user-visible changes.
- `android/` is generated. Do not edit it by hand; configure native behavior in `app.json`.
- The current release build uses the Expo template debug signing key for local sideloading. Use a
  real keystore before distributing the app.
- GitHub releases use the `vX.Y.Z` tag and the `vX.Y.Z - Testing build` title, marked as a
  pre-release, with the arm64 APK attached as `DerJev-X.Y.Z-s24-arm64.apk`.

## Git

- Keep commit messages short and clear.
- Commit only the files needed for the current change.
- Do not push unless the user asks.
- Do not commit `node_modules/`, `.expo/`, `android/`, `dist/`, or local build logs.
