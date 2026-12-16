import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const DEV_PORT = 5173

// Optional page-comment overlay for the local dev server. It is off unless PAGE_COMMENTS_TOOL in .env.local
// (gitignored) points to its module. Notes are stored in .page-comments/ (gitignored). Production builds never include it.

// Vite reloads the whole page by itself when a change can't be swapped in place, which would lose a note being
// written. Here every full reload goes to the page as a message instead: the overlay reloads at once when nothing
// is being written, otherwise it offers a reload and keeps the note.
const RELOAD_EVENT = 'pc:full-reload'
const BRIDGE = `<script type="module">
import { createHotContext } from '/@vite/client'
const hot = createHotContext('/@pc-bridge')
// the overlay decides when the page takes a change (hostUpdate); without it, reload as usual
const fresh = () => {
  const pc = window.__pc
  if (pc && typeof pc.hostUpdate === 'function') pc.hostUpdate()
  else if (pc && typeof pc.busy === 'function' && pc.busy()) pc.offerReload()
  else location.reload()
}
hot.on('${RELOAD_EVENT}', fresh)
</script>`

function pageCommentsPlugin(tool: string | undefined): Plugin {
  type PC = { handle(req: unknown, res: unknown): boolean; inject(html: string): string }
  let pc: PC | null = null
  return {
    name: 'page-comments',
    apply: 'serve',
    async configureServer(server) {
      if (!tool) return
      if (!existsSync(tool)) {
        server.config.logger.warn('[page-comments] PAGE_COMMENTS_TOOL not found, comment overlay off')
        return
      }
      // the file's time in the address: a restart picks up a changed tool (Node keeps a module once loaded)
      const { pageComments } = await import(`${pathToFileURL(tool).href}?v=${Math.round(statSync(tool).mtimeMs)}`)
      pc = pageComments({ dir: join(server.config.root, '.page-comments'), port: DEV_PORT }) as PC
      server.middlewares.use((req, res, next) => {
        if (!pc || !pc.handle(req, res)) next()
      })

      // full reloads, and code swapped in place, become a message the overlay decides on (see RELOAD_EVENT): a code change is never
      // hot-swapped into the page, so the scroll scenes are never left half old, half new. Style-only updates still apply in place
      const ws = server.ws as unknown as { send: (...a: unknown[]) => void }
      const send = ws.send.bind(ws)
      ws.send = (...args: unknown[]) => {
        const p = args[0] as { type?: string; updates?: { type?: string }[] } | undefined
        if (p && typeof p === 'object' && p.type === 'full-reload') return send({ type: 'custom', event: RELOAD_EVENT, data: {} })
        if (p && typeof p === 'object' && p.type === 'update' && Array.isArray(p.updates) && p.updates.some((u) => u.type === 'js-update')) {
          const css = p.updates.filter((u) => u.type !== 'js-update')
          if (css.length) send({ ...p, updates: css })
          return send({ type: 'custom', event: RELOAD_EVENT, data: {} })
        }
        return send(...args)
      }
    },
    transformIndexHtml(html) {
      return pc ? pc.inject(html).replace('</head>', `${BRIDGE}</head>`) : html
    },
  }
}

export default defineConfig(({ mode }) => ({
  // PAGE_COMMENTS_ is not a VITE_ prefix, so this value stays in the config and never reaches the site's code
  plugins: [react(), tailwindcss(), pageCommentsPlugin(loadEnv(mode, process.cwd(), 'PAGE_COMMENTS_').PAGE_COMMENTS_TOOL)],
  define: {
    __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production'),
  },
  server: {
    host: '127.0.0.1',
    port: DEV_PORT,
    strictPort: true,
    fs: {
      // Vite's defaults plus the comment tool's notes folder
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.page-comments/**'],
    },
    watch: {
      // not the site: type-check output, the notes, the inbox (each of these used to reload the page)
      ignored: ['**/*.tsbuildinfo', '**/.page-comments/**', '**/inbox/**', '**/dist/**'],
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
}))
