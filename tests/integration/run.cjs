const { app } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const root = path.resolve('dist', 'integration')
fs.mkdirSync(root, { recursive: true })
app.setPath('userData', fs.mkdtempSync(path.join(root, 'session-')))
const probe = process.argv.includes('--probe')
const smoke = require('./smoke.cjs')
let started = false
require('../../out/lib/main/application').launch({
  root: path.resolve('out/diagnostics'),
  probe,
  demo: !probe,
  onStatus(msg, runtime) {
    if (probe) {
      console.log(msg)
      if (msg === '检测到测试音') app.exit(0)
    } else if (!started && msg === '演示动画') {
      started = true
      smoke(runtime).catch((error) => {
        console.error(error)
        app.exit(1)
      })
    }
  },
})
setTimeout(() => app.exit(2), 45000)
