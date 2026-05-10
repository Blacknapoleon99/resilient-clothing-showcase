import TrackOrderLookupCard from '../components/TrackOrderLookupCard'

export default function OrderTrackingPage({ onBack }: { onBack?: () => void }) {
  return (
    <div className="min-h-screen bg-black text-white py-20 px-6">
      <div className="max-w-3xl mx-auto">
        <TrackOrderLookupCard onBack={onBack} backLabel="Back" />
      </div>
    </div>
  )
}
