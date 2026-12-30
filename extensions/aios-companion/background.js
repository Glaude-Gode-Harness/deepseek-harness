async function configureSidePanel() {
  try {
    if (chrome.sidePanel && typeof chrome.sidePanel.setPanelBehavior === 'function') {
      await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
    }
  } catch (error) {
    console.debug('AI OS Companion: could not set side panel behavior', error)
  }
}

chrome.runtime.onInstalled.addListener(() => { void configureSidePanel() })
chrome.runtime.onStartup.addListener(() => { void configureSidePanel() })
void configureSidePanel()
