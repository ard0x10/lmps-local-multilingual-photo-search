import { useEffect, useRef, useState } from 'react'
import type { Photo } from '../lib/folder'
import { thumbnail } from '../lib/thumbs'

function Tile({ photo, onOpen }: { photo: Photo; onOpen: () => void }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    thumbnail(photo.file).then(
      (u) => live && setUrl(u),
      () => {},
    )
    return () => {
      live = false
    }
  }, [photo.file])
  const name = photo.path.split('/').pop()
  return (
    <button type="button" className="tile" onClick={onOpen} title={photo.path}>
      {url ? <img src={url} alt={name} /> : <span className="tile-blank" aria-label={name} />}
    </button>
  )
}

interface Props {
  photos: Photo[]
  results: number[]
  onOpen: (at: number) => void
  onMore: () => void
}

export default function ResultGrid({ photos, results, onOpen, onMore }: Props) {
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) onMore()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [onMore])

  return (
    <>
      <div className="grid">
        {results.map((p, at) => (
          <Tile key={p} photo={photos[p]} onOpen={() => onOpen(at)} />
        ))}
      </div>
      <div ref={sentinel} className="sentinel" />
    </>
  )
}
