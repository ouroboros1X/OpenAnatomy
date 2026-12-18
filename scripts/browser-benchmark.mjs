import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {checkPhase3} from './browser-phase3.mjs'
import {checkPhase4} from './browser-phase4.mjs'
import {checkPhase5} from './browser-phase5.mjs'
import {checkPhase6} from './browser-phase6.mjs'
import {checkRescue} from './browser-rescue.mjs'
import { spawn, execFileSync } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:4174/')
if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1') {
  throw new Error('Use a local server at 127.0.0.1.')
}
const runs = Number(process.env.ATLAS_RUNS ?? 3)
const tickRate = Number(execFileSync('getconf', ['CLK_TCK'], { encoding: 'utf8' }))

async function browserSample(root) {
  const rows = (await Promise.all((await readdir('/proc')).filter(x => /^\d+$/.test(x))
    .map(async pid => {
      try {
        const s = await readFile('/proc/' + pid + '/stat', 'utf8')
        const f = s.slice(s.lastIndexOf(')') + 2).trim().split(/\s+/)
        return { pid: Number(pid), parent: Number(f[1]), ticks: +f[11] + +f[12] }
      } catch { return null }
    }))).filter(Boolean)
  const pids = new Set([root])
  while (true) {
    const old = pids.size
    for (const row of rows) if (pids.has(row.parent)) pids.add(row.pid)
    if (old === pids.size) break
  }
  const pss = await Promise.all([...pids].map(async pid => {
    try {
      const s = await readFile('/proc/' + pid + '/smaps_rollup', 'utf8')
      return { pid, kib: Number(s.match(/^Pss:\s+(\d+)/m)?.[1] ?? 0) }
    } catch { return null }
  }))
  return { time: performance.now(), pssKiB: pss.reduce((n, p) => n + (p?.kib ?? 0), 0),
    pssCoverage: pss.filter(Boolean).length + '/' + pids.size,
    ticks: Object.fromEntries(rows.filter(r => pids.has(r.pid)).map(r => [r.pid, r.ticks])) }
}

export async function connect(socketUrl) {
  const ws = new WebSocket(socketUrl)
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true })
    ws.addEventListener('error', reject, { once: true })
  })
  let id = 0
  const pending = new Map()
  const exceptions = []
  const network = []
  const consoleEntries = []
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data)
    if (message.method === 'Runtime.consoleAPICalled' && ['warning','error'].includes(message.params.type)) {
      consoleEntries.push({level:message.params.type,text:message.params.args.map(arg=>arg.value??arg.description??arg.type).join(' ')});
    }
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text)
    if (message.method?.startsWith('Network.') && ['Network.responseReceived','Network.loadingFailed'].includes(message.method)) {
      const p = message.params
      network.push({ url: p.response?.url, status: p.response?.status, error: p.errorText })
    }
    const callback = pending.get(message.id)
    if (!callback) return
    pending.delete(message.id)
    if (message.error) callback.reject(Error(message.error.message))
    else callback.resolve(message.result)
  })
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })
  async function evaluate(expression) {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
    return result.result.value
  }
  return { send, evaluate, close: () => ws.close(), exceptions, network, consoleEntries }
}

const frameProbe = `(() => {
  window.atlasProbe = { failGeometry: false, firstGeometry: null, lastGeometry: null, frames: [], rafCallbacks: 0, enabled: false, gl: null };
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function(data, ...rest) {
    if (window.atlasProbe.failGeometry && data?.chunk) {
      const hash = '0'.repeat(64);
      const url = '/atlas-assets/' + hash + '.bin';
      data = {...data, chunk:{...data.chunk, sha256:hash, url, gzip:url+'.gz'}};
    }
    return post.call(this,data,...rest);
  };
  const nativeRAF = window.requestAnimationFrame;
  window.requestAnimationFrame = function(callback) {
    return nativeRAF.call(window, function(timestamp) {
      const p = window.atlasProbe;
      if (p.enabled) p.rafCallbacks++;
      if (p.enabled && timestamp !== p.frames.at(-1)?.t) p.frames.push({t: timestamp, calls: 0, triangles: 0});
      return callback(timestamp);
    });
  };
  for (const type of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const method of ['drawElements', 'drawArrays']) {
      const original = type.prototype[method];
      if (!original) continue;
      type.prototype[method] = function(...args) {
        const probe = window.atlasProbe;
        if (this.canvas instanceof HTMLCanvasElement && this.canvas.isConnected) {
          probe.gl = this;
          if (method === 'drawElements' && args[1] > 2400) {
            const now = performance.now();
            probe.firstGeometry ??= now;
            probe.lastGeometry = now;
          }
          const frame = probe.frames.at(-1);
          if (probe.enabled && frame) {
            frame.calls++;
            if (args[0] === this.TRIANGLES) frame.triangles += (method === 'drawElements' ? args[1] : args[2]) / 3;
          }
        }
        return original.apply(this, args);
      };
    }
  }
})()`

