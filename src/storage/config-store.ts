import type { Config } from '../types'
import * as fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import { decode } from '../core/config/migrations'
function atomicWrite(file: string, text: string) {
  const tmp = file + '.' + randomUUID() + '.tmp'
  try {
    fs.writeFileSync(tmp, text, { flag: 'wx', mode: 0o600 })
    fs.renameSync(tmp, file)
  } finally {
    fs.rmSync(tmp, { force: true })
  }
}
function createStore(file: string, workWidth: number) {
  let source: string | undefined
  let valid = false
  let readError = false
  try {
    source = fs.readFileSync(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      readError = true
      console.error('Ripple configuration read failed', error)
    }
  }
  function parse(text: string) {
    const raw = JSON.parse(text)
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Invalid configuration')
    return decode(raw, workWidth)
  }
  let config = decode({}, workWidth)
  if (source !== undefined) {
    try {
      config = parse(source)
      valid = true
    } catch {
      try {
        config = parse(fs.readFileSync(file + '.bak', 'utf8'))
      } catch {
        console.warn('Using default settings after configuration read error')
      }
    }
  }
  // A failed write must leave both the active configuration and the last good copy intact.
  function commit(patch: Partial<Config>) {
    if (readError) return false
    const next = { ...config, ...patch }
    const text = JSON.stringify({ ...next, mode: undefined }, null, 2)
    try {
      if (source !== undefined) atomicWrite(file + (valid ? '.bak' : '.invalid'), source)
      atomicWrite(file, text)
    } catch (error) {
      console.error('Ripple configuration save failed', error)
      return false
    }
    source = text
    valid = true
    Object.assign(config, next)
    return true
  }
  return { config, commit }
}
export { createStore }
export type ConfigStore = ReturnType<typeof createStore>
