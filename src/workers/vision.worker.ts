import { CLIPVisionModelWithProjection, SiglipVisionModel, Tensor, type PreTrainedModel } from '@huggingface/transformers'
import { MODELS, type ModelSpec } from '../lib/models'
import type { ScanItem, VisionRequest, VisionResponse } from './protocol'
import { configureRuntime, forwardProgress, normalise } from './runtime'

const post = (m: VisionResponse, transfer: Transferable[] = []) => self.postMessage(m, { transfer })

configureRuntime(null)

let spec: ModelSpec | null = null
let model: PreTrainedModel | null = null
let currentScan = 0
const queue: ScanItem[] = []
let running = false

const BATCH = 4
const POST_EVERY_MS = 300

async function load(id: keyof typeof MODELS) {
  spec = MODELS[id]
  const Model = spec.family === 'siglip' ? SiglipVisionModel : CLIPVisionModelWithProjection
  model = await Model.from_pretrained(spec.repo, {
    revision: spec.revision,
    dtype: 'q8',
    device: 'wasm',
    progress_callback: forwardProgress(post),
  })
  post({ type: 'ready', device: 'wasm' })
}

let canvas: OffscreenCanvas | null = null

/**
 * Photos are squeezed to the model's square input without cropping, which is what SigLIP was
 * trained on; in the lab this matched or beat centre cropping for both models (see progress.md).
 * The browser decodes straight to the small size, which is much faster than a full decode.
 */
async function decode(file: File, size: number): Promise<ImageData> {
  let bitmap = await createImageBitmap(file, {
    resizeWidth: size,
    resizeHeight: size,
    resizeQuality: 'high',
    imageOrientation: 'from-image',
  })
  if (bitmap.width !== size || bitmap.height !== size) {
    // The browser ignored the resize options: shrink in halving steps so detail is averaged
    // rather than skipped.
    let w = bitmap.width
    let h = bitmap.height
    while (w > size * 2 || h > size * 2) {
      w = Math.max(size, Math.round(w / 2))
      h = Math.max(size, Math.round(h / 2))
      const step = new OffscreenCanvas(w, h)
      const sctx = step.getContext('2d')!
      sctx.imageSmoothingQuality = 'high'
      sctx.drawImage(bitmap, 0, 0, w, h)
      bitmap.close()
      bitmap = step.transferToImageBitmap()
    }
  }
  canvas ??= new OffscreenCanvas(size, size)
  if (canvas.width !== size) {
    canvas.width = size
    canvas.height = size
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, size, size)
  bitmap.close()
  return ctx.getImageData(0, 0, size, size)
}

function toPlanes(img: ImageData, out: Float32Array, offset: number, s: ModelSpec) {
  const plane = s.imageSize * s.imageSize
  const px = img.data
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) {
      out[offset + c * plane + i] = (px[i * 4 + c] / 255 - s.mean[c]) / s.std[c]
    }
  }
}

async function embed(items: ScanItem[]): Promise<{ indices: number[]; rows: Float32Array; failed: number[] }> {
  const s = spec!
  const size = s.imageSize
  const plane = 3 * size * size
  const ok: number[] = []
  const failed: number[] = []
  const pixels = new Float32Array(items.length * plane)
  for (const item of items) {
    try {
      const img = await decode(item.file, size)
      toPlanes(img, pixels, ok.length * plane, s)
      ok.push(item.index)
    } catch {
      failed.push(item.index)
    }
  }
  if (ok.length === 0) return { indices: [], rows: new Float32Array(0), failed }
  const input = new Tensor('float32', pixels.subarray(0, ok.length * plane), [ok.length, 3, size, size])
  const output = await model!({ pixel_values: input })
  const raw = (s.family === 'siglip' ? output.pooler_output : output.image_embeds) as Tensor
  return { indices: ok, rows: normalise(raw.data as Float32Array, s.dim), failed }
}

async function run() {
  if (running) return
  running = true
  let scanId = currentScan
  let indices: number[] = []
  let chunks: Float32Array[] = []
  let failed: number[] = []
  let lastPost = performance.now()

  const flush = () => {
    if (indices.length === 0 && failed.length === 0) return
    const data = new Float32Array(indices.length * spec!.dim)
    let o = 0
    for (const c of chunks) {
      data.set(c, o)
      o += c.length
    }
    post({ type: 'vectors', scanId, indices, data, failed }, [data.buffer])
    indices = []
    chunks = []
    failed = []
    lastPost = performance.now()
  }

  while (queue.length > 0) {
    if (scanId !== currentScan) {
      indices = []
      chunks = []
      failed = []
      scanId = currentScan
    }
    const batch = queue.splice(0, BATCH)
    const result = await embed(batch)
    if (scanId !== currentScan) continue
    indices.push(...result.indices)
    chunks.push(result.rows)
    failed.push(...result.failed)
    if (performance.now() - lastPost > POST_EVERY_MS) flush()
    // Let a stop or a new scan arrive between batches.
    await new Promise((r) => setTimeout(r, 0))
  }
  if (scanId === currentScan) {
    flush()
    post({ type: 'scanDone', scanId })
  }
  running = false
}

self.onmessage = async (e: MessageEvent<VisionRequest>) => {
  const msg = e.data
  try {
    if (msg.type === 'load') await load(msg.model)
    else if (msg.type === 'scan') {
      currentScan = msg.scanId
      queue.length = 0
      queue.push(...msg.items)
      void run()
    } else if (msg.type === 'stop') {
      currentScan = -1
      queue.length = 0
    }
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
