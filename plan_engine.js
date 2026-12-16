// Brief Detour plan for the Inkworks engine: steer theta to the narration, overlay text.
(() => {
  const SP = window.__SP || 1.12;
  const W = window.__WORDS.map(w => ({ w: w.w, s: w.s / SP, e: w.e / SP }));
  const at = (txt, from = 0) => W.find(w => w.s >= from && w.w.toLowerCase().startsWith(txt)).s;
  const tHere = at('here'), tEvery = at('every', tHere), tOne = at('one'), tTwo = at('two'),
        tThree = at('three'), tFour = at('four', tThree), tCyl = at('four', tFour + 1),
        tAnd = at('and', tCyl + 2), tFollow = at('follow');
  const S = window.__sheet, st = S.state, ph = S.mech.phases;
  const ctl = S.kit.controls; ctl.autoRotate = false; ctl.enableDamping = false;
  const cam = S.kit.camera, R = S.kit.renderer, T3 = cam.position.constructor;
  const CAMK = window.__CAMK || 1.0, AIMY = window.__AIMY || 0.0, ORB = window.__ORB || 0.010;
  const tg0 = ctl.target.clone(), dir0 = cam.position.clone().sub(tg0).normalize();
  const D = cam.position.distanceTo(tg0) / 1.6 * CAMK;
  let tNow = 0; const v = new T3();
  const orig = R.render.bind(R);
  R.render = (sc, c) => {
    const a = ORB * tNow * 6.283 / 6.283 * 1.0, ca = Math.cos(a), sa = Math.sin(a);
    v.set(dir0.x * ca - dir0.z * sa, dir0.y, dir0.x * sa + dir0.z * ca);
    const z = tNow < 2.4 ? 0.5 + 0.5 * (1 - Math.pow(1 - tNow / 2.4, 3)) : 1;
    const aim = tg0.clone(); aim.y += AIMY;
    cam.position.copy(aim).addScaledVector(v, D * z); cam.lookAt(aim); ctl.target.copy(aim);
    if (window.__NOVO !== false && cam.view && cam.view.enabled) { cam.clearViewOffset(); }
    orig(sc, c);
  };
  document.querySelector('.fig-head') && (document.querySelector('.fig-head').style.display = 'none');
  const css = document.createElement('style');
  css.textContent = `
  @font-face{font-family:Arch;src:url(/fonts/Archivo.ttf);font-weight:100 900}
  @font-face{font-family:Cav;src:url(/fonts/Caveat.ttf)}
  #bd{position:fixed;inset:0;z-index:50;pointer-events:none;font-family:Arch}
  .hk{position:absolute;left:0;right:0;top:92px;text-align:center;transition:none}
  .hk span{display:inline-block;background:#fff;border-radius:10px;padding:2px 12px;margin:4px 0;font-weight:850;font-size:35px;letter-spacing:-.5px;line-height:1.1;box-shadow:0 2px 0 rgba(0,0,0,.08)}
  .brand{position:absolute;left:0;right:0;top:26px;text-align:center;font-weight:800;font-size:13px;letter-spacing:1px;color:#161b26}
  .brand i{display:block;margin:6px auto 0;width:max-content;background:#e0412f;color:#fff;border-radius:6px;padding:3px 9px;font-style:normal;font-size:11px}
  .step{position:absolute;left:0;right:0;top:86px;text-align:center}
  .step b{display:inline-block;color:#fff;border-radius:10px;padding:3px 14px;font-size:34px;font-weight:850;letter-spacing:-.3px}
  .step em{display:block;font-family:Cav;font-style:normal;font-size:34px;color:#161b26;margin-top:4px}
  .cap{position:absolute;left:16px;right:16px;bottom:58px;text-align:center;font-family:Cav;font-size:38px;color:#161b26;
       text-shadow:0 0 6px #fff,0 0 6px #fff,0 0 3px #fff}`;
  document.head.appendChild(css);
  const bd = document.createElement('div'); bd.id = 'bd';
  bd.innerHTML = `<div class="hk" id="hk"><span>YOUR ENGINE FIRES</span><br><span style="color:#e0412f">100 TIMES A SECOND</span></div>
    <div class="brand" id="br">BRIEF DETOUR<i>HOW IT WORKS INSIDE</i></div>
    <div class="step" id="sp"><b id="spb"></b><em id="spe"></em></div><div class="cap" id="cap"></div>`;
  document.body.appendChild(bd);
  const $ = id => document.getElementById(id);
  const ease = x => x < 0 ? 0 : x > 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * x);
  const eout = x => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3);
  const steps = [
    [tOne, tTwo, 0, '1 · SUCK', 'air + fuel in'],
    [tTwo, tThree, 1, '2 · SQUEEZE', 'squeezed tight'],
    [tThree, tFour, 2, '3 · BANG', 'spark → piston slammed down'],
    [tFour, tCyl, 3, '4 · BLOW', 'burnt gas out'],
  ];
  let thHere = null, th0 = 0, mode = '';
  st.input = 0.42; // ~3000 rpm for the hook
  window.__plan = (t) => {
    tNow = t;
    // ---- motion ----
    if (t < tHere) { st.slow = 12; st.playing = true; }
    else if (t < tOne) {
      if (thHere === null) { thHere = st.theta; th0 = Math.ceil((thHere + 360) / 720) * 720; st.input = 0.15; }
      st.playing = false; st.tween = null;
      st.theta = thHere + (th0 - thHere) * eout((t - tHere) / (tOne - 0.3 - tHere));
    } else if (t < tCyl) {
      const k = steps.findIndex(s => t >= s[0] && t < s[1]); const s = steps[k];
      st.playing = false; st.tween = null;
      st.theta = th0 + 180 * k + 180 * ease((t - s[0]) / Math.max(0.6, (s[1] - s[0]) * 0.8));
    } else { if (mode !== 'run') { mode = 'run'; st.theta = th0 + 720; } st.playing = true; st.slow = 24; }
    // ---- text ----
    $('hk').style.display = t < tHere ? '' : 'none';
    $('br').style.opacity = t < tHere ? 0 : 1;
    const k = steps.findIndex(s => t >= s[0] && t < s[1]);
    let lbl = null;
    if (k >= 0) lbl = [steps[k][3], steps[k][4], ph[steps[k][2]].color];
    else if (t >= tEvery && t < tOne) lbl = ['4 JOBS', 'every piston, every cycle', '#161b26'];
    else if (t >= tCyl && t < tAnd) lbl = ['TAKE TURNS', 'firing order 1-3-4-2', '#161b26'];
    else if (t >= tAnd && t < tFollow) lbl = ['UP + DOWN → SPIN', 'the crankshaft turns your wheels', '#161b26'];
    else if (t >= tFollow) lbl = ['FOLLOW FOR MORE', 'how your car works', '#e0412f'];
    $('sp').style.display = lbl ? '' : 'none';
    if (lbl) { const c = typeof lbl[2] === 'number' ? '#' + lbl[2].toString(16).padStart(6, '0') : lbl[2];
      $('spb').textContent = lbl[0]; $('spb').style.background = c; $('spe').textContent = lbl[1];
      const p = steps.find(s => s[0] <= t && t < s[0] + 0.25); $('spb').style.transform = p ? `scale(${1 + 0.12 * (1 - (t - p[0]) / 0.25)})` : ''; }
    let i = W.findIndex(w => w.s > t) - 1; if (i < 0) i = t < W[0].s ? -1 : W.length - 1;
    if (i >= 0 && t < W[i].e + 0.6) { const a = Math.floor(i / 4) * 4; $('cap').textContent = W.slice(a, a + 4).map(w => w.w).join(' '); }
    else $('cap').textContent = '';
  };
})();
