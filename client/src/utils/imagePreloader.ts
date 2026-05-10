// Image Preloader utility - preloads all critical images when site loads
// This ensures images are cached and ready instantly

const preloadedImages = new Set<string>()

/**
 * Preload a single image
 */
export function preloadImage(url: string): Promise<void> {
    if (!url || preloadedImages.has(url)) return Promise.resolve()

    preloadedImages.add(url)

    return new Promise((resolve) => {
        const img = new Image()
        img.onload = () => resolve()
        img.onerror = () => resolve()
        img.src = url
    })
}

/**
 * Preload multiple images in parallel
 */
export function preloadImages(urls: string[]): Promise<void[]> {
    const validUrls = urls.filter(u => u && typeof u === 'string')
    return Promise.all(validUrls.map(preloadImage))
}

/**
 * Preload all product images from a products array
 */
export function preloadProductImages(products: any[]): Promise<void[]> {
    const urls: string[] = []

    products.forEach(product => {
        if (product.frontImage) urls.push(product.frontImage)
        if (product.backImage) urls.push(product.backImage)
        if (product.images?.length) {
            product.images.forEach((img: string) => {
                if (img) urls.push(img)
            })
        }
    })

    return preloadImages(urls)
}

/**
 * Preload all tile images from HomeGrid data
 */
export function preloadHomeGridImages(data: any): Promise<void[]> {
    const urls: string[] = []
    const backdropMediaUrl = data.backdropMediaUrl || data.backdropImageUrl
    const backdropMediaType = data.backdropMediaType || ((typeof backdropMediaUrl === 'string' && /\.(mp4|webm|ogg|mov|m4v)(\?|#|$)/i.test(backdropMediaUrl)) ? 'video' : 'image')

    // Hero images
    if (data.hero?.mediaUrl) urls.push(data.hero.mediaUrl)
    if (backdropMediaUrl && backdropMediaType !== 'video') urls.push(backdropMediaUrl)

    // Fixed tiles
    if (data.fixed) {
        data.fixed.forEach((tile: any) => {
            if (tile.mediaUrl) urls.push(tile.mediaUrl)
            if (tile.backMediaUrl) urls.push(tile.backMediaUrl)
            if (tile.variants) tile.variants.forEach((v: string) => v && urls.push(v))
        })
    }

    // Pool tiles
    if (data.pool) {
        data.pool.forEach((tile: any) => {
            if (tile.mediaUrl) urls.push(tile.mediaUrl)
            if (tile.backMediaUrl) urls.push(tile.backMediaUrl)
            if (tile.variants) tile.variants.forEach((v: string) => v && urls.push(v))
        })
    }

    return preloadImages(urls)
}

/**
 * Get count of preloaded images
 */
export function getPreloadedCount(): number {
    return preloadedImages.size
}
