#!/usr/bin/env python3
"""One command = one finished BATTLE episode.

python3 make_ep.py [--ep N] [--seed S] [--winner red|blue|yellow] [--line1 TXT] [--line2 TXT] [--no-coldopen]

Reads/updates state.json next to this file. Writes to out/ep_NN/:
  s2_battle_NN_<color>.mp4  (1080x1920, 30fps, cold open + full match)
  s2_battle_NN_cover.png / .jpg
  meta.json  (seed, winner, timeline, cold-open choice, facts for the caption)
"""
import argparse, json, os, subprocess, sys, shutil

K = os.path.dirname(os.path.abspath(__file__))
NAMES = ['RED', 'BLUE', 'YELLOW']
LOWER = ['red', 'blue', 'yellow']
ULT = ['OVERDRIVE', 'HUNTER SWARM', 'FREEZE']
COLS = ['#FF6B81', '#7FF6FF', '#FFD166']


def run(cmd, **kw):
    print('+', ' '.join(map(str, cmd)), flush=True)
    return subprocess.run(cmd, check=True, cwd=K, **kw)


STATE = os.environ.get('STATE_PATH', os.path.join(K, 'state.json'))


def load_state():
    with open(STATE) as f:
        return json.load(f)


def save_state(st):
    with open(STATE, 'w') as f:
        json.dump(st, f, indent=1, ensure_ascii=False)


def pick_seed(st, want):
    pool = [json.loads(l) for l in open(os.path.join(K, os.environ.get('POOL', 'pool.jsonl'))) if l.strip()]
    used = set(st['used_seeds'])
    if want is None:  # rotate: colour with fewest season wins, never the same as last episode
        wins = [sum(1 for e in st['episodes'] if e['winner'] == c) for c in range(3)]
        last = st['episodes'][-1]['winner'] if st['episodes'] else -1
        order = sorted([c for c in range(3) if c != last], key=lambda c: (wins[c], c))
        cands_by = {c: [x for x in pool if x['w'] == c and x['sd'] not in used] for c in range(3)}
        want = next((c for c in order if cands_by[c]), None)
        if want is None:
            sys.exit('seed pool exhausted: run  node search.js <from> <to> >> pool.jsonl  (e.g. 1000 1400)')
    cands = [x for x in pool if x['w'] == want and x['sd'] not in used]
    if not cands:
        sys.exit(f'no unused {LOWER[want]} seed left: run  node search.js 1000 1400 >> pool.jsonl')
    cands.sort(key=lambda x: (x['m3'], -x['ch']))  # comebacks first, then most lead changes
    return cands[0]


def pick_coldopen(tl):
    """1-second teaser: an ultimate that lands before the final KO, ideally fired by a ball that is behind."""
    winT = tl['winT']
    best = None
    for t, typ, c, *p in tl['events']:
        if typ != 'ult' or c < 0 or t < 8 or t + 1.3 > winT:
            continue
        behind = p[c] < max(p[i] for i in range(3) if i != c)
        score = (2 if c == tl['winner'] else 0) + (1 if behind else 0) + t / 100  # later = closer to the climax
        if best is None or score > best[0]:
            best = (score, t, c, behind, p)
    if best is None:
        return None
    _, t, c, behind, p = best
    start = round(t + 0.1, 2)
    return {'start': start, 'len': 1.0, 'ult_t': t, 'color': c, 'behind': behind, 'pcts': p}


