import { arrayMove } from "@dnd-kit/sortable"

import {
  EMPTY_BUCKETS,
  type AspectBucket,
  type AtlasState,
  type BucketState,
  type CropState,
  type PhotoItem,
  type PixelCrop,
} from "@/types/atlas"

export const initialAtlasState: AtlasState = {
  photos: {},
  buckets: {
    ...EMPTY_BUCKETS,
  },
  hydrated: false,
}

type HydratePayload = {
  photos: Record<string, PhotoItem>
  buckets: BucketState
}

type UpdateCropPayload = {
  photoId: string
  aspect: AspectBucket
  crop: CropState
  pixelCrop: PixelCrop
}

type SaveAspectPayload = {
  photoId: string
  nextAspect: AspectBucket
}

type ReorderPayload = {
  aspect: AspectBucket
  activeId: string
  overId: string
}

type AtlasAction =
  | { type: "hydrate"; payload: HydratePayload }
  | { type: "addPhotos"; payload: PhotoItem[] }
  | { type: "removePhoto"; payload: { photoId: string } }
  | { type: "updateCrop"; payload: UpdateCropPayload }
  | { type: "saveAspect"; payload: SaveAspectPayload }
  | { type: "reorder"; payload: ReorderPayload }
  | { type: "clear" }

function removePhotoFromBuckets(
  buckets: BucketState,
  photoId: string
): BucketState {
  return {
    square: buckets.square.filter((id) => id !== photoId),
    "16x9": buckets["16x9"].filter((id) => id !== photoId),
    "9x16": buckets["9x16"].filter((id) => id !== photoId),
  }
}

function normalizeBuckets(
  buckets: BucketState,
  photos: Record<string, PhotoItem>
): BucketState {
  const normalized: BucketState = {
    square: [],
    "16x9": [],
    "9x16": [],
  }

  const seen = new Set<string>()

  for (const aspect of Object.keys(normalized) as AspectBucket[]) {
    for (const id of buckets[aspect]) {
      if (!photos[id] || seen.has(id)) {
        continue
      }

      seen.add(id)
      normalized[aspect].push(id)
    }
  }

  for (const photo of Object.values(photos)) {
    if (seen.has(photo.id)) {
      continue
    }

    normalized[photo.aspect].push(photo.id)
  }

  return normalized
}

export function atlasReducer(
  state: AtlasState,
  action: AtlasAction
): AtlasState {
  if (action.type === "hydrate") {
    const nextPhotos = action.payload.photos
    const nextBuckets = normalizeBuckets(action.payload.buckets, nextPhotos)

    return {
      photos: nextPhotos,
      buckets: nextBuckets,
      hydrated: true,
    }
  }

  if (action.type === "addPhotos") {
    const nextPhotos = { ...state.photos }
    const nextBuckets: BucketState = {
      square: [...state.buckets.square],
      "16x9": [...state.buckets["16x9"]],
      "9x16": [...state.buckets["9x16"]],
    }

    for (const photo of action.payload) {
      nextPhotos[photo.id] = photo
      nextBuckets[photo.aspect].push(photo.id)
    }

    return {
      ...state,
      photos: nextPhotos,
      buckets: nextBuckets,
    }
  }

  if (action.type === "removePhoto") {
    const { photoId } = action.payload
    if (!state.photos[photoId]) {
      return state
    }

    const nextPhotos = { ...state.photos }
    delete nextPhotos[photoId]

    return {
      ...state,
      photos: nextPhotos,
      buckets: removePhotoFromBuckets(state.buckets, photoId),
    }
  }

  if (action.type === "updateCrop") {
    const { photoId, aspect, crop, pixelCrop } = action.payload
    const target = state.photos[photoId]
    if (!target) {
      return state
    }

    const updatedPhoto: PhotoItem = {
      ...target,
      cropByAspect: {
        ...target.cropByAspect,
        [aspect]: crop,
      },
      pixelCropByAspect: {
        ...target.pixelCropByAspect,
        [aspect]: pixelCrop,
      },
      activeCrop: aspect,
    }

    return {
      ...state,
      photos: {
        ...state.photos,
        [photoId]: updatedPhoto,
      },
    }
  }

  if (action.type === "saveAspect") {
    const { photoId, nextAspect } = action.payload
    const target = state.photos[photoId]

    if (!target || target.aspect === nextAspect) {
      return {
        ...state,
        photos: target
          ? {
              ...state.photos,
              [photoId]: {
                ...target,
                activeCrop: nextAspect,
              },
            }
          : state.photos,
      }
    }

    const nextBuckets = removePhotoFromBuckets(state.buckets, photoId)
    nextBuckets[nextAspect].push(photoId)

    return {
      ...state,
      photos: {
        ...state.photos,
        [photoId]: {
          ...target,
          aspect: nextAspect,
          activeCrop: nextAspect,
        },
      },
      buckets: nextBuckets,
    }
  }

  if (action.type === "reorder") {
    const { aspect, activeId, overId } = action.payload
    const items = state.buckets[aspect]
    const oldIndex = items.indexOf(activeId)
    const newIndex = items.indexOf(overId)

    if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) {
      return state
    }

    return {
      ...state,
      buckets: {
        ...state.buckets,
        [aspect]: arrayMove(items, oldIndex, newIndex),
      },
    }
  }

  if (action.type === "clear") {
    return {
      photos: {},
      buckets: {
        ...EMPTY_BUCKETS,
      },
      hydrated: true,
    }
  }

  return state
}
