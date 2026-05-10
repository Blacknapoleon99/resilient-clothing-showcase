export default function PrivacyPolicyPage() {
    return (
        <div className="min-h-screen bg-black text-white">
            <div className="max-w-4xl mx-auto px-6 py-20">
                <h1 className="text-4xl font-black mb-8 tracking-tight">Privacy Policy</h1>
                <p className="text-gray-400 mb-12">Last updated: March 29, 2026</p>

                <div className="space-y-8 text-gray-300 leading-relaxed">
                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">1. Information We Collect</h2>
                        <p className="mb-4">When you visit our website or make a purchase, we collect certain information about you, including:</p>
                        <ul className="list-disc list-inside space-y-2 ml-4">
                            <li><strong>Personal Information:</strong> Name, email address, shipping address, billing address, phone number</li>
                            <li><strong>Payment Information:</strong> Credit card details (processed securely by Stripe)</li>
                            <li><strong>Account Information:</strong> Email and password when you create an account</li>
                            <li><strong>Usage Data:</strong> Pages visited, products viewed, time spent on site</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">2. How We Use Your Information</h2>
                        <p className="mb-4">We use the information we collect to:</p>
                        <ul className="list-disc list-inside space-y-2 ml-4">
                            <li>Process and fulfill your orders</li>
                            <li>Send order confirmations and shipping updates</li>
                            <li>Respond to your inquiries and provide customer support</li>
                            <li>Send marketing communications (with your consent)</li>
                            <li>Improve our website and product offerings</li>
                            <li>Prevent fraud and maintain security</li>
                        </ul>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">3. Third-Party Services</h2>
                        <p className="mb-4">We work with trusted third-party services to operate our business:</p>
                        <ul className="list-disc list-inside space-y-2 ml-4">
                            <li><strong>Stripe:</strong> Secure payment processing</li>
                            <li><strong>Resend:</strong> Email delivery for order confirmations and newsletters</li>
                            <li><strong>Cloudflare:</strong> Website hosting and security</li>
                        </ul>
                        <p className="mt-4">These services have their own privacy policies and handle your data according to their terms.</p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">4. Cookies</h2>
                        <p>We use essential cookies to keep the storefront secure and functional. Optional analytics tools load only after you accept cookie consent, and you can change that choice in your browser storage at any time.</p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">5. Data Retention</h2>
                        <p>We retain your personal information for as long as necessary to fulfill the purposes outlined in this policy, unless a longer retention period is required by law. Order information is kept for tax and legal compliance purposes.</p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">6. Your Rights</h2>
                        <p className="mb-4">Depending on your location, you may have the right to:</p>
                        <ul className="list-disc list-inside space-y-2 ml-4">
                            <li>Access the personal data we hold about you</li>
                            <li>Request correction of inaccurate data</li>
                            <li>Request deletion of your data</li>
                            <li>Opt-out of marketing communications</li>
                            <li>Data portability</li>
                        </ul>
                        <p className="mt-4">To exercise these rights, contact us at <a href="mailto:support@example.com" className="text-white underline">support@example.com</a></p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">7. Security</h2>
                        <p>We implement appropriate technical and organizational measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. All payment transactions are encrypted using SSL technology.</p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">8. Children's Privacy</h2>
                        <p>Our website is not intended for children under 13 years of age. We do not knowingly collect personal information from children under 13.</p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">9. Changes to This Policy</h2>
                        <p>We may update this privacy policy from time to time. We will notify you of any changes by posting the new policy on this page and updating the "Last updated" date.</p>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-white mb-4">10. Contact Us</h2>
                        <p>If you have any questions about this Privacy Policy, please contact us at:</p>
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
