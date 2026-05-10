import TrackOrderLookupCard from '../components/TrackOrderLookupCard'

export default function TrackOrderLookup() {
  return (
    <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center px-6">
      <TrackOrderLookupCard onBack={() => window.location.assign('/')} />
    </div>
  )
}
