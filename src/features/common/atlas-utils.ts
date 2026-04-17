import {
  ASPECT_BUCKETS,
  ASPECT_RATIOS,
  GRID_SPECS,
  IMAGES_PER_ATLAS,
  type AspectBucket,
  type GridSpec,
  type PixelCrop,
} from "@/types/atlas"

const EPSILON = 1e-9

export function assignNearestAspect(ratio: number): AspectBucket {
  let best: AspectBucket = "square"
  let bestDiff = Number.POSITIVE_INFINITY

  for (const aspect of ASPECT_BUCKETS) {
    const diff = Math.abs(ratio - ASPECT_RATIOS[aspect])
    if (diff < bestDiff - EPSILON) {
      bestDiff = diff
      best = aspect
      continue
    }

    if (Math.abs(diff - bestDiff) <= EPSILON && aspect === "square") {
      best = "square"
    }
  }

  return best
}

export function centeredPixelCrop(
  width: number,
  height: number,
  aspect: AspectBucket
): PixelCrop {
  const targetRatio = ASPECT_RATIOS[aspect]
  const imageRatio = width / height

  if (imageRatio > targetRatio) {
    const cropHeight = height
    const cropWidth = height * targetRatio

    return {
      x: (width - cropWidth) / 2,
      y: 0,
      width: cropWidth,
      height: cropHeight,
    }
  }

  const cropWidth = width
  const cropHeight = width / targetRatio

  return {
    x: 0,
    y: (height - cropHeight) / 2,
    width: cropWidth,
    height: cropHeight,
  }
}

export function chunkBy<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = []

  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size))
  }

  return chunks
}

export function getGridSpec(aspect: AspectBucket): GridSpec {
  return GRID_SPECS[aspect]
}

export type CellRect = {
  x: number
  y: number
  width: number
  height: number
}

function partition(total: number, parts: number): number[] {
  const base = Math.floor(total / parts)
  const remainder = total % parts
  const result = new Array<number>(parts)

  for (let i = 0; i < parts; i += 1) {
    result[i] = base + (i < remainder ? 1 : 0)
  }

  return result
}

export function buildCellRects(
  width: number,
  height: number,
  grid: GridSpec
): CellRect[] {
  const colWidths = partition(width, grid.cols)
  const rowHeights = partition(height, grid.rows)

  const colOffsets = new Array<number>(grid.cols)
  const rowOffsets = new Array<number>(grid.rows)

  let xOffset = 0
  for (let col = 0; col < grid.cols; col += 1) {
    colOffsets[col] = xOffset
    xOffset += colWidths[col]
  }

  let yOffset = 0
  for (let row = 0; row < grid.rows; row += 1) {
    rowOffsets[row] = yOffset
    yOffset += rowHeights[row]
  }

  const cells: CellRect[] = []

  for (let row = 0; row < grid.rows; row += 1) {
    for (let col = 0; col < grid.cols; col += 1) {
      cells.push({
        x: colOffsets[col],
        y: rowOffsets[row],
        width: colWidths[col],
        height: rowHeights[row],
      })
    }
  }

  return cells
}

function hashString(value: string): number {
  let hash = 2166136261

  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }

  return hash >>> 0
}

function mulberry32(seed: number): () => number {
  let t = seed
  return () => {
    t += 0x6d2b79f5
    let m = Math.imul(t ^ (t >>> 15), t | 1)
    m ^= m + Math.imul(m ^ (m >>> 7), m | 61)
    return ((m ^ (m >>> 14)) >>> 0) / 4294967296
  }
}

export function createDeterministicRng(seedSignature: string): () => number {
  return mulberry32(hashString(seedSignature))
}

export function fillIdsToTarget(
  seedSignature: string,
  baseIds: string[],
  poolIds: string[],
  target: number
): string[] {
  const result = [...baseIds]

  if (result.length >= target || poolIds.length === 0) {
    return result.slice(0, target)
  }

  const rng = createDeterministicRng(seedSignature)

  while (result.length < target) {
    const last = result.at(-1)
    const noImmediateRepeatPool =
      poolIds.length > 1 ? poolIds.filter((id) => id !== last) : poolIds

    const activePool =
      noImmediateRepeatPool.length > 0 ? noImmediateRepeatPool : poolIds
    const index = Math.floor(rng() * activePool.length)
    result.push(activePool[index])
  }

  return result
}

export function buildAtlasGroups(
  aspect: AspectBucket,
  orderedIds: string[]
): string[][] {
  if (orderedIds.length === 0) {
    return []
  }

  const groups: string[][] = []
  const atlasCount = Math.ceil(orderedIds.length / IMAGES_PER_ATLAS)

  for (let atlasIndex = 0; atlasIndex < atlasCount; atlasIndex += 1) {
    const start = atlasIndex * IMAGES_PER_ATLAS
    const base = orderedIds.slice(start, start + IMAGES_PER_ATLAS)

    if (base.length < IMAGES_PER_ATLAS) {
      const seed = `${aspect}|${orderedIds.join(",")}|${atlasIndex}`
      groups.push(fillIdsToTarget(seed, base, orderedIds, IMAGES_PER_ATLAS))
      continue
    }

    groups.push(base)
  }

  return groups
}

export function buildAtlasFileName(
  aspect: AspectBucket,
  index: number
): string {
  return `${aspect}_${String(index).padStart(3, "0")}.png`
}
