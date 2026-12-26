import { useSyncExternalStore } from 'react'
import { createMemberStore } from './memberStore.js'

// Install one subscription for the lifetime of the persistent member frame.
const store = createMemberStore(import.meta.env.SSR ? undefined : window.CodingLuMember)
const initialMember = { configured: true, authReady: false, user: null }

export function useMember() {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, () => initialMember)
}

// Old versions created an independent login on the AI subdomain. Retire only
// that local Firebase session, including other tabs still running the old UI.
// This code never grants access or reads favorites. Leave savedPrompts intact.
async function retireLegacyLogin() {
  const config = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  }
  if (location.origin !== 'https://ai-prompt-lesson.codinglu.tw' ||
      config.projectId !== 'codinglu-members' || !config.apiKey) return
  const [{ initializeApp, deleteApp }, { getAuth, signOut }] = await Promise.all([
    import('firebase/app'), import('firebase/auth'),
  ])
  const app = initializeApp(config, 'codinglu-members')
  try {
    const auth = getAuth(app)
    await auth.authStateReady()
    if (auth.currentUser) await signOut(auth)
  } finally {
    await deleteApp(app)
  }
}
if (!import.meta.env.SSR) retireLegacyLogin().catch(() => {
  // The old subdomain session is never used, including if storage is blocked.
})
