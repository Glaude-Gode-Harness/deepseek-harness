/* AI OS Companion side panel. Owner OTP is required before the bridge shows a transcript or accepts sends. */
(() => {
  const config = globalThis.AIOS_COMPANION_CONFIG || {}
  const bridgeUrl = String(config.bridgeUrl || 'http://127.0.0.1:47821').replace(/\/+$/, '')
  let bridgeToken = String(config.token || '')

  const el = (id) => document.getElementById(id)
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  const bridge = { reachable: false, error: '' }
  let view = { locked: true, owner: null, ownerError: '', lockedReason: '', unlockedUntil: 0 }
  let outbox = []
  let panel = null
  let lastObservation = null
  let activeTabId = null
  let activeTabUrl = ''
  let autoSend = false
  let sending = new Set()
  let pollBusy = false
  let autoBusy = false
  let lastOutboxKey = ''

  function bridgeHeaders(extra) {
    const headers = Object.assign({ accept: 'application/json', 'x-aios-companion-client': 'sidepanel' }, extra || {})
    if (bridgeToken) headers['x-aios-companion-token'] = bridgeToken
    return headers
  }

  async function api(pathname, options = {}) {
    const init = {
      method: options.method || 'GET',
      credentials: 'omit',
      headers: bridgeHeaders(options.body !== undefined ? { 'content-type': 'application/json' } : {}),
    }
    if (options.body !== undefined) init.body = JSON.stringify(options.body)
    const response = await fetch(bridgeUrl + pathname, init)
    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload || payload.ok === false) {
      const error = new Error(payload && payload.error ? payload.error : 'HTTP ' + response.status)
      error.status = response.status
      throw error
    }
    return payload
  }

  function fmtTime(ms) {
    if (!ms) return ''
    try { return new Date(ms).toLocaleTimeString() } catch (error) { return '' }
  }

  function ageText(ms) {
    if (!ms) return 'never'
    const seconds = Math.max(0, Math.round((Date.now() - ms) / 1000))
    return seconds < 60 ? seconds + 's ago' : Math.round(seconds / 60) + 'm ago'
  }

  function setMessage(id, text, tone) {
    const node = el(id)
    node.textContent = text || ''
    node.className = 'message' + (tone ? ' ' + tone : '')
  }

  function renderBridgeStatus() {
    const dot = el('bridge-dot')
    const text = el('bridge-text')
    if (bridge.reachable) {
      dot.className = 'dot ok'
      text.textContent = 'Local bridge connected · 127.0.0.1 · token-authenticated'
    } else if (bridge.error) {
      dot.className = 'dot err'
      text.textContent = bridge.error
    } else {
      dot.className = 'dot'
      text.textContent = 'Checking local bridge…'
    }
  }

  function renderTab() {
    const node = el('tab-status')
    if (!activeTabId || !activeTabUrl.startsWith('https://dash.cloudflare.com/')) {
      node.innerHTML = ''
      const line = document.createElement('span')
      line.className = 'dot warn'
      const label = document.createElement('span')
      label.textContent = 'No Cloudflare dashboard tab found. Open dash.cloudflare.com and keep the Ask AI chat open.'
      node.appendChild(line)
      node.appendChild(label)
      return
    }
    const detection = lastObservation
      ? (lastObservation.hasInput ? 'Ask AI input detected' : 'Ask AI input not detected — open the Ask AI panel')
      : 'waiting for the content script…'
    node.textContent = 'Tab: ' + (activeTabUrl.length > 80 ? activeTabUrl.slice(0, 77) + '…' : activeTabUrl) + ' · ' + detection
  }

  function renderPanel() {
    const transcript = el('transcript')
    const meta = el('panel-meta')
    const current = panel || (lastObservation ? lastObservation : null)
    let text = 'No Cloudflare Ask AI observation yet. Open the Ask AI chat on the dashboard tab and keep the panel open.'
    let metaText = ''
    if (current) {
      const contentText = typeof current.text === 'string' ? current.text : (current.panelText || '')
      if (current.error) text = current.error + '\n\n' + contentText
      else if (contentText) text = contentText
      else if (!current.hasInput) text = current.error || 'Cloudflare Ask AI input not found. Open the Ask AI chat panel.'
      metaText = (current.title || 'Untitled') + ' · observed ' + ageText(current.at || lastObservation && lastObservation.at) + (current.hasInput ? '' : ' · input not detected')
    }
    if (transcript.textContent !== text) transcript.textContent = text
    if (meta.textContent !== metaText) meta.textContent = metaText
  }

  function renderOutbox() {
    const key = JSON.stringify([
      outbox.map((item) => [item.id, item.status, item.text, item.result && item.result.via, item.result && item.result.error]),
      Array.from(sending), autoSend, activeTabId, view.locked,
    ])
    if (key === lastOutboxKey) return
    lastOutboxKey = key
    const host = el('outbox')
    host.replaceChildren()
    const items = outbox.slice(-12)
    if (items.length === 0) {
      const empty = document.createElement('p')
      empty.className = 'muted'
      empty.textContent = 'Nothing queued. Your agent sends a message here when it wants to talk to the Cloudflare assistant.'
      host.appendChild(empty)
      return
    }
    for (const item of items) {
      const card = document.createElement('div')
      card.className = 'outbox-item'
      const text = document.createElement('div')
      text.className = 'outbox-text'
      text.textContent = item.text
      card.appendChild(text)
      const row = document.createElement('div')
      row.className = 'row'
      const badge = document.createElement('span')
      badge.className = 'badge ' + item.status
      badge.textContent = item.status === 'pending' ? 'pending' : item.status === 'delivered' ? 'delivered' : 'failed'
      row.appendChild(badge)
      if (item.status === 'pending') {
        if (sending.has(item.id)) {
          const wait = document.createElement('span')
          wait.className = 'muted'
          wait.textContent = 'sending…'
          row.appendChild(wait)
        } else {
          const send = document.createElement('button')
          send.type = 'button'
          send.className = 'primary'
          send.textContent = 'Send to Cloudflare'
          send.addEventListener('click', () => { void sendItem(item) })
          row.appendChild(send)
        }
      } else if (item.status === 'failed') {
        if (item.result && item.result.error) {
          const error = document.createElement('span')
          error.className = 'message err'
          error.style.marginTop = '0'
          error.textContent = item.result.error
          row.appendChild(error)
        }
        const retry = document.createElement('button')
        retry.type = 'button'
        retry.textContent = 'Resend'
        retry.addEventListener('click', () => { void resendItem(item) })
        row.appendChild(retry)
      } else if (item.result && item.result.via) {
        const via = document.createElement('span')
        via.className = 'muted'
        via.textContent = 'via ' + item.result.via
        row.appendChild(via)
      }
      card.appendChild(row)
      host.appendChild(card)
    }
  }

  function render() {
    renderBridgeStatus()
    const locked = view.locked !== false
    el('lock-panel').hidden = !locked
    el('app-panel').hidden = locked
    if (locked) {
      const owner = view.owner
      el('owner-line').textContent = owner && owner.formatted
        ? 'Active owner profile: ' + (owner.name ? owner.name + ' · ' : '') + owner.formatted
        : ''
      el('owner-error').textContent = view.ownerError || (bridgeToken ? '' : 'Bridge token missing. Start sidecar/bridge.mjs, reload the extension in chrome://extensions, then reopen this side panel.')
      if (!el('lock-message').textContent) el('lock-message').textContent = view.lockedReason || ''
      el('transcript').textContent = 'Locked. Owner OTP is required before the Cloudflare panel text is shown.'
      el('panel-meta').textContent = ''
      el('outbox').replaceChildren()
      lastOutboxKey = ''
      return
    }
    el('unlock-status').textContent = view.unlockedUntil ? 'Owner OTP verified · unlocks until ' + fmtTime(view.unlockedUntil) : 'Owner OTP verified'
    el('lock-message').textContent = ''
    renderTab()
    renderOutbox()
    renderPanel()
  }

  async function findCloudflareTab() {
    let tab = null
    try {
      const active = await chrome.tabs.query({ active: true, currentWindow: true })
      tab = active && active[0] ? active[0] : null
      if (tab && !/^https:\/\/dash\.cloudflare\.com\//.test(String(tab.url || ''))) {
        const tabs = await chrome.tabs.query({ url: 'https://dash.cloudflare.com/*', currentWindow: true })
        if (tabs && tabs.length) {
          tab = tabs.slice().sort((left, right) => (right.lastAccessed || 0) - (left.lastAccessed || 0))[0]
        } else {
          tab = null
        }
      }
    } catch (error) {
      tab = null
    }
    if (!tab) { activeTabId = null; activeTabUrl = ''; return false }
    activeTabId = tab.id
    activeTabUrl = String(tab.url || '')
    return true
  }

  async function ensureContentScript(tabId) {
    try {
      const ping = await chrome.tabs.sendMessage(tabId, { type: 'AIOS_COMPANION_PING' })
      if (ping && ping.ok) return true
    } catch (error) { /* not injected yet */ }
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] })
    } catch (error) { /* host permission or page restriction */ }
    try {
      const ping = await chrome.tabs.sendMessage(tabId, { type: 'AIOS_COMPANION_PING' })
      return Boolean(ping && ping.ok)
    } catch (error) { return false }
  }

  async function requestSnapshot(tabId) {
    try {
      const snapshot = await chrome.tabs.sendMessage(tabId, { type: 'AIOS_COMPANION_SNAPSHOT' })
      if (snapshot && typeof snapshot === 'object') {
        lastObservation = Object.assign({ at: Date.now() }, snapshot)
        if (!view.locked) void postObservation(lastObservation)
        renderTab()
        renderPanel()
      }
    } catch (error) { /* content script not ready */ }
  }

  async function attach() {
    const found = await findCloudflareTab()
    if (found && activeTabId) {
      const ready = await ensureContentScript(activeTabId)
      if (ready) await requestSnapshot(activeTabId)
    }
    renderTab()
  }

  async function postObservation(snapshot) {
    if (view.locked || !snapshot) return
    if (!/^https:\/\/dash\.cloudflare\.com\//.test(String(snapshot.url || ''))) return
    try {
      await api('/api/observe', {
        method: 'POST',
        body: {
          url: snapshot.url, title: snapshot.title, hasInput: snapshot.hasInput === true,
          inputTag: snapshot.inputTag || '', inputPh: snapshot.inputPh || '',
          panelText: snapshot.panelText || '', panelRect: snapshot.panelRect || null,
          viewport: snapshot.viewport || null, buttons: snapshot.buttons || [], error: snapshot.error || '',
        },
      })
    } catch (error) {
      if (error.status === 401) bridge.error = 'Bridge token rejected. Restart the bridge and reload the extension.'
    }
  }

  async function poll() {
    if (pollBusy) return
    pollBusy = true
    try {
      const next = await api('/api/state')
      const wasLocked = view.locked !== false
      bridge.reachable = true
      bridge.error = ''
      view = next
      view.locked = next.locked !== false
      if (view.locked) {
        outbox = []
        panel = null
      } else {
        outbox = Array.isArray(next.outbox) ? next.outbox : []
        panel = next.panel || null
        if (wasLocked && lastObservation) void postObservation(lastObservation)
      }
      render()
      if (!view.locked && autoSend) await autoSendPending()
    } catch (error) {
      bridge.reachable = false
      bridge.error = error.status === 401
        ? 'Bridge token rejected. Restart the bridge and reload the extension.'
        : 'Local bridge unreachable: ' + error.message
      renderBridgeStatus()
      if (view.locked) el('owner-error').textContent = bridge.error
    } finally {
      pollBusy = false
    }
  }

  async function sendItem(item) {
    if (view.locked || sending.has(item.id)) return
    if (!activeTabId || !activeTabUrl.startsWith('https://dash.cloudflare.com/')) {
      setMessage('action-message', 'Open the Cloudflare dashboard tab and keep it active. The message stays queued.', 'err')
      return
    }
    sending.add(item.id)
    renderOutbox()
    setMessage('action-message', 'Sending to the Cloudflare Ask AI panel…', '')
    try {
      await ensureContentScript(activeTabId)
      let result
      try {
        result = await chrome.tabs.sendMessage(activeTabId, { type: 'AIOS_COMPANION_SEND', id: item.id, text: item.text })
      } catch (error) {
        await ensureContentScript(activeTabId)
        result = await chrome.tabs.sendMessage(activeTabId, { type: 'AIOS_COMPANION_SEND', id: item.id, text: item.text })
      }
      if (result && result.ok) {
        try {
          await api('/api/delivered', { method: 'POST', body: { id: item.id, ok: true, via: result.via || '', control: result.control || '' } })
        } catch (error) { /* the next poll will show bridge state */ }
        setMessage('action-message', result.via === 'button'
          ? 'Sent via the Ask AI send control. Check the Cloudflare chat.'
          : 'Submitted with Enter. Check the Cloudflare chat to confirm it sent.', 'ok')
      } else {
        const error = result && result.error ? result.error : 'The page did not accept the message.'
        try { await api('/api/delivered', { method: 'POST', body: { id: item.id, ok: false, error } }) } catch (problem) { /* ignore */ }
        setMessage('action-message', error, 'err')
      }
    } catch (error) {
      const message = error && error.message ? error.message : String(error)
      try { await api('/api/delivered', { method: 'POST', body: { id: item.id, ok: false, error: message } }) } catch (problem) { /* ignore */ }
      setMessage('action-message', 'Could not send: ' + message, 'err')
    } finally {
      sending.delete(item.id)
      lastOutboxKey = ''
      await poll()
    }
  }

  async function autoSendPending() {
    if (autoBusy || view.locked || !autoSend) return
    autoBusy = true
    try {
      const pending = outbox.filter((item) => item.status === 'pending' && !sending.has(item.id))
      for (const item of pending) {
        if (view.locked || !autoSend) break
        await sendItem(item)
        await sleep(800)
      }
    } finally {
      autoBusy = false
    }
  }

  async function resendItem(item) {
    try {
      await api('/api/send', { method: 'POST', body: { text: item.text } })
      setMessage('action-message', 'Re-queued the message. Send it when ready.', 'ok')
      await poll()
    } catch (error) {
      setMessage('action-message', 'Could not re-queue: ' + (error && error.message ? error.message : String(error)), 'err')
    }
  }

  async function startOtp() {
    const button = el('otp-start')
    button.disabled = true
    setMessage('lock-message', 'Sending owner OTP…', '')
    try {
      const payload = await api('/api/unlock/start', { method: 'POST', body: {} })
      setMessage('lock-message', payload.alreadyUnlocked
        ? 'Owner OTP already verified. Unlocking…'
        : 'Code sent by SMS to ' + (payload.phoneFormatted || 'the owner phone') + '. Enter it above.', 'ok')
      if (payload.alreadyUnlocked) await poll()
      else el('otp-code').focus()
    } catch (error) {
      setMessage('lock-message', error && error.message ? error.message : String(error), 'err')
    } finally {
      button.disabled = false
    }
  }

  async function verifyOtp() {
    const input = el('otp-code')
    const code = String(input.value || '').trim()
    if (!/^\d{6}$/.test(code)) { setMessage('lock-message', 'Enter the 6-digit owner OTP.', 'err'); return }
    const button = el('otp-verify')
    button.disabled = true
    try {
      await api('/api/unlock/verify', { method: 'POST', body: { code } })
      input.value = ''
      setMessage('lock-message', 'Owner verified. Sidecar unlocked.', 'ok')
      await poll()
      if (lastObservation) void postObservation(lastObservation)
    } catch (error) {
      setMessage('lock-message', error && error.message ? error.message : String(error), 'err')
    } finally {
      button.disabled = false
    }
  }

  async function lockNow() {
    try { await api('/api/lock', { method: 'POST', body: {} }) } catch (error) { /* polling shows state */ }
    await poll()
  }

  el('otp-start').addEventListener('click', () => { void startOtp() })
  el('otp-verify').addEventListener('click', () => { void verifyOtp() })
  el('otp-code').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); void verifyOtp() } })
  el('lock-now').addEventListener('click', () => { void lockNow() })
  el('autosend').addEventListener('change', (event) => {
    autoSend = event.target.checked === true
    lastOutboxKey = ''
    renderOutbox()
    if (!autoSend) setMessage('action-message', 'Auto-send is off. Use the Send button on each message.', '')
    else setMessage('action-message', 'Auto-send is on for this panel session. Pending messages will be sent automatically.', '')
    if (autoSend) void poll()
  })

  chrome.runtime.onMessage.addListener((message) => {
    if (message && message.type === 'AIOS_COMPANION_OBSERVE' && message.snapshot) {
      lastObservation = Object.assign({ at: Date.now() }, message.snapshot)
      if (!view.locked) void postObservation(lastObservation)
      renderTab()
      renderPanel()
    }
  })

  chrome.tabs.onActivated.addListener(() => { void attach() })
  chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
    if (changeInfo && changeInfo.status === 'complete') void attach()
  })
  window.addEventListener('pagehide', () => {
    if (!bridgeToken) return
    try {
      void fetch(bridgeUrl + '/api/lock', {
        method: 'POST', keepalive: true, credentials: 'omit',
        headers: bridgeHeaders({ 'content-type': 'application/json' }), body: '{}',
      }).catch(() => {})
    } catch (error) { /* best effort */ }
  })

  if (!bridgeToken) {
    bridge.error = 'Bridge token missing. Start sidecar/bridge.mjs, reload the extension in chrome://extensions, then reopen this side panel.'
    render()
    return
  }
  void attach()
  void poll()
  setInterval(() => { void poll() }, 1000)
  setInterval(() => { void attach() }, 5000)
})()
