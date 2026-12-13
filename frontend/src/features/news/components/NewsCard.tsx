import { useState } from 'react'
import type { MarketNewsItem } from '../api/newsApi'
import { timeAgo } from '../../../lib/formatDate'

export function NewsCard({ article, featured = false }: { article: MarketNewsItem; featured?: boolean }) {
  const [loadedImage, setLoadedImage] = useState<string>()
  const image = article.image
  const hasImage = image && image === loadedImage
  return (
    <a href={article.url} target="_blank" rel="noopener noreferrer" className="group relative block overflow-hidden rounded-xl border border-border bg-surface p-4 wrap-anywhere transition-colors hover:border-accent/50">
      {image && <img key={image} src={image} loading="lazy" alt="" referrerPolicy="no-referrer"
        onLoad={event => { if (event.currentTarget.naturalWidth > 1 && event.currentTarget.naturalHeight > 1) setLoadedImage(image) }}
        onError={() => setLoadedImage(undefined)}
        className={!hasImage ? 'pointer-events-none absolute top-0 size-px opacity-0' : featured
          ? 'mb-4 aspect-[21/9] max-h-80 w-full rounded-md object-cover'
          : 'mb-4 aspect-video w-full rounded-md object-cover'}
      />}
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <span>{article.source}</span>
        {article.datetime !== null && <span>· {timeAgo(new Date(article.datetime * 1000).toISOString())}</span>}
      </div>
      <h3 className={`mt-2 font-semibold text-gray-100 group-hover:text-accent-light ${featured ? 'text-xl tracking-tight sm:text-2xl' : 'text-base'}`}>{article.headline}</h3>
      {article.summary && <p className="mt-1 text-xs text-slate-400 line-clamp-3">{article.summary}</p>}
    </a>
  )
}
