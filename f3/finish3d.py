#!/usr/bin/env python3
"""Finish a Blender 3D reel: captions + hook + labels (ASS), narration (sped by SP), music bed, synthesized SFX.
usage: python3 finish3d.py spec.json
spec: {video, narr, words, music, out, sp, tail, hook:[l1,l2], labels:[[t0,t1,text,color]], sfx:[{type,t,dur,gain}],
       fix:{word:replacement}}  (label/sfx times are in output seconds)"""
import json, sys, subprocess, wave, math, os
import numpy as np

C = dict(ink='261B16', red='2F41E0', blue='E17D2F', ochre='048ED9', white='FFFFFF')
SR = 48000

def ass_time(t):
    t = max(0, t); h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"

def build_ass(spec, dur):
    sp = spec['sp']; W = json.load(open(spec['words'])); fix = spec.get('fix', {})
    words = [dict(w=fix.get(w['w'], w['w']), s=w['s'] / sp, e=w['e'] / sp) for w in W]
    hd = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Hook,Montserrat ExtraBold,92,&H00{C['ink']},&H00000000,&H00{C['white']},&H00000000,0,0,0,0,100,100,0,0,3,16,0,8,50,50,170,1
Style: Label,Montserrat ExtraBold,70,&H00{C['white']},&H00000000,&H00{C['ink']},&H00000000,0,0,0,0,100,100,0,0,3,14,0,8,50,50,250,1
Style: Brand,Montserrat ExtraBold,34,&H00{C['ink']},&H00000000,&H00{C['white']},&H00000000,0,0,0,0,100,100,3,0,1,0,0,8,50,50,96,1
Style: Badge,Montserrat ExtraBold,26,&H00{C['white']},&H00000000,&H00{C['red']},&H00000000,0,0,0,0,100,100,2,0,3,8,0,8,50,50,148,1
Style: Cap,Caveat,88,&H00{C['ink']},&H00000000,&H00{C['white']},&H00000000,1,0,0,0,100,100,0,0,1,7,0,2,60,60,250,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = []
    hook_end = spec.get('hook_end', 2.4)
    l1, l2 = spec['hook']
    ev.append(f"Dialogue: 2,{ass_time(0)},{ass_time(hook_end)},Hook,,0,0,170,,{l1}")
    ev.append(f"Dialogue: 2,{ass_time(0)},{ass_time(hook_end)},Hook,,0,0,300,,{{\\1c&H00{C['red']}&}}{l2}")
    ev.append(f"Dialogue: 1,{ass_time(hook_end)},{ass_time(dur)},Brand,,0,0,96,,BRIEF DETOUR")
    ev.append(f"Dialogue: 1,{ass_time(hook_end)},{ass_time(dur)},Badge,,0,0,148,,HOW IT WORKS INSIDE")
    for t0, t1, txt, col in spec['labels']:
        pop = "{\\fscx112\\fscy112\\t(0,180,\\fscx100\\fscy100)}"
        ev.append(f"Dialogue: 1,{ass_time(t0)},{ass_time(t1)},Label,,0,0,250,,{pop}{{\\3c&H00{C[col]}&}}{txt}")
    # captions: chunks of up to 4 words, break after punctuation
    chunks, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) == 4 or w['w'][-1:] in '.,?!':
            chunks.append(cur); cur = []
    if cur: chunks.append(cur)
    for i, ch in enumerate(chunks):
        t0 = ch[0]['s']; t1 = chunks[i + 1][0]['s'] if i + 1 < len(chunks) else ch[-1]['e'] + 0.4
        t1 = min(t1, ch[-1]['e'] + 0.6)
        txt = ' '.join(w['w'] for w in ch)
        ev.append(f"Dialogue: 0,{ass_time(max(t0, hook_end if t0 < hook_end else t0))},{ass_time(t1)},Cap,,0,0,250,,{txt}")
    return hd + "\n".join(ev) + "\n"

def env(n, a=0.002, r=0.1):
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(r, 1e-4))

