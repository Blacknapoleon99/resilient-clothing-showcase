const FAQ_ITEMS = [
  {
    question: 'When do new RESILIENT drops release?',
    answer: 'Drops are released in limited runs. Join the newsletter or waitlist to get first access, restock alerts, and launch invitations.',
  },
  {
    question: 'How do I choose the right size?',
    answer: 'Each product page includes a size guide. If you are between sizes, compare the garment fit notes and choose the fit you prefer.',
  },
  {
    question: 'Can I checkout without an account?',
    answer: 'Yes. Guest checkout is supported through Stripe. Use a reachable email because receipts and shipping updates are sent there.',
  },
  {
    question: 'How do I track my order?',
    answer: 'Use the track-order page with your order number or tracking number. Shipping emails also include a tracking link when available.',
  },
  {
    question: 'Can I return an item?',
    answer: 'Returns are reviewed for unworn, unwashed items within the posted return window. Final-sale products are excluded.',
  },
]

export default function FaqPage() {
  return (
    <section className="min-h-screen bg-black px-6 pb-24 pt-32 text-white">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-[0.35em] text-zinc-500">Help Center</p>
        <h1 className="mt-4 text-5xl font-black tracking-tight md:text-7xl">RESILIENT FAQ</h1>
        <p className="mt-6 max-w-2xl text-lg leading-8 text-zinc-300">
          Fast answers about RESILIENT sizing, streetwear drops, checkout, order tracking, shipping, returns, and support.
        </p>

        <div className="mt-12 grid gap-4">
          {FAQ_ITEMS.map((item) => (
            <article key={item.question} className="border border-zinc-800 bg-zinc-950 p-6">
              <h2 className="text-xl font-bold text-white">{item.question}</h2>
              <p className="mt-3 leading-7 text-zinc-300">{item.answer}</p>
            </article>
          ))}
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          <a href="/collection" className="border border-white px-5 py-4 text-sm font-bold uppercase tracking-[0.2em] transition-colors hover:bg-white hover:text-black">Shop Collection</a>
          <a href="/track" className="border border-zinc-700 px-5 py-4 text-sm font-bold uppercase tracking-[0.2em] transition-colors hover:border-white">Track Order</a>
          <a href="/returns" className="border border-zinc-700 px-5 py-4 text-sm font-bold uppercase tracking-[0.2em] transition-colors hover:border-white">Returns</a>
        </div>
      </div>
    </section>
  )
}
