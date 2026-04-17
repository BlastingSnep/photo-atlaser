import { useEffect, useMemo, useRef } from "react"
import { Download, FolderOpen, ImagePlus, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"

type ImportToolbarProps = {
  onImportFiles: (files: File[]) => void
  onExport: () => void
  onClearProject: () => void
  isBusy?: boolean
  canExport: boolean
}

export function ImportToolbar({
  onImportFiles,
  onExport,
  onClearProject,
  isBusy = false,
  canExport,
}: ImportToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const folderInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!folderInputRef.current) {
      return
    }

    folderInputRef.current.setAttribute("webkitdirectory", "")
    folderInputRef.current.setAttribute("directory", "")
  }, [])

  const folderImportSupported = useMemo(() => {
    const input = document.createElement("input")
    return "webkitdirectory" in (input as unknown as Record<string, unknown>)
  }, [])

  return (
    <div className="grid gap-2 rounded-xl border bg-card p-3 md:grid-cols-[1fr_auto] md:items-center">
      <div className="text-sm">
        <h1 className="font-semibold">Photo Atlaser</h1>
        <p className="text-xs text-muted-foreground">
          Import images, adjust crops, reorder by aspect, and export texture
          atlases.
        </p>
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? [])
            if (files.length > 0) {
              onImportFiles(files)
            }
            event.currentTarget.value = ""
          }}
        />

        <input
          ref={folderInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          className="hidden"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? [])
            if (files.length > 0) {
              onImportFiles(files)
            }
            event.currentTarget.value = ""
          }}
        />

        <Button
          variant="outline"
          onClick={() => fileInputRef.current?.click()}
          disabled={isBusy}
        >
          <ImagePlus className="size-4" />
          Import files
        </Button>

        <Button
          variant="outline"
          onClick={() => folderInputRef.current?.click()}
          disabled={isBusy || !folderImportSupported}
          title={
            folderImportSupported
              ? "Import a folder"
              : "Folder import not supported in this browser"
          }
        >
          <FolderOpen className="size-4" />
          Import folder
        </Button>

        <Button onClick={onExport} disabled={isBusy || !canExport}>
          <Download className="size-4" />
          Export zip
        </Button>

        <Button
          variant="destructive"
          onClick={onClearProject}
          disabled={isBusy}
        >
          <Trash2 className="size-4" />
          Clear project
        </Button>
      </div>
    </div>
  )
}
