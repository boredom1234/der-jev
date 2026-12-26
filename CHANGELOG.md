# Changelog

All notable changes to Der Jev are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow semantic versioning.

## [Unreleased]

### Added

- Optional Earbud remote in Settings. Arm it on Home to open the camera and take a photo using a
  Bluetooth earbud's Play/Pause, Next track, or Previous track control. Includes a one-press
  compatibility check and works with Auto Mode. The remote is active only on Home while armed,
  requests no Bluetooth permission, and does not pair or connect devices. Earbud gestures vary by
  model; volume, call, and assistant controls are not supported. This adds a local Android native
  module, so a native rebuild is required.

### Changed

- Camera captures now wait 700 ms after the preview opens for autofocus to settle. The shutter
  shows a focusing state until then, and a queued Earbud remote capture fires automatically when
  focus time ends.
- Arming the Earbud remote now pauses other media temporarily and takes over media buttons, so
  earbud controls no longer keep controlling music while armed. Disarming or leaving Home releases
  audio focus.
- WLED answer color D/4 is now amber instead of yellow.

## [1.10.0] - 2026-12-20

### Changed

- Settings now confirms successful OpenRouter API key and WLED address saves with an inline
  message, TalkBack announcement, and success haptic. Failed saves are announced as well.
- WLED answer colors now use a persistent local WebSocket with automatic HTTP fallback for
  unsupported devices, oversized payloads, and connection failures.
- The reader now extracts only the first multiple-choice question in reading order, and the
  decider answers only that question.
- Multi-answer questions show up to the requested number of top options by probability
  (default cap 2), fall back to the single winner when probabilities are unavailable, and send
  all selected labels to WLED.
- Bumped the app to 1.10.0 (versionCode 19).

## [1.9.1] - 2026-12-19

### Fixed

- Overrode `minimatch` to `^11.0.8` under `@expo/fingerprint`, clearing the Dependabot security
  alerts (`GHSA-g3hv-75wg-m249` and `GHSA-c859-jr93-m5j4`).
- Bumped the app to 1.9.1 (versionCode 18).

## [1.9.0] - 2026-12-18

### Added

- Silenced the in-app camera: captures no longer play a shutter sound or run the visual shutter
  flash animation.
- Selectable decider model in Settings. The picker searches and sorts OpenRouter decision models
  supporting `/api/v1/decisions` (default `typesafe/jev-1.16`) with Free/Fastest/Cheapest filters,
  pagination, pricing metadata, and Reset to default.
- Answer card shows the selected decider model and generic Decider wording.

### Changed

- Decider requests now use `https://openrouter.ai/api/v1/decisions`; changing the decider keeps
  displayed answers and applies to the next answer or retry.
- Hardened the reader extraction prompt to ignore UI noise, merge wrapped option lines, avoid
  inventing missing content, normalize radio-button labels, and respect question/option limits.
- Reader extraction now preprocesses OCR lines to normalize standalone/radio option labels
  (`A`, `OA`, `O B`, `(A)`, etc.) and uses a deterministic fallback parser when the reader model
  misses or merges options. Card-style layouts with a SCENARIO paragraph and A-D badges now extract
  reliably.
- WLED answer colors now treat numeric option labels the same as letters: 1/A red, 2/B green,
  3/C blue, 4/D yellow, 5/E magenta.
- WLED requests now close connections after each request, cache `/json/si` plus active segments,
  and only delete segments that actually exist. This reduces payload size and stale-socket delays.
- Bumped the app to 1.9.0 (versionCode 17).

### Fixed

- Option labels with OCR radio-button prefixes such as `OA`, `O B`, `0C`, or `0D` are normalized
  to their real labels, so they display correctly and trigger the WLED colors.
- WLED sync failures and slow requests now log their stage, attempt, and duration for diagnostics.

## [1.8.0] - 2026-12-16

### Added

- Themed in-app camera and crop screen. Manual camera shots and gallery picks open the crop screen.
  Auto mode now answers after one in-app shutter tap with no external Camera confirm screen.
- Optional WLED answer colors in Settings. When enabled, displayed answers light the WLED matrix
  for 3.5 seconds with their option colors (A red, B green, C blue, D yellow, E magenta),
  combining multiple answers into bands. The WLED address is editable and defaults to
  `192.168.1.3`. Brightness is configurable with a 1%-100% slider in Settings (default 25%).
  Local requests retry once and cache device info for reliability.

### Changed

- Replaced external camera and system crop flows with in-app screens. Removed external-camera
  crash-marker recovery; recovered gallery picks now open in the crop screen.
- Android builds allow cleartext HTTP so the app can reach a local WLED device. A native rebuild
  is required.
- Bumped the app to 1.8.0 (versionCode 16).

## [1.7.2] - 2026-12-13

### Added

- Reader and decider durations in the Answer card. The reader time appears while Jev is answering,
  and a successful per-question retry shows its own Jev duration.

### Changed

- Bumped the app to 1.7.2 (versionCode 15).

## [1.7.1] - 2026-12-13

### Added

- About card in Settings with the app version and build number.
- Screen readers now announce when answers, empty results, errors, or a missing key appear.

### Changed

- The Limits card refreshes when Settings gains focus and when the app returns from the OpenRouter
  dashboard or another app.
