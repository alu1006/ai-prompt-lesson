import test from 'node:test'
import assert from 'node:assert/strict'
import { createMemberStore } from '../src/account/memberStore.js'

function harness() {
  const requests = []
  let session, message, opened = 0
  const store = createMemberStore({
    subscribe(fn) { session = fn; fn({ status: 'connecting' }) },
    onFavorites(fn) { message = fn },
    sendFavorite(m) { requests.push(m); return true },
    open() { opened++ },
  })
  const account = id => session(id ? { status: 'member', session: id, name: '阿盧' } : { status: 'guest' })
  const snapshot = (id, entries = []) => message({ type: 'snapshot', session: id, entries })
  const finish = (m, ok = true) => message({ type: 'result', session: m.session, id: m.id, ok })
  return { account, snapshot, requests, message, finish, store, read: store.getSnapshot, opened: () => opened }
}
const prompt = { title: '我的提示詞', prompt_zh: '紫色', prompt_en: ' purple ', tags: [], selection: { private: true } }

test('unregistered hosts remain local and have no working cloud actions', async () => {
  const store = createMemberStore(undefined)
  assert.equal(store.getSnapshot().configured, false)
  assert.equal(store.getSnapshot().authReady, true)
  assert.equal(await store.getSnapshot().save(prompt), false)
})

test('login and logout both use the main-site panel, including when cloud access fails', async () => {
  const h = harness()
  assert.equal(h.read().authReady, false)
  h.account(null)
  h.read().login()
  h.account('a')
  assert.equal(h.requests[0].type, 'watch')
  h.message({ type: 'watchError', session: 'a', code: 'permission-denied' })
  assert.match(h.read().error, /雲端/)
  assert.equal(h.read().cloudReady, false)
  h.read().logout()
  assert.equal(h.opened(), 2)
  h.account(null)
  assert.equal(h.read().error, '')
})

test('only current snapshot is visible, and previous account responses are ignored', () => {
  const h = harness()
  h.account('a')
  h.snapshot('a', [prompt])
  assert.equal(h.read().favorites.length, 1)
  h.account('b')
  assert.deepEqual(h.read().favorites, [])
  assert.equal(h.read().cloudReady, false)
  h.snapshot('a', [prompt])
  assert.deepEqual(h.read().favorites, [])
  h.snapshot('b')
  assert.equal(h.read().cloudReady, true)
  h.account(null)
  h.snapshot('b', [prompt])
  assert.equal(h.read().user, null)
  assert.deepEqual(h.read().favorites, [])
})

test('save sends normalized prompt only, concurrent removal is blocked and write errors are shown', async () => {
  const h = harness()
  h.account('a')
  h.snapshot('a')
  const save = h.read().save(prompt)
  const request = h.requests.at(-1)
  assert.equal(request.type, 'save')
  assert.equal(request.entry.prompt_en, 'purple')
  assert.equal('selection' in request.entry, false)
  assert.equal(await h.read().remove('id'), false)
  h.finish(request)
  assert.equal(await save, true)
  const remove = h.read().remove('id')
  assert.equal(h.requests.at(-1).favoriteId, 'id')
  h.finish(h.requests.at(-1), false)
  assert.equal(await remove, false)
  assert.match(h.read().error, /未完成/)
  assert.equal(h.read().busy, false)
})

test('import stops on logout and never writes the remaining prompts into the next account', async () => {
  const h = harness()
  const local = [prompt, prompt]
  h.account('a')
  h.snapshot('a')
  const importing = h.read().importPrompts(local)
  const last = h.requests.at(-1)
  h.account(null)
  h.account('b')
  h.snapshot('b')
  h.finish(last)
  assert.equal(await importing, false)
  assert.equal(h.read().busy, false)
  assert.equal(h.requests.filter(x => x.type === 'save').length, 1)
  assert.equal(local.length, 2)
  assert.equal(h.read().error, '')
})
