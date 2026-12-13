import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getCompanyPhotos } from '../api/companyPhotos'

export function ResearchCompanyPhotos({ symbol, companyName }: { symbol: string; companyName?: string }) {
  const name = companyName?.trim() ?? ''
  const [unavailable, setUnavailable] = useState<string[]>([])
  const { data } = useQuery({
    queryKey: ['research-company-photos', symbol, name],
    queryFn: ({ signal }) => getCompanyPhotos(name, signal),
    enabled: Boolean(name) && name.toUpperCase() !== symbol.toUpperCase(),
    staleTime: 24 * 60 * 60 * 1000,
  })
  const photos = data?.filter(photo => !unavailable.includes(photo.imageUrl))
  if (!photos?.length) return null

  return (
    <section aria-labelledby="research-photo-title">
      <h2 id="research-photo-title" className="mb-3 text-lg font-semibold">Company photos</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map(photo => (
          <figure key={photo.sourceUrl} className="min-w-0">
            <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer" className="block rounded-lg">
              <img src={photo.imageUrl} alt={photo.title} loading="lazy" decoding="async" referrerPolicy="no-referrer"
                className="aspect-[16/10] w-full rounded-lg border border-border bg-surface object-contain"
                onError={() => setUnavailable(previous => [...previous, photo.imageUrl])}
              />
            </a>
            <figcaption className="mt-2 text-xs text-slate-400">
              <p className="mb-1 text-sm text-slate-200">{photo.title}</p>
              {photo.credit && <>{photo.credit} · </>}
              {photo.licenseUrl ? <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">{photo.license}</a> : photo.license}
              {' · '}<a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">Wikimedia Commons</a>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
