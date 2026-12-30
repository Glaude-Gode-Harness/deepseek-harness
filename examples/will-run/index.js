/**
 * Will Run — Host half.
 *
 * Serves the self-contained Item Shop document from the plugin's own `shop/`
 * folder at `/aios-will-run/shop`. The shop is same-origin with AI OS Desktop
 * so its browser-local wallet/locker state (`will-run-shop-v1`) is available to
 * the plugin when the player returns to Play and the equipped garage upgrades
 * are applied to the AI OS game. No network, credentials, or user data leave
 * the machine; the route only returns this plugin's bundled HTML file.
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SHOP_ROUTE = '/aios-will-run/shop'
const SHOP_FILE = join(dirname(fileURLToPath(import.meta.url)), 'shop', 'index.html')
let cachedHtml = null

function readShopHtml() {
  if (cachedHtml === null) cachedHtml = readFileSync(SHOP_FILE)
  return cachedHtml
}

export function apply(ctx) {
  if (typeof ctx.inject !== 'function') return
  ctx.inject(['webServer'], () => {
    ctx.effect(() => {
      let webServer = null
      try { webServer = ctx.get('webServer') } catch (error) { webServer = null }
      if (!webServer || typeof webServer.register !== 'function') return () => {}
      let dispose = null
      try {
        dispose = webServer.register({
          kind: 'exact',
          path: SHOP_ROUTE,
          resource: async (request) => {
            const method = request && typeof request.method === 'string' ? request.method.toUpperCase() : 'GET'
            if (method !== 'GET' && method !== 'HEAD') {
              return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD', 'content-type': 'text/plain; charset=utf-8' } })
            }
            try {
              return new Response(readShopHtml(), {
                status: 200,
                headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
              })
            } catch (error) {
              return new Response('Item Shop is unavailable in this build.', { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } })
            }
          },
        })
      } catch (error) {
        return () => {}
      }
      return () => {
        try { if (typeof dispose === 'function') dispose() } catch (error) { /* already disposed */ }
      }
    }, 'will-run.shop-route')
  })
}
