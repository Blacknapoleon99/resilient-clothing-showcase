import { describe, expect, it } from 'vitest'
import { buildGoogleProductFeed } from '../productFeed'

describe('Google product feed', () => {
  it('renders Merchant Center product attributes', () => {
    const xml = buildGoogleProductFeed([
      {
        id: 'prod_1',
        name: 'RESILIENT Heavyweight Tee',
        description: 'Heavy cotton streetwear tee.',
        price: 49,
        category: 'ESSENTIALS',
        stockQuantity: 4,
        frontImage: '/product.jpg',
      },
    ], {
      siteName: 'RESILIENT',
    }, 'https://example.com')

    expect(xml).toContain('<g:id>prod_1</g:id>')
    expect(xml).toContain('<g:title>RESILIENT Heavyweight Tee - RESILIENT</g:title>')
    expect(xml).toContain('<g:image_link>https://example.com/product.jpg</g:image_link>')
    expect(xml).toContain('<g:availability>in_stock</g:availability>')
    expect(xml).toContain('<g:price>49.00 USD</g:price>')
    expect(xml).toContain('<g:brand>RESILIENT</g:brand>')
    expect(xml).toContain('<g:condition>new</g:condition>')
  })

  it('uses SEO overrides and excludes noindex products', () => {
    const xml = buildGoogleProductFeed([
      {
        id: 'included',
        name: 'Included',
        description: 'Included product.',
        price: 10,
        stockQuantity: 0,
        frontImage: 'https://cdn.example.com/included.jpg',
      },
      {
        id: 'excluded',
        name: 'Excluded',
        description: 'Excluded product.',
        price: 20,
        stockQuantity: 3,
        frontImage: 'https://cdn.example.com/excluded.jpg',
      },
    ], {
      productOverrides: [
        { productId: 'included', title: 'Custom Feed Title', description: 'Custom feed description.' },
        { productId: 'excluded', noIndex: true },
      ],
    })

    expect(xml).toContain('<g:title>Custom Feed Title</g:title>')
    expect(xml).toContain('<g:description>Custom feed description.</g:description>')
    expect(xml).toContain('<g:availability>out_of_stock</g:availability>')
    expect(xml).not.toContain('<g:id>excluded</g:id>')
  })

  it('excludes obvious launch-test products from Merchant Center feeds', () => {
    const xml = buildGoogleProductFeed([
      {
        id: 'test-product',
        name: '53 test buy',
        description: 'Checkout test product.',
        price: 0.1,
        stockQuantity: 4,
        frontImage: 'https://cdn.example.com/test.jpg',
      },
      {
        id: 'real-product',
        name: 'RESILIENT Studio Tee',
        description: 'Real launch product.',
        price: 50,
        stockQuantity: 4,
        frontImage: 'https://cdn.example.com/real.jpg',
      },
    ])

    expect(xml).not.toContain('<g:id>test-product</g:id>')
    expect(xml).toContain('<g:id>real-product</g:id>')
  })
})
