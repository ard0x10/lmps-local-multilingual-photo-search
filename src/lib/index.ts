/**
 * Photo vectors live only in this object, in memory. Nothing is written to IndexedDB or any
 * other storage, so closing the tab clears the scan.
 */
export class PhotoIndex {
  readonly dim: number
  private vectors: Float32Array
  private has: Uint8Array
  scanned = 0
  failed = 0

  constructor(count: number, dim: number) {
    this.dim = dim
    this.vectors = new Float32Array(count * dim)
    this.has = new Uint8Array(count)
  }

  add(indices: number[], data: Float32Array): void {
    indices.forEach((photo, row) => {
      this.vectors.set(data.subarray(row * this.dim, (row + 1) * this.dim), photo * this.dim)
      if (!this.has[photo]) {
        this.has[photo] = 1
        this.scanned++
      }
    })
  }

  markFailed(count: number): void {
    this.failed += count
  }

  /** Photo indices of the scanned photos, best match first. A plain scan is fast enough for tens of thousands. */
  search(query: Float32Array, limit: number): number[] {
    const d = this.dim
    const scores: { photo: number; score: number }[] = []
    for (let p = 0; p < this.has.length; p++) {
      if (!this.has[p]) continue
      let s = 0
      const o = p * d
      for (let k = 0; k < d; k++) s += this.vectors[o + k] * query[k]
      scores.push({ photo: p, score: s })
    }
    scores.sort((a, b) => b.score - a.score)
    return scores.slice(0, limit).map((x) => x.photo)
  }
}
