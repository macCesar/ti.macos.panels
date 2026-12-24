# QA checklist for ti.macos.panels

## Setup

1. Build module zip with `node scripts/build.cjs` (official SDK `13.2.0.GA`).
2. Install the module in a Titanium host app and declare its file access entitlements. The module manifest must retain `mac: true`.
3. Follow the [example app setup](README.md#try-the-example-app), including the English and Spanish files under `i18n/`. Run the app with the Mac Catalyst target.
4. Choose a method in the sidebar and click **Run example** for each case below. Compare the JavaScript with the options you expect. Switch between methods and check that each retains its last response. Check both Copy buttons and the File access dialog.

## API checks

### A. pickFolder success

1. Trigger `pickFolder({ title: 'Choose folder' }, cb)`.
2. Select valid folder.
3. Assert:

- `result.success === true`
- `result.selectionType === 'folder'`
- `typeof result.path === 'string'`
- `result.code === null`

### B. pickFile with filter

1. Trigger `pickFile({ allowedContentTypes: ['public.image'] }, cb)`.
2. Select image.
3. Assert:

- `result.success === true`
- `result.selectionType === 'file'`
- `result.path` exists

### C. pickFiles multiple

1. Trigger `pickFiles({ allowMultiple: true }, cb)`.
2. Select 2+ files.
3. Assert:

- `result.success === true`
- `result.selectionType === 'files'`
- `Array.isArray(result.paths) === true`
- `result.paths.length >= 2`

### D. openDocument / openDocuments

1. Trigger `openDocument(..., cb)`.
2. Assert `result.selectionType === 'document'`.
3. Trigger `openDocuments(..., cb)`.
4. Assert `result.selectionType === 'documents'`.

### E. saveFile destination + write

1. Trigger `saveFile(..., cb)`.
2. Choose destination.
3. Assert:

- `result.success === true`
- `result.selectionType === 'save'`
- `result.path` exists
4. Write content via `Ti.Filesystem.getFile(result.path).write(...)` and assert write succeeds.

### F. user cancellation

1. Trigger any method and cancel.
2. Assert:

- `result.success === false`
- `result.cancelled === true`
- `result.code === 'ERR_USER_CANCELLED'`

### G. invalid options

1. Run `example/validation-tests.js` in a Catalyst host (all six APIs, synchronous and callback forms).
2. Trigger `pickFile('invalid-options', cb)`.
3. Assert:

- `result.success === false`
- `result.code === 'ERR_INVALID_OPTIONS'`
- Callback is invoked exactly once; no panel appears, including after the callback returns.

### H. invalid directoryURL

1. Trigger `pickFolder({ directoryURL: '/path/does/not/exist' }, cb)`.
2. Assert:

- `result.success === false`
- `result.code === 'ERR_INVALID_START_DIRECTORY'`

## Module 1.1.0

Verified on 2026-12-24 with Xcode 27.3 (27C47), Titanium CLI 9.2.0 and Node 22.23.2.

- Built the module with Titanium 14.0.1.GA and then 13.2.0.GA. Both produced device arm64, simulator arm64/x86_64 and Catalyst arm64/x86_64. The final ZIP uses 13.2.0.GA.
- Run `bash tests/native.sh 14.0.1.GA` after the 14.0.1 build and `bash tests/native.sh 13.2.0.GA` after the baseline build. Both passed with simulated panels on main and worker threads. These tests check boolean types, single and multiple selection, save and open filter priority, fallback, custom extensions, no selection and cancellation.
- Four hook tests and four example tests passed, including a check that the copied snippets call all six methods with the same options as the app. Run `node --test tests/build-hook.test.cjs tests/example.test.cjs`.
- The sandboxed PanelsQA host running 14.0.1.GA with the baseline module passed 468 assertions in `example/validation-tests.js`. Each of the six methods ran 13 invalid option or directory cases in both modes. Every callback fired once.
- Seven interactive cases passed. Pick a folder, select a PNG with `public.image` and a competing TXT extension, pick two files, open a text document, open TXT and JSON together with an unknown type and fallback extensions, save with a default TXT extension and cancel a file picker. Check the saved content on disk. The system can restore the previous location. For this run the save panel started in Documents and the test used Go to Folder to select the temporary directory.
- Reviewed the example in English and Spanish in dark mode. Checked the compact layout at 552 points in light mode using a temporary host override. Verified the multiple-document JSON response, cancellation, both copy confirmations and the file access dialog. The override is not part of the example.
- The full host app ran with 14.0.1.GA. Coverage for 13.2.0.GA includes module builds and native tests only.

## Verified 2026-11-09 (module 1.0.1)

- Xcode 27.2 (27B52), macOS 27.0.1, Titanium CLI 9.1.0.
- Built module using the installed official Titanium 13.2.0.GA SDK, with `node scripts/build.cjs`.
- Package contains device arm64, simulator arm64/x86_64 and Catalyst arm64/x86_64 slices. `minsdk: 13.2.0`, module API version 2.
- Four build-hook tests passed (`node --test tests/build-hook.test.cjs`). JavaScript syntax checks and Xcode project plist validation passed.
- Reproduced 1.0.0 regression in a Titanium 14.0.0.fixes Catalyst host: invalid options presented a panel; cancelling it delivered a cancellation callback after the validation error.
- The same host using the module built against 13.2.0.GA passed all 48 native assertions in `example/validation-tests.js`, with no unexpected panels.
- Seven interactive cases passed: folder, UTType-filtered image, multiple files, text document, extension-filtered multiple documents, save plus real file write, and cancellation (`ERR_USER_CANCELLED`).
- Runtime tests used Titanium 14.0.0.fixes. Titanium 13.2 was verified for module compilation. A host app using Titanium 13.2 with Apple SDK 27.2 still needs its own UIScene lifecycle check.
- Installed 1.0.1 app-locally in the LM - Generador de Tablas project; its Catalyst build passed with Titanium 14.0.0.fixes. Generated `module.xcconfig` confirms version 1.0.1.
