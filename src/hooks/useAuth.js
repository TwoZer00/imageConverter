import { useEffect, useState, useCallback } from 'react'
import { onIdTokenChanged, signInWithPopup, signOut } from 'firebase/auth'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { auth, db, googleProvider } from '../firebase'

export const PLANS = {
  free: {
    label: 'Free',
    price: '$0',
    priceSub: 'forever',
    maxBytes: 2 * 1024 * 1024,
    maxBytesLabel: '2MB',
    maxQuality: 0.8,
    batchLimit: 5,
    features: { zip: true, noAds: false, api: false, fullTemplates: false },
    stripePlanId: null
  },
  pro: {
    label: 'Pro',
    price: '$5',
    priceSub: 'per month',
    badge: 'Most Popular',
    highlight: true,
    maxBytes: null,
    maxBytesLabel: 'Unlimited',
    maxQuality: 1,
    batchLimit: null,
    features: { zip: true, noAds: true, api: false, fullTemplates: true },
    stripePlanId: import.meta.env.VITE_PRO_PLAN_ID
  },
  power: {
    label: 'Power',
    price: '$9',
    priceSub: 'per month',
    badge: 'Best Value',
    maxBytes: null,
    maxBytesLabel: 'Unlimited',
    maxQuality: 1,
    batchLimit: null,
    features: { zip: true, noAds: true, api: true, fullTemplates: true },
    stripePlanId: import.meta.env.VITE_POWER_PLAN_ID
  }
}

export const FREE_MAX_BYTES = PLANS.free.maxBytes
export const FREE_MAX_QUALITY = PLANS.free.maxQuality
export const FREE_BATCH_LIMIT = PLANS.free.batchLimit

export const getMaxBytes = (plan) => PLANS[plan]?.maxBytes ?? PLANS.free.maxBytes

export default function useAuth () {
  const [user, setUser] = useState(undefined)
  const [plan, setPlan] = useState('free')
  const [planExpiring, setPlanExpiring] = useState(false)
  const [planLoading, setPlanLoading] = useState(true)

  useEffect(() => onIdTokenChanged(auth, async (u) => {
    setUser(u ?? null)
    if (u) {
      const userRef = doc(db, 'users', u.uid)
      const [userSnap, tokenResult] = await Promise.all([getDoc(userRef), u.getIdTokenResult()])
      const userData = userSnap.data()
      const proExpiresAt = userData?.proExpiresAt
      const stillActive = proExpiresAt ? new Date(proExpiresAt) > new Date() : false
      const activePlan = tokenResult.claims.plan || 'free'
      setPlan(stillActive && activePlan === 'free' ? (userData?.lastPlan || 'free') : activePlan)
      setPlanExpiring(stillActive && activePlan === 'free')
      setPlanLoading(false)
      if (!userSnap.exists()) {
        await setDoc(userRef, { email: u.email, name: u.displayName, plan: 'free', createdAt: new Date().toISOString() })
      }
    } else {
      setPlan('free')
      setPlanExpiring(false)
      setPlanLoading(false)
    }
  }), [])

  const signIn = useCallback(() => signInWithPopup(auth, googleProvider), [])
  const signOutUser = useCallback(() => signOut(auth), [])

  const isPro = plan === 'pro' || plan === 'power'

  return { user, signIn, signOut: signOutUser, plan, isPro, planLoading, planExpiring, setPlanExpiring }
}
