import { useEffect, useState } from "react"

export function useObjectUrl(blob?: Blob): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!blob) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUrl(null)
      return
    }

    const next = URL.createObjectURL(blob)
    setUrl(next)

    return () => {
      URL.revokeObjectURL(next)
    }
  }, [blob])

  return url
}
