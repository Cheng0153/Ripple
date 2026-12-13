const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const mac = process.platform === 'darwin'
if (!mac && process.platform !== 'win32') throw Error('Build on Windows or macOS')
const runtime = path.join(__dirname, '..', 'node_modules/electron/dist')
require('electron')
const out = path.resolve('dist/release', mac ? 'Ripple.app' : 'Ripple')
const resources = path.join(out, mac ? 'Contents/Resources' : 'resources')
fs.mkdirSync('dist/release', { recursive: true })
if (mac) execFileSync('ditto', [path.join(runtime, 'Electron.app'), out])
else fs.cpSync(runtime, out, { recursive: true })
execFileSync(process.execPath, [
  'scripts/icons.mjs',
  ...(mac ? [] : [path.join(out, 'electron.exe')]),
])
const dest = path.join(resources, 'app')
fs.cpSync('out/app', dest, { recursive: true })
fs.rmSync(path.join(resources, 'default_app.asar'), { force: true })
if (mac) {
  for (const key of ['LICENSE', 'LICENSES.chromium.html'])
    fs.copyFileSync(path.join(runtime, key), path.join(resources, key))
  fs.copyFileSync('out/app/assets/ripple.icns', path.join(resources, 'Ripple.icns'))
  const plist = path.join(out, 'Contents/Info.plist')
  for (const [key, value] of Object.entries({
    CFBundleIconFile: 'Ripple.icns',
    CFBundleShortVersionString: require('../package.json').version,
    CFBundleVersion: require('../package.json').version,
    CFBundleIdentifier: 'local.ripple.visualizer',
    CFBundleName: 'Ripple',
    CFBundleDisplayName: 'Ripple',
    NSAudioCaptureUsageDescription: 'Ripple uses system audio to animate the spectrum locally.',
  })) {
    const exists =
      require('node:child_process').spawnSync('plutil', ['-extract', key, 'raw', plist]).status ===
      0
    execFileSync('plutil', [exists ? '-replace' : '-insert', key, '-string', value, plist])
  }
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', out])
} else fs.renameSync(path.join(out, 'electron.exe'), path.join(out, 'Ripple.exe'))
console.log(out)
