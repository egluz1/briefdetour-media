// Brief Detour vertical recorder for Inkworks pages (virtual clock, no cursor, no UI)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const CLOCK = `
(() => {
  const realNow = performance.now.bind(performance);
  let vt = realNow();
  const dateOffset = Date.now() - vt;
  const queue = new Map(); let nextId = 1;
  const timers = new Map(); let tid = 1;
  performance.now = () => vt;
  Date.now = () => Math.round(dateOffset + vt);
  window.requestAnimationFrame = (cb) => { const id = nextId++; queue.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { queue.delete(id); };
  window.setTimeout = (fn, ms = 0, ...a) => { const id = tid++; timers.set(id, { at: vt + (+ms || 0), fn, a }); return id; };
  window.clearTimeout = (id) => { timers.delete(id); };
  window.__step = (dtMs) => {
    vt += dtMs;
    const due = [...timers.entries()].filter(([, t]) => t.at <= vt).sort((x, y) => x[1].at - y[1].at);
    for (const [id, t] of due) { timers.delete(id); try { t.fn(...t.a); } catch (e) { console.error(e); } }
    const cbs = [...queue.values()]; queue.clear();
    for (const cb of cbs) { try { cb(vt); } catch (e) { console.error(e); } }
    for (const an of document.getAnimations()) {
      if (an.__v0 === undefined) { an.__v0 = vt; an.pause(); }
      const t = vt - an.__v0, end = an.effect ? an.effect.getComputedTiming().endTime : 0;
      if (t >= end) an.finish(); else an.currentTime = t;
    }
  };
})();
`;
const HIDE = `.fig-foot,.toggles,.status,.fig-title,.orbit-hint{display:none!important}
body[data-layout="figure"] .card,.fig{inset:0!important;border-radius:0!important}
.fig{padding:0 24px!important;justify-content:flex-start!important;padding-top:%TOP%px!important}`;
(async () => {
  const [url, out, secs, fps, top, setup] = process.argv.slice(2);
  const FPS = +fps || 30, N = Math.round((+secs) * FPS);
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 });
  const errs = []; pg.on('pageerror', e => errs.push(String(e)));
  await pg.addInitScript(CLOCK);
  await pg.goto(url, { waitUntil: 'networkidle' });
  await pg.waitForFunction('window.__sheet !== undefined', null, { timeout: 30000, polling: 100 });
  await pg.addStyleTag({ content: HIDE.replace('%TOP%', top || '230') });
  await pg.evaluate('document.fonts.ready'); await pg.waitForTimeout(500);
  for (let i = 0; i < 3; i++) await pg.evaluate(dt => window.__step(dt), 0.001);
  await pg.evaluate('window.__sheet.layout()');
  if (setup) { const fs=require('fs'); for (const f of setup.split(',')) await pg.evaluate(fs.readFileSync(f,'utf8')); }
  const ff = spawn('ffmpeg', ['-v','error','-y','-f','image2pipe','-framerate',String(FPS),'-c:v','mjpeg','-i','-',
    '-vf','scale=1080:1920:flags=lanczos','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-r',String(FPS),'-movflags','+faststart', out]);
  const t0 = Date.now(); const log = [];
  for (let n = 0; n < N; n++) {
    await pg.evaluate(t => { window.__plan && window.__plan(t); }, n / FPS);
    await pg.evaluate(dt => window.__step(dt), 1000 / FPS);
    log.push(await pg.evaluate('(() => { const s = window.__sheet.state; return [s.theta, s.focus, s.playing?1:0]; })()'));
    const buf = await pg.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (n % 60 === 0) console.log(n, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  require('fs').writeFileSync(out + '.state.json', JSON.stringify(log));
  console.log('done', N, 'frames', ((Date.now() - t0) / 1000).toFixed(1) + 's', 'errors', errs.slice(0, 3));
  await b.close();
})();
