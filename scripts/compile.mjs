import { build } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
const diagnostics = process.argv.includes('--diagnostics')
const outdir = diagnostics ? 'out/diagnostics' : 'out/app'
const common = { bundle: true, outdir, target: 'es2022' }
await build({
  ...common,
  platform: 'node',
  external: ['electron'],
  entryPoints: { main: 'src/main/index.ts', preload: 'src/preload/index.ts' },
})
await build({
  ...common,
  platform: 'browser',
  entryPoints: {
    overlay: diagnostics ? 'tests/integration/overlay.js' : 'src/renderer/overlay/index.ts',
    settings: 'src/renderer/settings/index.ts',
  },
})
for (const [folder, file] of [
  ['overlay', 'index.html'],
  ['settings', 'settings.html'],
  ['settings', 'settings.css'],
]) {
  fs.copyFileSync(path.join('src/renderer', folder, file), path.join(outdir, file))
}
fs.cpSync('assets', path.join(outdir, 'assets'), { recursive: true })
const { name, version } = JSON.parse(fs.readFileSync('package.json', 'utf8'))
fs.writeFileSync(
  path.join(outdir, 'package.json'),
  JSON.stringify({ name, version, main: 'main.js' })
)
