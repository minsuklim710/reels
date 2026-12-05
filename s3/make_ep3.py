#!/usr/bin/env python3
"""Season 3 lab: make one day's pair of reels.
   STATE_PATH=/home/claude/reels/state.json python3 make_ep3.py --day D [--dry]
   Day 1-2 = phase A (both H1 baseline), day 3-10 = phase B (fold-over pair from lab_plan.json),
   day 11-15 = phase C1 (best combo + H9 follow card), day 16-20 = phase C2 (best combo + H10 story).
   Phase C needs --best '{"H2_preroll":1,...}' (decided from phase B analysis).
   Writes out/ep_NN/{s3_battle_NN_<winner>.mp4, s3_battle_NN_cover.jpg, meta.json} and records both reels in state['season3']."""
import argparse, json, os, subprocess, sys, urllib.parse
K = os.path.dirname(os.path.abspath(__file__))
STATE = os.environ.get('STATE_PATH', os.path.join(K, '..', 'state.json'))
LOWER = ['red', 'blue', 'yellow']
F = ['H2_preroll', 'H3_hook', 'H4_loop', 'H5_short', 'H6_rise', 'H7_event', 'H8_shape', 'H11_tophook']
SHAPES = ['circle', 'roundsq']
HOOK1, HOOK2 = 'PICK YOUR COLOR NOW 👇', 'the last tiles decide it'
CAPTION = ("Every tile you touch is yours. Who fills the most? 🔴🔵🟡\n"
           "⚔️ Season 3 · Battle #{n}. Pick your ball before it starts.\n\n"
           "#physicssimulation #satisfying #simulation #oddlysatisfying #neon")


def run(cmd, **kw):
    print('+', ' '.join(map(str, cmd)), flush=True)
    return subprocess.run(cmd, check=True, cwd=K, **kw)


def factors_for_day(plan, day, best):
    off = {f: -1 for f in F}
    if day <= 2: return 'A', [dict(off), dict(off)]
    if day <= 10: return 'B', plan['phaseB_days'][day - 3]
    if not best: sys.exit('phase C needs --best (winning phase-B combination)')
    b = dict(off, **best)
    return ('C1', [dict(b, H9_cta=1), dict(b, H9_cta=1)]) if day <= 15 else ('C2', [dict(b, H10_story=1), dict(b, H10_story=1)])


def sim_opt(fx, shape_idx):
    o = {}
    if fx.get('H5_short', -1) > 0: o['spd'], o['turn'] = 285 * 1.5, 3.2 * 1.5
    if fx.get('H7_event', -1) > 0: o['event'] = 9 + (1.5 if fx.get('H2_preroll', -1) > 0 else 0)  # 9 s into the VIDEO
    if fx.get('H8_shape', -1) > 0: o['shape'] = SHAPES[shape_idx % len(SHAPES)]
    return o


