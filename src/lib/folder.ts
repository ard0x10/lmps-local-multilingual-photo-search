export interface Photo {
  file: File
  /** Path inside the chosen folder, starting with the folder's own name. */
  path: string
}

export interface FolderContents {
  name: string
  photos: Photo[]
  /** HEIC/HEIF files: browsers outside Safari cannot decode them. */
  heic: number
}

const PHOTO = /\.(jpe?g|png|webp|gif|bmp|avif)$/i
const HEIC = /\.(heic|heif)$/i

function sortByPath(photos: Photo[]): Photo[] {
  return photos.sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }))
}

export function canPickDirectory(): boolean {
  return typeof window.showDirectoryPicker === 'function'
}

/**
 * Chrome and Edge: read-only directory picker. The handle lives only in this function's scope
 * and is never stored, so the browser asks again on the next visit.
 */
export async function pickWithDirectoryPicker(): Promise<FolderContents | null> {
  let root: FileSystemDirectoryHandle
  try {
    root = await window.showDirectoryPicker!({ mode: 'read' })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return null
    throw err
  }
  const photos: Photo[] = []
  let heic = 0
  const walk = async (dir: FileSystemDirectoryHandle, prefix: string) => {
    for await (const entry of dir.values()) {
      if (entry.name.startsWith('.')) continue
      const path = `${prefix}/${entry.name}`
      if (entry.kind === 'directory') await walk(entry as FileSystemDirectoryHandle, path)
      else if (PHOTO.test(entry.name)) photos.push({ file: await (entry as FileSystemFileHandle).getFile(), path })
      else if (HEIC.test(entry.name)) heic++
    }
  }
  await walk(root, root.name)
  return { name: root.name, photos: sortByPath(photos), heic }
}

/** Firefox and Safari: a folder input. Same result, the browser just lists the files itself. */
export function fromFileList(list: FileList): FolderContents | null {
  if (list.length === 0) return null
  const photos: Photo[] = []
  let heic = 0
  let name = ''
  for (const file of Array.from(list)) {
    const path = file.webkitRelativePath || file.name
    name ||= path.split('/')[0]
    if (path.split('/').some((part) => part.startsWith('.'))) continue
    if (PHOTO.test(file.name)) photos.push({ file, path })
    else if (HEIC.test(file.name)) heic++
  }
  return { name, photos: sortByPath(photos), heic }
}
