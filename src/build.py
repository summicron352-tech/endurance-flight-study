"""Build a self-contained Three.js film. npm install in this directory for a standalone build."""
from pathlib import Path
import os, subprocess, sys
here=Path(__file__).resolve().parent
out=Path(sys.argv[1] if len(sys.argv)>1 else here.parent/'docs/scene.html')
binary=here/'node_modules/.bin/esbuild'
deps=here/'node_modules'
js=subprocess.check_output([binary,str(here/'scene.js'),'--bundle','--loader:.frag=text','--format=iife','--minify','--legal-comments=inline'],env={**os.environ,'NODE_PATH':str(deps)},text=True)
page="""<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>永恒号 · Kerr 吸积盘 · 船体与分离</title><style>
*{box-sizing:border-box}html,body{height:100%;margin:0;background:#08090a;color:#dedbd4;font:14px system-ui}body{display:grid;place-content:center}main{width:min(100vw,calc((100vh - 50px)*16/9))}canvas{display:block;width:100%;aspect-ratio:16/9}nav{height:48px;display:flex;align-items:center;gap:14px;padding:0 16px}button{background:none;color:inherit;border:1px solid #615f59;border-radius:4px;padding:4px 10px;cursor:pointer}input{min-width:30px;flex:1;accent-color:#e6bb89}time{font-variant-numeric:tabular-nums}output{min-width:6em}html.capture main,html.capture canvas{width:100vw;height:100vh}html.capture nav{display:none}</style><main><canvas></canvas><nav><button>暂停</button><output></output><input aria-label="播放进度" type="range" step=".01" min="0" value="0"><time></time></nav></main><script>if(new URLSearchParams(location.search).has('capture'))document.documentElement.className='capture';</script><script>"""
# Include the site counter only when building the hosted pages.
def site_page(html):
    if out.resolve().parent == here.parent / 'docs':
        return html.replace('</title>', '</title><script defer src="metrics.js"></script>', 1)
    return html

out.write_text(site_page(page)+js.replace('</script','<\\/script')+'</script></html>')

viewer=subprocess.check_output([binary,str(here/'viewer.js'),'--bundle','--format=iife','--minify','--legal-comments=inline'],env={**os.environ,'NODE_PATH':str(deps)},text=True)
out.with_name('model.html').write_text(site_page((here/'model-page.html').read_text()).replace('/*BUNDLE*/',viewer.replace('</script','<\\/script')))