export async function waitFor(evaluate, expression, attempts = 160) {
  for (let i = 0; i < attempts; i++) {
    const value = await evaluate(expression)
    if (value) return value
    await delay(250)
  }
  throw Error('Timed out waiting for ' + expression)
}

function summarize(before, after, frames) {
  const seconds = (after.time - before.time) / 1000
  const cpuTicks = Object.entries(after.ticks)
    .reduce((n, [pid, ticks]) => n + (before.ticks[pid] === undefined ? 0 : ticks - before.ticks[pid]), 0)
  const drawn = frames.filter(f => f.calls > 0)
  const samples = drawn.slice(1).map((f, i) => f.t - drawn[i].t).sort((a, b) => a - b)
  return { seconds, cpuPercentOneCore: cpuTicks / tickRate / seconds * 100,
    beforePssKiB: before.pssKiB, afterPssKiB: after.pssKiB, pssCoverage: after.pssCoverage,
    drawnFrames: drawn.length, fps: drawn.length / seconds,
    p95FrameIntervalMs: samples.length ? samples[Math.ceil(samples.length * .95) - 1] : null,
    drawCallsTypical: drawn.length ? drawn[Math.floor(drawn.length / 2)].calls : 0,
    submittedTrianglesTypical: drawn.length ? drawn[Math.floor(drawn.length / 2)].triangles : 0 }
}

async function measure(client, pid, duration = 8000) {
  await client.evaluate(`window.atlasProbe.frames = []; window.atlasProbe.rafCallbacks = 0; window.atlasProbe.enabled = true`)
  const before = await browserSample(pid)
  const gpu = []
  const command = process.env.ATLAS_NVIDIA === '1' ? spawn('nvidia-smi', [
    '--query-gpu=utilization.gpu,memory.used,memory.total', '--format=csv,noheader,nounits', '-l', '1'
  ], { stdio: ['ignore','pipe','ignore'] }) : null
  let nvOutput = ''
  command?.stdout.on('data', data => { nvOutput += data })
  command?.on('error', () => {})
  await delay(duration)
  const {frames,rafCallbacks} = await client.evaluate(`window.atlasProbe.enabled = false; ({frames:window.atlasProbe.frames,rafCallbacks:window.atlasProbe.rafCallbacks})`)
  const after = await browserSample(pid)
  command?.kill()
  for (const line of nvOutput.trim().split('\n')) {
    if (/^\d+, \d+, \d+$/.test(line)) gpu.push(line.split(', ').map(Number))
  }
  return { ...summarize(before, after, frames), rafCallbacks, nvidiaDeviceSamples: command ? gpu : undefined }
}

