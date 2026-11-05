import { useEffect, useRef, useCallback } from 'react'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from '../firebase'

const DEBOUNCE_MS = 1500

// Fields persisted to Firestore for logged-in users
const SETTINGS_FIELDS = ['format', 'filenameTemplate', 'bgColor', 'autoConvert', 'stripMeta']

export default function useUserSettings (user, settings, setters) {
  const loadedRef = useRef(false)
  const debounceRef = useRef(null)
  const userRef = useRef(user)
  useEffect(() => { userRef.current = user }, [user])

  // Load from Firestore on login
  useEffect(() => {
    if (!user) { loadedRef.current = false; return }
    getDoc(doc(db, 'users', user.uid)).then(snap => {
      const saved = snap.data()?.settings
      if (!saved) return
      SETTINGS_FIELDS.forEach(key => {
        if (saved[key] !== undefined) setters[key]?.(saved[key])
      })
      // quality is a map of format -> value
      if (saved.quality && typeof saved.quality === 'object') {
        Object.entries(saved.quality).forEach(([fmt, val]) => {
          localStorage.setItem(`quality_${fmt}`, val)
        })
        // apply current format quality if present
        const currentFmt = saved.format || localStorage.getItem('format') || 'webp'
        if (saved.quality[currentFmt] !== undefined) setters.quality?.(saved.quality[currentFmt])
      }
      loadedRef.current = true
    }).catch(() => {})
  }, [user]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = useCallback((current) => {
    if (!userRef.current) return
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      setDoc(doc(db, 'users', userRef.current.uid), { settings: current }, { merge: true }).catch(() => {})
    }, DEBOUNCE_MS)
  }, [])

  // Save on any setting change (only after initial load)
  useEffect(() => {
    if (!user || !loadedRef.current) return
    const qualityMap = {}
    ;['webp', 'jpeg', 'png', 'gif', 'bmp'].forEach(fmt => {
      const v = localStorage.getItem(`quality_${fmt}`)
      if (v) qualityMap[fmt] = parseFloat(v)
    })
    save({
      format: settings.format,
      quality: { ...qualityMap, [settings.format]: settings.quality },
      filenameTemplate: settings.filenameTemplate,
      bgColor: settings.bgColor,
      autoConvert: settings.autoConvert,
      stripMeta: settings.stripMeta,
    })
  }, [user, settings.format, settings.quality, settings.filenameTemplate, settings.bgColor, settings.autoConvert, settings.stripMeta, save])
}
