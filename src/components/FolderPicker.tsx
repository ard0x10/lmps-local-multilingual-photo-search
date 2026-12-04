import { useEffect, useRef, type ReactNode } from 'react'
import { canPickDirectory, fromFileList, pickWithDirectoryPicker, type FolderContents } from '../lib/folder'

interface Props {
  className: string
  onPicked: (f: FolderContents) => void
  children: ReactNode
}

/** Chrome and Edge get the directory picker; other browsers get a folder input. Neither keeps access. */
export default function FolderPicker({ className, onPicked, children }: Props) {
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    input.current?.setAttribute('webkitdirectory', '')
  }, [])

  const open = async () => {
    if (canPickDirectory()) {
      const f = await pickWithDirectoryPicker()
      if (f) onPicked(f)
    } else {
      input.current?.click()
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={() => void open()}>
        {children}
      </button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          const f = e.target.files ? fromFileList(e.target.files) : null
          e.target.value = ''
          if (f) onPicked(f)
        }}
      />
    </>
  )
}
