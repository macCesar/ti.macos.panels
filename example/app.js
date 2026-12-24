const panels = require('ti.macos.panels')
// Use full Ti.UI paths so device builds include the native proxies.
const actions = [
  { method: 'pickFolder', title: L('panels_folder'), hint: L('panels_folder_hint'),
    icon: 'folder.fill', color: '#3981EF', section: L('panels_select') },
  { method: 'pickFile', title: L('panels_image'), hint: L('panels_image_hint'),
    icon: 'photo.fill', color: '#099E87', options: { allowedContentTypes: ['public.image'] } },
  { method: 'pickFiles', title: L('panels_files'), hint: L('panels_files_hint'),
    icon: 'square.stack.fill', color: '#8558D8', options: { allowMultiple: true } },
  { method: 'openDocument', title: L('panels_document'), hint: L('panels_document_hint'),
    icon: 'doc.text.fill', color: '#3375CF', section: L('panels_docs'), options: { allowedContentTypes: ['public.text'] } },
  { method: 'openDocuments', title: L('panels_documents'), hint: L('panels_documents_hint'),
    icon: 'doc.on.doc.fill', color: '#DA7724', options: { allowedExtensions: ['txt', 'json'] } },
  { method: 'saveFile', title: L('panels_save'), hint: L('panels_save_hint'),
    icon: 'square.and.arrow.down.fill', color: '#D64F78', section: L('panels_export'),
    options: { defaultName: L('panels_filename'), defaultExtension: 'txt' } }
]

const win = Ti.UI.createWindow()
const mono = { fontFamily: 'Menlo', fontSize: 14 }
let selected = actions[0]
let busy = false
let screen

function optionsFor(action) {
  return { title: action.title, ...action.options }
}

function sample(action) {
  const properties = Object.entries(optionsFor(action)).map(([key, value]) =>
    '  ' + key + ': ' + JSON.stringify(value))
  const lines = [
    "const panels = require('ti.macos.panels')", '',
    'panels.' + action.method + '({', properties.join(',\n'), '}, result => {',
    '  Ti.API.info(JSON.stringify(result))'
  ]
  if (action.method === 'saveFile') {
    lines.push('  if (!result.success || !result.path) return',
      '  const file = Ti.Filesystem.getFile(result.path)',
      '  const text = ' + JSON.stringify(L('panels_content') + '\n') + ' + new Date().toISOString()',
      '  if (!file.write(text)) Ti.API.error(' + JSON.stringify(L('panels_failed')) + ')')
  }
  return lines.concat('})').join('\n')
}

function highlighted(text) {
  const attributes = []
  const tokens = /"(?:\\.|[^"\\])*"|'[^']*'|\b(?:const|return|if|true|false)\b|\b\w+(?=\()|\b\w+(?=:)/g
  let match
  while ((match = tokens.exec(text))) {
    const word = match[0]
    const color = /^['"]/.test(word) ? '#A8E7BB' : /^(const|return|if|true|false)$/.test(word)
      ? '#CEAAFF' : text[tokens.lastIndex] === ':' ? '#83D4FA' : '#FFD295'
    attributes.push({ type: Ti.UI.ATTRIBUTE_FOREGROUND_COLOR, value: color, range: [match.index, word.length] })
  }
  return Ti.UI.createAttributedString({ text, attributes })
}

function responseText(result) {
  const { success, code, message, path, paths, ...details } = result
  return JSON.stringify({ success, code, message, path, paths, ...details }, null, 2)
}

function run() {
  if (busy) return
  const action = selected
  busy = true
  screen.update()
  function finish(result) {
    busy = false
    action.result = result || { success: false, code: 'ERR_UNKNOWN', message: L('panels_invalid') }
    Ti.API.info('[ti.macos.panels] raw ' + action.method + ': ' + JSON.stringify(action.result))
    screen.update()
  }
  try {
    panels[action.method](optionsFor(action), result => {
      if (action.method === 'saveFile' && result && result.success && result.path) {
        try {
          const file = Ti.Filesystem.getFile(result.path)
          const text = L('panels_content') + '\n' + new Date().toISOString()
          if (!file.write(text)) throw new Error(L('panels_failed'))
        } catch (error) {
          return finish({ success: false, code: 'ERR_WRITE_FAILED', message: error.message || String(error) })
        }
      }
      finish(result)
    })
  } catch (error) {
    finish({ success: false, code: 'ERR_UNKNOWN', message: error.message || String(error) })
  }
}

