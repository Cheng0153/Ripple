export interface Appearance {
  color: string
  axis: 'mel' | 'log'
  width: number
  gain: number
  gap: number
  points: number
  stroke: number
  opacity: number
  smoothing: number
  roundness: number
}
export interface Named<T> {
  name: string
  value: T
}
export type Preset = Named<Appearance>
export type Selection = { name?: string; value: Appearance }
export type Change = ['mode', 'live' | 'off'] | ['top', boolean]
export type Mode = 'live' | 'demo' | 'off'
export type ResponseStyle = keyof typeof import('./core/spectrum/processor').styles
export interface Collection extends Appearance {
  presets: Preset[]
  palette: Named<string>[]
  activePreset?: string | null
}
export interface Config extends Collection {
  schemaVersion: number
  defaultsVersion: number
  top: boolean
  mode: Mode
  response: ResponseStyle
}
export interface EditorSnapshot extends Collection {
  workHeight: number
}
export interface SaveRequest extends Appearance {
  selectedName: string
  removePresets: string[]
  removeColors: string[]
  presetName?: string
  colorName?: string
}
export interface RenderConfig extends Appearance {
  mode: Mode
  response: ResponseStyle
  reconnect: boolean
  probe?: boolean
}
export interface Bridge {
  appearance(action: 'read'): Promise<EditorSnapshot>
  appearance(action: 'preview', data: Appearance): Promise<boolean>
  appearance(action: 'save', data: SaveRequest): Promise<boolean>
  notice(listener: (message: string) => void): void
  listen(listener: (config: RenderConfig) => void): void
  status(message: string): void
}
declare global {
  const ripple: Bridge
}
export interface Diagnostics {
  start(context: AudioContext): void
  demo(time: number): Uint8Array
  check(context: AudioContext, bins: Uint8Array): void
}
