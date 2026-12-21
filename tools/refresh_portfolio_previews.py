"""Use static screenshots of the actual demo websites in the portfolio."""
from pathlib import Path
import html
import json

ROOT = Path(__file__).resolve().parents[1]
DEMO_ROOT = ROOT / 'demos'
ORDER = ['traditional-restaurant','fine-dining','fast-food','burger-restaurant','pizza-restaurant',
         'bbq-restaurant','modern-cafe','bakery','family-restaurant','desi-restaurant']
items = [json.loads((DEMO_ROOT / slug / 'config.json').read_text()) for slug in ORDER]


def esc(value):
    return html.escape(str(value), quote=True)


def preview(slug, name, css_class='website-preview'):
    image = f'/images/previews/{slug}.jpg?v=sample-thumb-refresh-20261221'
    return f'<img class="{css_class}" src="{image}" alt="Screenshot preview of the {esc(html.unescape(str(name)))} restaurant website" loading="lazy" width="1440" height="900">'

# Original ServeWeb portfolio shell and card styling, now showing actual site screenshots.
page = ROOT / 'demos.html'
s = page.read_text()
start = s.index('<main id="main">')
end = s.index('</main>', start) + len('</main>')
cards = []
for d in items:
    slug, name = d['slug'], esc(d['name'])
    cards.append(f'''<article class="pf-card" data-reveal="fade">
  <a class="pf-card__shot" href="demos/{slug}/" target="_blank" rel="noopener" aria-label="Open {name} restaurant demo">
    {preview(slug, name)}
    <span class="pf-card__view">Open complete demo <span aria-hidden="true">↗</span></span>
  </a>
  <div class="pf-card__body">
    <p class="pf-card__meta">{esc(d['cat'])} · {esc(d['city'])}, Pakistan · ServeWeb demo project</p>
    <div class="pf-card__top"><h3>{name}</h3></div>
    <p class="pf-card__desc">{esc(d['sub'])}</p>
    <div class="pf-card__actions"><a class="btn btn--sm" href="demos/{slug}/" target="_blank" rel="noopener">View complete demo</a><a class="btn btn--sm btn--ghost" href="contact?demo={slug}">Request a site like this</a></div>
  </div>
</article>''')
main = f'''<main id="main"><section class="page-hero page-hero--pf"><div class="wrap"><nav class="breadcrumb" aria-label="Breadcrumb"><a href="./">Home</a><span aria-hidden="true">/</span><span aria-current="page">Portfolio</span></nav><div class="pf-head"><div><p class="eyebrow" style="margin-top:1.1rem" data-reveal="fade">10 Pakistani restaurant demos</p><h1 data-split="3" data-reveal="fade" style="margin-top:.9rem">Explore the actual websites.</h1></div><p class="lead" data-reveal style="--d:180ms">Each thumbnail is a static screenshot of its restaurant website—not a live preview or generic food photo. Open any demo to explore the full menu and interactions.</p></div><div class="pf-facts" data-reveal="fade"><div><b>10</b><span>Complete websites</span></div><div><b>10</b><span>Distinct identities</span></div><div><b>PKR</b><span>Menu pricing</span></div><div><b>100%</b><span>Fictional concepts</span></div></div></div></section><section class="section"><div class="wrap"><div class="pf-grid">{''.join(cards)}</div></div></section></main>'''
page.write_text(s[:start] + main + s[end:])

# Cloudflare Pages serves extensionless routes from matching HTML files; keep the
# canonical /samples endpoint as a physical static page as well as a host rewrite.
(ROOT / 'samples.html').write_text(page.read_text())

# Homepage showcase uses the same static actual-site screenshots.
page = ROOT / 'index.html'
s = page.read_text()
start = s.index('<div class="restaurant-demo-grid"')
marker = '\n  </div>\n  <div style="margin-top:2.4rem;display:flex;gap:.8rem;flex-wrap:wrap"'
end = s.index(marker, start) + len('\n  </div>')
compact = []
for d in items:
    slug, name = d['slug'], esc(d['name'])
    compact.append(f'<a class="restaurant-demo-card" href="demos/{slug}/" target="_blank" rel="noopener" aria-label="Open {name} demo">{preview(slug,name)}<span class="restaurant-demo-card__copy"><small>{esc(d["cat"])} · {esc(d["city"])}</small><b>{name}</b><span>{esc(d["tag"])}</span><i>View demo ↗</i></span></a>')
replacement = '<div class="restaurant-demo-grid" style="margin-top:clamp(2rem,4vw,3rem)">\n    ' + '\n    '.join(compact) + '\n  </div>'
page.write_text(s[:start] + replacement + s[end:])

# The physical /demos directory mirrors the original portfolio page, not an iframe gallery.
s = (ROOT / 'demos.html').read_text()
s = s.replace('<meta name="viewport" content="width=device-width, initial-scale=1">',
              '<meta name="viewport" content="width=device-width, initial-scale=1">\n<base href="/">', 1)
(DEMO_ROOT / 'index.html').write_text(s)

# Thumbnail styles are maintained separately in css/restaurant-demos.css.

# Old iframe sizing script is no longer needed.
for filename in ['index.html', 'demos.html']:
    p = ROOT / filename
    text = p.read_text().replace('<script src="js/demo-previews.js" defer></script>\n', '')
    p.write_text(text)
s = (ROOT / 'demos.html').read_text()
s = s.replace('<meta name="viewport" content="width=device-width, initial-scale=1">',
              '<meta name="viewport" content="width=device-width, initial-scale=1">\n<base href="/">', 1)
(DEMO_ROOT / 'index.html').write_text(s)
print('Updated portfolio cards with static screenshots from all ten restaurant websites.')
