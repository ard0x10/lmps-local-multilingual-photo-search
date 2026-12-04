export type ModelId = 'multilingual' | 'small'

export interface ModelFile {
  path: string
  bytes: number
  /** Which worker downloads the file. */
  part: 'vision' | 'text'
}

export interface ModelSpec {
  id: ModelId
  /** The model's own published name, shown in settings. Not translated. */
  name: string
  repo: string
  /** Files are fetched from this exact commit, so an upstream change cannot alter the app. */
  revision: string
  family: 'siglip' | 'clip'
  imageSize: number
  mean: [number, number, number]
  std: [number, number, number]
  /** SigLIP was trained on lowercase text: an uppercase query loses most of its accuracy. */
  lowercase: boolean
  /** SigLIP expects text padded to a fixed length; CLIP takes the natural length. */
  textLength: number | null
  dim: number
  files: ModelFile[]
}

export const MODELS: Record<ModelId, ModelSpec> = {
  multilingual: {
    id: 'multilingual',
    name: 'SigLIP base multilingual',
    repo: 'pulsejet/siglip-base-patch16-256-multilingual-onnx',
    revision: '443f7a60fb4cd33e220fcf9e6a9a1fdc948e8d82',
    family: 'siglip',
    imageSize: 256,
    mean: [0.5, 0.5, 0.5],
    std: [0.5, 0.5, 0.5],
    lowercase: true,
    textLength: 64,
    dim: 768,
    files: [
      { path: 'config.json', bytes: 386, part: 'vision' },
      { path: 'onnx/vision_model_quantized.onnx', bytes: 99_546_268, part: 'vision' },
      { path: 'tokenizer.json', bytes: 16_354_761, part: 'text' },
      { path: 'tokenizer_config.json', bytes: 711, part: 'text' },
      { path: 'onnx/text_model_quantized.onnx', bytes: 278_899_605, part: 'text' },
    ],
  },
  small: {
    id: 'small',
    name: 'CLIP ViT-B/32',
    repo: 'Xenova/clip-vit-base-patch32',
    revision: '6b7c523703ae26e39be4b03774966f8571c7f523',
    family: 'clip',
    imageSize: 224,
    mean: [0.48145466, 0.4578275, 0.40821073],
    std: [0.26862954, 0.26130258, 0.27577711],
    lowercase: false,
    textLength: null,
    dim: 512,
    files: [
      { path: 'config.json', bytes: 4_524, part: 'vision' },
      { path: 'onnx/vision_model_quantized.onnx', bytes: 89_117_001, part: 'vision' },
      { path: 'tokenizer.json', bytes: 2_224_119, part: 'text' },
      { path: 'tokenizer_config.json', bytes: 775, part: 'text' },
      { path: 'onnx/text_model_quantized.onnx', bytes: 64_504_507, part: 'text' },
    ],
  },
}

export const DEFAULT_MODEL: ModelId = 'multilingual'

export function totalBytes(model: ModelSpec): number {
  return model.files.reduce((sum, f) => sum + f.bytes, 0)
}

export function fileUrl(model: ModelSpec, path: string): string {
  return `https://huggingface.co/${model.repo}/resolve/${model.revision}/${path}`
}

const CACHE_NAME = 'transformers-cache'

/** True when every file of the model is already in the browser cache. */
export async function isCached(model: ModelSpec): Promise<boolean> {
  if (typeof caches === 'undefined') return false
  const cache = await caches.open(CACHE_NAME)
  for (const f of model.files) {
    if (!(await cache.match(fileUrl(model, f.path)))) return false
  }
  return true
}

/** Removes every cached file that belongs to the model's repository, whatever its revision. */
export async function removeFromCache(model: ModelSpec): Promise<void> {
  if (typeof caches === 'undefined') return
  const cache = await caches.open(CACHE_NAME)
  const prefix = `https://huggingface.co/${model.repo}/`
  for (const request of await cache.keys()) {
    if (request.url.startsWith(prefix)) await cache.delete(request)
  }
}

/**
 * The cache is the only record of which model the person chose: switching models deletes the
 * other one, so on the next visit the model that is still cached is the one they picked.
 */
export async function pickStartModel(): Promise<ModelId> {
  if (await isCached(MODELS[DEFAULT_MODEL])) return DEFAULT_MODEL
  if (await isCached(MODELS.small)) return 'small'
  return DEFAULT_MODEL
}
