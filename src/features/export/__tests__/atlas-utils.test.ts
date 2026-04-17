import { describe, expect, it } from "vitest"

import {
  assignNearestAspect,
  buildAtlasFileName,
  buildAtlasGroups,
  buildCellRects,
} from "@/features/common/atlas-utils"
import { GRID_SPECS } from "@/types/atlas"

describe("assignNearestAspect", () => {
  it("assigns by closest ratio", () => {
    expect(assignNearestAspect(1.75)).toBe("16x9")
    expect(assignNearestAspect(0.57)).toBe("9x16")
    expect(assignNearestAspect(1.02)).toBe("square")
  })

  it("resolves exact ties to square", () => {
    const tieWithLandscape = (1 + 16 / 9) / 2
    const tieWithPortrait = (1 + 9 / 16) / 2

    expect(assignNearestAspect(tieWithLandscape)).toBe("square")
    expect(assignNearestAspect(tieWithPortrait)).toBe("square")
  })
})

describe("buildCellRects", () => {
  it("partitions 2048 with no gaps for all grids", () => {
    for (const spec of Object.values(GRID_SPECS)) {
      const rects = buildCellRects(2048, 2048, spec)

      const maxX = Math.max(...rects.map((rect) => rect.x + rect.width))
      const maxY = Math.max(...rects.map((rect) => rect.y + rect.height))

      expect(maxX).toBe(2048)
      expect(maxY).toBe(2048)
      expect(rects.length).toBe(spec.cols * spec.rows)
    }
  })
})

describe("buildAtlasGroups", () => {
  it("fills to 15 ids and stays deterministic", () => {
    const ordered = ["a", "b", "c", "d"]

    const first = buildAtlasGroups("16x9", ordered)
    const second = buildAtlasGroups("16x9", ordered)

    expect(first).toEqual(second)
    expect(first).toHaveLength(1)
    expect(first[0]).toHaveLength(15)
  })

  it("avoids immediate repeats when possible", () => {
    const ordered = ["a", "b", "c"]
    const [group] = buildAtlasGroups("9x16", ordered)

    for (let index = 1; index < group.length; index += 1) {
      expect(group[index]).not.toBe(group[index - 1])
    }
  })
})

describe("buildAtlasFileName", () => {
  it("uses aspect plus 3-digit index", () => {
    expect(buildAtlasFileName("square", 1)).toBe("square_001.png")
    expect(buildAtlasFileName("16x9", 12)).toBe("16x9_012.png")
  })
})
