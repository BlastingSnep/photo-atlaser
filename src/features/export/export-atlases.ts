import JSZip from "jszip"

import {
  buildAtlasFileName,
  buildAtlasGroups,
  buildCellRects,
  getGridSpec,
} from "@/features/common/atlas-utils"
import {
  ASPECT_BUCKETS,
  DEFAULT_EXPORT_OPTIONS,
  IMAGES_PER_ATLAS,
  type AspectBucket,
  type AtlasState,
  type PhotoItem,
  type PixelCrop,
} from "@/types/atlas"

type ExportInput = {
  state: AtlasState
  blobsByKey: Record<string, Blob>
}

type CanvasSource = CanvasImageSource & {
  close?: () => void
}

function clampPixelCrop(photo: PhotoItem, crop: PixelCrop): PixelCrop {
  const x = Math.max(0, Math.min(crop.x, photo.originalWidth - 1))
  const y = Math.max(0, Math.min(crop.y, photo.originalHeight - 1))

  const width = Math.max(1, Math.min(crop.width, photo.originalWidth - x))
  const height = Math.max(1, Math.min(crop.height, photo.originalHeight - y))

  return {
    x,
    y,
    width,
    height,
  }
}

async function decodeBlob(blob: Blob): Promise<CanvasSource> {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(blob)
  }

  const objectUrl = URL.createObjectURL(blob)

  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error("Failed to decode image during export"))
    }
    image.src = objectUrl
  })
}

async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Failed to create PNG blob"))
        return
      }

      resolve(blob)
    }, "image/png")
  })
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement("a")
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  URL.revokeObjectURL(url)
}

async function renderAtlasPng(
  aspect: AspectBucket,
  photoIds: string[],
  state: AtlasState,
  decoded: Record<string, CanvasSource>
): Promise<Blob> {
  const { atlasSize, flattenColor } = DEFAULT_EXPORT_OPTIONS

  const canvas = document.createElement("canvas")
  canvas.width = atlasSize
  canvas.height = atlasSize

  const context = canvas.getContext("2d", { alpha: false })

  if (!context) {
    throw new Error("Could not get drawing context")
  }

  context.fillStyle = flattenColor
  context.fillRect(0, 0, atlasSize, atlasSize)

  const grid = getGridSpec(aspect)
  const cells = buildCellRects(atlasSize, atlasSize, grid)

  for (let index = 0; index < IMAGES_PER_ATLAS; index += 1) {
    const photoId = photoIds[index]
    if (!photoId) {
      continue
    }

    const photo = state.photos[photoId]
    if (!photo) {
      continue
    }

    const source = decoded[photoId]
    if (!source) {
      continue
    }

    const pixelCrop = clampPixelCrop(photo, photo.pixelCropByAspect[aspect])
    const cell = cells[index]

    context.drawImage(
      source,
      pixelCrop.x,
      pixelCrop.y,
      pixelCrop.width,
      pixelCrop.height,
      cell.x,
      cell.y,
      cell.width,
      cell.height
    )
  }

  return canvasToPngBlob(canvas)
}

export async function exportAtlasesAsZip({
  state,
  blobsByKey,
}: ExportInput): Promise<{ exportedCount: number }> {
  const zip = new JSZip()
  let exportedCount = 0

  for (const aspect of ASPECT_BUCKETS) {
    const orderedIds = state.buckets[aspect]
    if (orderedIds.length === 0) {
      continue
    }

    const groups = buildAtlasGroups(aspect, orderedIds)
    const decoded: Record<string, CanvasSource> = {}

    for (const photoId of orderedIds) {
      const photo = state.photos[photoId]
      if (!photo) {
        continue
      }

      const blob = blobsByKey[photo.imageBlobKey]
      if (!blob) {
        continue
      }

      decoded[photoId] = await decodeBlob(blob)
    }

    for (let groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
      const atlasBlob = await renderAtlasPng(
        aspect,
        groups[groupIndex],
        state,
        decoded
      )
      const fileName = buildAtlasFileName(aspect, groupIndex + 1)
      zip.file(fileName, atlasBlob)
      exportedCount += 1
    }

    for (const source of Object.values(decoded)) {
      if (typeof source.close === "function") {
        source.close()
      }
    }
  }

  if (exportedCount === 0) {
    return { exportedCount }
  }

  const zipBlob = await zip.generateAsync({ type: "blob" })
  triggerBlobDownload(zipBlob, "photo-atlaser-export.zip")

  return { exportedCount }
}
