"""Local offline browser smoke test, fresh JS context for each measurement."""
from pathlib import Path
import gzip
import json
import statistics
from playwright.sync_api import sync_playwright

out = Path(__file__).resolve().parents[2] / '.local' / 'phase4'
report = {}
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    try:
        report['chrome'] = browser.version
        for name in ['automerge', 'yjs']:
            code = (out / (name + '.js')).read_bytes()
            times = []
            for trial in range(6):
                ctx = browser.new_context(offline=True)
                try:
                    page = ctx.new_page()
                    result = page.evaluate("""code=>{
                      const startTime=performance.now()
                      const script=document.createElement('script')
                      script.textContent=code
                      document.head.appendChild(script)
                      const a=factory(),b=factory(),c=factory()
                      const root=a.set('scope',new Uint8Array([1]))
                      b.apply(root)
                      const x=a.set('group',new Uint8Array([2]))
                      const y=b.set('group',new Uint8Array([3]))
                      for(const u of [y,x,root,x])c.apply(u)
                      const snapshot=c.snapshot()
                      c.restore(snapshot)
                      const choices=c.values('group').map(v=>v[0]).sort()
                      const scope=c.get('scope')[0]
                      for(const doc of [a,b,c])doc.close()
                      return {choices,scope,ms:performance.now()-startTime}
                    }""", code.decode("utf8"))
                    assert result['scope'] == 1
                    if name == 'automerge':
                        assert result['choices'] == [2, 3]
                    else:
                        assert result['choices'] in ([2], [3])
                    if trial:
                        times.append(round(result['ms'], 2))
                finally:
                    ctx.close()
            report[name] = dict(bytes=len(code), gzip=len(gzip.compress(code, compresslevel=6)),
                                timesMs=times, medianMs=statistics.median(times))
    finally:
        browser.close()
print(json.dumps(report))
(out / 'browser.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf8')
