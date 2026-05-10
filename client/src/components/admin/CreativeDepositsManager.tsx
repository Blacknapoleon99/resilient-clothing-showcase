import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { API_BASE } from '../../config'

interface Props {
  token: string
}

type CreativeDeposit = {
  id: string
  fullName: string
  email: string
  phone: string
  companyName?: string | null
  serviceType: string
  depositTier: 'small' | 'medium' | 'large'
  depositAmount: number
  status: 'checkout_created' | 'paid'
  projectSummary: string
  projectTimeline?: string | null
  deliverables?: string | null
  createdAt: string
  references: Array<{
    id: string
    url: string
    originalName: string
  }>
}

const tierLabels: Record<CreativeDeposit['depositTier'], string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
}

function getCandidateApiBases() {
  return [API_BASE]
}

export default function CreativeDepositsManager({ token }: Props) {
  const [requests, setRequests] = useState<CreativeDeposit[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchRequests = async () => {
      setLoading(true)
      setError('')
      let lastErrorMessage = 'Failed to fetch creative deposits.'

      try {
        for (const apiBase of getCandidateApiBases()) {
          try {
            const response = await axios.get(`${apiBase}/service-requests/admin`, {
              headers: { Authorization: `Bearer ${token}` },
            })

            if (response.data?.success) {
              setRequests(response.data.data || [])
              return
            }

            lastErrorMessage = response.data?.error || lastErrorMessage
          } catch (requestError: any) {
            const status = requestError.response?.status
            const responseError = requestError.response?.data?.error
            const responseCode = requestError.response?.data?.code
            lastErrorMessage = responseError || lastErrorMessage

            if (status === 503 && responseCode === 'SERVICE_REQUESTS_SCHEMA_MISSING') {
              break
            }

            if (status === 404) {
              continue
            }

            if (status === 401 || status === 403) {
              continue
            }

            if (!requestError.response) {
              continue
            }
          }
        }

        setError(lastErrorMessage)
      } finally {
        setLoading(false)
      }
    }

    void fetchRequests()
  }, [token])

  const paidCount = useMemo(() => requests.filter((request) => request.status === 'paid').length, [requests])

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-4xl font-black">Creative Deposits</h2>
          <p className="text-sm text-gray-400 mt-2">Public web and graphic design deposits routed into the admin system.</p>
        </div>
        <div className="flex gap-4 text-sm">
          <div className="border border-zinc-800 bg-zinc-900 px-4 py-3">
            <div className="text-gray-500 uppercase tracking-[0.18em] text-[11px]">Total</div>
            <div className="mt-2 text-2xl font-black">{requests.length}</div>
          </div>
          <div className="border border-zinc-800 bg-zinc-900 px-4 py-3">
            <div className="text-gray-500 uppercase tracking-[0.18em] text-[11px]">Paid</div>
            <div className="mt-2 text-2xl font-black">{paidCount}</div>
          </div>
        </div>
      </div>

      {loading && <div className="text-gray-400">Loading creative deposit requests...</div>}

      {!loading && error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>
      )}

      {!loading && !error && requests.length === 0 && (
        <div className="border border-zinc-800 bg-zinc-900 px-6 py-12 text-center text-gray-400">
          No creative deposits have been submitted yet.
        </div>
      )}

      {!loading && !error && requests.length > 0 && (
        <div className="space-y-4">
          {requests.map((request) => (
            <div key={request.id} className="border border-zinc-800 bg-zinc-900 p-6">
              <div className="flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
                <div className="grid gap-4 md:grid-cols-2 xl:flex-1">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.2em] text-gray-500">Contact</div>
                    <div className="mt-2 text-lg font-bold">{request.fullName}</div>
                    <div className="text-sm text-gray-400 mt-1">{request.email}</div>
                    <div className="text-sm text-gray-400 mt-1">{request.phone}</div>
                    {request.companyName && <div className="text-sm text-gray-500 mt-1">{request.companyName}</div>}
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.2em] text-gray-500">Request</div>
                    <div className="mt-2 text-sm text-gray-300">{request.serviceType.replace(/_/g, ' ')}</div>
                    <div className="text-sm text-gray-400 mt-1">Tier: {tierLabels[request.depositTier]}</div>
                    <div className="text-sm text-gray-400 mt-1">Deposit: ${request.depositAmount.toLocaleString()}</div>
                    <div className="text-sm text-gray-400 mt-1">Submitted: {new Date(request.createdAt).toLocaleString()}</div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className={`border px-3 py-2 text-xs font-bold uppercase tracking-[0.18em] ${request.status === 'paid' ? 'border-green-500/40 bg-green-500/10 text-green-300' : 'border-amber-500/40 bg-amber-500/10 text-amber-200'}`}>
                    {request.status === 'paid' ? 'Paid' : 'Checkout Created'}
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
                <div className="space-y-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.2em] text-gray-500">Project Summary</div>
                    <p className="mt-2 text-sm leading-6 text-gray-300 whitespace-pre-wrap">{request.projectSummary}</p>
                  </div>

                  {(request.projectTimeline || request.deliverables) && (
                    <div className="grid gap-4 md:grid-cols-2">
                      {request.projectTimeline && (
                        <div>
                          <div className="text-[11px] uppercase tracking-[0.2em] text-gray-500">Timeline</div>
                          <p className="mt-2 text-sm text-gray-300 whitespace-pre-wrap">{request.projectTimeline}</p>
                        </div>
                      )}
                      {request.deliverables && (
                        <div>
                          <div className="text-[11px] uppercase tracking-[0.2em] text-gray-500">Deliverables</div>
                          <p className="mt-2 text-sm text-gray-300 whitespace-pre-wrap">{request.deliverables}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <div className="text-[11px] uppercase tracking-[0.2em] text-gray-500">References</div>
                  {request.references.length === 0 ? (
                    <div className="mt-2 text-sm text-gray-500">No reference images attached.</div>
                  ) : (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {request.references.map((reference) => (
                        <a
                          key={reference.id}
                          href={reference.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="border border-zinc-800 bg-black p-2 transition-colors hover:border-zinc-600"
                        >
                          <div className="aspect-square overflow-hidden bg-zinc-950">
                            <img src={reference.url} alt={reference.originalName} className="h-full w-full object-cover" />
                          </div>
                          <div className="mt-2 truncate text-xs text-gray-300">{reference.originalName}</div>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
