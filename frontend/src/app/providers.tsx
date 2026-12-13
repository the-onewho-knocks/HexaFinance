import { useEffect } from 'react'
import { Provider, useDispatch, useSelector } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import { Toaster, toast } from 'sonner'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { store, type RootState } from './store'
import { authApi } from '../features/auth/api/authApi'
import { PriceAlertMonitor } from '../features/alerts/PriceAlertMonitor'
import { logout, setUser } from '../features/auth/store/authSlice'

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } })

function RestoreSession() {
  const { token, user } = useSelector((state: RootState) => state.auth)
  const dispatch = useDispatch()
  useEffect(() => {
    if (!token || user) return
    let active = true
    authApi.getProfile().then((profile) => {
      if (active) dispatch(setUser(profile))
    }).catch(() => {
      if (active) {
        dispatch(logout())
        toast.error('Could not restore your session. Sign in again.')
      }
    })
    return () => { active = false }
  }, [dispatch, token, user])
  return null
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <RestoreSession />
          <PriceAlertMonitor />
          {children}
          <Toaster position="top-right" richColors />
        </BrowserRouter>
      </QueryClientProvider>
    </Provider>
  )
}