function buildScreen() {
  const dark = Ti.UI.userInterfaceStyle === Ti.UI.USER_INTERFACE_STYLE_DARK
  const ink = dark ? '#F2F3FC' : '#1B2036'
  const muted = dark ? '#ADB4CD' : '#616982'
  const surface = dark ? '#202335' : '#FFFFFF'
  const line = dark ? '#35394B' : '#E1E4EE'
  const accent = dark ? '#B6ABFF' : '#5542CC'
  const active = dark ? '#35345A' : '#EEECFF'
  const canvas = dark ? '#141624' : '#F5F6FB'
  const root = Ti.UI.createView({ backgroundColor: canvas })
  function add(parent, child) {
    parent.add(child)
    return child
  }
  const view = (parent, props) => add(parent, Ti.UI.createView(props))
  const label = (parent, text, size, color, props) => add(parent, Ti.UI.createLabel({
    text, color, font: { fontSize: size }, height: Ti.UI.SIZE, touchEnabled: false, ...props
  }))
  const icon = (parent, name, size, tintColor, props) => add(parent, Ti.UI.createImageView({
    image: Ti.UI.iOS.systemImage(name, { size }), tintColor, width: size + 3, height: size + 3,
    touchEnabled: false, ...props
  }))
  function button(parent, name, onClick) {
    const hit = add(parent, Ti.UI.createButton({
      width: Ti.UI.FILL, height: Ti.UI.FILL, backgroundColor: 'transparent', backgroundSelectedColor: '#247D80AE',
      accessibilityLabel: name, title: ''
    }))
    hit.addEventListener('click', onClick)
    return hit
  }

  const side = view(root, { left: 0, backgroundColor: surface })
  const brand = view(side, { top: 28, height: 99 })
  const mark = view(brand, { left: 24, width: 48, height: 48, borderRadius: 14,
    backgroundGradient: { type: 'linear', startPoint: { x: 0, y: 0 }, endPoint: { x: '100%', y: '100%' },
      colors: ['#927AFF', '#5333E2'] } })
  icon(mark, 'macwindow.on.rectangle', 27, '#FFFFFF')
  label(brand, L('panels_title'), 20, ink, { left: 85, top: 26, font: { fontSize: 20, fontWeight: 'bold' } })
  label(brand, 'ti.macos.panels', 13, muted, { left: 85, top: 53, font: { ...mono, fontSize: 13 } })
  const list = add(side, Ti.UI.createScrollView({ top: 127, bottom: 72, layout: 'vertical', contentHeight: 'auto' }))
  const rows = actions.map(action => {
    const section = action.section && label(list, action.section.toUpperCase(), 12, muted, { left: 28, top: 16, bottom: 9, font: { fontSize: 12, fontWeight: 'bold' } })
    const row = view(list, { left: 14, right: 14, height: 64, top: 2, borderRadius: 12 })
    const tile = view(row, { left: 13, width: 35, height: 35, borderRadius: 10, backgroundColor: action.color })
    icon(tile, action.icon, 19, '#FFFFFF')
    const title = label(row, action.title, 16, ink, { left: 61, top: 11, font: { fontSize: 16, fontWeight: '600' } })
    const method = label(row, action.method + '()', 13, muted, { left: 61, top: 35, font: { ...mono, fontSize: 13 } })
    const arrow = icon(row, 'chevron.right', 12, accent, { right: 15 })
    button(row, action.method, () => {
      if (busy) return
      selected = action
      update()
    })
    return { action, row, title, arrow, method, tile, section }
  })
  const help = view(side, { bottom: 10, height: 48, left: 14, right: 14, borderRadius: 10 })
  icon(help, 'lock.shield', 18, muted, { left: 15 })
  const helpTitle = label(help, L('panels_access'), 15, muted, { left: 49 })
  const helpInfo = icon(help, 'info.circle', 16, muted, { right: 14 })
  button(help, L('panels_access'), () => Ti.UI.createAlertDialog({
    title: L('panels_access'),
    message: L('panels_help') + '\n\n<key>com.apple.security.files.user-selected.read-write</key>\n<true/>'
  }).show())

  const main = add(root, Ti.UI.createScrollView({ top: 32, contentHeight: 'auto', layout: 'vertical' }))
  const header = view(main, { top: 22, height: 80 })
  const heading = label(header, '', 32, ink, { top: 0, left: 0, font: { fontSize: 32, fontWeight: 'bold' } })
  const hint = label(header, '', 16, muted, { left: 0, right: 0, top: 46 })
  const runBox = view(header, { top: 2, right: 0, width: 192, height: 44, backgroundColor: '#6048DC', borderRadius: 12 })
  icon(runBox, 'play.fill', 14, '#FFFFFF', { left: 17 })
  label(runBox, L('panels_run'), 16, '#FFFFFF', { left: 41, font: { fontSize: 16, fontWeight: 'bold' } })
  button(runBox, L('panels_run'), run)

  function card(isCode) {
    const box = view(main, { top: 16, height: 260, borderRadius: 18, backgroundColor: isCode ? '#1B1D30' : surface,
      borderColor: isCode ? '#282B42' : line, borderWidth: 1 })
    const bar = view(box, { top: 0, height: 57 })
    view(box, { top: 57, height: 1, backgroundColor: isCode ? '#33364B' : line })
    icon(bar, isCode ? 'chevron.left.forwardslash.chevron.right' : 'terminal', 19, isCode ? '#B4A4FF' : accent, { left: 23 })
    label(bar, isCode ? 'JavaScript' : L('panels_output'), 16, isCode ? '#F5F5FF' : ink,
      { left: 56, font: { fontSize: 16, fontWeight: '600' } })
    const copy = view(bar, { right: 12, width: 110, height: 36, borderRadius: 9 })
    const copyColor = isCode ? '#C5CAE0' : muted
    icon(copy, 'doc.on.doc', 15, copyColor, { left: 13 })
    const caption = label(copy, L('panels_copy'), 14, copyColor, { left: 40 })
    let timer
    button(copy, L('panels_copy'), () => {
      Ti.UI.Clipboard.setText(isCode ? sample(selected) : responseText(selected.result))
      caption.text = L('panels_copied')
      clearTimeout(timer)
      timer = setTimeout(() => { caption.text = L('panels_copy') }, 1400)
    })
    const body = add(box, Ti.UI.createScrollView({ top: 59, bottom: 0, contentWidth: 'auto', contentHeight: 'auto' }))
    const text = label(body, '', 14, isCode ? '#E8EAFB' : ink,
      { top: 20, left: 24, bottom: 20, right: 24, width: Ti.UI.SIZE, font: mono, wordWrap: false })
    return { box, bar, copy, body, text, caption }
  }
  const code = card(true)
  const output = card(false)
  const status = label(output.bar, '', 14, muted, { left: 167 })
  const empty = view(output.box, { top: 60, bottom: 0 })
  const center = view(empty, { height: 102 })
  icon(center, 'text.bubble', 38, dark ? '#9286E5' : '#9991D8', { top: 6 })
  const prompt = label(center, '', 16, muted, { left: 12, right: 12, top: 63, textAlign: Ti.UI.TEXT_ALIGNMENT_CENTER })

  function update() {
    for (const { action, row, title, arrow } of rows) {
      const current = action === selected
      row.backgroundColor = current ? active : 'transparent'
      title.color = current ? accent : ink
      arrow.visible = current
    }
    heading.text = selected.title
    hint.text = selected.hint
    runBox.opacity = busy ? 0.55 : 1
    code.text.attributedString = highlighted(sample(selected))
    const result = busy ? null : selected.result
    empty.visible = !result
    prompt.text = busy ? L('panels_wait') : L('panels_empty')
    output.copy.visible = !!result
    status.text = !result ? '' : result.success ? L('panels_success') : result.cancelled ? L('panels_cancel') : L('panels_error')
    status.color = !result || result.cancelled ? muted : result.success ? (dark ? '#68DDB5' : '#067459') : (dark ? '#FF9999' : '#BC293A')
    output.text.text = result ? responseText(result) : ''
    for (const card of [code, output]) {
      card.caption.text = L('panels_copy')
      card.body.scrollTo(0, 0, { animated: false })
    }
    layout()
  }

  let width = 0
  let height = 0
  function layout() {
    if (!width) return
    const compact = width < 830
    const rail = compact ? 84 : Math.min(336, Math.max(295, Math.round(width * 0.28)))
    side.width = rail
    main.left = rail
    brand.visible = !compact
    list.top = compact ? 40 : 127
    const inset = width < 960 ? 20 : 38
    const contentWidth = Math.min(970, width - rail - inset * 2)
    const stacked = contentWidth < 555
    const headerHeight = stacked ? 160 : 88
    header.width = code.box.width = output.box.width = contentWidth
    header.height = headerHeight
    heading.font = { fontSize: contentWidth < 360 ? 23 : 32, fontWeight: 'bold' }
    status.visible = contentWidth >= 380
    runBox.top = stacked ? 112 : 2
    runBox.left = stacked ? 0 : null
    runBox.right = stacked ? null : 0
    code.box.height = selected.method === 'saveFile' ? 342 : 263
    output.box.height = Math.max(230, height - headerHeight - code.box.height - 118)
    output.box.bottom = 32
    helpTitle.visible = helpInfo.visible = !compact
    for (const { row, action, title, method, tile, arrow, section } of rows) {
      title.visible = method.visible = !compact
      arrow.visible = !compact && selected === action
      if (section) section.visible = !compact
      tile.left = compact ? 10 : 13
    }
  }
  root.addEventListener('postlayout', () => {
    const rect = root.rect
    if (width === rect.width && height === rect.height) return
    width = rect.width
    height = rect.height
    layout()
  })
  update()
  return { root, update }
}

function render() {
  if (screen) win.remove(screen.root)
  screen = buildScreen()
  win.add(screen.root)
}
render()
Ti.UI.addEventListener('userinterfacestyle', render)
win.open()
