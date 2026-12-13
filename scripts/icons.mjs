import fs from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import { NtExecutable, NtExecutableResource, Resource, Data } from 'resedit'

const svg = fs.readFileSync('assets/ripple.svg', 'utf8')
const small = svg
  .replace('width="9"', 'width="12"')
  .replace('width="5"', 'width="9"')
  .replace('54 87 64 87', '54 79 64 79')
  .replace('#73DCD2', '#23B8AF')
  .replace(
    'M25 84 C38 84 43 75 49 89 S66 108 78 97 S85 81 103 84',
    'M24 88 C44 82 43 87 52 97 S72 106 81 95 S91 85 104 88'
  )
const template = small
  .replace(/<rect[^>]+>/, '')
  .replace('url(#wave)', 'black')
  .replace('#23B8AF', 'black')
function render(width, source = width < 32 ? small : svg) {
  return new Resvg(source, { fitTo: { mode: 'width', value: width } }).render().asPng()
}
for (const n of [16, 32]) {
  const suffix = n === 16 ? '' : '@2x'
  fs.writeFileSync('out/app/assets/tray' + suffix + '.png', render(n, small))
  fs.writeFileSync('out/app/assets/trayTemplate' + suffix + '.png', render(n, template))
}
fs.writeFileSync('out/app/assets/ripple.png', render(512))

// ICO directory followed by PNG payloads.
const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]
const header = Buffer.alloc(6 + sizes.length * 16)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(sizes.length, 4)
let offset = header.length
const images = sizes.map((size, i) => {
  const data = render(size),
    pos = 6 + i * 16
  header[pos] = header[pos + 1] = size % 256
  header.writeUInt16LE(1, pos + 4)
  header.writeUInt16LE(32, pos + 6)
  header.writeUInt32LE(data.length, pos + 8)
  header.writeUInt32LE(offset, pos + 12)
  offset += data.length
  return data
})
const ico = Buffer.concat([header, ...images])
fs.writeFileSync('out/app/assets/ripple.ico', ico)
if (process.platform === 'darwin') {
  const parts = ['icp4', 'icp5', 'icp6', 'ic07', 'ic08', 'ic09', 'ic10'].map((type, i) => {
    const png = render(16 * 2 ** i),
      part = Buffer.alloc(8)
    part.write(type)
    part.writeUInt32BE(png.length + 8, 4)
    return Buffer.concat([part, png])
  })
  const icns = Buffer.concat([Buffer.from('icns0000'), ...parts])
  icns.writeUInt32BE(icns.length, 4)
  fs.writeFileSync('out/app/assets/ripple.icns', icns)
}
if (process.argv[2]) {
  const exe = NtExecutable.from(fs.readFileSync('node_modules/electron/dist/electron.exe'), {
    ignoreCert: true,
  })
  const resources = NtExecutableResource.from(exe)
  const icons = Data.IconFile.from(ico).icons.map((i) => i.data)
  const group = Resource.IconGroupEntry.fromEntries(resources.entries)[0]
  Resource.IconGroupEntry.replaceIconsForResource(resources.entries, group.id, group.lang, icons)
  resources.outputResource(exe)
  fs.writeFileSync(process.argv[2], Buffer.from(exe.generate()))
}
