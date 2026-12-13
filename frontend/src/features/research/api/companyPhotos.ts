interface CompanyArticle {
  title: string
  missing?: boolean
  pageprops?: Record<string, string>
  images?: { title: string }[]
}

interface CommonsFile {
  title: string
  imageinfo?: {
    url: string
    thumburl?: string
    descriptionurl: string
    mime: string
    extmetadata?: Record<string, { value: string }>
  }[]
}

const organizationDescription = /company|corporation|conglomerate|manufacturer|bank|retailer|chain|airline|automaker|business|firm|provider|brand|organization/i
const facilityTitle = /headquarters|campus|office|factory|exterior|store|building|tower|park|aerial|entrance|facility|plant|showroom/i
const artworkTitle = /\b(?:logo|logotype|wordmark|icon|flag|diagram|map|graph|chart)\b/i

async function queryPages<Page>(host: string, params: Record<string, string>, signal: AbortSignal): Promise<Page[]> {
  const query = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', ...params })
  const response = await fetch(`https://${host}/w/api.php?${query}`, { signal, referrerPolicy: 'no-referrer' })
  if (!response.ok) return []
  const data: { query?: { pages?: Page[] } } = await response.json()
  return data.query?.pages ?? []
}

function fileName(title: string) {
  return title.replace(/^File:/i, '').replaceAll('_', ' ').normalize('NFC')
}

function matchName(name: string) {
  return name.toLowerCase().replace(/[.']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

function getCredit(markup: string) {
  const template = document.createElement('template')
  template.innerHTML = markup
  return template.content.textContent?.replace(/\s+/g, ' ').trim() ?? ''
}

export async function getCompanyPhotos(companyName: string, signal: AbortSignal) {
  const name = companyName.replace(/\s+(?:(?:class|series) [a-z0-9]+ )?(?:common stock|ordinary shares?|depositary (?:shares?|receipts?))\b.*$/i, '').trim()
  const shortName = name.replace(/,?\s+(?:inc\.?|corporation|corp\.?|company|co\.?|limited|ltd\.?|plc)$/i, '')
  const titles = [...new Set([name, shortName])].filter(title => title && !title.includes('|'))
  if (!titles.length) return []

  const articles = await queryPages<CompanyArticle>('en.wikipedia.org', {
    titles: titles.join('|'),
    redirects: '1',
    prop: 'pageprops|images',
    imlimit: '100',
  }, signal)
  const organizations = articles.filter(article => !article.missing &&
    article.pageprops?.disambiguation === undefined &&
    organizationDescription.test(article.pageprops?.['wikibase-shortdesc'] ?? ''))
  const article = organizations.find(page => matchName(page.title) === matchName(name)) ?? organizations[0]
  if (!article) return []

  const leadImage = article.pageprops?.page_image_free ?? ''
  const names = [shortName, article.title.replace(/\s+\([^)]*\)$/, '')].map(matchName).filter(Boolean)
  const facilities = (article.images ?? []).map(image => fileName(image.title)).filter(title =>
    facilityTitle.test(title) && names.some(company => matchName(title).includes(company)),
  )
  const candidates = [...new Set([fileName(leadImage), ...facilities])].filter(title =>
    /\.(?:jpe?g|png|webp)$/i.test(title) && !artworkTitle.test(title),
  ).slice(0, 10)
  if (!candidates.length) return []

  const files = await queryPages<CommonsFile>('commons.wikimedia.org', {
    titles: candidates.map(title => `File:${title}`).join('|'),
    prop: 'imageinfo',
    iiprop: 'url|mime|extmetadata',
    iiurlwidth: '640',
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
  }, signal)
  const infoByTitle = new Map(files.map(file => [fileName(file.title), file.imageinfo?.[0]]))

  return candidates.flatMap(title => {
    const info = infoByTitle.get(title)
    const imageUrl = info?.thumburl ?? info?.url ?? ''
    const sourceUrl = info?.descriptionurl ?? ''
    const license = info?.extmetadata?.LicenseShortName?.value ?? ''
    const credit = getCredit(info?.extmetadata?.Artist?.value ?? '')
    const licenseUrl = info?.extmetadata?.LicenseUrl?.value?.replace(/^http:/, 'https:')
    const attributionRequired = /^CC BY(?:-SA)? \d/i.test(license)
    const acceptedLicense = attributionRequired || /^(?:CC0|Public domain)\b/i.test(license)

    if (!/^image\/(?:jpeg|png|webp)$/.test(info?.mime ?? '') ||
      !/^https:\/\/(?:upload|thumb)\.wikimedia\.org\//.test(imageUrl) ||
      !/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(sourceUrl) ||
      !acceptedLicense || (attributionRequired && (!credit || !/^https:\/\/creativecommons\.org\//.test(licenseUrl ?? '')))) return []

    return [{
      title: title.replace(/\.[^.]+$/, ''),
      imageUrl,
      sourceUrl,
      credit,
      license,
      licenseUrl: /^https:\/\/creativecommons\.org\//.test(licenseUrl ?? '') ? licenseUrl : undefined,
    }]
  }).slice(0, 3)
}
