import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const mac = process.platform === 'darwin'
const folder = mac ? 'Ripple.app' : 'Ripple'
const base = path.resolve('dist/release')
const app = path.join(base, folder, mac ? 'Contents/Resources/app' : 'resources/app')
const { version } = JSON.parse(fs.readFileSync(path.join(app, 'package.json'), 'utf8'))
const name = 'Ripple-' + version + '-' + (mac ? 'macOS' : 'Windows') + '-' + process.arch + '.zip'
const archive = path.join(base, name)
for (const file of [
  'main.js',
  'overlay.js',
  'preload.js',
  'settings.js',
  'settings.css',
  'index.html',
  'settings.html',
  'assets/tray.png',
]) {
  if (!fs.statSync(path.join(app, file)).size) throw Error('Empty release file ' + file)
}
if (fs.readFileSync(path.join(app, 'overlay.js'), 'utf8').includes('createOscillator'))
  throw Error('Refusing to package diagnostic code')
if (mac) {
  execFileSync('codesign', ['--verify', '--deep', '--strict', folder], { cwd: base })
  execFileSync('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', folder, name], {
    cwd: base,
  })
} else {
  execFileSync('tar.exe', ['-a', '-cf', name, folder], { cwd: base })
}
const listing = execFileSync(mac ? 'tar' : 'tar.exe', ['-tf', archive], { encoding: 'utf8' }).split(
  /\r?\n/
)
if (
  !listing.includes(mac ? 'Ripple.app/Contents/MacOS/Electron' : 'Ripple/Ripple.exe') ||
  listing.some((file) => /\/(?:ripple\.json|tests|node_modules)(?:\/|$)/i.test(file))
)
  throw Error('Unexpected archive contents')
const hash = createHash('sha256')
for await (const chunk of fs.createReadStream(archive)) hash.update(chunk)
fs.writeFileSync(archive + '.sha256', hash.digest('hex') + '  ' + name + '\n')
console.log(archive)
