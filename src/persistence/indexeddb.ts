import { openDB, type DBSchema, type IDBPDatabase } from "idb"

import {
  ASPECT_BUCKETS,
  type AtlasState,
  type BucketState,
  type PhotoItem,
} from "@/types/atlas"

type PersistedProject = {
  schemaVersion: 1
  photos: Record<string, PhotoItem>
  buckets: BucketState
}

interface AtlasDbSchema extends DBSchema {
  project: {
    key: "main"
    value: PersistedProject
  }
  blobs: {
    key: string
    value: Blob
  }
}

const DB_NAME = "photo-atlaser-db"
const DB_VERSION = 1

let dbPromise: Promise<IDBPDatabase<AtlasDbSchema>> | null = null

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<AtlasDbSchema>(DB_NAME, DB_VERSION, {
      upgrade(database) {
        if (!database.objectStoreNames.contains("project")) {
          database.createObjectStore("project")
        }

        if (!database.objectStoreNames.contains("blobs")) {
          database.createObjectStore("blobs")
        }
      },
    })
  }

  return dbPromise
}

function cloneBuckets(buckets: BucketState): BucketState {
  return {
    square: [...buckets.square],
    "16x9": [...buckets["16x9"]],
    "9x16": [...buckets["9x16"]],
  }
}

export async function loadPersistedProject(): Promise<{
  photos: Record<string, PhotoItem>
  buckets: BucketState
  blobs: Record<string, Blob>
} | null> {
  const db = await getDb()
  const project = await db.get("project", "main")

  if (!project || project.schemaVersion !== 1) {
    return null
  }

  const photos: Record<string, PhotoItem> = {}
  const blobs: Record<string, Blob> = {}

  for (const [photoId, photo] of Object.entries(project.photos)) {
    const blob = await db.get("blobs", photo.imageBlobKey)
    if (!blob) {
      continue
    }

    photos[photoId] = photo
    blobs[photo.imageBlobKey] = blob
  }

  const restoredBuckets: BucketState = {
    square: [],
    "16x9": [],
    "9x16": [],
  }

  for (const aspect of ASPECT_BUCKETS) {
    for (const photoId of project.buckets[aspect]) {
      if (photos[photoId]) {
        restoredBuckets[aspect].push(photoId)
      }
    }
  }

  for (const photo of Object.values(photos)) {
    if (!restoredBuckets[photo.aspect].includes(photo.id)) {
      restoredBuckets[photo.aspect].push(photo.id)
    }
  }

  return {
    photos,
    buckets: restoredBuckets,
    blobs,
  }
}

export async function saveProjectState(state: AtlasState): Promise<void> {
  const db = await getDb()

  await db.put(
    "project",
    {
      schemaVersion: 1,
      photos: state.photos,
      buckets: cloneBuckets(state.buckets),
    },
    "main"
  )
}

export async function saveImageBlobs(
  blobs: Array<{ key: string; blob: Blob }>
): Promise<void> {
  if (blobs.length === 0) {
    return
  }

  const db = await getDb()
  const transaction = db.transaction("blobs", "readwrite")

  for (const entry of blobs) {
    transaction.store.put(entry.blob, entry.key)
  }

  await transaction.done
}

export async function deleteImageBlob(key: string): Promise<void> {
  const db = await getDb()
  await db.delete("blobs", key)
}

export async function clearPersistedProject(): Promise<void> {
  const db = await getDb()

  const transaction = db.transaction(["project", "blobs"], "readwrite")
  transaction.objectStore("project").clear()
  transaction.objectStore("blobs").clear()

  await transaction.done
}
