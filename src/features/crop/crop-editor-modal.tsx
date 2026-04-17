import { useEffect, useMemo, useState } from "react"
import Cropper, { type Area, type Point } from "react-easy-crop"
import "react-easy-crop/react-easy-crop.css"

import { Button } from "@/components/ui/button"
import { useObjectUrl } from "@/features/common/use-object-url"
import {
  ASPECT_RATIOS,
  type AspectBucket,
  type CropState,
  type PhotoItem,
  type PixelCrop,
} from "@/types/atlas"

type CropEditorModalProps = {
  open: boolean
  photo: PhotoItem | null
  blob?: Blob
  onCancel: () => void
  onSave: (payload: {
    photoId: string
    selectedAspect: AspectBucket
    crop: CropState
    pixelCrop: PixelCrop
  }) => void
}

function aspectLabel(aspect: AspectBucket): string {
  if (aspect === "square") {
    return "Square"
  }

  return aspect
}

export function CropEditorModal({
  open,
  photo,
  blob,
  onCancel,
  onSave,
}: CropEditorModalProps) {
  const [selectedAspect, setSelectedAspect] = useState<AspectBucket>("square")
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [pixelCrop, setPixelCrop] = useState<PixelCrop | null>(null)

  const previewUrl = useObjectUrl(blob)

  useEffect(() => {
    if (!open || !photo) {
      return
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedAspect(photo.aspect)
  }, [open, photo])

  useEffect(() => {
    if (!open || !photo) {
      return
    }

    const existingCrop = photo.cropByAspect[selectedAspect]
    const existingPixelCrop = photo.pixelCropByAspect[selectedAspect]

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCrop({ x: existingCrop.x, y: existingCrop.y })
    setZoom(existingCrop.zoom)
    setPixelCrop(existingPixelCrop)
  }, [open, photo, selectedAspect])

  useEffect(() => {
    if (!open) {
      return
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCancel()
      }
    }

    window.addEventListener("keydown", handleEscape)

    return () => {
      window.removeEventListener("keydown", handleEscape)
    }
  }, [open, onCancel])

  const canSave = useMemo(() => {
    return Boolean(photo && pixelCrop)
  }, [photo, pixelCrop])

  if (!open || !photo) {
    return null
  }

  const handleSave = () => {
    if (!photo || !pixelCrop) {
      return
    }

    onSave({
      photoId: photo.id,
      selectedAspect,
      crop: { x: crop.x, y: crop.y, zoom },
      pixelCrop,
    })
  }

  const handleCropComplete = (_: Area, croppedAreaPixels: Area) => {
    setPixelCrop({
      x: croppedAreaPixels.x,
      y: croppedAreaPixels.y,
      width: croppedAreaPixels.width,
      height: croppedAreaPixels.height,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="flex h-[min(90vh,720px)] w-[min(96vw,1040px)] flex-col rounded-xl border bg-background">
        <header className="flex items-center justify-between border-b p-3">
          <div>
            <h2 className="text-sm font-semibold">Crop image</h2>
            <p className="max-w-[45ch] truncate text-xs text-muted-foreground">
              {photo.fileName}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {(["square", "16x9", "9x16"] as AspectBucket[]).map((aspect) => (
              <Button
                key={aspect}
                size="sm"
                variant={selectedAspect === aspect ? "default" : "outline"}
                onClick={() => setSelectedAspect(aspect)}
              >
                {aspectLabel(aspect)}
              </Button>
            ))}
          </div>
        </header>

        <div className="relative min-h-0 flex-1 bg-black">
          {previewUrl ? (
            <Cropper
              key={`${photo.id}-${selectedAspect}`}
              image={previewUrl}
              crop={crop}
              zoom={zoom}
              aspect={ASPECT_RATIOS[selectedAspect]}
              initialCroppedAreaPixels={photo.pixelCropByAspect[selectedAspect]}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={handleCropComplete}
              zoomSpeed={0.05}
              minZoom={1}
              maxZoom={5}
              restrictPosition={false}
              showGrid
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-white/80">
              Image data not available.
            </div>
          )}
        </div>

        <footer className="grid grid-cols-1 gap-3 border-t p-3 md:grid-cols-[1fr_auto] md:items-center">
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">Zoom</span>
            <input
              type="range"
              min={1}
              max={5}
              step={0.01}
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="w-full"
            />
          </label>

          <div className="flex gap-2 md:justify-end">
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={!canSave}>
              Save crop
            </Button>
          </div>
        </footer>
      </div>
    </div>
  )
}
