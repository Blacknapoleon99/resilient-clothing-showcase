import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Save, Image as ImageIcon, Video, Sparkles } from 'lucide-react'
import axios from 'axios'
import { API_BASE } from '../../config'
import MediaSelector from './MediaSelector'

const API_URL = API_BASE

interface HeroContentEditorProps {
  token: string
  onSave: () => void
}

export default function HeroContentEditor({ token, onSave }: HeroContentEditorProps) {
  const [loading, setLoading] = useState(false)
  const [heroData, setHeroData] = useState<any>(null)
  const [showMediaSelector, setShowMediaSelector] = useState<'background' | 'logo' | null>(null)
  const [logoScale, setLogoScale] = useState<number>(1)
  const [textVisibility, setTextVisibility] = useState({
    showTitle: true,
    showSubtitle: true,
    showDescription: true,
  })

  // Form state
  const [form, setForm] = useState({
    title: '',
    subtitle: '',
    description: '',
    ctaText: '',
    textColor: '#FFFFFF',
    backgroundType: 'video',
    backgroundMediaIds: [] as string[],
    animationType: 'fadeIn',
    textAnimation: 'slideUp',
    showGeometricLogo: true,
    customLogoId: '',
    logoAnimation: 'float',
    layerEffect: 'random-fade',
    splitEffect: 'none',
    transitionInterval: 5,
    blendMode: 'normal',
    overlayOpacity: 0.5,
  })

  useEffect(() => {
    fetchHeroContent()
  }, [])

  const fetchHeroContent = async () => {
    try {
      const response = await axios.get(`${API_URL}/hero`)
      if (response.data.success) {
        const data = response.data.data
        setHeroData(data)
        setForm({
          title: data.title || '',
          subtitle: data.subtitle || '',
          description: data.description || '',
          ctaText: data.ctaText || '',
          textColor: data.textColor || '#FFFFFF',
          backgroundType: data.backgroundType || 'video',
          backgroundMediaIds: data.backgroundMedia?.map((m: any) => m.id) || [],
          animationType: data.animationType || 'fadeIn',
          textAnimation: data.textAnimation || 'slideUp',
          showGeometricLogo: data.showGeometricLogo ?? true,
          customLogoId: data.customLogo?.id || '',
          logoAnimation: data.logoAnimation || 'none',
          layerEffect: data.layerEffect || 'none',
          splitEffect: data.splitEffect || 'none',
          transitionInterval: Number.isFinite(data.transitionInterval) ? data.transitionInterval : 5,
          blendMode: data.blendMode || 'normal',
          overlayOpacity: Number.isFinite(data.overlayOpacity) ? data.overlayOpacity : 0.5,
        })
        // Load logo scale from site content
        try {
          const scRes = await axios.get(`${API_URL}/content/hero_logo_scale`)
          if (scRes.data?.success) {
            const v = parseFloat(scRes.data.data.value)
            if (!isNaN(v)) setLogoScale(Math.max(0.5, Math.min(4, v)))
          }
        } catch { }
        // Load text visibility flags (defaults to visible)
        try {
          const tvRes = await axios.get(`${API_URL}/content/hero_text_visibility`)
          if (tvRes.data?.success && tvRes.data?.data?.value) {
            const parsed = JSON.parse(tvRes.data.data.value || '{}')
            setTextVisibility({
              showTitle: parsed.showTitle !== false,
              showSubtitle: parsed.showSubtitle !== false,
              showDescription: parsed.showDescription !== false,
            })
          }
        } catch { }
      }
    } catch (error) {
      console.error('Failed to fetch hero content:', error)
    }
  }

  const handleSave = async () => {
    if (!heroData?.id) {
      alert('Hero content is not loaded yet. Please wait and try again.')
      return
    }

    const payload = {
      ...form,
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      description: form.description.trim(),
      ctaText: form.ctaText.trim(),
      textColor: form.textColor || '#FFFFFF',
      backgroundType: form.backgroundType || 'video',
      animationType: form.animationType || 'fadeIn',
      textAnimation: form.textAnimation || 'slideUp',
      logoAnimation: form.logoAnimation || 'none',
      layerEffect: form.layerEffect || 'none',
      splitEffect: form.splitEffect || 'none',
      transitionInterval: Number.isFinite(form.transitionInterval) ? form.transitionInterval : 5,
      blendMode: form.blendMode || 'normal',
      overlayOpacity: Number.isFinite(form.overlayOpacity) ? form.overlayOpacity : 0.5,
    }

    setLoading(true)
    try {
      await axios.put(
        `${API_URL}/hero/${heroData.id}`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      // Persist logo scale via site content
      await axios.put(
        `${API_URL}/content/hero_logo_scale`,
        { value: String(logoScale), type: 'text' },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      await axios.put(
        `${API_URL}/content/hero_text_visibility`,
        {
          value: JSON.stringify(textVisibility),
          type: 'json',
        },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      // Invalidate cached hero so homepage reflects changes immediately
      sessionStorage.removeItem('rslnt_cache_hero')
      window.dispatchEvent(new Event('rslnt:hero-updated'))
      await fetchHeroContent()
      onSave()
    } catch (error: any) {
      console.error('Failed to save hero content:', error)
      const message = error?.response?.data?.error || 'Failed to save hero content'
      alert(message)
    } finally {
      setLoading(false)
    }
  }

  const handleMediaSelect = (media: any) => {
    if (showMediaSelector === 'background') {
      setForm((prev) => {
        const nextIds = prev.backgroundMediaIds.includes(media.id)
          ? prev.backgroundMediaIds
          : [...prev.backgroundMediaIds, media.id]
        return {
          ...prev,
          backgroundMediaIds: nextIds,
          backgroundType: nextIds.length > 1 ? 'slideshow' : (prev.backgroundType || 'image')
        }
      })
      setHeroData((prev: any) => {
        const prevList = prev?.backgroundMedia || []
        if (prevList.some((m: any) => m.id === media.id)) return prev
        return {
          ...prev,
          backgroundMedia: [...prevList, { id: media.id, url: media.url, type: media.type }]
        }
      })
    } else if (showMediaSelector === 'logo') {
      setForm({ ...form, customLogoId: media.id })
    }
  }

  const removeBackgroundMedia = (id: string) => {
    setForm((prev) => ({
      ...prev,
      backgroundMediaIds: prev.backgroundMediaIds.filter(mid => mid !== id)
    }))
  }

  return (
    <div className="max-w-6xl">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-4xl font-black">Hero Content</h2>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={handleSave}
          disabled={loading}
          className="flex items-center gap-2 bg-white text-black px-6 py-3 font-bold hover:bg-gray-200 transition-colors disabled:opacity-50"
        >
          <Save size={20} />
          {loading ? 'Saving...' : 'Save Changes'}
        </motion.button>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Text Content */}
        <div className="col-span-2 bg-zinc-900 p-6 border border-zinc-800">
          <h3 className="text-xl font-bold mb-4">Text Content</h3>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium">Title</label>
                <label className="flex items-center gap-2 text-xs text-gray-400">
                  <input
                    type="checkbox"
                    checked={textVisibility.showTitle}
                    onChange={(e) => setTextVisibility((prev) => ({ ...prev, showTitle: e.target.checked }))}
                    className="w-4 h-4"
                  />
                  Show on homepage
                </label>
              </div>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
                placeholder="TRANSCEND"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium">Subtitle</label>
                <label className="flex items-center gap-2 text-xs text-gray-400">
                  <input
                    type="checkbox"
                    checked={textVisibility.showSubtitle}
                    onChange={(e) => setTextVisibility((prev) => ({ ...prev, showSubtitle: e.target.checked }))}
                    className="w-4 h-4"
                  />
                  Show on homepage
                </label>
              </div>
              <input
                type="text"
                value={form.subtitle}
                onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
                placeholder="THE ORDINARY"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium">Description</label>
                <label className="flex items-center gap-2 text-xs text-gray-400">
                  <input
                    type="checkbox"
                    checked={textVisibility.showDescription}
                    onChange={(e) => setTextVisibility((prev) => ({ ...prev, showDescription: e.target.checked }))}
                    className="w-4 h-4"
                  />
                  Show on homepage
                </label>
              </div>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white h-24"
                placeholder="Premium streetwear for those who dare to be different"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">CTA Button Text</label>
              <input
                type="text"
                value={form.ctaText}
                onChange={(e) => setForm({ ...form, ctaText: e.target.value })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
                placeholder="EXPLORE COLLECTION"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Text Color</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={form.textColor}
                  onChange={(e) => setForm({ ...form, textColor: e.target.value })}
                  className="h-10 w-20 bg-black border border-zinc-800 cursor-pointer"
                />
                <input
                  type="text"
                  value={form.textColor}
                  onChange={(e) => setForm({ ...form, textColor: e.target.value })}
                  className="flex-1 bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white uppercase"
                  placeholder="#FFFFFF"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Background Media */}
        <div className="col-span-2 bg-zinc-900 p-6 border border-zinc-800">
          <h3 className="text-xl font-bold mb-4">Background Media</h3>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Background Type</label>
              <select
                value={form.backgroundType}
                onChange={(e) => setForm({ ...form, backgroundType: e.target.value })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
              >
                <option value="video">Video</option>
                <option value="image">Image</option>
                <option value="slideshow">Slideshow (Multiple)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Selected Media</label>
              <div className="grid grid-cols-4 gap-2 mb-2">
                {heroData?.backgroundMedia?.map((media: any) => {
                  const enabled = form.backgroundMediaIds.includes(media.id)
                  return (
                    <div key={media.id} className="relative group border border-zinc-800">
                      <div className="relative">
                        {media.type === 'image' ? (
                          <img src={media.url} alt="" loading="lazy" className="w-full h-20 object-cover" />
                        ) : (
                          <video src={media.url} className="w-full h-20 object-cover" />
                        )}
                        <div className="absolute top-1 left-1 bg-black/60 px-2 py-1 text-xs">
                          <label className="flex items-center gap-1">
                            <input
                              type="checkbox"
                              checked={enabled}
                              onChange={(e) => {
                                const checked = e.target.checked
                                setForm((prev) => {
                                  const hasId = prev.backgroundMediaIds.includes(media.id)
                                  const nextIds = checked
                                    ? (hasId ? prev.backgroundMediaIds : [...prev.backgroundMediaIds, media.id])
                                    : prev.backgroundMediaIds.filter((id) => id !== media.id)
                                  return {
                                    ...prev,
                                    backgroundMediaIds: nextIds
                                  }
                                })
                              }}
                            />
                            Show
                          </label>
                        </div>
                      </div>
                      <button
                        onClick={() => removeBackgroundMedia(media.id)}
                        className="absolute top-1 right-1 bg-red-500 text-white px-2 py-1 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        x
                      </button>
                    </div>
                  )
                })}
              </div>
              <button
                onClick={() => setShowMediaSelector('background')}
                className="w-full border-2 border-dashed border-zinc-700 px-4 py-3 hover:border-white transition-colors flex items-center justify-center gap-2"
              >
                <ImageIcon size={20} />
                Add Background Media
              </button>
              <p className="text-xs text-gray-500 mt-2">Toggle Show to include/exclude items from the slideshow. Recommended: 3 images + 1 video.</p>
            </div>
          </div>
        </div>

        {/* Logo Settings */}
        <div className="bg-zinc-900 p-6 border border-zinc-800">
          <h3 className="text-xl font-bold mb-4">Logo Settings</h3>

          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={form.showGeometricLogo}
                onChange={(e) => setForm({ ...form, showGeometricLogo: e.target.checked })}
                className="w-5 h-5"
              />
              <label className="text-sm font-medium">Show Geometric R Logo</label>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Custom Logo (Optional)</label>
              {heroData?.customLogo && (
                <img src={heroData.customLogo.url} alt="Logo" loading="lazy" className="w-64 h-64 object-contain mb-2 bg-zinc-800" />
              )}
              <button
                onClick={() => setShowMediaSelector('logo')}
                className="w-full border border-zinc-700 px-4 py-2 hover:border-white transition-colors"
              >
                {form.customLogoId ? 'Change Logo' : 'Upload Logo'}
              </button>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Logo Animation</label>
              <select
                value={form.logoAnimation}
                onChange={(e) => setForm({ ...form, logoAnimation: e.target.value })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
              >
                <option value="none">None</option>
                <option value="float">Float</option>
                <option value="rotate">Rotate</option>
                <option value="pulse">Pulse</option>
                <option value="glow">Glow</option>
                <option value="bounce">Bounce</option>
                <option value="spin">Spin</option>
                <option value="fade">Fade</option>
                <option value="slide">Slide</option>
                <option value="zoom">Zoom</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Logo Scale: {logoScale.toFixed(2)}x</label>
              <input
                type="range"
                min="0.5"
                max="4"
                step="0.05"
                value={logoScale}
                onChange={(e) => setLogoScale(parseFloat(e.target.value))}
                className="w-full"
              />
              <p className="text-xs text-gray-500 mt-1">Set to 1.00 for original size. Use 0.5-4.0 range.</p>
            </div>
          </div>
        </div>

        {/* Animation Settings */}
        <div className="bg-zinc-900 p-6 border border-zinc-800">
          <h3 className="text-xl font-bold mb-4">Animations</h3>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Hero Entrance</label>
              <select
                value={form.animationType}
                onChange={(e) => setForm({ ...form, animationType: e.target.value })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
              >
                <option value="fadeIn">Fade In</option>
                <option value="slideUp">Slide Up</option>
                <option value="slideDown">Slide Down</option>
                <option value="slideLeft">Slide Left</option>
                <option value="slideRight">Slide Right</option>
                <option value="zoomIn">Zoom In</option>
                <option value="zoomOut">Zoom Out</option>
                <option value="ken-burns">Ken Burns</option>
                <option value="parallax">Parallax</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Text Animation</label>
              <select
                value={form.textAnimation}
                onChange={(e) => setForm({ ...form, textAnimation: e.target.value })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
              >
                <option value="slideUp">Slide Up</option>
                <option value="slideDown">Slide Down</option>
                <option value="fadeIn">Fade In</option>
                <option value="typewriter">Typewriter</option>
                <option value="glitch">Glitch</option>
                <option value="bounce">Bounce</option>
                <option value="scale">Scale</option>
                <option value="rotate">Rotate</option>
              </select>
            </div>
          </div>
        </div>

        {/* Advanced Effects */}
        <div className="col-span-2 bg-zinc-900 p-6 border border-zinc-800">
          <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Sparkles size={24} />
            Advanced Effects
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Layer Effect</label>
              <select
                value={form.layerEffect}
                onChange={(e) => setForm({ ...form, layerEffect: e.target.value })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
              >
                <option value="none">None</option>
                <option value="random-fade">Random Fade (Top Layer Changes)</option>
                <option value="crossfade">Crossfade All Layers</option>
                <option value="slide-stack">Slide Stack</option>
                <option value="zoom-rotate">Zoom & Rotate</option>
                <option value="parallax-multi">Multi-Layer Parallax</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Split Effect</label>
              <select
                value={form.splitEffect}
                onChange={(e) => setForm({ ...form, splitEffect: e.target.value })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
              >
                <option value="none">None</option>
                <option value="vertical-2">Split Vertical (2 Parts)</option>
                <option value="vertical-3">Split Vertical (3 Parts)</option>
                <option value="horizontal-2">Split Horizontal (2 Parts)</option>
                <option value="grid-4">Grid (4 Parts)</option>
                <option value="grid-9">Grid (9 Parts)</option>
                <option value="diagonal">Diagonal Split</option>
                <option value="radial">Radial Split</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Transition Interval (seconds)</label>
              <input
                type="number"
                min="1"
                max="30"
                value={form.transitionInterval}
                onChange={(e) => setForm({ ...form, transitionInterval: parseInt(e.target.value) })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Blend Mode</label>
              <select
                value={form.blendMode}
                onChange={(e) => setForm({ ...form, blendMode: e.target.value })}
                className="w-full bg-black border border-zinc-800 px-4 py-2 focus:outline-none focus:border-white"
              >
                <option value="normal">Normal</option>
                <option value="multiply">Multiply</option>
                <option value="screen">Screen</option>
                <option value="overlay">Overlay</option>
                <option value="darken">Darken</option>
                <option value="lighten">Lighten</option>
                <option value="color-dodge">Color Dodge</option>
                <option value="color-burn">Color Burn</option>
                <option value="hard-light">Hard Light</option>
                <option value="soft-light">Soft Light</option>
                <option value="difference">Difference</option>
                <option value="exclusion">Exclusion</option>
              </select>
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-medium mb-2">Overlay Opacity: {form.overlayOpacity}</label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={form.overlayOpacity}
                onChange={(e) => setForm({ ...form, overlayOpacity: parseFloat(e.target.value) })}
                className="w-full"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Media Selector Modals */}
      {showMediaSelector && (
        <MediaSelector
          token={token}
          isOpen={true}
          onClose={() => setShowMediaSelector(null)}
          onSelect={handleMediaSelect}
          type={showMediaSelector === 'background' ? 'all' : 'image'}
          title={showMediaSelector === 'background' ? 'Select Background Media' : 'Select Logo'}
          multiSelect={showMediaSelector === 'background'}
        />
      )}
    </div>
  )
}