def overlay_png(path, line1, line2):
    html = os.path.join(os.path.dirname(path), 'ov.html')
    open(html, 'w').write("""<html><body style="margin:0;background:transparent"><canvas id="c" width="1080" height="1920"></canvas><script>
const c=document.getElementById('c'),x=c.getContext('2d');x.scale(2,2);
const F='"Inter","Segoe UI","Helvetica Neue",Arial,sans-serif';
const g=x.createLinearGradient(0,760,0,800);g.addColorStop(0,'rgba(5,5,8,0)');g.addColorStop(0.9,'rgba(5,5,8,0.95)');g.addColorStop(1,'rgba(5,5,8,0.95)');
x.fillStyle=g;x.fillRect(0,760,540,200);
function fit(s,sz,max){x.font=`900 ${sz}px ${F}`;while(x.measureText(s).width>max&&sz>10){sz--;x.font=`900 ${sz}px ${F}`;}return sz;}
function t(s,y,sz,col,blur){sz=fit(s,sz,500);x.textAlign='center';x.textBaseline='middle';
 x.shadowColor=col;x.shadowBlur=blur;x.fillStyle=col;x.fillText(s,270,y);x.shadowBlur=0;x.fillStyle='#fff';x.globalAlpha=.35;x.fillText(s,270,y);x.globalAlpha=1;}
t(%s,835,44,%s,22);t(%s,885,21,'#ffffff',10);
</script></body></html>""" % (json.dumps(line1), json.dumps(COLOR_HEX), json.dumps(line2)))
    js = os.path.join(os.path.dirname(path), 'ov.js')
    open(js, 'w').write("""let PW;try{PW=require('playwright')}catch(e){PW=require('/opt/npm-tools/node_modules/playwright')}
const fs=require('fs');const o=fs.existsSync('/usr/bin/google-chrome')?{executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}:{args:['--no-sandbox']};
(async()=>{const b=await PW.chromium.launch(o);const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://%s');await p.waitForTimeout(300);await p.screenshot({path:'%s',omitBackground:true});await b.close();})();""" % (html, path))
    run(['node', js])


COLOR_HEX = '#FFD166'


