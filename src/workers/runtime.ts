import { env } from '@huggingface/transformers'
import ortMjs from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url'
import ortWasm from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'
import type { ProgressMessage } from './protocol'

/**
 * The library points the ONNX runtime at a public CDN when it is imported. The runtime is
 * served from this site instead, so the only other host the app talks to is the model host.
 * Caching the runtime as a blob would need `blob:` in the script policy; the normal HTTP cache
 * is enough.
 */
export function configureRuntime(threads: number | null): void {
  env.allowLocalModels = false
  env.useBrowserCache = true
  env.useWasmCache = false
  const wasm = env.backends.onnx.wasm
  if (!wasm) throw new Error('WebAssembly backend is not available')
  wasm.wasmPaths = {
    mjs: new URL(ortMjs, self.location.href).href,
    wasm: new URL(ortWasm, self.location.href).href,
  }
  if (threads !== null) wasm.numThreads = threads
}

interface LibraryProgress {
  status: string
  file?: string
  loaded?: number
  total?: number
}

const PROGRESS_EVERY_MS = 100

/**
 * The library reports every network chunk. The progress bar needs far fewer updates, so a file
 * reports at most every 100 ms, plus once when it completes.
 */
export function forwardProgress(post: (m: ProgressMessage) => void) {
  const last = new Map<string, number>()
  return (p: LibraryProgress) => {
    if (p.status !== 'progress' || !p.file || typeof p.loaded !== 'number') return
    const now = performance.now()
    const complete = typeof p.total === 'number' && p.loaded >= p.total
    if (!complete && now - (last.get(p.file) ?? -Infinity) < PROGRESS_EVERY_MS) return
    last.set(p.file, now)
    post({ type: 'progress', file: p.file, loaded: p.loaded })
  }
}

export function normalise(rows: Float32Array, dim: number): Float32Array {
  const out = new Float32Array(rows.length)
  for (let r = 0; r < rows.length / dim; r++) {
    let n = 0
    for (let k = 0; k < dim; k++) n += rows[r * dim + k] ** 2
    n = Math.sqrt(n) || 1
    for (let k = 0; k < dim; k++) out[r * dim + k] = rows[r * dim + k] / n
  }
  return out
}
