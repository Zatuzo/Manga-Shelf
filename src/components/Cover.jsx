import { useState } from 'react'

export default function Cover({ manga, className }) {
  const [failed, setFailed] = useState(false)

  if (failed || !manga.thumbnailUrl) {
    return (
      <div className={`cover-fallback ${className ?? ''}`} aria-hidden="true">
        <span>{manga.title?.slice(0, 1) ?? '?'}</span>
      </div>
    )
  }

  return (
    <img
      className={className}
      src={manga.thumbnailUrl}
      alt={manga.title}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  )
}
