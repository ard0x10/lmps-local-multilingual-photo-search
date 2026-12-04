import { MODELS, type ModelId } from './models'
import type { TextRequest, TextResponse, VisionRequest, VisionResponse } from '../workers/protocol'

export interface LoadProgress {
  loaded: number
  total: number
}

/**
 * Two workers, one per model half. The library runs one inference at a time per worker, so a
 * search query in its own worker never waits behind the photo scan.
 */
export class Engine {
  readonly model: ModelId
  private vision: Worker
  private text: Worker
  private loaded = new Map<string, number>()
  private queryId = 0
  private pendingQueries = new Map<number, (v: Float32Array) => void>()
  onVectors: ((m: Extract<VisionResponse, { type: 'vectors' }>) => void) | null = null
  onScanDone: ((scanId: number) => void) | null = null
  onError: ((message: string) => void) | null = null

  constructor(model: ModelId) {
    this.model = model
    this.vision = new Worker(new URL('../workers/vision.worker.ts', import.meta.url), { type: 'module' })
    this.text = new Worker(new URL('../workers/text.worker.ts', import.meta.url), { type: 'module' })
  }

  load(onProgress: (p: LoadProgress) => void): Promise<void> {
    const total = MODELS[this.model].files.reduce((s, f) => s + f.bytes, 0)
    const report = (part: 'vision' | 'text', file: string, loaded: number) => {
      this.loaded.set(`${part}:${file}`, loaded)
      let sum = 0
      for (const v of this.loaded.values()) sum += v
      onProgress({ loaded: Math.min(sum, total), total })
    }
    const ready = (worker: Worker, part: 'vision' | 'text') =>
      new Promise<void>((resolve, reject) => {
        worker.onmessage = (e: MessageEvent<VisionResponse | TextResponse>) => {
          const m = e.data
          if (m.type === 'progress') report(part, m.file, m.loaded)
          else if (m.type === 'ready') {
            this.listen()
            resolve()
          } else if (m.type === 'error') reject(new Error(m.message))
        }
        worker.onerror = (e) => reject(new Error(e.message))
      })
    const both = Promise.all([ready(this.vision, 'vision'), ready(this.text, 'text')])
    this.vision.postMessage({ type: 'load', model: this.model } satisfies VisionRequest)
    this.text.postMessage({ type: 'load', model: this.model } satisfies TextRequest)
    return both.then(() => undefined)
  }

  private listening = 0
  private listen() {
    if (++this.listening < 2) return
    this.vision.onmessage = (e: MessageEvent<VisionResponse>) => {
      const m = e.data
      if (m.type === 'vectors') this.onVectors?.(m)
      else if (m.type === 'scanDone') this.onScanDone?.(m.scanId)
      else if (m.type === 'error') this.onError?.(m.message)
    }
    this.text.onmessage = (e: MessageEvent<TextResponse>) => {
      const m = e.data
      if (m.type === 'vector') {
        this.pendingQueries.get(m.queryId)?.(m.data)
        this.pendingQueries.delete(m.queryId)
      } else if (m.type === 'error') this.onError?.(m.message)
    }
  }

  scan(scanId: number, files: File[]): void {
    const items = files.map((file, index) => ({ index, file }))
    this.vision.postMessage({ type: 'scan', scanId, items } satisfies VisionRequest)
  }

  stop(): void {
    this.vision.postMessage({ type: 'stop' } satisfies VisionRequest)
  }

  embedQuery(text: string): Promise<Float32Array> {
    const queryId = ++this.queryId
    return new Promise((resolve) => {
      this.pendingQueries.set(queryId, resolve)
      this.text.postMessage({ type: 'embed', queryId, text } satisfies TextRequest)
    })
  }

  dispose(): void {
    this.vision.terminate()
    this.text.terminate()
  }
}
