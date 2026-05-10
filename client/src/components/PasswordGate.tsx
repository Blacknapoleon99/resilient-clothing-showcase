import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import { SITE_PASSWORDS, SITE_PASSWORD_EXPIRY_MS, SITE_PASSWORD_LAUNCH_AT_MS } from '../siteConfig'
import { IS_LOCAL_PREVIEW } from '../config'
import axios from 'axios'
import { API_BASE } from '../config'
import { PASSWORD_GATE_STORAGE_KEY, setPasswordGateSession } from '../utils/sitePasswordGate'
import { grantVintageTeesAccess, VINTAGE_TEES_PATH } from '../utils/vintageTees'

interface PasswordGateProps {
    onSuccess: () => void
}

const CREATIVE_SERVICES_URL = '/creative-services'
const GRAPHICS_PORTFOLIO_URL = '/graphics-portfolio'
const TIMER_DISPLAY_FONT = '"Barlow Condensed", "Inter", "system-ui", sans-serif'

const formatCountdownParts = (remainingMs: number) => {
    const clampedMs = Math.max(0, remainingMs)
    const totalSeconds = Math.floor(clampedMs / 1000)
    const days = Math.floor(totalSeconds / (60 * 60 * 24))
    const hours = Math.floor((totalSeconds % (60 * 60 * 24)) / (60 * 60))
    const minutes = Math.floor((totalSeconds % (60 * 60)) / 60)
    const seconds = totalSeconds % 60

    return {
        days: days.toString().padStart(2, '0'),
        hours: hours.toString().padStart(2, '0'),
        minutes: minutes.toString().padStart(2, '0'),
        seconds: seconds.toString().padStart(2, '0'),
    }
}

