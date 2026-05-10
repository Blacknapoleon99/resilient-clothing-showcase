export default function ReturnsInfoPage() {
  return (
    <section className="min-h-screen bg-black px-6 pb-24 pt-32 text-white">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-[0.35em] text-zinc-500">Returns</p>
        <h1 className="mt-4 text-5xl font-black tracking-tight md:text-7xl">Returns And Exchanges</h1>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-zinc-300">
          RESILIENT return requests are reviewed manually so customers get a clear answer and the order record stays accurate.
        </p>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          <article className="border border-zinc-800 bg-zinc-950 p-6">
            <h2 className="text-xl font-bold">Return Window</h2>
            <p className="mt-3 leading-7 text-zinc-300">
              Return requests are accepted within 30 days of delivery for eligible items.
            </p>
          </article>
          <article className="border border-zinc-800 bg-zinc-950 p-6">
            <h2 className="text-xl font-bold">Condition</h2>
            <p className="mt-3 leading-7 text-zinc-300">
              Items must be unworn, unwashed, and returned with original tags when applicable.
            </p>
          </article>
          <article className="border border-zinc-800 bg-zinc-950 p-6">
            <h2 className="text-xl font-bold">Final Sale</h2>
            <p className="mt-3 leading-7 text-zinc-300">
              Sale items, accessories, and special releases may be final sale when noted on the product or checkout page.
            </p>
          </article>
          <article className="border border-zinc-800 bg-zinc-950 p-6">
            <h2 className="text-xl font-bold">Refund Timing</h2>
            <p className="mt-3 leading-7 text-zinc-300">
              Approved refunds are issued back through Stripe to the original payment method. Bank processing times can vary.
            </p>
          </article>
        </div>

        <div className="mt-12 border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-2xl font-bold">Start with your order number</h2>
          <p className="mt-3 text-zinc-300">
            Look up your order first, then contact support with the order number and the item you want reviewed.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="/track" className="border border-white px-5 py-3 text-sm font-bold uppercase tracking-[0.2em] transition-colors hover:bg-white hover:text-black">Find Order</a>
            <a href="/shipping" className="border border-zinc-700 px-5 py-3 text-sm font-bold uppercase tracking-[0.2em] transition-colors hover:border-white">Shipping Info</a>
          </div>
        </div>
      </div>
    </section>
  )
}
