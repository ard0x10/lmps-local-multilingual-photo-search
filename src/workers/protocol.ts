import type { ModelId } from '../lib/models'

export interface ProgressMessage {
  type: 'progress'
  file: string
  loaded: number
}

export interface ReadyMessage {
  type: 'ready'
  device: string
}

export interface ErrorMessage {
  type: 'error'
  message: string
}

export type LoadMessage = { type: 'load'; model: ModelId }

// Vision worker
export interface ScanItem {
  index: number
  file: File
}
export type VisionRequest = LoadMessage | { type: 'scan'; scanId: number; items: ScanItem[] } | { type: 'stop' }

export interface VectorsMessage {
  type: 'vectors'
  scanId: number
  indices: number[]
  /** indices.length rows of `dim` floats, already L2-normalised. */
  data: Float32Array
  failed: number[]
}
export type VisionResponse = ProgressMessage | ReadyMessage | ErrorMessage | VectorsMessage | { type: 'scanDone'; scanId: number }

// Text worker
export type TextRequest = LoadMessage | { type: 'embed'; queryId: number; text: string }
export type TextResponse = ProgressMessage | ReadyMessage | ErrorMessage | { type: 'vector'; queryId: number; data: Float32Array }
