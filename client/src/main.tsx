import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import App from './App'
import TrackOrder from './pages/TrackOrder'
import TrackOrderLookup from './pages/TrackOrderLookup'
import CreativeServicesPage from './pages/CreativeServicesPage'
import CreativeServicesSuccessPage from './pages/CreativeServicesSuccessPage'
import GraphicsPortfolioPage from './pages/GraphicsPortfolioPage'
import NewsletterUnsubscribePage from './pages/NewsletterUnsubscribePage'
import MobileRedirectPage from './pages/MobileRedirectPage'
import './lib/http'
import './styles/globals.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/track" element={<TrackOrderLookup />} />
        <Route path="/track/:lookup" element={<TrackOrder />} />
        <Route path="/unsubscribe" element={<NewsletterUnsubscribePage />} />
        <Route path="/creative-services" element={<CreativeServicesPage />} />
        <Route path="/creative-services/success" element={<CreativeServicesSuccessPage />} />
        <Route path="/graphics-portfolio" element={<GraphicsPortfolioPage />} />
        <Route
          path="/mobile/checkout-return"
          element={
            <MobileRedirectPage
              title="Return To RESILIENT"
              message="Your checkout is complete. If the app does not reopen automatically, use the button below to jump back into the iPhone app."
              ctaLabel="Return To App"
              fallbackHref="/?checkout_success=1"
            />
          }
        />
        <Route
          path="/mobile/checkout-cancel"
          element={
            <MobileRedirectPage
              title="Checkout Paused"
              message="Your checkout was cancelled before payment finished. Reopen the app to adjust your cart or continue in the browser."
              ctaLabel="Back To App"
              fallbackHref="/?checkout_cancelled=1"
            />
          }
        />
        <Route
          path="/mobile/creative-services-return"
          element={
            <MobileRedirectPage
              title="Creative Deposit Received"
              message="Your RESILIENT creative-services deposit is confirmed. Reopen the app to view the request summary or continue on the website."
              ctaLabel="Open App"
              fallbackHref="/creative-services/success"
            />
          }
        />
        <Route
          path="/mobile/creative-services-cancel"
          element={
            <MobileRedirectPage
              title="Creative Checkout Cancelled"
              message="The creative-services deposit was not completed. Reopen the app to revise the request or continue on the website."
              ctaLabel="Open App"
              fallbackHref="/creative-services?checkout_cancelled=1"
            />
          }
        />
        <Route path="/*" element={<App />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
)
