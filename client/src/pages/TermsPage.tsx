export default function TermsPage() {
    return (
        <div className="min-h-screen bg-black text-white">
            <div className="max-w-4xl mx-auto px-6 py-20">
                <h1 className="text-4xl font-black mb-8 tracking-tight">Terms of Service</h1>
                <p className="text-gray-400 mb-12">Last updated: March 29, 2026</p>

                <div className="space-y-8 text-gray-300 leading-relaxed">
                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">1. Agreement to Terms</h2>
                        <p>By accessing or using the RESILIENT website (example.com), you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our website.</p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">2. Products and Pricing</h2>
                        <ul className="list-disc list-inside space-y-2 ml-4">
                            <li>All prices are displayed in USD and are subject to change without notice</li>
                            <li>We reserve the right to limit quantities or refuse orders at our discretion</li>
                            <li>Product images are for illustration purposes; actual products may vary slightly</li>
                            <li>We strive for accuracy but do not warrant that descriptions are error-free</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">3. Orders and Payment</h2>
                        <ul className="list-disc list-inside space-y-2 ml-4">
                            <li>By placing an order, you represent that you are at least 18 years old</li>
                            <li>Payment is processed securely through Stripe</li>
                            <li>Your order is confirmed only when payment is successfully processed</li>
                            <li>We reserve the right to cancel orders due to pricing errors, fraud, or stock issues</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">4. Shipping</h2>
                        <ul className="list-disc list-inside space-y-2 ml-4">
                            <li>Shipping times are estimates and not guaranteed</li>
                            <li>Checkout is only available for destinations we explicitly support at the time of purchase</li>
                            <li>Risk of loss transfers to you upon delivery to the carrier</li>
                            <li>We are not responsible for delays caused by customs, weather, or carrier issues</li>
                            <li>Ensure your shipping address is correct; we are not liable for mis-deliveries due to incorrect addresses</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">5. Returns and Refunds</h2>
                        <ul className="list-disc list-inside space-y-2 ml-4">
                            <li>Returns are accepted within 30 days of delivery for unworn, unwashed items with tags attached</li>
                            <li>Sale items and accessories are final sale</li>
                            <li>Customer is responsible for return shipping costs</li>
                            <li>Every return request is reviewed manually before a refund is approved or denied</li>
                            <li>Approved refunds are issued through Stripe to the original payment method, but timing depends on review, card network processing, and your bank</li>
                            <li>We reserve the right to refuse returns that don't meet our conditions</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">6. User Accounts</h2>
                        <ul className="list-disc list-inside space-y-2 ml-4">
                            <li>You are responsible for maintaining the confidentiality of your account</li>
                            <li>You are responsible for all activities that occur under your account</li>
                            <li>Notify us immediately of any unauthorized use</li>
                            <li>We may terminate accounts that violate these terms</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">7. Intellectual Property</h2>
                        <p>All content on this website, including text, images, logos, and designs, is the property of RESILIENT and protected by copyright laws. You may not use, reproduce, or distribute our content without written permission.</p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">8. Limitation of Liability</h2>
                        <p className="mb-4">To the fullest extent permitted by law:</p>
                        <ul className="list-disc list-inside space-y-2 ml-4">
                            <li>RESILIENT is not liable for any indirect, incidental, or consequential damages</li>
                            <li>Our total liability shall not exceed the amount you paid for the product</li>
                            <li>We do not warrant that the website will be uninterrupted or error-free</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">9. Indemnification</h2>
                        <p>You agree to indemnify and hold RESILIENT harmless from any claims, damages, or expenses arising from your use of the website or violation of these terms.</p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">10. Governing Law</h2>
                        <p>These terms are governed by the laws of the United States. Any disputes shall be resolved in the courts of our jurisdiction.</p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">11. Changes to Terms</h2>
                        <p>We may modify these terms at any time. Continued use of our website after changes constitutes acceptance of the new terms.</p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">12. Contact</h2>
                        <p>For questions about these Terms of Service, contact us at:</p>
                        <p className="mt-4">
                            <strong className="text-white">RESILIENT</strong><br />
                            Email: <a href="mailto:support@example.com" className="text-white underline">support@example.com</a>
                        </p>
                    </section>
                </div>
            </div>
        </div>
    )
}
