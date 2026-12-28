# Human Atlas Android internal test

The first candidate uses the new application ID `io.github.ouroboros1x.openanatomy`, version 0.1.0, code 1, minimum API 28 and target API 36. Confirm the identifier before the first Play upload. Increase the version code for each subsequent upload.

## Build

Use Node 24, a full JDK (tested with 25), Python 3, zip, unzip, Android SDK Platform 36, Build Tools 36.0.0 and [bundletool 1.18.3](https://github.com/google/bundletool/releases/tag/1.18.3). Set ANDROID_HOME to the SDK root, BUNDLETOOL to the absolute jar path and JAVA_HOME to the JDK. Include the JDK bin directory in PATH.

The signing directory defaults to `~/.local/share/openanatomy/upload`. ATLAS_KEYS may specify another private directory. It must contain upload.p12 (alias upload) and password (one line, same password for key and store). Restrict access to the owner and keep a secure backup outside the checkout. Never regenerate the existing upload key on a routine build.

```sh
npm ci --ignore-scripts
npm run check
npm run build
node scripts/test-study-guide.mjs
npm run test:offline
bash android/build.sh
```

The script checks the bundletool digest, compiles Java and resources, checks the three model inventories, packages only compressed geometry, signs the AAB, validates it, generates a universal APK and verifies its signature and permission inventory. Outputs under `outputs/android/` are local artifacts. Upload only atlas.aab to Google Play. The universal APK is for direct testing. With Play App Signing the delivered signature may differ, requiring removal of a sideloaded copy before switching channels. Clearing application storage removes study records.

## Runtime checks still required

Use a recent Android System WebView with WebGL 2. Test cold launch in airplane mode, each model, isolation and expanded lessons, orientation, keyboard insets, large font settings, system back, app restart, external reference navigation and low-memory recovery. The shell provides no native file chooser or blob download handler. Browser import and export workflows need separate Android testing and integration. The application requests no Android permissions. External HTTPS references open in a separate browser.

## Play Console

Create a free English app named Human Atlas under the intended developer account. Confirm the developer contact and applicable declarations, including health content and data safety. Review [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756) and use the [internal testing track](https://support.google.com/googleplay/android-developer/answer/9845334). Select an approved tester list or group. Add the signed bundle and the release notes below. Review Play diagnostics before starting the internal rollout. This candidate has no public release approval or clinical sign-off.

### Internal release notes

Explore three offline anatomy models, isolate structures and read study notes. Try portrait and landscape layouts. Please report missing geometry, incorrect labels or lessons, and device performance problems. Educational use only. No patient data.