async function run() {
  const profile = await mkdtemp(join(tmpdir(), 'human-atlas-chrome-'))
  const hardware = process.env.ATLAS_GL === 'hardware'
  const graphics = hardware ? ['--enable-gpu', '--use-gl=angle', '--use-angle=gl']
    : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  const flags = ['--headless', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
    '--user-data-dir=' + profile, ...graphics, '--disable-background-networking',
    '--no-first-run', '--disable-extensions', 'about:blank']
  const chrome = spawn(process.env.ATLAS_CHROME ?? 'google-chrome', flags, { stdio: ['ignore','ignore','pipe'] })
  let chromeLog = ''
  chrome.stderr.on('data', data => { chromeLog = (chromeLog + data).slice(-4000) })
  let client
  try {
    let port
    for (let i = 0; i < 80; i++) {
      if (chrome.exitCode !== null) throw Error(chromeLog)
      try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break }
      catch { await delay(100) }
    }
    if (!port) throw Error(chromeLog)
    const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
    client = await connect(targets.find(t => t.type === 'page').webSocketDebuggerUrl)
    await client.send('Page.enable')
    await client.send('Runtime.enable')
    await client.send('Network.enable')
    await client.send('Network.setCacheDisabled', { cacheDisabled: true })
    const firstViewport=process.env.ATLAS_CAPTURE_VIEW==='phone'?{width:390,height:844}:{width:1280,height:800}
    await client.send('Emulation.setDeviceMetricsOverride', { ...firstViewport, deviceScaleFactor: 1, mobile: false })
    await client.send('Page.addScriptToEvaluateOnNewDocument', { source: frameProbe })
    await client.send('Page.navigate', { url: url.href })
    const { evaluate } = client
    await waitFor(evaluate, "document.title === 'Human Atlas'")
    if (!await evaluate('Boolean(window.atlasProbe)')) throw Error('The pre-navigation frame probe did not initialize.')
    const load = await waitFor(evaluate, `(() => {
      const error = document.querySelector('.loading.error');
      if (error) throw Error(error.textContent);
      if (!window.atlasProbe?.lastGeometry || document.querySelector('.loading')) return null;
      const p = window.atlasProbe;
      const gl = p.gl, debug = gl.getExtension('WEBGL_debug_renderer_info');
      const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
      const geometry=performance.getEntriesByName('atlas-geometry-response','measure').map(e=>e.detail);
      return {geometry,geometryEncoded:geometry.reduce((n,r)=>n+r.encoded,0),geometryTransfer:geometry.reduce((n,r)=>n+r.transfer,0),firstGeometryMs: p.firstGeometry, lastGeometryBeforeReadyMs: p.lastGeometry, readyObservedMs: performance.now(),
        renderer: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        glVersion: gl.getParameter(gl.VERSION),
        totalEncodedBody: entries.reduce((n,x)=>n+x.encodedBodySize,0),
        totalTransfer: entries.reduce((n,x)=>n+x.transferSize,0),
        resources: entries.map(x=>({path: new URL(x.name).pathname, body: x.encodedBodySize, transfer:x.transferSize, endMs:x.responseEnd}))};
    })()`)
    console.error('Ready on loopback in', Math.round(load.readyObservedMs), 'ms')
    await delay(1500)
    if (hardware && /SwiftShader|llvmpipe|softpipe/i.test(load.renderer)) {
      throw Error('Requested hardware rendering but Chrome reported ' + load.renderer)
    }
    const soakCycles=Number(process.env.ATLAS_SOAK_CYCLES??0)
    if(soakCycles>0){
      assert.ok(Number.isInteger(soakCycles)&&soakCycles<=120)
      const samples=[]
      await client.send('Performance.enable')
      const started=performance.now()
      for(let cycle=0;cycle<soakCycles;cycle++){
        const model=cycle%2===0?'female':'male'
        await evaluate(`(() => {
          const select=document.querySelector('[aria-label="Anatomical model"]');
          select.value=${JSON.stringify(model)};
          select.dispatchEvent(new Event('change',{bubbles:true}));
        })()`)
        await waitFor(evaluate,`document.querySelector('.identity-meta')?.textContent.includes(${JSON.stringify(model==='female'?'888':'2,234')}) &&
          !document.querySelector('.loading') && document.querySelector('canvas')`)
        await evaluate(`document.querySelector('[aria-label="Rotate body"]').click()`)
        const orbit=await measure(client,chrome.pid,3000)
        await evaluate(`document.querySelector('[aria-label="Pause rotation"]').click()`)
        await delay(8000)
        const memory=await browserSample(chrome.pid)
        const {metrics}=await client.send('Performance.getMetrics')
        samples.push({cycle,model,elapsedMs:performance.now()-started,pssKiB:memory.pssKiB,
          heapBytes:metrics.find(metric=>metric.name==='JSHeapUsedSize')?.value,
          domNodes:metrics.find(metric=>metric.name==='Nodes')?.value,orbit,
          canvasCount:await evaluate("document.querySelectorAll('.scene canvas').length")})
      }
      return {renderer:load.renderer,durationMs:performance.now()-started,samples,exceptions:client.exceptions,
        failedRequests:client.network.filter(entry=>entry.status>=400||entry.error)}
    }
    if(process.env.ATLAS_CAPTURE_VIEW && process.env.ATLAS_CAPTURE_BASELINE){
      await waitFor(evaluate,`performance.getEntriesByName('atlas-geometry-response','measure').length>=5`)
      await delay(1000)
      const shot=await client.send('Page.captureScreenshot',{format:'png'})
      await writeFile(join(process.env.ATLAS_CAPTURE_BASELINE,process.env.ATLAS_CAPTURE_VIEW+'.png'),Buffer.from(shot.data,'base64'))
      return {readyObservedMs:load.readyObservedMs,renderer:load.renderer,viewport:firstViewport}
    }
    if(process.env.ATLAS_CAPTURE_BASELINE){
      for(const [name,width,height] of [['desktop',1280,800],['phone',390,844]]){
        const started=await evaluate('performance.now()')
        await client.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
        if(name==='phone')await waitFor(evaluate,`innerWidth===${width}&&window.atlasProbe.lastGeometry>=${started}`)
        await delay(650)
        const shot=await client.send('Page.captureScreenshot',{format:'png'})
        await writeFile(join(process.env.ATLAS_CAPTURE_BASELINE,'before-'+name+'.png'),Buffer.from(shot.data,'base64'))
      }
      return {readyObservedMs:load.readyObservedMs,renderer:load.renderer}
    }
    if(process.env.ATLAS_RESCUE==='1'){
      const rescue=await checkRescue(client,waitFor,profile);
      const failed=Object.values(rescue.results).some(result=>result.status==='fail');
      if(process.env.ATLAS_EXPECT_BASELINE!=='1'&&(failed||client.exceptions.length))process.exitCode=1;
      return {url:url.href,...load,rescue,exceptions:client.exceptions,network:client.network,consoleEntries:client.consoleEntries};
    }
    if(process.env.ATLAS_PHASE5_ONLY==='1'){
      const phase5=await checkPhase5(client,waitFor)
      return {url:url.href,renderer:load.renderer,phase5,exceptions:client.exceptions,network:client.network}
    }
    if(process.env.ATLAS_PHASE6_ONLY==='1'){
      const phase6=await checkPhase6(client,waitFor)
      return {url:url.href,...load,phase6,exceptions:client.exceptions,network:client.network}
    }
    if(process.env.ATLAS_PHASE4_ONLY==='1'){
      const phase4=await checkPhase4(client,waitFor,profile)
      return {url:url.href,renderer:load.renderer,phase4,exceptions:client.exceptions,network:client.network}
    }
    if(process.env.ATLAS_PHASE3_ONLY==='1'){
      await client.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:profile})
      const phase3=await checkPhase3(client,waitFor,profile)
      return {url:url.href,...load,phase3,exceptions:client.exceptions}
    }
    if(process.env.ATLAS_QUALITY==='low'){

      await evaluate(`document.querySelector('[aria-label="Viewer tools"]').click()`)
      await waitFor(evaluate,`!!document.querySelector('.phase2-controls')`)
      await evaluate(`(() => {
        const input=[...document.querySelectorAll('.phase2-controls select')].find(s=>[...s.options].some(o=>o.value==='ultra'));
        input.value='low'; input.dispatchEvent(new Event('change',{bubbles:true}));
      })()`)
      for(const type of ['keyDown','keyUp'])await client.send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
      await waitFor(evaluate,`!document.querySelector('.phase2-controls')`)
    }
    const idle = await measure(client, chrome.pid, 4000)
    await evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent==='All').click()`)
    const fullCount=await evaluate(`fetch('/atlas-assets/catalog.json').then(r=>r.json()).then(c=>c.models.find(m=>m.id==='male').chunks)`)
    await waitFor(evaluate, `!document.querySelector('.loading') &&
      performance.getEntriesByName('atlas-geometry-response','measure').length>=${fullCount}`)
    const fullBodyBytes = await evaluate(`[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')]
      .reduce((n,e)=>n+e.encodedBodySize,0)+performance.getEntriesByName('atlas-geometry-response','measure')
      .reduce((n,e)=>n+e.detail.encoded,0)`)
    await evaluate(`document.querySelector('[aria-label="Rotate body"]').click()`)
    await delay(700)
    const orbit = await measure(client, chrome.pid)
    await evaluate(`document.querySelector('[aria-label="Pause rotation"]').click()`)
    await evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Skeleton').click()`)
    await evaluate(`document.querySelector('[aria-label="Rotate body"]').click()`)
    await delay(500)
    const skeletonOrbit = await measure(client, chrome.pid)
    await evaluate(`document.querySelector('[aria-label="Reset view and layers"]').click();
      document.querySelector('[aria-label="Search anatomy"]').click()`)
    await waitFor(evaluate, `!!document.querySelector('[aria-label="Search named anatomical structures"]')`)
    const searchStart=performance.now()
    await client.send('Input.insertText', { text: 'femur' })
    const result = await waitFor(evaluate, `Array.from(document.querySelectorAll('.search-result-name')).find(x=>x.textContent.toLowerCase().includes('femur'))?.textContent`)
    const searchResultsMs=performance.now()-searchStart
    await evaluate(`[...document.querySelectorAll('.search-result-name')].find(x=>x.textContent.toLowerCase().includes('femur')).click()`)
    await waitFor(evaluate, `document.querySelector('.detail-sheet .structure-title')?.textContent`)
    await evaluate(`document.querySelector('.detail-actions .primary-action').click()`)
    const isolated = await waitFor(evaluate, `!!document.querySelector('.detail-sheet.is-isolated')`)
    await evaluate(`document.querySelector('[aria-label="Reset view and layers"]').click()`)
    await delay(700)
    let canvasPick = null
    for (const yRatio of [.46,.50,.55,.39]) {
      const rect = await evaluate(`(() => {
        const { left, top, width, height } = document.querySelector('canvas').getBoundingClientRect();
        return { x: left + width * .5, y: top + height * ${yRatio} };
      })()`)
      for (const type of ['mousePressed','mouseReleased']) {
        await client.send('Input.dispatchMouseEvent', { type, ...rect, button: 'left', clickCount: 1 })
      }
      await delay(250)
      canvasPick = await evaluate(`document.querySelector('.detail-sheet .structure-title')?.textContent || null`)
      if (canvasPick) break
    }
    const pauseForPaint = () => delay(400)
    const selectModel = id => evaluate(`(() => {
      const input=document.querySelector('[aria-label="Anatomical model"]');
      input.value=${JSON.stringify(id)};
      input.dispatchEvent(new Event('change',{bubbles:true}));
    })()`)
    const click = text => evaluate(`(() => {
      const button=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===${JSON.stringify(text)});
      if(!button||button.disabled) throw Error('Button is missing or disabled.');
      button.click();
    })()`)
    const openSettings = async () => {
      await evaluate(`document.querySelector('[aria-label="Viewer tools"]').click()`)
      await waitFor(evaluate, `[...document.querySelectorAll('legend')].some(x=>x.textContent==='Section planes')`)
    }
    const closeSettings = async () => {
      await client.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
      await client.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27})
      await waitFor(evaluate,`![...document.querySelectorAll('legend')].some(x=>x.textContent==='Section planes')`)
    }
    const clickLabel = name => evaluate(`(() => {
      const label=[...document.querySelectorAll('label')].find(x=>x.textContent.trim()===${JSON.stringify(name)});
      if(!label) throw Error('Label is missing.');
      label.click();
    })()`)
    assert(canvasPick, 'Canvas picking returned no named structure')
    await evaluate(`document.querySelector('.detail-actions .secondary-action').click()`)
    await waitFor(evaluate,`document.querySelector('.detail-sheet .structure-title')?.textContent`)
    await evaluate(`document.querySelector('[aria-label="Reset view and layers"]').click()`)
    const beforeCameraDraw=await evaluate(`window.atlasProbe.lastGeometry`)
    const cameraStart=performance.now()
    await evaluate(`document.querySelector('[aria-label="front view"]').click()`)
    await waitFor(evaluate,`window.atlasProbe.lastGeometry>${beforeCameraDraw}`)
    const cameraDrawMs=performance.now()-cameraStart
    const beforeChanges=await client.send('Page.captureScreenshot',{format:'png'})
    await openSettings()
    await clickLabel('Sagittal')
    await clickLabel('Invert sagittal')
    await clickLabel('Orthographic projection')
    await click('X-ray opacity')
    await click('Save camera')
    await click('Restore camera')
    await closeSettings()
    await pauseForPaint()
    const afterChanges=await client.send('Page.captureScreenshot',{format:'png'})
    assert.notEqual(beforeChanges.data,afterChanges.data,'Projection and clipping did not change rendered output')
    await openSettings()
    const layerResult = await evaluate(`(() => {
      const select=[...document.querySelectorAll('fieldset select')].find(x=>x.options[0]?.textContent==='Select a system');
      select.value='skeletal'; select.dispatchEvent(new Event('change',{bubbles:true})); return true;
    })()`)
    assert(layerResult)
    await waitFor(evaluate,`document.querySelector('.phase2-controls')?.textContent.includes('296 structures removed')`)
    await click('Undo')
    await waitFor(evaluate,`document.querySelector('.phase2-controls')?.textContent.includes('0 structures removed')`)
    await click('Redo')
    await waitFor(evaluate,`document.querySelector('.phase2-controls')?.textContent.includes('296 structures removed')`)
    await click('Save dissection')
    await click('Restore all removed structures')
    await click('Restore saved dissection')
    await waitFor(evaluate,`document.querySelector('.phase2-controls')?.textContent.includes('296 structures removed')`)
    await click('Reset planes')
    await click('Reset materials')
    await closeSettings()
    await evaluate(`window.atlasProbe.failGeometry = true`)
    await selectModel('female')
    await waitFor(evaluate,`!!document.querySelector('.loading.error')`)
    await evaluate(`window.atlasProbe.failGeometry = false`)
    await click('Retry')
    await waitFor(evaluate,`!document.querySelector('.loading') && document.querySelector('.identity-meta')?.textContent.includes('888')`)
    await evaluate(`document.querySelector('[aria-label="Search anatomy"]').click()`)
    await waitFor(evaluate,`document.querySelector('[aria-label="Search named anatomical structures"]') !== null`)
    await client.send('Input.insertText',{text:'uterus'})
    const femaleResult=await waitFor(evaluate,`[...document.querySelectorAll('.search-result-name')].find(x=>x.textContent.toLowerCase().includes('uterus'))?.textContent`)
    const selectionStart=performance.now()
    await evaluate(`[...document.querySelectorAll('.search-result-name')].find(x=>x.textContent.toLowerCase().includes('uterus')).click()`)
    await waitFor(evaluate,`!!document.querySelector('.detail-sheet .structure-title')`)
    const localSelectionMs=performance.now()-selectionStart
    await waitFor(evaluate,`!document.querySelector('.loading')`)
    await selectModel('male')
    await waitFor(evaluate,`!document.querySelector('.loading') && document.querySelector('.identity-meta')?.textContent.includes('2,234')`)
    const afterModelSwitchPss=await browserSample(chrome.pid)
    let phase3=null
    if(process.env.ATLAS_PHASE3==='1'){
      await client.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:profile})
      phase3=await checkPhase3(client,waitFor,profile)
    }
    let mobile
    if (process.env.ATLAS_MOBILE === '1') {
      const checks = []
      for (const [width, height] of [[390,844],[320,568],[844,390]]) {
        await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true })
        try {
          await waitFor(evaluate, `document.querySelector('canvas')?.width === ${width} && document.querySelector('canvas')?.height === ${height}`, 24)
        } catch { /* Record the actual canvas dimensions below. */ }
        checks.push(await evaluate(`(() => {
          const canvas = document.querySelector('canvas').getBoundingClientRect();
          const dock = document.querySelector('.bottom-dock').getBoundingClientRect();
          return { viewport: [innerWidth, innerHeight], canvas: [canvas.width, canvas.height],
            dockInside: dock.left >= 0 && dock.top >= 0 && dock.right <= innerWidth && dock.bottom <= innerHeight,
            horizontalOverflow: document.documentElement.scrollWidth > innerWidth };
        })()`))
      }
      mobile = checks
    }
    return { url: url.href, ...load, fullBodyBytes, phase3, idle, orbit, skeletonOrbit, quality:process.env.ATLAS_QUALITY??'auto', afterModelSwitchPss:afterModelSwitchPss.pssKiB,
      interactions: { result, isolated, canvasPick, mobile, femaleResult, searchResultsMs, localSelectionMs, cameraDrawMs,
        clippingProjectionVisualChange:true, dissectionHistory:true, retryAfterNetworkFailure:true },
      exceptions: client.exceptions, network: client.network }
  } catch (error) {
    if (client) console.error('Browser diagnostic', await client.evaluate(
      `({title:document.title, loading:document.querySelector('.loading')?.innerText,
         canvas:!!document.querySelector('canvas'), first:window.atlasProbe?.firstGeometry})`
    ).catch(() => null), client.exceptions, client.network.filter(x => x.error || x.status >= 400))
    throw error
  } finally {
    client?.close()
    const closed = new Promise(resolve => chrome.once('close', resolve))
    chrome.kill()
    await Promise.race([closed, delay(1500)])
    await rm(profile, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 })
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) for (let i = 0; i < runs; i++) console.log(JSON.stringify({ run: i + 1, ...await run() }))
