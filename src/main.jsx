import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from '@/app/App'
import '@/app/App.css'
import { CACHE_BUST_PARAM, triggerSafeChunkReload } from '@/shared/utils/lazyWithRetry'

// Recover automatically on mobile / Safari when stale cached HTML references an old chunk after deploy
if (typeof window !== 'undefined') {
  try {
    const currentUrl = new URL(window.location.href)
    if (currentUrl.searchParams.has(CACHE_BUST_PARAM)) {
      currentUrl.searchParams.delete(CACHE_BUST_PARAM)
      const cleaned = `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`
      window.history.replaceState(null, '', cleaned || '/')
    }
  } catch {
    // Ignore URL cleanup issues on older browsers
  }

  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault()
    triggerSafeChunkReload()
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)