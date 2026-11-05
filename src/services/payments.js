// API calls use VITE_API_URL — a build-time env var pointing to our own backend. URLs are never derived from user input. nosec CWE-918
const BASE = import.meta.env.VITE_API_URL

export const subscribe = (paymentMethodId, planId, planName, existingCustomerId = null, idToken) =>
  fetch(`${BASE}/api/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ paymentMethodId, planId, planName, existingCustomerId })
  }).then(async r => {
    const data = await r.json()
    if (!r.ok) throw new Error(data.message || 'Subscription failed')
    return data
  })

export const syncUser = (idToken) =>
  fetch(`${BASE}/api/user/sync`, {
    headers: { Authorization: `Bearer ${idToken}` }
  }).then(async r => {
    const data = await r.json()
    if (!r.ok) throw new Error(data.message || 'Sync failed')
    return data
  })

export const cancelSubscription = (subscriptionId, idToken) =>
  fetch(`${BASE}/api/subscribe/${subscriptionId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` }
  }).then(async r => {
    if (!r.ok) { const data = await r.json(); throw new Error(data.message || 'Cancellation failed') }
  })

export const changePlan = (subscriptionId, newPlanId, idToken) =>
  fetch(`${BASE}/api/subscribe/${subscriptionId}/plan`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ newPlanId })
  }).then(async r => {
    const data = await r.json()
    if (!r.ok) throw new Error(data.message || 'Plan change failed')
    return data
  })

export const generateApiKey = (idToken) =>
  fetch(`${BASE}/api/user/api-key`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` }
  }).then(async r => {
    const data = await r.json()
    if (!r.ok) throw new Error(data.message || 'Failed to generate API key')
    return data
  })

export const revokeApiKey = (idToken) =>
  fetch(`${BASE}/api/user/api-key`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${idToken}` }
  }).then(async r => {
    if (!r.ok) { const data = await r.json(); throw new Error(data.message || 'Failed to revoke API key') }
  })
