export type AdminApiErrorDetails = {
  title: string
  message: string
}

export function getAdminApiErrorDetails(err: any, fallbackMessage = 'Failed to load admin data.'): AdminApiErrorDetails {
  const status = err?.response?.status
  const apiError = err?.response?.data?.error

  if (status === 401) {
    return {
      title: 'Admin session expired',
      message: 'Your admin session is no longer valid. Sign out and sign back in to reload shared admin data.',
    }
  }

  if (status === 403) {
    return {
      title: 'Admin access denied',
      message: apiError || fallbackMessage,
    }
  }

  if (status === 404 && apiError === 'Route not found') {
    return {
      title: 'Wrong API environment',
      message: 'This frontend is not talking to an API that has the full admin analytics surface deployed.',
    }
  }

  return {
    title: 'Unable to load admin data',
    message: apiError || fallbackMessage,
  }
}
