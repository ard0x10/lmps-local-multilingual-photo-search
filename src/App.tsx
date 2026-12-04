import { useCallback, useEffect, useRef, useState } from 'react'
import { Engine, type LoadProgress } from './lib/engine'
import type { FolderContents } from './lib/folder'
import { PhotoIndex } from './lib/index'
import { MODELS, pickStartModel, removeFromCache, isCached, type ModelId } from './lib/models'
import { clearThumbnails } from './lib/thumbs'
import LoadScreen from './screens/LoadScreen'
import PickScreen from './screens/PickScreen'
import SearchScreen from './screens/SearchScreen'

type Phase = 'loading' | 'loadFailed' | 'pick' | 'search'

export interface ScanState {
  index: PhotoIndex
  scanId: number
  startedAt: number
  firstVectorAt: number | null
  done: boolean
  /** Bumped on every batch of vectors so the screen re-ranks. */
  version: number
}

export default function App() {
  const [phase, setPhase] = useState<Phase>('loading')
  const [model, setModel] = useState<ModelId | null>(null)
  const [fromCache, setFromCache] = useState(false)
  const [progress, setProgress] = useState<LoadProgress>({ loaded: 0, total: 0 })
  const [error, setError] = useState<string | null>(null)
  const [folder, setFolder] = useState<FolderContents | null>(null)
  const [scan, setScan] = useState<ScanState | null>(null)
  const engine = useRef<Engine | null>(null)
  const [readyEngine, setReadyEngine] = useState<Engine | null>(null)
  const scanCounter = useRef(0)
  const folderRef = useRef<FolderContents | null>(null)

  const startScan = useCallback((contents: FolderContents) => {
    const e = engine.current!
    e.stop()
    clearThumbnails()
    const scanId = ++scanCounter.current
    const index = new PhotoIndex(contents.photos.length, MODELS[e.model].dim)
    folderRef.current = contents
    setFolder(contents)
    setScan({ index, scanId, startedAt: performance.now(), firstVectorAt: null, done: contents.photos.length === 0, version: 0 })
    e.onVectors = (m) => {
      if (m.scanId !== scanId) return
      index.add(m.indices, m.data)
      index.markFailed(m.failed.length)
      setScan((s) => (s && s.scanId === scanId ? { ...s, firstVectorAt: s.firstVectorAt ?? performance.now(), version: s.version + 1 } : s))
    }
    e.onScanDone = (id) => {
      if (id !== scanId) return
      setScan((s) => (s && s.scanId === scanId ? { ...s, done: true, version: s.version + 1 } : s))
    }
    if (contents.photos.length > 0) e.scan(scanId, contents.photos.map((p) => p.file))
    setPhase('search')
  }, [])

  const loadModel = useCallback(
    async (id: ModelId) => {
      engine.current?.dispose()
      const e = new Engine(id)
      engine.current = e
      setModel(id)
      setError(null)
      setFromCache(await isCached(MODELS[id]))
      setProgress({ loaded: 0, total: 0 })
      setPhase('loading')
      e.onError = (message) => setError(message)
      try {
        await e.load((p) => {
          if (engine.current === e) setProgress(p)
        })
      } catch (err) {
        if (engine.current !== e) return
        setError(err instanceof Error ? err.message : String(err))
        setPhase('loadFailed')
        return
      }
      if (engine.current !== e) return
      setReadyEngine(e)
      if (folderRef.current) startScan(folderRef.current)
      else setPhase('pick')
    },
    [startScan],
  )

  /** The model that is not chosen is removed, so the cache alone remembers the choice. */
  const switchModel = useCallback(
    async (id: ModelId) => {
      const previous = engine.current?.model
      engine.current?.dispose()
      engine.current = null
      if (previous && previous !== id) await removeFromCache(MODELS[previous])
      await loadModel(id)
    },
    [loadModel],
  )

  useEffect(() => {
    let cancelled = false
    void pickStartModel().then((id) => {
      if (!cancelled) void loadModel(id)
    })
    return () => {
      cancelled = true
    }
  }, [loadModel])

  if (phase === 'loading' || phase === 'loadFailed' || !model) {
    return (
      <LoadScreen
        model={model}
        progress={progress}
        fromCache={fromCache}
        failed={phase === 'loadFailed'}
        onRetry={() => model && void loadModel(model)}
        onUseSmall={() => void switchModel('small')}
      />
    )
  }
  if (phase === 'pick' || !folder || !scan || !readyEngine) {
    return <PickScreen onPicked={startScan} />
  }
  return (
    <SearchScreen
      engine={readyEngine}
      model={model}
      folder={folder}
      scan={scan}
      error={error}
      onFolder={startScan}
      onModel={(id) => void switchModel(id)}
    />
  )
}
