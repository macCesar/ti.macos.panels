const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const test = require('node:test')
const vm = require('node:vm')

function launch(panels, write) {
  let copied
  const copies = []
  const handlers = new Map()
  const log = []
  const create = props => ({
    ...props, add() {}, open() {}, scrollTo() {},
    addEventListener(event, handler) {
      if (event !== 'click') return
      if (props.accessibilityLabel === 'panels_copy') copies.push(handler)
      else handlers.set(props.accessibilityLabel, handler)
    }
  })
  const UI = {
    Clipboard: { setText: text => { copied = text } },
    createWindow: create, createLabel: create, createScrollView: create,
    createImageView: create, createView: create, createButton: create,
    createAttributedString: create, addEventListener() {}, iOS: { systemImage: name => name }
  }
  vm.runInNewContext(readFileSync(require.resolve('../example/app.js'), 'utf8'), {
    L: key => key,
    Ti: { UI, API: { info: line => log.push(line), warn() {} }, Filesystem: { getFile: () => ({ write }) } },
    require: () => panels,
    setTimeout: action => action(), clearTimeout() {}
  })
  return { log, handlers, copy(index) { copies[index](); return copied } }
}

function save(write) {
  const { log, handlers } = launch({
    saveFile: (_, callback) => callback({ success: true, path: '/export.txt' })
  }, write)
  handlers.get('saveFile')()
  handlers.get('panels_run')()
  return JSON.parse(log.at(-1).split('raw saveFile: ')[1])
}

test('reports an unsuccessful write even without an exception', () => {
  assert.equal(save(() => false).success, false)
})

test('preserves a write error without assuming a permissions issue', () => {
  const result = save(() => { throw new Error('Disk full') })
  assert.equal(result.code, 'ERR_WRITE_FAILED')
  assert.equal(result.message, 'Disk full')
})

test('reports the destination after a successful write', () => {
  const result = save(() => true)
  assert.equal(result.success, true)
  assert.equal(result.path, '/export.txt')
})

test('copied snippets call the same method with the same options as Run example', () => {
  for (const method of ['pickFolder', 'pickFile', 'pickFiles', 'openDocument', 'openDocuments', 'saveFile']) {
    const calls = []
    const panels = {
      [method](options, callback) {
        calls.push(JSON.stringify(options))
        callback({ success: false, cancelled: true, code: 'ERR_USER_CANCELLED' })
      }
    }
    const demo = launch(panels)
    demo.handlers.get(method)()
    assert.equal(calls.length, 0)
    demo.handlers.get('panels_run')()
    const code = demo.copy(0)
    vm.runInNewContext(code, { require: () => panels, Ti: { API: { info() {} } } })
    assert.equal(calls.length, 2)
    assert.equal(calls[0], calls[1])
    assert.equal(JSON.parse(demo.copy(1)).code, 'ERR_USER_CANCELLED')
  }
})