export default function PasswordGate({ onSuccess }: PasswordGateProps) {
    const navigate = useNavigate()
    const [password, setPassword] = useState('')
    const [error, setError] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const [rememberMe, setRememberMe] = useState(false)
    const [showCreativeServices, setShowCreativeServices] = useState(false)
    const [remainingMs, setRemainingMs] = useState(() => Math.max(0, SITE_PASSWORD_LAUNCH_AT_MS - Date.now()))
    const [timerReveal, setTimerReveal] = useState({ active: false, x: 0, y: 0 })

    const [email, setEmail] = useState('')
    const [newsletterStatus, setNewsletterStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
    const [newsletterMessage, setNewsletterMessage] = useState('')
    const canBypassLocalPreview = IS_LOCAL_PREVIEW && SITE_PASSWORDS.length === 0

    useEffect(() => {
        const checkAuth = () => {
            if (canBypassLocalPreview) {
                return
            }

            const sessionTimestamp = sessionStorage.getItem(PASSWORD_GATE_STORAGE_KEY)
            const localTimestamp = localStorage.getItem(PASSWORD_GATE_STORAGE_KEY)
            const timestamp = sessionTimestamp || localTimestamp

            if (timestamp) {
                const authTime = parseInt(timestamp, 10)
                const now = Date.now()
                const elapsed = now - authTime

                if (elapsed < SITE_PASSWORD_EXPIRY_MS) {
                    onSuccess()
                } else {
                    sessionStorage.removeItem(PASSWORD_GATE_STORAGE_KEY)
                    localStorage.removeItem(PASSWORD_GATE_STORAGE_KEY)
                }
            }
        }

        checkAuth()
    }, [canBypassLocalPreview, onSuccess])

    useEffect(() => {
        const updateRemainingMs = () => {
            setRemainingMs(Math.max(0, SITE_PASSWORD_LAUNCH_AT_MS - Date.now()))
        }

        updateRemainingMs()
        const interval = window.setInterval(updateRemainingMs, 1000)

        return () => window.clearInterval(interval)
    }, [])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setIsLoading(true)
        setError('')

        try {
            if (SITE_PASSWORDS.includes(password)) {
                setPasswordGateSession(rememberMe)

                onSuccess()
            } else {
                setError('Incorrect password')
                setPassword('')
            }
        } catch (err) {
            setError('An error occurred. Please try again.')
        } finally {
            setIsLoading(false)
        }
    }

    const grantPreviewAccess = () => {
        const timestamp = Date.now().toString()
        sessionStorage.setItem(PASSWORD_GATE_STORAGE_KEY, timestamp)
        onSuccess()
    }

    const openVintageTees = () => {
        grantVintageTeesAccess()
        navigate(VINTAGE_TEES_PATH)
    }

    const handleNewsletterSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!email.trim()) return

        setNewsletterStatus('loading')

        try {
            const res = await axios.post(`${API_BASE}/waitlist/join`, {
                email: email.trim(),
                source: 'password_gate',
            })

            if (res.data.success) {
                setNewsletterStatus('success')
                setNewsletterMessage(
                    res.data.alreadyJoined
                        ? "You're already on the list!"
                        : "You're on the waitlist! Check your email."
                )
                setEmail('')
            } else {
                setNewsletterStatus('error')
                setNewsletterMessage(res.data.error || 'Something went wrong')
            }
        } catch (err: any) {
            setNewsletterStatus('error')
            setNewsletterMessage(err.response?.data?.error || 'Failed to sign up')
        }
    }

    const countdown = formatCountdownParts(remainingMs)
    const countdownUnits = [
        { value: countdown.days, label: 'Days' },
        { value: countdown.hours, label: 'Hrs' },
        { value: countdown.minutes, label: 'Mins' },
        { value: countdown.seconds, label: 'Secs' },
    ]
    const timerRevealMask = `radial-gradient(circle 110px at ${timerReveal.x}px ${timerReveal.y}px, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.95) 50%, rgba(0, 0, 0, 0) 74%)`

    const handleTimerMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
        const rect = event.currentTarget.getBoundingClientRect()
        setTimerReveal({
            active: true,
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
        })
    }

    const handleTimerMouseLeave = () => {
        setTimerReveal((current) => ({ ...current, active: false }))
    }

    return (
        <div className="relative min-h-screen overflow-x-hidden bg-black px-4 py-8 text-white sm:px-6 lg:px-8 lg:py-6">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_0%,_rgba(255,255,255,0.12),_transparent_34%),radial-gradient(circle_at_86%_14%,_rgba(255,191,31,0.14),_transparent_26%)]" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-[linear-gradient(to_top,_rgba(255,255,255,0.05),_transparent)]" />

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="relative z-10 mx-auto w-full max-w-[92rem]"
            >
                <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
                    <motion.section
                        initial={{ opacity: 0, x: -18 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.15, duration: 0.55 }}
                        className="relative flex min-h-[660px] flex-col overflow-hidden rounded-[28px] border border-white/15 bg-zinc-950/90 p-5 shadow-[0_28px_120px_rgba(0,0,0,0.42)] backdrop-blur-sm sm:p-6 lg:min-h-[680px]"
                    >
                        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.07),transparent_38%,rgba(255,191,31,0.08))]" />

                        <div className="relative z-10 flex justify-center pt-2 sm:pt-3">
                            <img
                                src="/logo-text.png"
                                alt="RESILIENT"
                                className="h-auto w-[27.324rem] object-contain sm:w-[30.36rem] lg:w-[36.432rem]"
                            />
                        </div>

                        <motion.div
                            initial={{ opacity: 0, y: 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.28, duration: 0.5 }}
                            onMouseMove={handleTimerMouseMove}
                            onMouseLeave={handleTimerMouseLeave}
                            className="relative z-10 mt-8 overflow-hidden rounded-[24px] border border-white/25 bg-black p-6 text-center shadow-[0_18px_70px_rgba(255,191,31,0.08)] sm:p-8"
                        >
                            <div
                                aria-hidden="true"
                                className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${timerReveal.active ? 'opacity-100' : 'opacity-0'}`}
                            >
                                <div
                                    className="absolute inset-0"
                                    style={{
                                        WebkitMaskImage: timerRevealMask,
                                        maskImage: timerRevealMask,
                                        WebkitMaskRepeat: 'no-repeat',
                                        maskRepeat: 'no-repeat',
                                    }}
                                >
                                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(255,191,31,0.18),_transparent_65%)]" />
                                    <div className="absolute inset-0 flex items-center justify-center">
                                        <img
                                            src="/main-logo.png"
                                            alt=""
                                            className="h-auto w-[clamp(7rem,18vw,12rem)] object-contain opacity-70"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="relative z-10">
                                <p
                                    className="text-[clamp(2.05rem,4.2vw,3.25rem)] uppercase leading-none tracking-[0.06em] text-[#ffbf1f]"
                                    style={{ fontFamily: TIMER_DISPLAY_FONT, fontWeight: 600 }}
                                >
                                    DON'T MISS IT!
                                </p>
                                <p className="mt-3 text-[clamp(1.05rem,1.8vw,1.45rem)] leading-none text-white">Site opens in:</p>

                                <div className="mt-4 flex items-end justify-center gap-[clamp(0.2rem,1vw,0.7rem)] whitespace-nowrap">
                                    {countdownUnits.map((item, index) => (
                                        <div key={item.label} className="flex items-end gap-[clamp(0.2rem,0.7vw,0.48rem)]">
                                            <div className="min-w-0 text-center">
                                                <div
                                                    className="text-[clamp(2rem,5vw,3.35rem)] leading-none tracking-[0.03em]"
                                                    style={{ fontFamily: TIMER_DISPLAY_FONT, fontWeight: 700 }}
                                                >
                                                    <span className="timer-fire-stack" aria-label={item.value}>
                                                        <span aria-hidden="true" className="timer-fire-layer timer-fire-number timer-fire-number--glow">
                                                            {item.value}
                                                        </span>
                                                        <span aria-hidden="true" className="timer-fire-layer timer-fire-number timer-fire-number--flare">
                                                            {item.value}
                                                        </span>
                                                        <span className="timer-fire-layer timer-fire-number timer-fire-number--base">
                                                            {item.value}
                                                        </span>
                                                    </span>
                                                </div>
                                                <div className="mt-2 text-[clamp(0.78rem,1.2vw,0.98rem)] leading-none text-white">
                                                    {item.label}
                                                </div>
                                            </div>

                                            {index < countdownUnits.length - 1 ? (
                                                <div
                                                    aria-hidden="true"
                                                    className="pb-[clamp(0.28rem,0.7vw,0.48rem)] text-[clamp(1.75rem,4vw,2.75rem)] leading-none text-[#ff5b2b]"
                                                    style={{ fontFamily: TIMER_DISPLAY_FONT, fontWeight: 500 }}
                                                >
                                                    :
                                                </div>
                                            ) : null}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </motion.div>

                        <motion.form
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 0.4, duration: 0.5 }}
                            onSubmit={handleSubmit}
                            className="relative z-10 mt-5 space-y-4 rounded-[10px] border border-white/10 bg-black/45 p-5 backdrop-blur-sm"
                        >
                            <div>
                                <label htmlFor="password" className="mb-2 block text-[11px] uppercase tracking-[0.32em] text-zinc-500">
                                    Enter Access Password
                                </label>
                                <input
                                    type="password"
                                    id="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full rounded-[8px] border border-white/10 bg-white/[0.04] px-5 py-3 text-white placeholder-zinc-500 transition-colors focus:border-white/30 focus:outline-none"
                                    placeholder="Password"
                                    autoFocus
                                    disabled={isLoading || canBypassLocalPreview}
                                />
                            </div>

                            {canBypassLocalPreview && (
                                <div className="rounded-[8px] border border-white/10 bg-white/[0.03] px-4 py-4 text-sm leading-6 text-zinc-400">
                                    No local password is configured right now. You can continue into the local site with the button below.
                                </div>
                            )}

                            <div className="flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    id="rememberMe"
                                    checked={rememberMe}
                                    onChange={(e) => setRememberMe(e.target.checked)}
                                    className="h-4 w-4 rounded border border-zinc-700 bg-zinc-900 accent-white focus:ring-0"
                                />
                                <label htmlFor="rememberMe" className="text-sm text-zinc-500">
                                    Remember me for 6 hours
                                </label>
                            </div>

                            {error && (
                                <motion.p
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300"
                                >
                                    {error}
                                </motion.p>
                            )}

                            <motion.button
                                type="submit"
                                disabled={isLoading || !password || canBypassLocalPreview}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                className="w-full rounded-[8px] bg-white px-6 py-3 text-sm font-bold uppercase tracking-[0.28em] text-black transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isLoading ? 'VERIFYING...' : 'ENTER MAIN SITE'}
                            </motion.button>

                            {canBypassLocalPreview && (
                                <motion.button
                                    type="button"
                                    onClick={grantPreviewAccess}
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    className="w-full rounded-[8px] border border-white/20 px-6 py-3 text-sm font-bold uppercase tracking-[0.28em] text-white transition-colors hover:bg-white hover:text-black"
                                >
                                    Enter Local Site
                                </motion.button>
                            )}
                        </motion.form>
                    </motion.section>

                    <motion.button
                        type="button"
                        initial={{ opacity: 0, x: 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.22, duration: 0.55 }}
                        onClick={openVintageTees}
                        className="group relative flex min-h-[660px] flex-col items-center justify-center overflow-hidden rounded-[28px] border border-transparent bg-transparent p-5 text-white transition-transform hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-[#ffbf1f] focus:ring-offset-2 focus:ring-offset-black sm:p-6 lg:min-h-[680px]"
                    >
                        <div className="relative z-10 w-full max-w-[30rem]">
                            <div className="overflow-hidden rounded-[22px] border border-black/10 bg-white px-5 py-6 shadow-[0_24px_80px_rgba(0,0,0,0.14)] sm:px-6 sm:py-7">
                                <img
                                    src="/rslntstudiosblacklightningbold.png"
                                    alt="RESILIENT Studios"
                                    loading="lazy"
                                    decoding="async"
                                    className="mx-auto h-auto w-full max-w-[15rem] object-contain"
                                />
                            </div>

                            <span className="mt-5 inline-flex w-full items-center justify-center rounded-[10px] border border-white/15 bg-black px-6 py-3 text-center text-xs font-black uppercase tracking-[0.18em] text-white shadow-[0_18px_60px_rgba(0,0,0,0.35)] transition-colors group-hover:bg-[#d5281d] sm:text-sm sm:tracking-[0.26em]">
                                Enter RESILIENT Studios
                            </span>
                            <span className="mt-3 block text-center text-[11px] font-medium uppercase tracking-[0.24em] text-white/55">
                                Pre-Release Exclusives
                            </span>
                        </div>
                    </motion.button>
                </div>

                <div className="mx-auto mt-8 max-w-2xl">
                    <div className="my-7 flex items-center gap-4">
                        <div className="h-px flex-1 bg-zinc-800" />
                        <motion.span
                            animate={{
                                color: ['#52525b', '#ffbf1f', '#52525b'],
                                textShadow: [
                                    '0 0 0 rgba(255, 191, 31, 0)',
                                    '0 0 18px rgba(255, 191, 31, 0.72)',
                                    '0 0 0 rgba(255, 191, 31, 0)',
                                ],
                            }}
                            transition={{
                                duration: 1.1,
                                ease: 'easeInOut',
                                repeat: Infinity,
                                repeatDelay: 2.4,
                            }}
                            className="text-[11px] uppercase tracking-[0.32em]"
                        >
                            Or Join Waitlist
                        </motion.span>
                        <div className="h-px flex-1 bg-zinc-800" />
                    </div>

                    <motion.form
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.6, duration: 0.5 }}
                        onSubmit={handleNewsletterSubmit}
                        className="space-y-5 rounded-[10px] border border-white/10 bg-zinc-50 px-6 py-7 text-black shadow-[0_25px_100px_rgba(0,0,0,0.3)]"
                    >
                        <div className="space-y-3 text-center">
                            <p className="text-[11px] uppercase tracking-[0.34em] text-black/45">Early Access</p>
                            <div className="space-y-2">
                                <h2 className="text-3xl font-black tracking-tight sm:text-4xl">Sign Up For Early Access</h2>
                                <p className="mx-auto max-w-md text-[15px] leading-7 text-black/65">
                                    Get launch updates, early drop alerts, and first notice before the public goes live.
                                </p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full rounded-[8px] border border-black/15 bg-white px-6 py-4 text-lg text-black placeholder:text-black/35 transition-colors focus:border-black/35 focus:outline-none"
                                placeholder="Email address"
                                disabled={newsletterStatus === 'loading'}
                                inputMode="email"
                                required
                            />

                            <motion.button
                                type="submit"
                                disabled={newsletterStatus === 'loading' || !email.trim()}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                className={`w-full rounded-[8px] px-6 py-4 text-sm font-bold uppercase tracking-[0.3em] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                    newsletterStatus === 'success'
                                        ? 'bg-emerald-500 text-white'
                                        : 'bg-black text-white hover:bg-zinc-800'
                                }`}
                            >
                                {newsletterStatus === 'loading'
                                    ? 'JOINING...'
                                    : newsletterStatus === 'success'
                                        ? "YOU'RE IN"
                                        : 'JOIN THE LIST'}
                            </motion.button>
                        </div>

                        {newsletterMessage && (
                            <motion.p
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={`rounded-2xl border px-4 py-3 text-center text-sm ${
                                    newsletterStatus === 'success'
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                                        : 'border-red-200 bg-red-50 text-red-600'
                                }`}
                            >
                                {newsletterMessage}
                            </motion.p>
                        )}

                    </motion.form>

                    <div className="mt-6 overflow-hidden rounded-[10px] border border-white/10 bg-zinc-950/80 backdrop-blur-sm">
                        <button
                            type="button"
                            onClick={() => setShowCreativeServices((open) => !open)}
                            className="flex w-full items-center justify-between px-5 py-4 text-left transition-colors hover:bg-white/[0.04]"
                        >
                            <div>
                                <p className="text-[11px] uppercase tracking-[0.28em] text-zinc-500">Creative Services</p>
                                <p className="mt-1 text-sm text-white">Looking for web or graphic design...</p>
                            </div>
                            <span className="text-xs uppercase tracking-[0.24em] text-zinc-400">
                                {showCreativeServices ? 'Close' : 'Press Here'}
                            </span>
                        </button>

                        <AnimatePresence initial={false}>
                            {showCreativeServices && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="overflow-hidden border-t border-zinc-800"
                                >
                                    <div className="space-y-4 px-5 py-5 text-sm text-zinc-400">
                                        <p>
                                            Need a custom website, graphics package, or a full creative direction buildout...
                                        </p>
                                        <p>
                                            Use the standalone request page to upload references, outline the scope, and pay your deposit without unlocking the merch store.
                                        </p>
                                        <a
                                            href={CREATIVE_SERVICES_URL}
                                            className="inline-flex items-center justify-center rounded-[8px] border border-white px-5 py-3 text-xs font-bold uppercase tracking-[0.24em] text-white transition-colors hover:bg-white hover:text-black"
                                        >
                                            Open Creative Request
                                        </a>
                                        <Link
                                            to={GRAPHICS_PORTFOLIO_URL}
                                            className="inline-flex items-center justify-center rounded-[8px] border border-zinc-700 px-5 py-3 text-xs font-bold uppercase tracking-[0.24em] text-zinc-200 transition-colors hover:border-white hover:text-white"
                                        >
                                            Open Graphics Portfolio
                                        </Link>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </motion.div>
        </div>
    )
}
