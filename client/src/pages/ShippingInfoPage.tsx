export default function ShippingInfoPage() {
  return (
    <section className="min-h-screen bg-black px-6 pb-24 pt-32 text-white">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-bold uppercase tracking-[0.35em] text-zinc-500">Delivery</p>
        <h1 className="mt-4 text-5xl font-black tracking-tight md:text-7xl">Shipping Information</h1>
        <p className="mt-6 max-w-3xl text-lg leading-8 text-zinc-300">
          RESILIENT uses checkout-time shipping rates configured by the admin team. Available methods and delivery windows are shown before payment so the total is clear.
        </p>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          <article className="border border-zinc-800 bg-zinc-950 p-6">
            <h2 className="text-xl font-bold">Checkout Rates</h2>
            <p className="mt-3 leading-7 text-zinc-300">
              Shipping options are quoted from the active admin-managed rates for your destination and cart.
            </p>
          </article>
          <article className="border border-zinc-800 bg-zinc-950 p-6">
            <h2 className="text-xl font-bold">Tracking</h2>
            <p className="mt-3 leading-7 text-zinc-300">
              When tracking is added, your order page and shipping email link to USPS, UPS, FedEx, DHL, or the custom courier URL entered by our team.
            </p>
          </article>
          <article className="border border-zinc-800 bg-zinc-950 p-6">
            <h2 className="text-xl font-bold">Address Accuracy</h2>
            <p className="mt-3 leading-7 text-zinc-300">
              Enter a complete shipping address at checkout. Incorrect addresses can delay fulfillment or cause failed delivery.
            </p>
          </article>
        </div>

        <div className="mt-12 border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-2xl font-bold">Need order help?</h2>
          <p className="mt-3 text-zinc-300">
            Use the tracking page for live order lookup, or contact support with your order number.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="/track" className="border border-white px-5 py-3 text-sm font-bold uppercase tracking-[0.2em] transition-colors hover:bg-white hover:text-black">Track Order</a>
            <a href="/faq" className="border border-zinc-700 px-5 py-3 text-sm font-bold uppercase tracking-[0.2em] transition-colors hover:border-white">FAQ</a>
          </div>
        </div>
      </div>
    </section>
  )
}
