import { useEffect, useMemo, useReducer, useState, type DragEvent } from "react"

import { CropEditorModal } from "@/features/crop/crop-editor-modal"
import { exportAtlasesAsZip } from "@/features/export/export-atlases"
import { processFiles } from "@/features/import/import-utils"
import { ImportToolbar } from "@/features/import/import-toolbar"
import { PhotoColumn } from "@/features/reorder/photo-column"
import {
  clearPersistedProject,
  deleteImageBlob,
  loadPersistedProject,
  saveImageBlobs,
  saveProjectState,
} from "@/persistence/indexeddb"
import { atlasReducer, initialAtlasState } from "@/state/store"
import { ASPECT_BUCKETS, EMPTY_BUCKETS, type AspectBucket } from "@/types/atlas"

function sumCounts(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

export function App() {
  const [state, dispatch] = useReducer(atlasReducer, initialAtlasState)
  const [blobsByKey, setBlobsByKey] = useState<Record<string, Blob>>({})
  const [dragOver, setDragOver] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    const hydrate = async () => {
      try {
        const persisted = await loadPersistedProject()

        if (cancelled) {
          return
        }

        if (!persisted) {
          dispatch({
            type: "hydrate",
            payload: {
              photos: {},
              buckets: { ...EMPTY_BUCKETS },
            },
          })
          return
        }

        dispatch({
          type: "hydrate",
          payload: {
            photos: persisted.photos,
            buckets: persisted.buckets,
          },
        })
        setBlobsByKey(persisted.blobs)
      } catch (cause) {
        console.error(cause)
        setError("Failed to load persisted project.")
        dispatch({
          type: "hydrate",
          payload: {
            photos: {},
            buckets: { ...EMPTY_BUCKETS },
          },
        })
      }
    }

    hydrate()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!state.hydrated) {
      return
    }

    const timeout = window.setTimeout(() => {
      saveProjectState(state).catch((cause) => {
        console.error(cause)
        setError("Failed to persist project metadata.")
      })
    }, 300)

    return () => {
      window.clearTimeout(timeout)
    }
  }, [state])

  const totalPhotoCount = useMemo(() => {
    return sumCounts(
      ASPECT_BUCKETS.map((aspect) => state.buckets[aspect].length)
    )
  }, [state.buckets])

  const canExport = totalPhotoCount > 0 && state.hydrated

  const clearMessages = () => {
    if (notice) {
      setNotice(null)
    }
    if (error) {
      setError(null)
    }
  }

  const handleImportFiles = async (files: File[]) => {
    clearMessages()

    setIsBusy(true)
    try {
      const imported = await processFiles(files)

      if (imported.length === 0) {
        setNotice("No supported images found. Use PNG, JPEG, or WebP.")
        return
      }

      dispatch({
        type: "addPhotos",
        payload: imported.map((entry) => entry.photo),
      })

      setBlobsByKey((previous) => {
        const next = { ...previous }
        for (const entry of imported) {
          next[entry.photo.imageBlobKey] = entry.blob
        }
        return next
      })

      await saveImageBlobs(
        imported.map((entry) => ({
          key: entry.photo.imageBlobKey,
          blob: entry.blob,
        }))
      )

      setNotice(
        `Imported ${imported.length} image${imported.length === 1 ? "" : "s"}.`
      )
    } catch (cause) {
      console.error(cause)
      setError("Import failed. Please check the files and try again.")
    } finally {
      setIsBusy(false)
    }
  }

  const handleRemovePhoto = (photoId: string) => {
    clearMessages()

    const target = state.photos[photoId]
    if (!target) {
      return
    }

    dispatch({
      type: "removePhoto",
      payload: { photoId },
    })

    setBlobsByKey((previous) => {
      const next = { ...previous }
      delete next[target.imageBlobKey]
      return next
    })

    deleteImageBlob(target.imageBlobKey).catch((cause) => {
      console.error(cause)
      setError("Failed to delete image blob from local storage.")
    })

    if (editingPhotoId === photoId) {
      setEditingPhotoId(null)
    }
  }

  const handleClearProject = async () => {
    clearMessages()

    setIsBusy(true)
    try {
      dispatch({ type: "clear" })
      setBlobsByKey({})
      setEditingPhotoId(null)
      await clearPersistedProject()
      setNotice("Project cleared.")
    } catch (cause) {
      console.error(cause)
      setError("Failed to clear project storage.")
    } finally {
      setIsBusy(false)
    }
  }

  const handleExport = async () => {
    clearMessages()

    setIsBusy(true)
    try {
      const result = await exportAtlasesAsZip({
        state,
        blobsByKey,
      })

      if (result.exportedCount === 0) {
        setNotice("No non-empty aspect columns to export.")
        return
      }

      setNotice(
        `Exported ${result.exportedCount} atlas PNG file${
          result.exportedCount === 1 ? "" : "s"
        }.`
      )
    } catch (cause) {
      console.error(cause)
      setError("Export failed.")
    } finally {
      setIsBusy(false)
    }
  }

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    if (!dragOver) {
      setDragOver(true)
    }
  }

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    if (event.currentTarget.contains(event.relatedTarget as Node)) {
      return
    }

    setDragOver(false)
  }

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    setDragOver(false)

    const files = Array.from(event.dataTransfer.files ?? [])
    if (files.length > 0) {
      void handleImportFiles(files)
    }
  }

  const handleReorder = (
    aspect: AspectBucket,
    activeId: string,
    overId: string
  ) => {
    dispatch({
      type: "reorder",
      payload: {
        aspect,
        activeId,
        overId,
      },
    })
  }

  const editingPhoto = editingPhotoId ? state.photos[editingPhotoId] : null

  return (
    <main
      className={`min-h-svh bg-gradient-to-b from-background to-muted/20 p-4 md:p-6 ${
        dragOver ? "ring-4 ring-primary/35 ring-inset" : ""
      }`}
      onDragOver={handleDragOver}
      onDragEnter={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="mx-auto flex w-full max-w-[1700px] flex-col gap-4">
        <ImportToolbar
          onImportFiles={(files) => void handleImportFiles(files)}
          onExport={() => void handleExport()}
          onClearProject={() => void handleClearProject()}
          canExport={canExport}
          isBusy={isBusy || !state.hydrated}
        />

        {dragOver ? (
          <div className="rounded-xl border border-dashed border-primary p-3 text-sm">
            Drop files or a folder here to import.
          </div>
        ) : null}

        {notice ? (
          <div className="rounded-lg border border-emerald-500/50 bg-emerald-500/10 p-2 text-sm text-emerald-700 dark:text-emerald-300">
            {notice}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-2 text-sm text-destructive">
            {error}
          </div>
        ) : null}

        <section className="grid gap-4 lg:grid-cols-3">
          {ASPECT_BUCKETS.map((aspect) => (
            <PhotoColumn
              key={aspect}
              aspect={aspect}
              photoIds={state.buckets[aspect]}
              photosById={state.photos}
              blobsByKey={blobsByKey}
              onEdit={setEditingPhotoId}
              onRemove={handleRemovePhoto}
              onReorder={handleReorder}
            />
          ))}
        </section>
      </div>

      <CropEditorModal
        open={Boolean(editingPhoto)}
        photo={editingPhoto}
        blob={editingPhoto ? blobsByKey[editingPhoto.imageBlobKey] : undefined}
        onCancel={() => setEditingPhotoId(null)}
        onSave={({ photoId, selectedAspect, crop, pixelCrop }) => {
          dispatch({
            type: "updateCrop",
            payload: {
              photoId,
              aspect: selectedAspect,
              crop,
              pixelCrop,
            },
          })

          dispatch({
            type: "saveAspect",
            payload: {
              photoId,
              nextAspect: selectedAspect,
            },
          })

          setEditingPhotoId(null)
        }}
      />
    </main>
  )
}

export default App
