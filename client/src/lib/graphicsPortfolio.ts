export type GraphicsPortfolioWidth = 'compact' | 'standard' | 'wide' | 'full'
export type GraphicsPortfolioAlignment = 'left' | 'center' | 'right'
export type GraphicsPortfolioDetailsLayout = 'below' | 'side-left' | 'side-right'

export type GraphicsPortfolioItem = {
  id: string
  imageUrl: string
  title: string
  client: string
  year: string
  description: string
  width: GraphicsPortfolioWidth
  alignment: GraphicsPortfolioAlignment
  detailsLayout: GraphicsPortfolioDetailsLayout
}

export type GraphicsPortfolioContent = {
  badge: string
  title: string
  subtitle: string
  intro: string
  ctaLabel: string
  ctaHref: string
  heroImageUrl: string
  items: GraphicsPortfolioItem[]
}

const DEMO_PORTFOLIO_ASSETS = [
  'portfolio-01.svg',
  'portfolio-02.svg',
  'portfolio-03.svg',
  'portfolio-04.svg',
  'portfolio-05.svg',
]

function getSeedWidth(index: number): GraphicsPortfolioWidth {
  if (index % 3 === 0) return 'wide'
  if (index % 3 === 1) return 'standard'
  return 'full'
}

function getSeedAlignment(index: number): GraphicsPortfolioAlignment {
  if (index % 3 === 1) return 'right'
  if (index % 3 === 2) return 'center'
  return 'left'
}

function getSeedDetailsLayout(index: number): GraphicsPortfolioDetailsLayout {
  if (index % 3 === 1) return 'side-left'
  if (index % 3 === 2) return 'below'
  return 'side-right'
}

function buildSeedItems(): GraphicsPortfolioItem[] {
  return DEMO_PORTFOLIO_ASSETS.map((filename, index) => ({
    id: `demo-spread-${index + 1}`,
    imageUrl: `/showcase-assets/${filename}`,
    title: `Demo Campaign Spread ${String(index + 1).padStart(2, '0')}`,
    client: 'Demo Brand',
    year: '2026',
    description: 'Public-safe placeholder artwork for the showcase repository. Replace with your own licensed campaign media.',
    width: getSeedWidth(index),
    alignment: getSeedAlignment(index),
    detailsLayout: getSeedDetailsLayout(index),
  }))
}

export function getDefaultGraphicsPortfolioContent(): GraphicsPortfolioContent {
  const items = buildSeedItems()

  return {
    badge: 'Graphics Portfolio',
    title: 'Campaign systems, covers, and visual direction built to stop the scroll.',
    subtitle: 'A standalone gallery for campaign systems and visual direction.',
    intro: 'This page is seeded with placeholder artwork so the public repo stays safe while preserving the admin-editable gallery architecture.',
    ctaLabel: 'Start A Creative Project',
    ctaHref: '/creative-services',
    heroImageUrl: items[0]?.imageUrl || '',
    items,
  }
}

function normalizeItem(input: any, fallbackIndex: number): GraphicsPortfolioItem {
  const defaults = buildSeedItems()[fallbackIndex] || {
    id: `portfolio-item-${fallbackIndex + 1}`,
    imageUrl: '',
    title: `Portfolio Spread ${fallbackIndex + 1}`,
    client: '',
    year: '',
    description: '',
    width: 'standard',
    alignment: 'left',
    detailsLayout: 'side-right',
  }

  return {
    id: typeof input?.id === 'string' && input.id.trim() ? input.id : defaults.id,
    imageUrl: typeof input?.imageUrl === 'string' ? input.imageUrl : defaults.imageUrl,
    title: typeof input?.title === 'string' ? input.title : defaults.title,
    client: typeof input?.client === 'string' ? input.client : defaults.client,
    year: typeof input?.year === 'string' ? input.year : defaults.year,
    description: typeof input?.description === 'string' ? input.description : defaults.description,
    width: input?.width === 'compact' || input?.width === 'standard' || input?.width === 'wide' || input?.width === 'full'
      ? input.width
      : defaults.width,
    alignment: input?.alignment === 'left' || input?.alignment === 'center' || input?.alignment === 'right'
      ? input.alignment
      : defaults.alignment,
    detailsLayout: input?.detailsLayout === 'below' || input?.detailsLayout === 'side-left' || input?.detailsLayout === 'side-right'
      ? input.detailsLayout
      : defaults.detailsLayout,
  }
}

export function normalizeGraphicsPortfolioContent(input: any): GraphicsPortfolioContent {
  const defaults = getDefaultGraphicsPortfolioContent()
  const rawItems = Array.isArray(input?.items) ? input.items : defaults.items

  return {
    badge: typeof input?.badge === 'string' && input.badge.trim() ? input.badge : defaults.badge,
    title: typeof input?.title === 'string' && input.title.trim() ? input.title : defaults.title,
    subtitle: typeof input?.subtitle === 'string' ? input.subtitle : defaults.subtitle,
    intro: typeof input?.intro === 'string' ? input.intro : defaults.intro,
    ctaLabel: typeof input?.ctaLabel === 'string' && input.ctaLabel.trim() ? input.ctaLabel : defaults.ctaLabel,
    ctaHref: typeof input?.ctaHref === 'string' && input.ctaHref.trim() ? input.ctaHref : defaults.ctaHref,
    heroImageUrl: typeof input?.heroImageUrl === 'string' && input.heroImageUrl.trim() ? input.heroImageUrl : defaults.heroImageUrl,
    items: rawItems
      .map((item: any, index: number) => normalizeItem(item, index))
      .filter((item: GraphicsPortfolioItem) => Boolean(item.imageUrl)),
  }
}
