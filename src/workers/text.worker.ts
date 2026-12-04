import {
  AutoTokenizer,
  CLIPTextModelWithProjection,
  SiglipTextModel,
  type PreTrainedModel,
  type PreTrainedTokenizer,
  type Tensor,
} from '@huggingface/transformers'
import { MODELS, type ModelSpec } from '../lib/models'
import type { TextRequest, TextResponse } from './protocol'
import { configureRuntime, forwardProgress, normalise } from './runtime'

const post = (m: TextResponse, transfer: Transferable[] = []) => self.postMessage(m, { transfer })

// One query at a time is short work; two threads leave the cores to the photo scan.
configureRuntime(2)

let spec: ModelSpec | null = null
let tokenizer: PreTrainedTokenizer | null = null
let model: PreTrainedModel | null = null

async function load(id: keyof typeof MODELS) {
  spec = MODELS[id]
  const progress_callback = forwardProgress(post)
  tokenizer = await AutoTokenizer.from_pretrained(spec.repo, { revision: spec.revision, progress_callback })
  const Model = spec.family === 'siglip' ? SiglipTextModel : CLIPTextModelWithProjection
  model = await Model.from_pretrained(spec.repo, {
    revision: spec.revision,
    dtype: 'q8',
    device: 'wasm',
    progress_callback,
  })
  post({ type: 'ready', device: 'wasm' })
}

async function embed(text: string): Promise<Float32Array> {
  const s = spec!
  // Lowercasing follows the browser's language, so a Turkish browser turns "I" into "ı".
  const prepared = s.lowercase ? text.toLocaleLowerCase(navigator.language) : text
  const inputs =
    s.textLength === null
      ? tokenizer!([prepared], { padding: true, truncation: true })
      : tokenizer!([prepared], { padding: 'max_length', truncation: true, max_length: s.textLength })
  const output = await model!(inputs)
  const raw = (s.family === 'siglip' ? output.pooler_output : output.text_embeds) as Tensor
  return normalise(raw.data as Float32Array, s.dim)
}

self.onmessage = async (e: MessageEvent<TextRequest>) => {
  const msg = e.data
  try {
    if (msg.type === 'load') await load(msg.model)
    else if (msg.type === 'embed') {
      const data = await embed(msg.text)
      post({ type: 'vector', queryId: msg.queryId, data }, [data.buffer])
    }
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}