def synth(events, dur, seed=3):
    rng = np.random.default_rng(seed); N = int((dur + 1) * SR); out = np.zeros(N)
    def put(sig, t, g):
        i = int(t * SR); e = min(N, i + len(sig))
        if e > i: out[i:e] += sig[:e - i] * g
    for ev in events:
        k, t, d, g = ev['type'], ev['t'], ev.get('dur', 0.3), ev.get('gain', 1.0)
        n = int(d * SR); tt = np.arange(n) / SR
        if k == 'whoosh':
            nz = rng.standard_normal(n); nz = np.convolve(nz, np.ones(40) / 40, 'same')
            sh = np.sin(np.pi * np.clip(tt / d, 0, 1)) ** 2; put(nz * sh * 0.5, t, g)
        elif k == 'click':
            s = (rng.standard_normal(n) * env(n, 0.0005, 0.008) * 0.8 + np.sin(2 * np.pi * 2400 * tt) * env(n, 0.0005, 0.02) * 0.5)
            put(s, t, g)
        elif k == 'clack':
            s = (np.sin(2 * np.pi * 900 * tt) * env(n, 0.0005, 0.03) + np.sin(2 * np.pi * 1700 * tt) * env(n, 0.0005, 0.02) * 0.6
                 + rng.standard_normal(n) * env(n, 0.0005, 0.01) * 0.5)
            put(s * 0.9, t, g)
        elif k == 'thump':
            f = 70 * np.exp(-tt * 6) + 40; s = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.12)
            put(s, t, g)
        elif k == 'hiss':
            nz = rng.standard_normal(n); nz = nz - np.convolve(nz, np.ones(8) / 8, 'same')
            sh = np.minimum(1, tt / 0.2) * np.minimum(1, (d - tt) / 0.15); put(nz * sh * 0.25, t, g)
        elif k == 'blips':
            for j in range(int(d * 6)):
                tj = t + j / 6 + rng.uniform(0, 0.08); m = int(0.06 * SR); tm = np.arange(m) / SR
                put(np.sin(2 * np.pi * (500 + 900 * tm / 0.06) * tm) * env(m, 0.001, 0.02) * 0.35, tj, g)
        elif k == 'whir':
            f0, f1 = ev.get('f0', 180), ev.get('f1', 420)
            f = f0 + (f1 - f0) * np.clip(tt / max(0.4, d * 0.4), 0, 1); ph = 2 * np.pi * np.cumsum(f) / SR
            s = (np.sin(ph) * 0.5 + np.sin(2 * ph) * 0.25 + np.sign(np.sin(ph * 0.5)) * 0.08)
            sh = np.minimum(1, tt / 0.15) * np.minimum(1, (d - tt) / 0.2); put(s * sh * 0.3, t, g)
        elif k == 'rumble':
            ph = 2 * np.pi * np.cumsum(np.full(n, 38.0)) / SR; puls = 0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 13 * tt))
            nz = np.convolve(rng.standard_normal(n), np.ones(60) / 60, 'same')
            s = (np.sin(ph) * 0.6 + nz * 1.5) * puls; sh = np.minimum(1, tt / 0.25) * np.minimum(1, (d - tt) / 0.4)
            put(s * sh * 0.45, t, g)
        elif k == 'ratchet':
            rate = ev.get('rate', 12)
            for j in range(int(d * rate)):
                m = int(0.02 * SR); tm = np.arange(m) / SR
                put((rng.standard_normal(m) * 0.5 + np.sin(2 * np.pi * 3000 * tm)) * env(m, 0.0003, 0.004) * 0.5, t + j / rate, g)
    out = np.tanh(out * 1.2) * 0.8
    return out

def main():
    spec = json.load(open(sys.argv[1])); sp = spec['sp']; tail = spec.get('tail', 0.8)
    nd = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', spec['narr']]))
    dur = nd / sp + tail
    base = os.path.splitext(spec['out'])[0]
    open(base + '.ass', 'w').write(build_ass(spec, dur))
    sfx = synth(spec.get('sfx', []), dur)
    with wave.open(base + '_sfx.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(sfx, -1, 1) * 32767).astype(np.int16).tobytes())
    fc = (f"[0:v]ass={base}.ass:fontsdir={spec.get('fonts', 'fonts')}[v];"
          f"[1:a]atempo={sp},loudnorm=I=-15:TP=-1.5[n];"
          f"[2:a]atrim=0:{dur:.2f},afade=t=in:d=0.3,afade=t=out:st={dur - 1.2:.2f}:d=1.2,volume={spec.get('music_gain', 0.13)}[m];"
          f"[3:a]volume={spec.get('sfx_gain', 0.55)}[s];[n][m][s]amix=inputs=3:duration=longest:normalize=0[a]")
    cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-y', '-i', spec['video'], '-i', spec['narr'], '-i', spec['music'], '-i', base + '_sfx.wav',
           '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-t', f"{dur:.2f}", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
           '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', spec['out']]
    subprocess.run(cmd, check=True)
    print('done', spec['out'], round(dur, 2))

if __name__ == '__main__':
    main()
