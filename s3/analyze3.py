#!/usr/bin/env python3
"""Season 3 lab analysis. Reads state.json season3 episodes that have 'm24' (24 h metrics: views, reach, skip, avg_watch_s,
likes, saves, shares, comments) and prints phase summaries and phase-B main effects (8 ON vs 8 OFF, within-day pairs).
   python3 analyze3.py /home/claude/reels/state.json"""
import json, sys, math, statistics as stt
F = ['H2_preroll', 'H3_hook', 'H4_loop', 'H5_short', 'H6_rise', 'H7_event', 'H8_shape', 'H11_tophook']
st = json.load(open(sys.argv[1])); eps = [e for e in st.get('season3', {}).get('episodes', []) if e.get('m24')]
def row(e):
    m = e['m24']; return dict(ep=e['ep'], day=e['day'], phase=e['phase'], skip=100 * m['skip'], watch=m['avg_watch_s'],
                              thru=100 * m['avg_watch_s'] / e['duration'], lv=math.log(max(1, m['views'])), views=m['views'], f=e['factors'])
R = [row(e) for e in eps]
for ph in ['A', 'B', 'C1', 'C2']:
    X = [r for r in R if r['phase'] == ph]
    if X: print(f"phase {ph}: n={len(X)} skip {stt.mean(r['skip'] for r in X):.1f}% (sd {stt.pstdev([r['skip'] for r in X]):.1f}) "
                f"watch {stt.mean(r['watch'] for r in X):.2f}s (sd {stt.pstdev([r['watch'] for r in X]):.2f}) "
                f"thru {stt.mean(r['thru'] for r in X):.1f}% views median {stt.median(r['views'] for r in X):.0f}")
B = [r for r in R if r['phase'] == 'B']
if B:
    print(f'\nphase B main effects (ON - OFF), n={len(B)}/16' + ('  [INTERIM: aliasing is worse before all 16 are in]' if len(B) < 16 else ''))
    for f in F:
        on = [r for r in B if r['f'][f] > 0]; off = [r for r in B if r['f'][f] < 0]
        if not on or not off: continue
        d = {k: stt.mean(r[k] for r in on) - stt.mean(r[k] for r in off) for k in ('skip', 'watch', 'thru', 'lv')}
        md = stt.median(r['skip'] for r in on) - stt.median(r['skip'] for r in off)
        print(f"{f:12s} on={len(on)} off={len(off)}  skip {d['skip']:+.1f}pt (median {md:+.1f})  watch {d['watch']:+.2f}s  thru {d['thru']:+.1f}pt  views x{math.exp(d['lv']):.2f}")
fol = st.get('season3', {}).get('followers_log', [])
if fol: print('\nfollowers log:', fol)
