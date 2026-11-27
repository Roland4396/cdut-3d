// Run the same placement code as the SVG, independently of a DOM/screenshot.
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { labels, auditLabels } = await server.ssrLoadModule(
    '/src/components/visual/cdut-plan-labels.ts',
  )
  const { venues } = await server.ssrLoadModule('/src/components/visual/cdut-guide.ts')
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => venues.filter((v) => v.group === i).length),
    [6, 11, 5, 8],
  )
  assert.equal(new Set(labels.map((l) => l.id)).size, 30)
  const result = auditLabels(labels)
  assert.deepEqual(result, { labels: 30, overlaps: 0, dots: 0, clips: 0 })
  console.log(JSON.stringify(result))
} finally {
  await server.close()
}
