import { CSS } from "@dnd-kit/utilities"
import { useSortable } from "@dnd-kit/sortable"
import { GripVertical, Pencil, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useObjectUrl } from "@/features/common/use-object-url"
import type { AspectBucket, PhotoItem } from "@/types/atlas"

type SortablePhotoCardProps = {
  photo: PhotoItem
  blob?: Blob
  aspect: AspectBucket
  onEdit: (photoId: string) => void
  onRemove: (photoId: string) => void
}

export function SortablePhotoCard({
  photo,
  blob,
  aspect,
  onEdit,
  onRemove,
}: SortablePhotoCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: photo.id,
    data: {
      aspect,
    },
  })

  const previewUrl = useObjectUrl(blob)
  const previewCrop = photo.pixelCropByAspect[aspect]

  const cropX = Math.max(0, Math.min(previewCrop.x, photo.originalWidth - 1))
  const cropY = Math.max(0, Math.min(previewCrop.y, photo.originalHeight - 1))
  const cropWidth = Math.max(1, Math.min(previewCrop.width, photo.originalWidth - cropX))
  const cropHeight = Math.max(
    1,
    Math.min(previewCrop.height, photo.originalHeight - cropY)
  )

  const previewMaxHeight = 176
  const previewMaxWidth = (cropWidth / cropHeight) * previewMaxHeight

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={`rounded-lg border bg-card p-3 shadow-sm ${
        isDragging ? "opacity-60" : "opacity-100"
      }`}
    >
      <div className="mb-3 min-w-0">
        <div className="mb-2 flex items-start gap-3">
          <button
            className="mt-1 cursor-grab text-muted-foreground active:cursor-grabbing"
            aria-label={`Drag ${photo.fileName}`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-4" />
          </button>

          <div className="min-w-0 flex-1">
            <div
              className="relative w-full overflow-hidden rounded-md"
              style={{
                aspectRatio: `${cropWidth} / ${cropHeight}`,
                maxWidth: `${previewMaxWidth}px`,
              }}
            >
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={photo.fileName}
                  className="absolute max-w-none select-none"
                  style={{
                    width: `${(photo.originalWidth / cropWidth) * 100}%`,
                    height: `${(photo.originalHeight / cropHeight) * 100}%`,
                    left: `${-(cropX / cropWidth) * 100}%`,
                    top: `${-(cropY / cropHeight) * 100}%`,
                  }}
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full min-h-24 w-full items-center justify-center text-xs text-muted-foreground">
                  Missing image data
                </div>
              )}
            </div>
          </div>
        </div>

        <h3 className="truncate text-sm font-medium" title={photo.fileName}>
          {photo.fileName}
        </h3>
        <p className="text-xs text-muted-foreground">
          {photo.originalWidth} x {photo.originalHeight}
        </p>
      </div>

      <div className="flex gap-2">
        <Button
          size="sm"
          variant="secondary"
          className="flex-1"
          onClick={() => onEdit(photo.id)}
        >
          <Pencil className="size-3.5" />
          Edit
        </Button>
        <Button
          size="sm"
          variant="destructive"
          className="flex-1"
          onClick={() => onRemove(photo.id)}
        >
          <Trash2 className="size-3.5" />
          Remove
        </Button>
      </div>
    </article>
  )
}
