import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [ready, setReady] = useState(false)
  const [prof, setProf] = useState({ id: null, data: null })
  const uid = session?.user?.id ?? null

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const loadProfile = useCallback(async (id) => {
    try {
      const { data } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle()
      setProf({ id, data: data ?? null })
    } catch {
      setProf({ id, data: null }) // never stay stuck on "Loading"
    }
  }, [])

  // Reload the profile only when the signed-in USER changes (not on every token refresh)
  useEffect(() => {
    if (!ready) return
    if (!uid) setProf({ id: null, data: null })
    else loadProfile(uid)
  }, [uid, ready, loadProfile])

  const profile = prof.id === uid ? prof.data : null
  const value = {
    session,
    user: session?.user ?? null,
    profile,
    isAdmin: profile?.role === 'admin',
    isSuspended: profile?.status === 'suspended',
    loading: !ready || (!!uid && prof.id !== uid),
    refreshProfile: () => uid && loadProfile(uid),
    signOut: () => supabase.auth.signOut(),
  }
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>
}
