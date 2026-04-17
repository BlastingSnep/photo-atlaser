import {
  ASPECT_BUCKETS,
  type AspectBucket,
  type CropByAspect,
  type PhotoItem,
  type PixelCropByAspect,
} from "@/types/atlas"
import {
  assignNearestAspect,
  centeredPixelCrop,
} from "@/features/common/atlas-utils"

const SUPPORTED_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"])

export function isSupportedImageFile(file: File): boolean {
  return SUPPORTED_MIME_TYPES.has(file.type)
}

async function getImageDimensions(
  file: Blob
): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file)
    const result = {
      width: bitmap.width,
      height: bitmap.height,
    }
    bitmap.close()
    return result
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const instance = new Image()
      instance.onload = () => resolve(instance)
      instance.onerror = () => reject(new Error("Could not decode image"))
      instance.src = objectUrl
    })

    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function defaultCropByAspect(): CropByAspect {
  return {
    square: { x: 0, y: 0, zoom: 1 },
    "16x9": { x: 0, y: 0, zoom: 1 },
    "9x16": { x: 0, y: 0, zoom: 1 },
  }
}

function defaultPixelCropByAspect(
  width: number,
  height: number
): PixelCropByAspect {
  return {
    square: centeredPixelCrop(width, height, "square"),
    "16x9": centeredPixelCrop(width, height, "16x9"),
    "9x16": centeredPixelCrop(width, height, "9x16"),
  }
}

export type ImportPhotoResult = {
  photo: PhotoItem
  blob: Blob
}

export async function buildPhotoItemFromFile(
  file: File
): Promise<ImportPhotoResult> {
  const { width, height } = await getImageDimensions(file)
  const aspect = assignNearestAspect(width / height)
  const id = crypto.randomUUID()

  return {
    photo: {
      id,
      fileName: file.name,
      mimeType: file.type,
      originalWidth: width,
      originalHeight: height,
      imageBlobKey: id,
      aspect,
      activeCrop: aspect,
      cropByAspect: defaultCropByAspect(),
      pixelCropByAspect: defaultPixelCropByAspect(width, height),
    },
    blob: file,
  }
}

export async function processFiles(
  files: File[]
): Promise<ImportPhotoResult[]> {
  const supportedFiles = files.filter(isSupportedImageFile)
  const results: ImportPhotoResult[] = []

  for (const file of supportedFiles) {
    const item = await buildPhotoItemFromFile(file)
    results.push(item)
  }

  return results
}

export function getAspectLabel(aspect: AspectBucket): string {
  if (aspect === "square") {
    return "Square"
  }

  return aspect
}

export function createEmptyCropByAspect(
  cropByAspect: Partial<
    Record<AspectBucket, { x: number; y: number; zoom: number }>
  >
): CropByAspect {
  const result = defaultCropByAspect()

  for (const aspect of ASPECT_BUCKETS) {
    if (cropByAspect[aspect]) {
      result[aspect] = cropByAspect[aspect]
    }
  }

  return result
}
