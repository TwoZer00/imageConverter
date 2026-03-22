import Main, { API_URL_BASE } from './pages/Main'

const router = [
  {
    path: '',
    element: <Main />,
    loader: () => {
      const STATUS_PATH = '/api/ping'
      fetch(API_URL_BASE+STATUS_PATH).then(() => console.log('STARTED'))
      return null
    }
  }
]

export { router as Routes }
