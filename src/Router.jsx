import Main from './pages/Main'

const API_URL_BASE = import.meta.env.VITE_API_URL

const router = [
  {
    path: '',
    element: <Main />,
    loader: () => {
      fetch(`${API_URL_BASE}/api/ping`).catch(() => {})
      return null
    }
  }
]

export { router as Routes }
