import { useEffect, useRef, useState } from 'react'

interface LazyImageProps {
    src: string
    alt?: string
    className?: string
    style?: React.CSSProperties
    onClick?: () => void
    onLoad?: () => void
    onError?: () => void
    placeholder?: string
    rootMargin?: string
    threshold?: number
}

/**
 * LazyImage - Only loads image when it enters the viewport
 * Uses IntersectionObserver for efficient detection
 */
export default function LazyImage({
    src,
    alt = '',
    className = '',
    style,
    onClick,
    onLoad,
    onError,
    placeholder = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    rootMargin = '200px', // Start loading 200px before entering viewport
    threshold = 0.01
}: LazyImageProps) {
    const [isLoaded, setIsLoaded] = useState(false)
    const [isInView, setIsInView] = useState(false)
    const [hasError, setHasError] = useState(false)
    const imgRef = useRef<HTMLImageElement>(null)

    useEffect(() => {
        const img = imgRef.current
        if (!img) return

        // Check if IntersectionObserver is supported
        if (!('IntersectionObserver' in window)) {
            setIsInView(true)
            return
        }

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        setIsInView(true)
                        observer.unobserve(entry.target)
                    }
                })
            },
            { rootMargin, threshold }
        )

        observer.observe(img)

        return () => {
            observer.disconnect()
        }
    }, [rootMargin, threshold])

    const handleLoad = () => {
        setIsLoaded(true)
        onLoad?.()
    }

    const handleError = () => {
        setHasError(true)
        onError?.()
    }

    return (
        <img
            ref={imgRef}
            src={isInView ? src : placeholder}
            alt={alt}
            className={`${className} ${isLoaded ? 'opacity-100' : 'opacity-0'} transition-opacity duration-300`}
            style={style}
            onClick={onClick}
            onLoad={handleLoad}
            onError={handleError}
            loading="lazy"
        />
    )
}
