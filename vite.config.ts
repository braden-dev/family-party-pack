import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { prompts } from './src/shared/games/sketch.ts'
import { gifts } from './src/shared/games/stocking.ts'
import { dilemmas } from './src/shared/games/sleigh.ts'
import { games, cheers } from './src/shared/catalog.ts'
import { themes } from './src/shared/themes.ts'
import { propKey, extraProps } from './src/shared/props.ts'

// Copy just the illustrations used as card props into the asset pack.
// No runtime CDN or platform-dependent glyphs on the shared stage.
function props(): Plugin {
  let isBuild = false
  const sources = new Map<string, string>()
  return {
    name: 'paper-cut-props',
    configResolved(config) {
      isBuild = config.command === 'build'
    },
    async buildStart() {
      const { icons, chars } = await import('@iconify-json/noto')
      const all = [
        ...dilemmas.flatMap((d) => d.choices.map((c) => c.icon)),
        ...Object.values(games).flatMap((g) => g.icons),
        ...prompts.flatMap((p) => p.icons ?? []),
        ...Object.values(gifts).map((g) => g.icon),
        ...Object.values(themes).flatMap((t) => [
          t.icon,
          t.teams.red.icon,
          t.teams.green.icon,
          ...Object.values(t.trapIcons),
        ]),
        ...cheers,
        ...extraProps,
      ]
      for (const icon of new Set(all)) {
        const key = propKey(icon)
        const entry = icons.icons[chars[key]]
        if (!entry) throw Error(`Missing illustration: ${icon} ${key}`)
        const fileName = `props/${key}.svg`
        const source = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${icons.width} ${icons.height}">${entry.body}</svg>`
        sources.set('/' + fileName, source)
        if (isBuild) this.emitFile({ type: 'asset', fileName, source })
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const source = sources.get(req.url ?? '')
        if (!source) return next()
        res.setHeader('Content-Type', 'image/svg+xml')
        res.end(source)
      })
    },
  }
}
// A type-only reference to a deck is erased. Fail a client build if anyone
// accidentally turns it into a runtime import, even through a shared helper.
const privateDecks: Plugin = {
  name: 'keep-game-decks-private',
  apply: 'build',
  load(id) {
    if (id.replaceAll('\\', '/').includes('/src/worker/decks/'))
      this.error('Only the room Worker can read private decks: ' + id)
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), props(), privateDecks],
  server: { proxy: { '/api': { target: 'http://localhost:8787', ws: true } } },
  build: {
    target: 'es2022',
    reportCompressedSize: false,
    // Both Three.js chunks stay behind the kart setup screen's dynamic import.
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: 'three-core', test: /three\/build\/three\.core\.js/ }] },
      },
    },
  },
})