def pick_seed(fx, opt, used, want_not, wins):
    lo, hi = (13, 17) if fx.get('H5_short', -1) > 0 else (20, 25)   # same match length for every factor except H5
    js = f"""const S=require('./s3sim.js');const o={json.dumps(opt)};const used=new Set({json.dumps(sorted(used))});const out=[];
    for(let sd=1;sd<=3000&&out.length<60;sd++){{if(used.has(sd))continue;const r=S.evaluate(sd,o);
      if(r.w!==null&&r.flip90&&r.margin>=1&&r.margin<=6&&r.T>={lo}&&r.T<={hi})out.push({{sd:r.sd,w:r.w,T:r.T,margin:r.margin}});}}
    console.log(JSON.stringify(out));"""
    c = json.loads(subprocess.check_output(['node', '-e', js], cwd=K))
    if not c: sys.exit('no seed found')
    order = sorted([0, 1, 2], key=lambda x: (x in want_not, wins[x], x))   # rotate winners, never same as partner
    for col in order:
        m = [x for x in c if x['w'] == col]
        if m: return m[0]
    return c[0]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--day', type=int, required=True); ap.add_argument('--best'); ap.add_argument('--dry', action='store_true')
    ap.add_argument('--story', default='', help='H10 standings line, e.g. "🔵 3 WINS IN A ROW — WHO BREAKS IT?"')
    a = ap.parse_args()
    st = json.load(open(STATE)); s3 = st.setdefault('season3', {'ep_next': 1, 'used_seeds': [], 'episodes': []})
    plan = json.load(open(os.path.join(K, 'lab_plan.json')))
    phase, pair = factors_for_day(plan, a.day, json.loads(a.best) if a.best else None)
    if any(e.get('day') == a.day and e['status'] != 'dropped' for e in s3['episodes']): sys.exit(f'day {a.day} already produced')
    used = set(s3['used_seeds']); wins = [sum(1 for e in s3['episodes'] if e.get('winner') == c) for c in range(3)]
    shape_n = sum(1 for e in s3['episodes'] if e.get('factors', {}).get('H8_shape', -1) > 0)
    made, partner_w = [], set()
    for fx in pair:
        ep = s3['ep_next'] + len(made)
        opt = sim_opt(fx, shape_n); shape_n += 1 if fx.get('H8_shape', -1) > 0 else 0
        cand = pick_seed(fx, opt, used, partner_w, wins); used.add(cand['sd']); partner_w.add(cand['w']); wins[cand['w']] += 1
        q = {'seed': cand['sd'], 'ep': ep}
        if 'shape' in opt: q['shape'] = opt['shape']
        if fx.get('H2_preroll', -1) > 0: q['preroll'] = 1.5
        if fx.get('H3_hook', -1) > 0: q['hook1'], q['hook2'] = HOOK1, HOOK2
        if fx.get('H4_loop', -1) > 0: q['loop'] = 1
        if fx.get('H5_short', -1) > 0: q['spd'] = 1.5
        if fx.get('H6_rise', -1) > 0: q['rise'] = 1
        if fx.get('H7_event', -1) > 0: q['event'] = opt['event']
        if fx.get('H11_tophook', -1) > 0: q['title'] = f'BATTLE SIMULATION #{ep}'
        if fx.get('H9_cta', -1) > 0: q['cta'] = 1
        if fx.get('H10_story', -1) > 0: q['story'] = a.story
        qs = urllib.parse.urlencode(q, quote_via=urllib.parse.quote)
        out = os.path.join(K, 'out', f'ep_{ep:02d}'); os.makedirs(out, exist_ok=True)
        run(['node', 's3render.js', qs, out, 'render'])
        run([sys.executable, 'audio.py', os.path.join(out, 'sound.json'), os.path.join(out, 'audio.wav')])
        rj = json.load(open(os.path.join(out, 'run.json'))); w = rj['winner']
        video = os.path.join(out, f's3_battle_{ep:02d}_{LOWER[w]}.mp4')
        run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(out, 'video.mp4'), '-i', os.path.join(out, 'audio.wav'), '-map', '0:v', '-map', '1:a',
             '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', video])
        cov = os.path.join(out, f's3_battle_{ep:02d}_cover.png')
        run(['node', 's3cover.js', urllib.parse.urlencode({k: v for k, v in q.items() if k in ('seed', 'ep', 'shape', 'spd', 'event')}), str(round(rj['winT'] * 0.4, 2)), cov])
        run(['ffmpeg', '-loglevel', 'error', '-y', '-i', cov, '-q:v', '2', cov.replace('.png', '.jpg')])
        pre = q.get('preroll', 0)
        meta = {'ep': ep, 'day': a.day, 'phase': phase, 'factors': fx, 'query': q, 'seed': cand['sd'], 'winner': LOWER[w],
                'duration': round(rj['duration'], 2), 'match_end_in_video': round(rj['winT'] - pre, 2),
                'final_pct': [round(100 * c / rj['N'], 1) for c in rj['count']],
                'lead_changes_in_video': [[round(t - pre, 2), LOWER[c], fill] for t, c, fill in rj['leadLog'] if t >= pre],
                'caption': CAPTION.format(n=ep), 'video': video, 'cover_jpg': cov.replace('.png', '.jpg')}
        json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1, ensure_ascii=False)
        for f in ['video.mp4', 'audio.wav']:
            try: os.remove(os.path.join(out, f))
            except FileNotFoundError: pass
        made.append(meta)
    if not a.dry:
        for m in made:
            s3['episodes'].append({'ep': m['ep'], 'day': a.day, 'phase': phase, 'factors': m['factors'], 'seed': m['seed'], 'winner': LOWER.index(m['winner']),
                                   'duration': m['duration'], 'caption': m['caption'], 'status': 'made'})
            s3['used_seeds'].append(m['seed'])
        s3['ep_next'] = made[-1]['ep'] + 1
        json.dump(st, open(STATE, 'w'), indent=1, ensure_ascii=False)
    print('DONE', json.dumps([{k: m[k] for k in ('ep', 'seed', 'winner', 'duration', 'video', 'cover_jpg')} for m in made]))


if __name__ == '__main__':
    main()
