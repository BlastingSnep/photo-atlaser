import {
  closestCenter,
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"

import { chunkBy } from "@/features/common/atlas-utils"
import { getAspectLabel } from "@/features/import/import-utils"
import { SortablePhotoCard } from "@/features/reorder/sortable-photo-card"
import {
  BATCH_SIZE,
  IMAGES_PER_ATLAS,
  type AspectBucket,
  type PhotoItem,
} from "@/types/atlas"

type PhotoColumnProps = {
  aspect: AspectBucket
  photoIds: string[]
  photosById: Record<string, PhotoItem>
  blobsByKey: Record<string, Blob>
  onEdit: (photoId: string) => void
  onRemove: (photoId: string) => void
  onReorder: (aspect: AspectBucket, activeId: string, overId: string) => void
}

export function PhotoColumn({
  aspect,
  photoIds,
  photosById,
  blobsByKey,
  onEdit,
  onRemove,
  onReorder,
}: PhotoColumnProps) {
  const sensors = useSensors(useSensor(PointerSensor))

  const batches = chunkBy(photoIds, BATCH_SIZE)
  const atlasCount =
    photoIds.length === 0 ? 0 : Math.ceil(photoIds.length / IMAGES_PER_ATLAS)

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event

    if (!over || active.id === over.id) {
      return
    }

    const activeAspect = active.data.current?.aspect as AspectBucket | undefined
    const overAspect = over.data.current?.aspect as AspectBucket | undefined

    if (!activeAspect || !overAspect || activeAspect !== overAspect) {
      return
    }

    onReorder(activeAspect, String(active.id), String(over.id))
  }

  return (
    <section className="flex min-h-[300px] flex-col rounded-xl border bg-card/30 p-3">
      <header className="mb-3 flex items-baseline justify-between border-b pb-2">
        <h2 className="text-sm font-semibold">{getAspectLabel(aspect)}</h2>
        <div className="text-xs text-muted-foreground">
          {photoIds.length} photos · {atlasCount} atlases
        </div>
      </header>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={photoIds}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-3">
            {batches.map((batch, batchIndex) => (
              <section
                key={`${aspect}-batch-${batchIndex}`}
                className="space-y-2"
              >
                <div className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Batch {batchIndex + 1}
                </div>
                <div className="space-y-2">
                  {batch.map((photoId) => {
                    const photo = photosById[photoId]
                    if (!photo) {
                      return null
                    }

                    return (
                      <SortablePhotoCard
                        key={photo.id}
                        photo={photo}
                        aspect={aspect}
                        blob={blobsByKey[photo.imageBlobKey]}
                        onEdit={onEdit}
                        onRemove={onRemove}
                      />
                    )
                  })}
                </div>
              </section>
            ))}

            {photoIds.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                Drop images here or use import.
              </div>
            ) : null}
          </div>
        </SortableContext>
      </DndContext>
    </section>
  )
}
