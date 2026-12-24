# ti.macos.panels

**Deprecated as of 1.1.0.** Existing Mac Catalyst apps can keep using this module. The [development version of ti.filedialogs](https://github.com/macCesar/ti.filedialogs#migrating-from-timacospanels) supports the same six Mac methods, including synchronous calls. Install the new package, update the module entry in `tiapp.xml` and change the ID in `require()`. Mobile apps use callbacks and have different file access rules.

Use the native Mac file dialogs in a Titanium app running on Mac Catalyst.

## Scope

- `pickFolder(options?, callback?)`
- `pickFile(options?, callback?)`
- `pickFiles(options?, callback?)`
- `openDocument(options?, callback?)`
- `openDocuments(options?, callback?)`
- `saveFile(options?, callback?)`

The first five methods use `NSOpenPanel`. For `openDocument()`, `selectionType` is `document`. For `openDocuments()`, it’s `documents`. Only `pickFiles()` honors `allowMultiple: false`. `openDocuments()` always allows multiple selections.

`saveFile()` uses `NSSavePanel` and returns the path your app can write to.

## Requirements

1. Titanium SDK `13.2.0.GA` or newer
2. Module platform `iphone` with `mac: true`
3. Mac Catalyst runtime (native deployment target iOS 15.0 / its Catalyst equivalent)
4. App entitlements for user-selected file access

## Installation

Unzip the package at the root of your app or install it in your shared Titanium modules directory. Add this entry to the `<modules>` section of `tiapp.xml`.

    <module platform="iphone" version="1.1.0">ti.macos.panels</module>

## Entitlements in the host app

To read and write files the user selects in a sandboxed app, add these entries under `<ios><entitlements><dict>` in `tiapp.xml`.

    <key>com.apple.security.files.user-selected.read-write</key>
    <true/>

## Result shape

With a callback, the method returns `null` or `undefined` and delivers one result, even if validation fails. Omit the callback to wait for the panel to close and get the same result directly.

    const selection = require('ti.macos.panels').pickFile({
      allowedContentTypes: ['public.image']
    })
    if (selection.success) Ti.API.info(selection.path)

Invalid options return `ERR_INVALID_OPTIONS` without opening a panel.

All six methods return these fields.

    {
      success: Boolean,
      cancelled: Boolean,
      canceled: Boolean,
      code: String | null,
      message: String | null,
      panel: 'open' | 'save',
      selectionType: 'folder' | 'file' | 'files' | 'document' | 'documents' | 'save',
      path: String | null,
      paths: String[],
      fileName: String | null,
      extension: String | null
    }

Read `paths` for the full selection. If the user picks one item, you can also use `path`. For multiple items, `path`, `fileName` and `extension` are `null`. If the call fails, `paths` is empty and `code` tells you why.

## Error codes

- `ERR_USER_CANCELLED` — The user closed the panel without confirming.
- `ERR_NO_SELECTION` — The panel closed with a confirmation but returned no usable path.
- `ERR_INVALID_OPTIONS` — An option has the wrong type or the panel couldn't resolve any of the requested filters.
- `ERR_INVALID_START_DIRECTORY` — The app couldn't find a directory at the supplied path.
- `ERR_PANEL_UNAVAILABLE` — The runtime couldn't provide the panel or apply the requested filter.
- `ERR_NOT_SUPPORTED_PLATFORM` — The app is running outside Mac Catalyst.

Both `ERR_USER_CANCELLED` and `ERR_NO_SELECTION` set `cancelled` and `canceled` to `true`. Check `code` to tell them apart.

## Options

Common:

1. `title: String`
2. `prompt: String`
3. `directoryURL: String` (path to an existing directory, without a `file://` prefix)
4. `showHiddenFiles: Boolean`
5. `canCreateDirectories: Boolean`

Open panel:

1. `resolvesAliases: Boolean` (default `true`)
2. `allowedExtensions: String | String[]`
3. `allowedContentTypes: String | String[]` (UTType)
4. `allowMultiple: Boolean` (`pickFiles` only, default `true`)

Save panel:

1. `defaultName: String`
2. `defaultExtension: String`
3. `allowedContentTypes: String | String[]` (UTType identifiers)

### Filter priority and validation

The panel uses the identifiers it recognizes in `allowedContentTypes`. If it recognizes none, it tries `allowedExtensions` when opening files or `defaultExtension` when saving. Both `txt` and `.txt` work. You can also use a custom extension.

For unrestricted selection, omit the filters. An empty list or a lone dot without a usable alternative returns `ERR_INVALID_OPTIONS` before the panel opens. Every list entry must be a nonempty string.

Use `true` or `false` for boolean options. The module still accepts `0` and `1` for compatibility and rejects other numbers with `ERR_INVALID_OPTIONS`. Passing `null` has the same effect as leaving an option out.

## Usage

    const macPanel = require('ti.macos.panels')

    macPanel.pickFolder({ title: 'Choose folder' }, function (result) {
      if (!result.success) { return }
      Ti.API.info(result.path)
    })

    macPanel.openDocuments({
      title: 'Open docs',
      allowedExtensions: ['txt', 'json']
    }, function (result) {
      if (!result.success) { return }
      Ti.API.info(JSON.stringify(result.paths))
    })

    macPanel.saveFile({
      title: 'Save export',
      defaultName: 'export',
      defaultExtension: 'txt'
    }, function (result) {
      if (!result.success) { return }
      if (!Ti.Filesystem.getFile(result.path).write('Generated by ti.macos.panels')) {
        Ti.API.error('Could not write the file.')
      }
    })

`saveFile()` selects a destination. Your app writes the content.

## Read files with Ti.Filesystem

Use `Ti.Filesystem` to read or write the paths the panel returns.

    macPanel.pickFile({ title: 'Choose one file' }, function (result) {
      if (!result.success || !result.path) { return }
      const file = Ti.Filesystem.getFile(result.path)
      const blob = file.read()
      Ti.API.info(blob ? blob.text : '')
    })

    macPanel.pickFiles({ title: 'Choose files' }, function (result) {
      if (!result.success || !Array.isArray(result.paths)) { return }
      result.paths.forEach(function (selectedPath) {
        const file = Ti.Filesystem.getFile(selectedPath)
        const blob = file.read()
        Ti.API.info(selectedPath + ' -> ' + (blob ? blob.length : 0) + ' bytes')
      })
    })

## Try the example app

Install the module in a Classic Titanium sample app and set the file access entitlement in `tiapp.xml`. The first step below replaces the sample app’s entry point.

- Copy `example/app.js` to `Resources/app.js`.
- Copy `example/validation-tests.js` to `Resources/validation-tests.js`.
- Copy `example/i18n/en/strings.xml` to `i18n/en/strings.xml`.
- Copy `example/i18n/es/strings.xml` to `i18n/es/strings.xml`.

If the app already has translations, merge the `panels_` entries into each language file. The `i18n` directory belongs next to `Resources`.

Run this command from the app directory.

    ti build -p ios -T macos --sdk 14.0.1.GA

Select a method in the sidebar and click **Run example**. When the dialog closes, the **Response** pane shows the JSON for that call. Switch methods to compare their last responses during the session.

Click **Copy** in either pane to copy the JavaScript or JSON. **File access** shows the entitlement the example needs.

**Save a file** writes a short sample and a timestamp to the destination you confirm. Choose a new filename to avoid replacing an existing file. If the write fails, the example reports `ERR_WRITE_FAILED`. That code comes from the example app, after `saveFile()` has returned a path.

## License

MIT. See [`LICENSE`](../LICENSE).