- The reader model list sorts Fastest by latency, and keeps loading past the first page when
  OpenRouter omits the total count.

### Fixed

- Primary buttons grow with large system font sizes instead of clipping, and compact badges keep
  their layout.
- Bumped the app to 1.7.1 (versionCode 14).

## [1.7.0] - 2026-12-12

### Added

- Auto mode in Settings. Pressing the camera button skips the crop screen and answers the scan
  automatically, without tapping Answer. The Camera app still asks you to confirm the shot.
- The setting is saved on the device, and the app scrolls to the answer in auto mode.

### Changed

- A photo restored after an app kill auto-answers when the interrupted capture was in auto mode.
- Gallery picks keep the crop screen and manual answer.
- Bumped the app to 1.7.0 (versionCode 13).

## [1.6.1] - 2026-12-12

### Fixed

- A camera photo is no longer lost when Android kills the app while the Camera app is open. On the
  next start within two minutes, the app restores the last camera file and says so. If no photo was
  saved, it says that instead.
- Bumped the app to 1.6.1 (versionCode 12).

## [1.6.0] - 2026-12-12

### Added

- Reader model picker in Settings. Search OpenRouter models and sort by Free, Fastest, or Cheapest.
- The selected reader is saved on the device, with a Reset to default action.
- A paid-reader note appears when the selected model is not free.

### Changed

- The reader request accepts any selected model that supports structured JSON output.
- Extraction cache is keyed by reader model and text, so changing the model re-reads the scan.
- Model routing errors now show OpenRouter's own message instead of a generic "not available".
- Reader list only includes models with strict structured-output support, so selections such as
  Gemma free no longer fail with a routing error.
- Bumped the app to 1.6.0 (versionCode 11).

## [1.5.0] - 2026-12-12

### Changed

- OCR is English only. Removed the Hindi/Devanagari option and the language chips from the home
  screen, and the app now bundles only the `latin` ML Kit model.
- Bumped the app to 1.5.0 (versionCode 10).

## [1.4.1] - 2026-12-12

### Fixed

- A photo taken with the camera could be lost when Android closed the app while the Camera app was
  open, dropping you back on the home screen instead of the crop screen. The app now recovers the
  pending photo when it returns to the foreground.
- Bumped the app to 1.4.1 (versionCode 9).

## [1.4.0] - 2026-12-12

### Added

- Live OpenRouter limits card in Settings:
  - free-model requests used, limit, and remaining for the current UTC day,
  - daily reset time and 20 requests/minute note,
  - key/budget remaining and spend today when available,
  - link to the OpenRouter account balance page.
- 429 errors now include the remaining count and reset time when OpenRouter provides them.

### Changed

- Moved the free-reader limit note from Models to the Limits card.
- Bumped the app to 1.4.0 (versionCode 8).

## [1.3.1] - 2026-12-12

### Changed

- Updated the app copy from an OCR-first identity to “Scan & answer”.
- Renamed “Recognized text” to “Scanned text”.
- Updated the home hero, image placeholder, settings, camera permission, gallery label, and README
  to cover both text scanning and multiple-choice answering.
- Bumped the app to 1.3.1 (versionCode 7).

## [1.3.0] - 2026-12-12

### Added

- Per-question Jev retry. Retrying a question reuses the extracted question and does not call the
  free reader again.
- Per-option probability display with percentages and bars, plus a “Jev” badge on the chosen option.
- Partial results: one failed question no longer hides the other answers.
- Per-question retry state, with one retry at a time.

### Changed

- The low-confidence warning now uses the chosen option’s probability.
- The answer card shows “Jev chose option X” above the option breakdown.
- Bumped the app to 1.3.0 (versionCode 6).

## [1.2.1] - 2026-12-12

### Added

- Manual freeform crop before OCR for both camera and gallery images.

### Changed

- Bumped the app to 1.2.1 (versionCode 5).

## [1.2.0] - 2026-12-12

### Added

- OpenRouter API key setup with `expo-secure-store`.
- Settings screen with key management, reader/decider model info, and privacy notes.
- Free text reader (`meta/muse-ember-1.1:free`) that extracts multiple questions and options from
  scanned text.
- Jev 1.14 Decisions integration for multi-question answers.
- Answer card with the chosen option and confidence.
- Robust JSON parsing for reader responses, including responses wrapped in text or code fences.
- Error handling for 401, 402, 403, 404, 429, 5xx, network failures, and timeouts.

### Changed

- Added the reader + Jev pipeline for MCQ answers.
- Bumped the app to 1.2.0 (versionCode 4).

## [1.0.1] - 2026-12-12

### Added

- Dark charcoal and coral UI with the Newsreader display heading.
- On-device OCR with Google ML Kit for Latin and Devanagari text.
- Camera and gallery image picking.
- Image normalization to a resized JPEG with `expo-image-manipulator`.
- Copy action and word/character counts for scanned text.
- Language switch between English and Hindi.
- Fixed bottom action bar, custom app icon, and dark splash screen.

### Changed

- Bumped the app to 1.0.1 (versionCode 2).

### Fixed

- ML Kit `ERR_IMAGE` failures in release builds by disabling R8 minification.

## [1.0.0] - 2026-12-11

### Added

- Initial Expo SDK 58 TypeScript project scaffold.
