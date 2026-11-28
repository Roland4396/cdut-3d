// Against a production vite preview; Playwright may come from an external QA
// installation. No browser dependency is needed to build or serve the exhibit.
import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '/usr/bin/google-chrome',
  // This is a draw/program audit, not a compositor throughput benchmark.
  // Keep headless SwiftShader within the memory budget of a small CI worker.
  args: [
    '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-gpu-watchdog',
    '--in-process-gpu', '--disable-gpu-compositing', '--disable-gpu-rasterization',
    '--renderer-process-limit=1', '--num-raster-threads=1',
  ],
})
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(() => {
    window.shaderCounts = { compileShader: 0, linkProgram: 0 }
    for (const key of Object.keys(window.shaderCounts)) {
      const original = WebGL2RenderingContext.prototype[key]
      WebGL2RenderingContext.prototype[key] = function (...args) {
        window.shaderCounts[key]++
        return original.apply(this, args)
      }
    }
  })
  const url = new URL(process.argv[2] || 'http://localhost:4173/cdut-3d/')
  url.searchParams.set('audit', '1')
  await page.goto(url.href, { timeout: 120000 })
  await page.waitForFunction(() => window.__cdut, null, { timeout: 120000 })
  const result = await page.evaluate(() => {
    const { scene, state } = window.__cdut
    const measure = () => {
      scene.render()
      return { ...scene.metrics(), ...window.shaderCounts }
    }
    const gl = document.querySelector('canvas').getContext('webgl2')
    const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
    const fingerprint = () => {
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      let value = 2166136261
      for (let i = 0; i < pixels.length; i += 97) value = Math.imul(value ^ pixels[i], 16777619)
      return (value >>> 0).toString(16)
    }
    const change = (n, clay = true) => {
      scene.palette(clay, Object.fromEntries(Object.keys(state).map((id) => [id, n])))
      return measure()
    }
    const steady = measure(),
      normalAllVisited = change(2, false),
      plaster = change(0),
      plasterPixels = fingerprint(),
      celadon = change(1),
      celadonPixels = fingerprint(),
      allFlags = change(2),
      audit = scene.audit(),
      plasterAgain = change(0)
    // Preserve the pixel repeatability check before the style / mood cycle.
    const pixelsAtRest = { plaster: plasterPixels, celadon: celadonPixels, plasterAgain: fingerprint() }
    const editions = {}
    for (const id of [
      'maquette',
      'lego',
      'shanshui',
      'anime',
      'papercut',
      'holo',
      'autumn',
      'snow',
      'maquette',
    ]) {
      scene.setStyle(id)
      if (id === 'lego') scene.playBuildUp()
      scene.twilight(false, true)
      scene.palette(false, {})
      scene.render() // refresh the cached shadow map if the planting ensemble changed
      editions[id] = measure()
      scene.twilight(true, true)
      change(2)
      scene.twilight(false, true)
    }
    const end = measure()
    return {
      renderer: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      steady,
      normalAllVisited,
      plasterAgain,
      pixels: pixelsAtRest,
      editions,
      end,
      studs: scene.audit().roofStuds,
      plaster,
      celadon,
      allFlags,
      audit,
      planting: scene.planting,
      released: scene.dispose(),
    }
  })
  assert.ok(result.steady.calls <= 93)
  assert.equal(result.steady.programs, 6)
  for (const [id, m] of Object.entries(result.editions)) {
    assert.ok(m.calls <= result.steady.calls + 6, id + ': draw budget')
    assert.equal(m.compileShader, result.steady.compileShader, id + ': new shader')
    assert.equal(m.linkProgram, result.steady.linkProgram, id + ': new program')
  }
  assert.equal(result.end.compileShader, result.steady.compileShader)
  assert.equal(result.end.linkProgram, result.steady.linkProgram)
  assert.ok(result.studs > 0)
  for (const state of [result.plaster, result.celadon, result.allFlags]) {
    assert.equal(state.compileShader, result.steady.compileShader)
    assert.equal(state.linkProgram, result.steady.linkProgram)
  }
  assert.equal(result.pixels.plaster, result.pixels.plasterAgain)
  assert.notEqual(result.pixels.plaster, result.pixels.celadon)
  assert.equal(result.normalAllVisited.calls, result.steady.calls)
  assert.equal(result.plaster.calls, result.steady.calls)
  assert.equal(result.allFlags.calls - result.steady.calls, 4)
  assert.equal(result.audit.seated, 34)
  assert.equal(result.audit.flags, 34)
  assert.equal(result.audit.missed.length, 0)
  assert.ok(result.audit.pointLights <= 8)
  assert.equal(result.audit.shadowPointLights, 0)
  assert.equal(result.planting.collisions, 0)
  for (const key of ['geometries', 'textures', 'programs']) assert.equal(result.released[key], 0)
  assert.deepEqual(errors, [])
  console.log(JSON.stringify(result, null, 2))
} finally {
  await browser.close()
}