def main():
    global COLOR_HEX
    ap = argparse.ArgumentParser()
    ap.add_argument('--ep', type=int)
    ap.add_argument('--seed', type=int)
    ap.add_argument('--winner', choices=LOWER)
    ap.add_argument('--line1')
    ap.add_argument('--line2')
    ap.add_argument('--no-coldopen', action='store_true')
    ap.add_argument('--clean-open', type=float, default=0, help='hide rules/POWER/ULT HUD for the first N seconds (A/B, e.g. 3)')
    ap.add_argument('--empty', action='store_true', help='arena starts blank (tiles conquered live); uses pool_empty.jsonl')
    ap.add_argument('--hook1', help='bottom hook line 1, shown from frame 0')
    ap.add_argument('--hook2', help='bottom hook line 2')
    ap.add_argument('--hook-t', type=float, default=3)
    ap.add_argument('--dry', action='store_true', help='do not record the episode in state.json')
    a = ap.parse_args()

    if a.empty:
        os.environ['EMPTY'] = '1'; os.environ.setdefault('POOL', 'pool_empty.jsonl')
    st = load_state()
    ep = a.ep or st['ep_next']
    if a.seed is not None:
        tl = json.loads(subprocess.check_output(['node', 'timeline.js', str(a.seed)], cwd=K))
        seed, winner = a.seed, tl['winner']
    else:
        cand = pick_seed(st, LOWER.index(a.winner) if a.winner else None)
        seed = cand['sd']
        tl = json.loads(subprocess.check_output(['node', 'timeline.js', str(seed)], cwd=K))
        winner = tl['winner']
    if winner is None:
        sys.exit(f'seed {seed} has no winner')

    out = os.path.join(K, 'out', f'ep_{ep:02d}')
    os.makedirs(out, exist_ok=True)
    env = dict(os.environ, EP=str(ep), CTA='0')
    if a.clean_open:
        env['CLEAN'] = str(a.clean_open)
    if a.hook1: env['HOOK1'] = a.hook1
    if a.hook2: env['HOOK2'] = a.hook2
    run(['node', 'render.js', 'game.html', str(seed), out, 'render'], env=env)
    run([sys.executable, 'audio.py', os.path.join(out, 'sound.json'), os.path.join(out, 'audio.wav')])

    co = None if a.no_coldopen else pick_coldopen(tl)
    final = os.path.join(out, f's2_battle_{ep:02d}_{LOWER[winner]}.mp4')
    tmp = final.replace('.mp4', '_tmp.mp4')
    v, au = os.path.join(out, 'video.mp4'), os.path.join(out, 'audio.wav')
    if co:
        c = co['color']
        COLOR_HEX = COLS[c]
        hit_at = int(co['ult_t'] + co['len'] + 0.5)
        line1 = a.line1 or (f"{NAMES[c]} IS LOSING." if co['behind'] else f"{NAMES[c]} FIRES ITS ULTIMATE.")
        line2 = a.line2 or f"WATCH WHAT THIS {ULT[c]} DOES AT 0:{hit_at:02d}"
        co.update(line1=line1, line2=line2)
        ov = os.path.join(out, 'ov.png')
        overlay_png(ov, line1, line2)
        s, L = co['start'], co['len']
        fc = (f"[0:v]split[a][b];[a]trim={s}:{s+L},setpts=PTS-STARTPTS[c];[c][1:v]overlay=0:0[co];"
              f"[b]setpts=PTS-STARTPTS[m];[co][m]concat=n=2:v=1:a=0,format=yuv420p[v];"
              f"[2:a]asplit[x][y];[x]atrim={s}:{s+L},asetpts=PTS-STARTPTS,afade=t=out:st={L-0.15}:d=0.15[xa];"
              f"[y]asetpts=PTS-STARTPTS[ya];[xa][ya]concat=n=2:v=0:a=1[aa]")
        run(['ffmpeg', '-loglevel', 'error', '-y', '-i', v, '-i', ov, '-i', au, '-filter_complex', fc,
             '-map', '[v]', '-map', '[aa]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-r', '30',
             '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', tmp])
    else:
        run(['ffmpeg', '-loglevel', 'error', '-y', '-i', v, '-i', au, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
             '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', tmp])
    os.replace(tmp, final)


    cov = os.path.join(out, f's2_battle_{ep:02d}_cover.png')
    cover_t = co['start'] + 0.4 if co else max(10.0, tl['winT'] - 2)
    run(['node', 'cover.js', 'game.html', str(seed), str(ep), f'{cover_t:.2f}', cov])
    run(['ffmpeg', '-loglevel', 'error', '-y', '-i', cov, '-q:v', '2', cov.replace('.png', '.jpg')])

    el = tl['elimT']
    order = sorted([c for c in range(3) if el[c] is not None], key=lambda c: el[c])
    off = co['len'] if co else 0
    meta = {'ep': ep, 'seed': seed, 'winner': LOWER[winner], 'winT_in_video': round(tl['winT'] + off, 1),
            'knockouts': [{'color': LOWER[c], 't_in_video': round(el[c] + off, 1)} for c in order],
            'ultimates': [{'t_in_video': round(t + off, 1), 'color': LOWER[c], 'pcts_rby': p}
                          for t, typ, c, *p in tl['events'] if typ == 'ult' and c >= 0],
            'coldopen': co, 'clean_open': a.clean_open, 'empty': a.empty, 'hook': [a.hook1, a.hook2], 'video': final, 'cover_png': cov, 'cover_jpg': cov.replace('.png', '.jpg')}
    json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
    if not a.dry:
        st['used_seeds'].append(seed)
        st['episodes'].append({'ep': ep, 'seed': seed, 'winner': winner, 'status': 'made'})
        st['ep_next'] = ep + 1
        save_state(st)
    for f in ['video.mp4', 'audio.wav']:
        try:
            os.remove(os.path.join(out, f))
        except FileNotFoundError:
            pass
    print('DONE', json.dumps({k: meta[k] for k in ['ep', 'seed', 'winner', 'video', 'cover_jpg']}))


if __name__ == '__main__':
    main()
