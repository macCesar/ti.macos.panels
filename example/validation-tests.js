// Run in a Mac Catalyst Titanium host. None of these calls should open a panel.
exports.run = function (panels, done) {
  const failures = []
  const calls = []
  let assertions = 0
  function check(condition, message) {
    assertions++
    if (!condition) failures.push(message)
  }

  const methods = {
    pickFolder: 'folder', pickFile: 'file', pickFiles: 'files',
    openDocument: 'document', openDocuments: 'documents', saveFile: 'save'
  }
  const missing = { directoryURL: '/__ti_macos_panels_missing_directory__' }
  for (const [method, selection] of Object.entries(methods)) {
    const saving = selection === 'save'
    const invalid = [
      'invalid-options', { title: 1 }, { showHiddenFiles: -4 }, { canCreateDirectories: 0.5 },
      { resolvesAliases: 'false' }, { allowMultiple: 25 }, { allowedExtensions: ['txt', 5] },
      { allowedContentTypes: '  ' }, { allowedContentTypes: ['com.invalid.never.registered'] },
      { allowedContentTypes: [] }, saving ? { defaultExtension: '.' } : { allowedExtensions: ['.'] }
    ]
    const cases = invalid.map(options => [options, 'ERR_INVALID_OPTIONS'])
    cases.push([missing, 'ERR_INVALID_START_DIRECTORY'],
      [{ ...missing, showHiddenFiles: 0, canCreateDirectories: 1, resolvesAliases: null, allowMultiple: false },
        'ERR_INVALID_START_DIRECTORY'])

    for (const [options, code] of cases) {
      const label = method + ' ' + JSON.stringify(options)
      function verify(result, mode) {
        check(result && result.success === false && result.code === code, label + ' ' + mode + ' ' + code)
        check(result && result.cancelled === false && result.canceled === false &&
          result.selectionType === selection && result.panel === (saving ? 'save' : 'open') &&
          result.path === null && Array.isArray(result.paths) && result.paths.length === 0 &&
          result.fileName === null && result.extension === null && typeof result.message === 'string',
        label + ' ' + mode + ' result shape')
      }
      verify(panels[method](options), 'sync')
      let count = 0
      const returned = panels[method](options, event => {
        count++
        verify(event, 'callback')
      })
      check(returned == null, label + ' callback return')
      calls.push(() => check(count === 1, label + ' callback count ' + count))
    }
  }
  setTimeout(() => {
    calls.forEach(checkCount => checkCount())
    done({ assertions, failures, success: failures.length === 0 })
  }, 1000)
}
