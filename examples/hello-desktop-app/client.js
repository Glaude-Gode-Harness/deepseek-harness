/**
 * Example: a normal DSH Client plugin with a native main panel and one desktop tile.
 *
 * The desktop tile is a projection of this plugin's own panel. No iframe, HTTP
 * server, or desktop fork is needed.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-hello-desktop-app',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const PANEL_KEY = 'hello-desktop-demo'

    function HelloPanel() {
      return h('div', {
        style: {
          height: '100%',
          boxSizing: 'border-box',
          padding: '32px',
          background: 'var(--dsw-alias-bg-base)',
          color: 'var(--dsw-alias-label-primary)',
          fontFamily: 'ui-sans-serif, system-ui, sans-serif',
        },
      },
        h('h1', { style: { margin: '0 0 10px', fontSize: '24px' } }, 'Hello from your plugin'),
        h('p', { style: { margin: 0, maxWidth: '56ch', lineHeight: 1.55, color: 'var(--dsw-alias-label-secondary)' } },
          'This is a real DSH main panel. Its desktop tile was registered with one ctx.aiosDesktopApps.register call.',
        ),
      )
    }

    return {
      inject: ['slots', 'aiosDesktopApps'],
      apply(ctx) {
        ctx.slots.inject('main', function* () {
          yield ctx.slots.register({ name: 'main', key: PANEL_KEY }, HelloPanel)
        })

        ctx.effect(() => ctx.aiosDesktopApps.register({
          id: 'hello-demo',
          title: 'Hello desktop app',
          description: 'Example tile registered by the companion plugin.',
          tone: 'success',
          glyph: 'app',
          launch: { kind: 'panel', panelId: PANEL_KEY },
        }), 'hello-desktop-app.tile')
      },
    }
  },
})
