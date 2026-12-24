import { normalizePrompt, memberError } from './model.mjs'

// The frame exposes an ephemeral session identifier to distinguish account
// changes. Only the main site has access to Firebase identity and storage.
export function createMemberStore(client) {
  const listeners = new Set()
  const configured = Boolean(client?.onFavorites && client?.sendFavorite)
  const open = () => client?.open()
  let nextId = 0
  let operation
  let watchTimer
  let pending
  let state = {
    configured,
    authReady: !configured,
    user: null, favorites: [], busy: false, error: '', cloudReady: false,
    login: open, logout: open,
    save: entry => write([entry], 'save'),
    remove: id => write([id], 'remove'),
    importPrompts: entries => write(entries, 'save'),
  }
  function update(patch) {
    state = { ...state, ...patch }
    for (const fn of listeners) fn()
  }
  function sessionChanged({ status, session, name }) {
    clearTimeout(watchTimer)
    operation = null
    pending?.finish(false)
    const user = status === 'member' && session ? { session, displayName: name } : null
    update({
      user, favorites: [], cloudReady: false, busy: false,
      authReady: status !== 'connecting',
      configured: status !== 'error',
      error: '',
    })
    if (!user) return
    watchTimer = setTimeout(() => {
      if (user === state.user && !state.cloudReady) update({ error: '無法載入帳號收藏，請重新整理頁面。' })
    }, 20000)
    client.sendFavorite({ type: 'watch', session, id: ++nextId })
  }
  function receive(message) {
    if (!state.user || message.session !== state.user.session) return
    if (message.type === 'snapshot' && Array.isArray(message.entries)) {
      clearTimeout(watchTimer)
      update({ favorites: message.entries, cloudReady: true, error: '' })
    } else if (message.type === 'watchError') {
      clearTimeout(watchTimer)
      update({ favorites: [], cloudReady: false, error: memberError(message) })
    } else if (message.type === 'result' && pending?.id === message.id) {
      pending.finish(message.ok === true, message.code)
    }
  }
  function request(message) {
    const id = ++nextId
    return new Promise(resolve => {
      const timer = setTimeout(() => finish(false, 'unavailable'), 25000)
      function finish(ok, code) {
        clearTimeout(timer)
        pending = null
        resolve({ ok, code })
      }
      pending = { id, finish }
      try {
        if (!client.sendFavorite({ id, ...message })) finish(false, 'unavailable')
      } catch {
        finish(false, 'unavailable')
      }
    })
  }
  async function write(items, type) {
    const user = state.user
    if (!state.cloudReady || !user || operation) return false
    const task = operation = {}
    update({ busy: true, error: '' })
    try {
      // Sequential, idempotent saves allow safe retries after interrupted imports.
      for (const item of items) {
        if (operation !== task || user !== state.user || !state.cloudReady) return false
        const data = type === 'save' ? { entry: normalizePrompt(item) } : { favoriteId: item }
        const result = await request({ type, session: user.session, ...data })
        if (!result.ok) throw result
      }
      return task === operation && user === state.user
    } catch (error) {
      if (task === operation) update({ error: memberError(error) })
      return false
    } finally {
      if (operation === task) {
        operation = null
        update({ busy: false })
      }
    }
  }

  if (configured) {
    client.onFavorites(receive)
    client.subscribe(sessionChanged)
  }
  return {
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
