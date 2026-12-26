// Publish the same initial lesson as the client, without a visitor or their favorites.
// The browser still mounts its own copy with live account and local storage state.
import { readFile, writeFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const vite = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
})
try {
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx')
  const lesson = renderToStaticMarkup(createElement(App))
  const html = await readFile('dist/index.html', 'utf8')
  const root = '<div id="root"></div>'
  if (!html.includes(root) || !lesson.includes('<h1') || !lesson.includes('id="lesson-content"')) {
    throw new Error('Expected an empty application mount point and a rendered introductory lesson')
  }
  await writeFile('dist/index.html', html.replace(root, () => `<div id="root">${lesson}</div>`))
} finally {
  await vite.close()
}
