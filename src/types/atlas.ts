export type AspectBucket = "square" | "16x9" | "9x16"

export type CropState = {
  x: number
  y: number
  zoom: number
}

export type PixelCrop = {
  x: number
  y: number
  width: number
  height: number
}

export type CropByAspect = Record<AspectBucket, CropState>
export type PixelCropByAspect = Record<AspectBucket, PixelCrop>

export type PhotoItem = {
  id: string
  fileName: string
  mimeType: string
  originalWidth: number
  originalHeight: number
  imageBlobKey: string
  aspect: AspectBucket
  cropByAspect: CropByAspect
  pixelCropByAspect: PixelCropByAspect
  activeCrop: AspectBucket
}

export type BucketState = Record<AspectBucket, string[]>

export type GridSpec = {
  cols: number
  rows: number
}

export type ExportOptions = {
  atlasSize: 2048
  flattenColor: "#000000"
  filenameStyle: "aspect_index"
}

export type AtlasState = {
  photos: Record<string, PhotoItem>
  buckets: BucketState
  hydrated: boolean
}

export const ASPECT_BUCKETS: AspectBucket[] = ["square", "16x9", "9x16"]

export const ASPECT_RATIOS: Record<AspectBucket, number> = {
  square: 1,
  "16x9": 16 / 9,
  "9x16": 9 / 16,
}

export const GRID_SPECS: Record<AspectBucket, GridSpec> = {
  square: { cols: 4, rows: 4 },
  "16x9": { cols: 3, rows: 5 },
  "9x16": { cols: 5, rows: 3 },
}

export const DEFAULT_EXPORT_OPTIONS: ExportOptions = {
  atlasSize: 2048,
  flattenColor: "#000000",
  filenameStyle: "aspect_index",
}

export const IMAGES_PER_ATLAS = 15
export const BATCH_SIZE = 5

export const EMPTY_BUCKETS: BucketState = {
  square: [],
  "16x9": [],
  "9x16": [],
}
