# ti.macos.panels

**Deprecated as of 1.1.0.** Existing Mac Catalyst apps can keep using this module. The [development version of ti.filedialogs](https://github.com/macCesar/ti.filedialogs#migrating-from-timacospanels) supports the same six Mac methods, including synchronous calls. Install the new package, update the module entry in `tiapp.xml` and change the ID in `require()`. Mobile apps use callbacks and have different file access rules.

Let users choose files, folders and save locations in a Titanium app on Mac Catalyst.

## Description

Call `ti.macos.panels` from JavaScript to open the native Mac dialogs. `NSOpenPanel` handles file and folder selection. `NSSavePanel` lets the user choose where to save a file. Your app reads or writes the returned paths with `Ti.Filesystem`.

[Install the module](#installation) or [try the example app](#try-the-example-app).

## Features

- Choose a folder with `pickFolder()`, a file with `pickFile()` or several files with `pickFiles()`.
- Use `openDocument()` and `openDocuments()` when the selection represents documents.
- Suggest a filename and extension with `saveFile()`.
- Filter by extension or UTType identifier. The module checks option types and the starting directory before opening a panel.
- Use a callback or read the result synchronously. All six methods share the same [result fields](#unified-result-contract) and [error codes](#error-codes).

## Compatibility

- Minimum Titanium SDK: `13.2.0.GA` (official SDK; `minsdk: 13.2.0`)
- Module platform: `iphone`
- Runtime target: `macOS` via Mac Catalyst (`-T macos`)
- `ios/manifest` must keep `mac: true`

Outside Mac Catalyst, calls with valid options return `ERR_NOT_SUPPORTED_PLATFORM`.

### SDK and Xcode compatibility

Titanium `13.2.0.GA` includes the Catalyst fixes from [tidev/titanium-sdk#14391](https://github.com/tidev/titanium-sdk/pull/14391). Use this SDK or a later release.

`ios/titanium.xcconfig` defaults to `TITANIUM_SDK_VERSION = 13.2.0.GA`. The version must match the installed SDK directory name, including the suffix. `manifest` uses `minsdk: 13.2.0` as the minimum supported Titanium version.

For Xcode 27.2 and 27.3, use `node scripts/build.cjs` from the repository root. The build hook gives each archive an explicit destination and reads headers and frameworks from the SDK you choose. It leaves your global SDK selection and SDK source untouched. The script also removes Finder metadata from the ZIP.

The native deployment target is iOS 15.0 and its Catalyst equivalent. Your app must also meet the minimum for its version of TitaniumKit.

To select another installed SDK, run `node scripts/build.cjs 14.0.1.GA`. Check that your app supports the lifecycle its Apple SDK requires. See [verification results](QA-CHECKLIST.md#module-110) for the build and runtime versions tested.

## Entitlements

Choose file access entitlements in your app's `tiapp.xml` based on where the app reads and writes files.

Put the entries inside the existing `<dict>` if your app already has one.

```xml
<!-- tiapp.xml of your app -->
<ios>
  <entitlements>
    <dict>
      <!-- add entries here -->
    </dict>
  </entitlements>
</ios>
```

### Access via panel (user-selected paths)

For read and write access to files and folders the user selects, add this entitlement to your sandboxed app.

```xml
<key>com.apple.security.files.user-selected.read-write</key>
<true/>
```

The panel can return a path even when the sandbox prevents `Ti.Filesystem` from reading or writing it. See Apple's [user-selected file access entitlement](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.files.user-selected.read-write).

### Programmatic access to ~/Downloads/ (no panel required)

Use this entitlement if your app writes directly to `~/Downloads/`.

```xml
<key>com.apple.security.files.downloads.read-write</key>
<true/>
```

It also gives the app read access to that folder without opening a panel. See Apple's [Downloads access entitlement](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.files.downloads.read-write).

### Programmatic access to ~/Documents/ (no panel required)

There’s no direct equivalent of the Downloads entitlement for `~/Documents/`. An app that needs access without a panel can request a temporary exception.

```xml
<key>com.apple.security.temporary-exception.files.home-relative-path.read-write</key>
<array>
  <string>/Documents/</string>
</array>
```

The example requests read and write access to all of `~/Documents/`. If you only need a subdirectory, use its path, such as `/Documents/MyApp/`. Apple requires justification for this entitlement on App Store submissions. See [file access temporary exceptions](https://developer.apple.com/library/archive/documentation/Miscellaneous/Reference/EntitlementKeyReference/Chapters/AppSandboxTemporaryExceptionEntitlements.html#//apple_ref/doc/uid/TP40011195-CH5-SW7).

### Summary table

| Goal                                     | Entitlement needed                | Needs panel? |
| ---------------------------------------- | --------------------------------- | ------------ |
| Read/write a file the user picked        | `user-selected.read-write`        | Yes          |
| Read/write a folder the user picked      | `user-selected.read-write`        | Yes          |
| Write to `~/Downloads/` programmatically | `downloads.read-write`            | No           |
| Write to `~/Documents/` programmatically | `temporary-exception` (see above) | No           |

## Installation

### 1. Build the module

```bash
node scripts/build.cjs
```

The build creates `ios/dist/ti.macos.panels-iphone-1.1.0.zip`.

### 2. Install the module in your Titanium app

Declare the module in your app’s `tiapp.xml`.

```xml
<modules>
  <module platform="iphone" version="1.1.0">ti.macos.panels</module>
</modules>
```

Unzip the package at the root of your app so the manifest lands at `modules/iphone/ti.macos.panels/1.1.0/manifest`. You can also install the ZIP in your shared Titanium modules directory.

### 3. Add entitlements in app `tiapp.xml`

The example app reads and writes files the user selects, so it needs `user-selected.read-write`.

```xml
<ios>
  <entitlements>
    <dict>
      <key>com.apple.security.files.user-selected.read-write</key>
      <true/>
    </dict>
  </entitlements>
</ios>
```

For direct access to other folders, see [Entitlements](#entitlements).

## Usage

Load the module once and try each call separately.

```js
const macPanel = require('ti.macos.panels')

macPanel.pickFolder({ title: 'Choose a folder' }, function (result) {
  if (!result.success) {
    Ti.API.warn(result.code + ': ' + result.message)
    return
  }
  Ti.API.info('Folder: ' + result.path)
})

macPanel.openDocuments({
  title: 'Open documents',
  allowedExtensions: ['txt', 'json']
}, function (result) {
  if (!result.success) {
    Ti.API.warn(result.code + ': ' + result.message)
    return
  }
  Ti.API.info(JSON.stringify(result.paths))
})

macPanel.saveFile({
  title: 'Save file',
  defaultName: 'export',
  defaultExtension: 'txt'
}, function (result) {
  if (!result.success) {
    Ti.API.warn(result.code + ': ' + result.message)
    return
  }

  // saveFile only picks a destination; your app writes the content.
  if (!Ti.Filesystem.getFile(result.path).write('Generated by ti.macos.panels')) {
    Ti.API.error('Could not write the file.')
  }
})
```

With a callback, the method returns `null` or `undefined` and delivers one result, even if validation fails. Omit the callback to wait for the panel to close and get the same result directly.

```js
const selection = require('ti.macos.panels').pickFile({
  allowedContentTypes: ['public.image']
})
if (selection.success) Ti.API.info(selection.path)
```

## Try the example app

Install the module in a Classic Titanium sample app and set the file access entitlement in `tiapp.xml`. Copy the files below into the sample project. This replaces its entry point.

| From the module | In the app |
| --- | --- |
| `example/app.js` | `Resources/app.js` |
| `example/validation-tests.js` | `Resources/validation-tests.js` |
| `example/i18n/en/strings.xml` | `i18n/en/strings.xml` |
| `example/i18n/es/strings.xml` | `i18n/es/strings.xml` |

If the app already has translations, merge the `panels_` entries into each language file. The `i18n` directory belongs next to `Resources`.

Run this command from the app directory.

```bash
ti build -p ios -T macos --sdk 14.0.1.GA
```

Select a method in the sidebar and click **Run example**. When the dialog closes, the **Response** pane shows the JSON for that call. Switch methods to compare their last responses during the session.

Click **Copy** in either pane to copy the JavaScript or JSON. **File access** shows the entitlement the example needs.

**Save a file** writes a short sample and a timestamp to the destination you confirm. Choose a new filename to avoid replacing an existing file. If the write fails, the example reports `ERR_WRITE_FAILED`. That code comes from the example app, after `saveFile()` has returned a path.

## Screenshots

GitHub shows the native dialogs in your current theme.

### `pickFolder`

![pickFolder (Light)](documentation/images/light-mode/pickFolder.png#gh-light-mode-only)
![pickFolder (Dark)](documentation/images/dark-mode/pickFolder.png#gh-dark-mode-only)

### `pickFile`

![pickFile (Light)](documentation/images/light-mode/pickFile.png#gh-light-mode-only)
![pickFile (Dark)](documentation/images/dark-mode/pickFile.png#gh-dark-mode-only)

### `pickFiles`

![pickFiles (Light)](documentation/images/light-mode/pickFiles.png#gh-light-mode-only)
![pickFiles (Dark)](documentation/images/dark-mode/pickFiles.png#gh-dark-mode-only)

### `openDocument`

![openDocument (Light)](documentation/images/light-mode/openDocument.png#gh-light-mode-only)
![openDocument (Dark)](documentation/images/dark-mode/openDocument.png#gh-dark-mode-only)

### `openDocuments`

![openDocuments (Light)](documentation/images/light-mode/openDocuments.png#gh-light-mode-only)
![openDocuments (Dark)](documentation/images/dark-mode/openDocuments.png#gh-dark-mode-only)

### `saveFile`

![saveFile (Light)](documentation/images/light-mode/saveFile.png#gh-light-mode-only)
![saveFile (Dark)](documentation/images/dark-mode/saveFile.png#gh-dark-mode-only)

## Read selected files with Ti.Filesystem

Use `Ti.Filesystem.getFile()` with each path the panel returns.

Single file:

```js
macPanel.pickFile({ title: 'Choose one file' }, function (result) {
  if (!result.success || !result.path) { return }

  const file = Ti.Filesystem.getFile(result.path)
  const blob = file.read()
  Ti.API.info(blob ? blob.text : '')
})
```

Multiple files:

```js
macPanel.pickFiles({ title: 'Choose files' }, function (result) {
  if (!result.success || !Array.isArray(result.paths)) { return }

  result.paths.forEach(function (selectedPath) {
    const file = Ti.Filesystem.getFile(selectedPath)
    const blob = file.read()
    Ti.API.info(selectedPath + ' -> ' + (blob ? blob.length : 0) + ' bytes')
  })
})
```

## API reference

### `pickFolder(options?, callback?)`

Selects one folder (`NSOpenPanel`).

### `pickFile(options?, callback?)`

Selects one file (`NSOpenPanel`).

### `pickFiles(options?, callback?)`

Selects multiple files (`NSOpenPanel`), controlled by `allowMultiple` (default `true`).

### `openDocument(options?, callback?)`

Same behavior as `pickFile`, with `selectionType: "document"` in the result.

### `openDocuments(options?, callback?)`

Same behavior as `pickFiles`, but always with multi-selection enabled and `selectionType: "documents"`.

### `saveFile(options?, callback?)`

Opens `NSSavePanel` and returns the destination. Your app decides what to write.

### Alias behavior

`pickFile` and `openDocument` use the same `NSOpenPanel` flow, options, and validation. The same applies to `pickFiles` and `openDocuments`. The names and the `selectionType` value distinguish the intent:

- `pickFile` returns `selectionType: "file"`, while `openDocument` returns `selectionType: "document"`.
- `pickFiles` returns `selectionType: "files"`, while `openDocuments` returns `selectionType: "documents"`.
- `openDocuments` always enables multi-selection.
- `pickFiles` can enable or disable multi-selection with `allowMultiple`.


## Options

Common options:

- `title: String`
- `prompt: String`
- `directoryURL: String` (path to an existing directory, such as `/Users/Shared`, without a `file://` prefix)
- `showHiddenFiles: Boolean`
- `canCreateDirectories: Boolean`

Open panel options:

- `resolvesAliases: Boolean` (default `true`)
- `allowedExtensions: String | String[]`
- `allowedContentTypes: String | String[]` (UTType identifiers, priority over extensions)
- `allowMultiple: Boolean` (`pickFiles` only)

Save panel options:

- `defaultName: String`
- `defaultExtension: String`
- `allowedContentTypes: String | String[]` (UTType identifiers)

### Filter priority and validation

The panel uses the identifiers it recognizes in `allowedContentTypes`. If it recognizes none, it tries `allowedExtensions` when opening files or `defaultExtension` when saving. Both `txt` and `.txt` work. You can also use a custom extension.

For unrestricted selection, omit the filters. An empty list or a lone dot without a usable alternative returns `ERR_INVALID_OPTIONS` before the panel opens. Every list entry must be a nonempty string.

Use `true` or `false` for boolean options. The module still accepts `0` and `1` for compatibility and rejects other numbers with `ERR_INVALID_OPTIONS`. Passing `null` has the same effect as leaving an option out.

## Unified result contract

Read `paths` for the full selection. If the user picks one item, you can also use `path`. For multiple items, `path`, `fileName` and `extension` are `null`. If the call fails, `paths` is empty and `code` tells you why.

All six methods return these fields.

```js
{
  paths: String[],
  success: Boolean,
  canceled: Boolean,
  cancelled: Boolean,
  path: String | null,
  code: String | null,
  message: String | null,
  panel: 'open' | 'save',
  fileName: String | null,
  extension: String | null,
  selectionType: 'folder' | 'file' | 'files' | 'document' | 'documents' | 'save'
}
```

## Error codes

| Code | What happened |
| --- | --- |
| `ERR_USER_CANCELLED` | The user closed the panel without confirming. |
| `ERR_NO_SELECTION` | The panel closed with a confirmation but returned no usable path. |
| `ERR_INVALID_OPTIONS` | An option has the wrong type or the panel couldn't resolve any of the requested filters. |
| `ERR_INVALID_START_DIRECTORY` | The app couldn't find a directory at the supplied path. |
| `ERR_PANEL_UNAVAILABLE` | The runtime couldn't provide the panel or apply the requested filter. |
| `ERR_NOT_SUPPORTED_PLATFORM` | The app is running outside Mac Catalyst. |

Both `ERR_USER_CANCELLED` and `ERR_NO_SELECTION` set `cancelled` and `canceled` to `true`. Check `code` to tell them apart.

## Build and test

From the repository root, build the module with the default SDK.

```bash
node scripts/build.cjs
```

Run the build hook and example write tests with `node --test tests/build-hook.test.cjs tests/example.test.cjs`. After building the module, run `bash tests/native.sh 13.2.0.GA` on macOS. Pass the SDK used for the build. The test links the compiled Catalyst slice and uses a simulated panel to check synchronous calls on the main thread and a worker thread.

TitaniumKit targets Catalyst 15.0 in Titanium 13.2.0.GA and Catalyst 16.0 in 14.0.1.GA.

Follow [Try the example app](#try-the-example-app) to set up the Catalyst host.

For the automated native assertions, call `require('validation-tests').run(require('ti.macos.panels'), result => Ti.API.info(JSON.stringify(result)))` in that Catalyst host.

To check each native slice directly, run these Xcode commands from the repository root.

```bash
cd ios
xcodebuild -project ti.macos.panels.xcodeproj -scheme ti.macos.panels -configuration Release -archivePath build/iphoneos.xcarchive -destination 'generic/platform=iOS' archive
xcodebuild -project ti.macos.panels.xcodeproj -scheme ti.macos.panels -configuration Release -archivePath build/iphonesimulator.xcarchive -destination 'generic/platform=iOS Simulator' archive
xcodebuild -project ti.macos.panels.xcodeproj -scheme ti.macos.panels -configuration Release -archivePath build/macosx.xcarchive -destination 'generic/platform=macOS,variant=Mac Catalyst' archive
```

## Troubleshooting

### `Could not find a valid Titanium module ... ti.macos.panels`

- Confirm `tiapp.xml` includes module id/version/platform.
- Confirm the built zip is installed in your Titanium modules path or app-local modules directory.

### Panel always cancels or no usable path is returned

- Check that `com.apple.security.files.user-selected.read-write` is in `tiapp.xml`.
- Check that the app is built with `-T macos` (Mac Catalyst runtime).

### Ti.Filesystem can't read/write a path outside the sandbox

Check the app’s [file access entitlements](#summary-table), the permissions on the file and whether the path still exists. A successful selection only confirms that the panel returned a path.

### `ERR_INVALID_OPTIONS`

- Make sure option types match the contract (string/boolean/string-array).
- An invalid `directoryURL` returns `ERR_INVALID_START_DIRECTORY`; check that the directory exists.

### Titanium CLI build fails before compile

- With Xcode 27.2 and 27.3, use `node scripts/build.cjs` so each archive has an explicit destination.
- Run `node --test tests/build-hook.test.cjs` to check the build hook.
- Run `example/validation-tests.js` inside a Catalyst host to check synchronous errors and exactly-once callbacks for all six APIs.

## Contributing

- Open an issue with reproducible steps for bugs.
- Propose API/behavior changes before large refactors.
- Submit focused PRs with tests/checklist updates (`QA-CHECKLIST.md`) when behavior changes.

## License

MIT. See [`LICENSE`](LICENSE).

## Credits and acknowledgments

- Built with Titanium SDK and TiDev toolchain.
- Uses Apple native panel APIs (`NSOpenPanel`, `NSSavePanel`).

## Project notes

- [Requirements](docs/project/requirements.md): API and compatibility contract.
- [Context](docs/project/context.md): code layout, build workflow, and documentation map.
- [Decisions](docs/project/decisions.md): choices and their reasons.
- [Status](docs/project/status.md): current work and release state. Read this when resuming work; keep it out of startup imports.
