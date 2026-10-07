import { useState, useEffect } from 'react'

const useLocalStorage = (key, defaultValue) => {
  const [value, setValue] = useState(() => {
    const stored = localStorage.getItem(key)
    if (stored === null) return typeof defaultValue === 'function' ? defaultValue() : defaultValue
    if (typeof defaultValue === 'boolean') return stored === 'true'
    return stored
  })
  useEffect(() => { localStorage.setItem(key, value) }, [key, value])
  return [value, setValue]
}

export default useLocalStorage
