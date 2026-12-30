/*
 * AI OS Companion content script.
 * Runs only on https://dash.cloudflare.com/*. It never reads credentials or
 * sends network requests. It reports the visible Ask AI panel to the side
 * panel and inserts a message into the existing Ask AI input when the side
 * panel asks it to.
 */
(() => {
  if (window.__aiosCompanionLoaded) return
  window.__aiosCompanionLoaded = true

  const MAX_PANEL_TEXT = 12000
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

  function isVisible(element) {
    if (!element || !(element instanceof Element)) return false
    const rect = element.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) return false
    if (rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth) return false
    const style = window.getComputedStyle(element)
    return style.display !== 'none' && style.visibility !== 'hidden' && style.visibility !== 'collapse' && style.opacity !== '0'
  }

  function placeholderOf(element) {
    return String(
      element.getAttribute('placeholder') ||
      element.getAttribute('aria-label') ||
      element.getAttribute('data-placeholder') ||
      element.getAttribute('aria-placeholder') ||
      ''
    ).trim()
  }

  function findInput() {
    const selector = 'textarea, input[type="text"], input[type="search"], [contenteditable="true"]'
    const candidates = []
    for (const element of document.querySelectorAll(selector)) {
      if (!isVisible(element)) continue
      if (element.disabled === true || element.getAttribute('aria-disabled') === 'true') continue
      const rect = element.getBoundingClientRect()
      const placeholder = placeholderOf(element)
      let score = 0
      if (/(tag a resource|shortcuts|\bask ai\b|\bask\b|message|prompt|follow[- ]?up)/i.test(placeholder)) score += 120
      if (element.tagName === 'TEXTAREA' || element.isContentEditable) score += 10
      if (rect.width >= 160) score += 10
      if (rect.left > window.innerWidth * 0.55) score += 35
      if (rect.top > window.innerHeight * 0.55) score += 30
      candidates.push({ el: element, rect, placeholder, tag: element.tagName, score })
    }
    candidates.sort((left, right) => right.score - left.score)
    return candidates.length > 0 && candidates[0].score >= 70 ? candidates[0] : null
  }

  function findPanel(found) {
    if (!found) return null
    let element = found.el
    for (let depth = 0; depth < 18 && element.parentElement; depth += 1) {
      element = element.parentElement
      const rect = element.getBoundingClientRect()
      if (rect.width > window.innerWidth * 0.65) break
      if (rect.width >= 260 && rect.height >= 260 && rect.right >= window.innerWidth - 90 && rect.left >= window.innerWidth * 0.3) {
        return { el: element, rect }
      }
    }
    return found.el.parentElement ? { el: found.el.parentElement, rect: found.el.parentElement.getBoundingClientRect() } : null
  }

  function buttonDiagnostics(panel, inputRect) {
    if (!panel) return []
    const rows = []
    for (const button of panel.querySelectorAll('button, [role="button"]')) {
      if (!isVisible(button)) continue
      const rect = button.getBoundingClientRect()
      rows.push({
        label: String(button.getAttribute('aria-label') || ''),
        title: String(button.getAttribute('title') || ''),
        text: String(button.innerText || '').trim().slice(0, 80),
        disabled: button.disabled === true || button.getAttribute('aria-disabled') === 'true',
        left: rect.left, top: rect.top, width: rect.width, height: rect.height,
        nearInput: rect.top >= inputRect.top - 60 && rect.top <= inputRect.bottom + 100 && rect.left >= inputRect.left + inputRect.width * 0.4,
      })
      if (rows.length >= 25) break
    }
    return rows
  }

  function extract() {
    const input = findInput()
    if (!input) {
      return {
        url: location.href, title: document.title, hasInput: false, inputTag: '', inputPh: '',
        panelText: '', panelRect: null, viewport: { w: window.innerWidth, h: window.innerHeight },
        buttons: [], error: 'Cloudflare Ask AI input not found - open the Ask AI chat panel.',
      }
    }
    const panel = findPanel(input)
    let panelText = panel ? String(panel.el.innerText || '') : ''
    panelText = panelText.replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    if (panelText.length > MAX_PANEL_TEXT) panelText = panelText.slice(-MAX_PANEL_TEXT)
    const rect = panel ? panel.rect : input.rect
    return {
      url: location.href, title: document.title, hasInput: true,
      inputTag: input.tag, inputPh: input.placeholder.slice(0, 160),
      panelText,
      panelRect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height },
      viewport: { w: window.innerWidth, h: window.innerHeight },
      buttons: buttonDiagnostics(panel ? panel.el : null, input.rect),
      error: '',
    }
  }

  let lastKey = ''
  let lastPostAt = 0
  function observe(force) {
    const snapshot = extract()
    const buttonKey = snapshot.buttons.map((button) => button.label + '|' + button.title + '|' + button.text + '|' + button.disabled).join(',')
    const key = JSON.stringify([snapshot.hasInput, snapshot.inputPh, snapshot.url, snapshot.title, snapshot.panelText.length, snapshot.panelText.slice(-400), buttonKey])
    const now = Date.now()
    if (!force && key === lastKey && now - lastPostAt < 2500) return
    lastKey = key
    lastPostAt = now
    try {
      chrome.runtime.sendMessage({ type: 'AIOS_COMPANION_OBSERVE', snapshot }, () => { void chrome.runtime.lastError })
    } catch (error) { /* the extension was reloaded; this content script is stale */ }
  }

  function findSendButton(panel, inputRect) {
    if (!panel) return null
    const buttons = Array.from(panel.querySelectorAll('button, [role="button"]')).filter((button) => isVisible(button) &&
      button.disabled !== true && button.getAttribute('aria-disabled') !== 'true')
    const labeled = buttons.find((button) => {
      const label = [button.getAttribute('aria-label'), button.getAttribute('title'), button.innerText].filter(Boolean).join(' ').trim()
      return /^(send|send message|submit|submit message|ask|send prompt)$/i.test(label) || /(send message|submit message|send prompt)/i.test(label)
    })
    if (labeled) return labeled
    // A near-input button is only used when it explicitly looks like the send
    // control; otherwise Enter is safer than clicking an unknown icon button.
    const near = buttons.filter((button) => {
      const rect = button.getBoundingClientRect()
      return rect.top >= inputRect.top - 60 && rect.top <= inputRect.bottom + 100 && rect.left >= inputRect.left + inputRect.width * 0.55
    })
    if (near.length === 1) {
      const label = [near[0].getAttribute('aria-label'), near[0].getAttribute('title'), near[0].innerText].filter(Boolean).join(' ').trim()
      if (label) return near[0]
    }
    return null
  }

  async function injectAndSend(text) {
    const message = String(text || '').trim()
    if (!message) return { ok: false, error: 'Message text is empty.' }
    const found = findInput()
    if (!found) return { ok: false, error: 'Cloudflare Ask AI input not found. Open the Ask AI chat panel and try again.' }
    const input = found.el
    try { input.scrollIntoView({ block: 'nearest' }) } catch (error) { /* ignore */ }
    input.focus()
    if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
      const prototype = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
      const descriptor = Object.getOwnPropertyDescriptor(prototype, 'value')
      if (!descriptor || typeof descriptor.set !== 'function') return { ok: false, error: 'Could not set the Ask AI input value.' }
      descriptor.set.call(input, message)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
    } else if (input.isContentEditable) {
      const range = document.createRange()
      range.selectNodeContents(input)
      const selection = window.getSelection()
      if (!selection) return { ok: false, error: 'Could not access the Ask AI input selection.' }
      selection.removeAllRanges()
      selection.addRange(range)
      let inserted = false
      try { inserted = document.execCommand('insertText', false, message) } catch (error) { inserted = false }
      if (!inserted) return { ok: false, error: 'Could not insert text into the Ask AI input.' }
    } else {
      return { ok: false, error: 'Unsupported Ask AI input element.' }
    }
    await sleep(300)
    const panel = findPanel(found)
    const button = findSendButton(panel ? panel.el : null, found.rect)
    if (button) {
      const label = [button.getAttribute('aria-label'), button.getAttribute('title'), button.innerText].filter(Boolean).join(' ').trim()
      button.click()
      await sleep(250)
      return { ok: true, via: 'button', control: label.slice(0, 80) }
    }
    const enter = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }
    input.dispatchEvent(new KeyboardEvent('keydown', enter))
    input.dispatchEvent(new KeyboardEvent('keypress', enter))
    input.dispatchEvent(new KeyboardEvent('keyup', enter))
    await sleep(250)
    return { ok: true, via: 'enter' }
  }

  if (document.body) {
    let debounce = null
    const observer = new MutationObserver(() => {
      if (debounce) clearTimeout(debounce)
      debounce = setTimeout(() => observe(false), 700)
    })
    observer.observe(document.body, {
      subtree: true, childList: true, characterData: true, attributes: true,
      attributeFilter: ['placeholder', 'aria-label', 'class', 'style', 'disabled'],
    })
  }
  setInterval(() => observe(true), 3000)
  observe(true)

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message !== 'object') return undefined
    if (message.type === 'AIOS_COMPANION_PING') {
      sendResponse({ ok: true, url: location.href, attached: true })
      return undefined
    }
    if (message.type === 'AIOS_COMPANION_SNAPSHOT') {
      sendResponse(extract())
      return undefined
    }
    if (message.type === 'AIOS_COMPANION_SEND') {
      void injectAndSend(message.text).then((result) => {
        observe(true)
        sendResponse(result)
      }).catch((error) => {
        sendResponse({ ok: false, error: String(error && error.message ? error.message : error) })
      })
      return true
    }
    return undefined
  })
})()
