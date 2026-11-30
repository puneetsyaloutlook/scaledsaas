"""Build the Report tab from report.md.

Run `python3 build_report.py` after editing report.md. It converts the
Markdown to HTML and writes it into index.html between the report markers.
"""
import re
import markdown

SRC, PAGE = 'report.md', 'index.html'
START, END = '<!-- report:start -->', '<!-- report:end -->'


def slug(text):
    text = re.sub(r'<[^>]+>', '', text).lower()
    return re.sub(r'[^a-z0-9]+', '-', text).strip('-')


md = open(SRC, encoding='utf-8').read()
html = markdown.markdown(md, extensions=['tables', 'md_in_html'])

# The page already has an h1, so every report heading moves down one level.
for n in (4, 3, 2, 1):
    html = re.sub(r'<(/?)h%d>' % n, r'<\1h%d>' % (n + 1), html)

def use(name, cls='pd-icon'):
    return '<svg class="%s" aria-hidden="true"><use href="#pd-i-%s"/></svg>' % (cls, name)


# Summary points get an icon each, in the order they appear.
SUMMARY_ICONS = ['layers', 'tag', 'shield', 'people', 'org', 'trend', 'gauge', 'steps', 'share', 'sparkle']
i = html.index('<h3>Summary</h3>')
a = html.index('<ul>', i)
b = html.index('</ul>', a)
items = re.findall(r'<li>(.*?)</li>', html[a:b], re.S)
assert len(items) == len(SUMMARY_ICONS), len(items)
lis = ''.join('<li>%s<div>%s</div></li>' % (use(n, 'pd-icon summary-icon'), it) for n, it in zip(SUMMARY_ICONS, items))
html = html[:a] + '<ul class="report-summary">' + lis + html[b:]

# Notes about the report, not report content: an info icon and a grey box.
html = re.sub(r'<aside class="report-note">\s*', '<aside class="report-note">' + use('info', 'pd-icon pd-icon--sm') + '<div>', html)
html = re.sub(r'(<aside class="report-note">.*?)\s*</aside>', r'\1</div></aside>', html, flags=re.S)

# A small structure diagram for each of the six models.
def thumb(n, label, body):
    m = 'mt-arrow-%d' % n
    return ('<figure class="model-thumb"><svg viewBox="0 0 200 110" role="img" aria-label="%s">'
            '<defs><marker id="%s" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">'
            '<path d="M0 0 8 4 0 8z" class="mt-head"/></marker></defs>%s</svg></figure>') % (label, m, body.replace('ARROW', 'url(#%s)' % m))

def box(x, y, w, h, text='', key=False, tx=None, ty=None):
    s = '<rect class="%s" x="%d" y="%d" width="%d" height="%d" rx="3"/>' % ('mt-key' if key else 'mt-box', x, y, w, h)
    if text:
        s += '<text x="%s" y="%s" text-anchor="middle">%s</text>' % (tx if tx is not None else x + w / 2, ty if ty is not None else y + h / 2 + 3.5, text)
    return s

def line(x1, y1, x2, y2, dashed=False):
    return '<line class="mt-line%s" x1="%s" y1="%s" x2="%s" y2="%s" marker-end="ARROW"/>' % (' mt-dash' if dashed else '', x1, y1, x2, y2)

THUMBS = {
    1: thumb(1, 'A tool inside the parent organisation, later sold to outside clients',
             box(8, 14, 84, 82, 'Parent', tx=50, ty=30) + box(22, 46, 56, 26, 'Tool', True)
             + ''.join(box(142, y, 52, 22, 'Client') for y in (12, 44, 76))
             + ''.join(line(80, 59, 139, y + 11) for y in (12, 44, 76))),
    2: thumb(2, 'An internal unit that serves teams in the parent and also outside clients',
             box(8, 14, 118, 82, 'Parent', tx=67, ty=30) + box(18, 48, 42, 26, 'Teams') + box(76, 48, 42, 26, 'Unit', True)
             + line(76, 61, 62, 61) + ''.join(box(152, y, 42, 22, 'Client') for y in (22, 66))
             + ''.join(line(120, 61, 149, y + 11) for y in (22, 66))),
    3: thumb(3, 'One product and codebase serving several separate tenants',
             box(50, 8, 100, 26, 'One product', True)
             + ''.join(box(x, 72, 52, 28, 'Tenant') for x in (8, 74, 140))
             + ''.join(line(100, 36, x + 26, 69) for x in (8, 74, 140))),
    4: thumb(4, 'Users adopt the product first, then sales sells to the buyer in the same organisation',
             box(6, 42, 46, 26, 'Provider', True) + box(82, 6, 114, 98, 'Client', tx=139, ty=20)
             + box(109, 28, 60, 20, 'Buyer') + '<text x="139" y="72" text-anchor="middle">Users</text>'
             + ''.join('<circle class="mt-dot" cx="%d" cy="88" r="5"/>' % x for x in (101, 120, 139, 158, 177))
             + line(54, 48, 106, 38, True) + '<text x="78" y="34" text-anchor="middle">sales</text>'
             + line(54, 62, 92, 84) + '<text x="62" y="88" text-anchor="middle">use</text>'),
    5: thumb(5, 'A provider with sales, services and support teams, each working with the client',
             box(8, 6, 86, 98, 'Provider', tx=51, ty=20) + ''.join(box(18, y, 66, 20, t) for y, t in ((28, 'Sales'), (54, 'Services'), (80, 'Support')))
             + box(136, 38, 58, 34, 'Client', True) + ''.join(line(86, y + 10, 133, 55) for y in (28, 54, 80))),
    6: thumb(6, 'The provider sells to a partner, which sells to clients under its own brand',
             box(4, 42, 48, 26, 'Provider') + box(74, 42, 48, 26, 'Partner', True)
             + ''.join(box(146, y, 50, 22, 'Client') for y in (12, 44, 76))
             + line(54, 55, 71, 55) + ''.join(line(124, 55, 143, y + 11) for y in (12, 44, 76))),
}
for n, svg in THUMBS.items():
    html, k = re.subn(r'(<h4>%d\. .*?</h4>)' % n, lambda m: m.group(1) + svg, html, count=1)
    assert k == 1, n


toc = []


def heading(m):
    level, inner = m.group(1), m.group(2)
    sid = 'r-' + slug(inner)
    cls = {'2': 'pd-h1', '3': 'pd-h2', '4': 'pd-h3', '5': 'pd-h3'}[level]
    if level == '3':
        toc.append((sid, re.sub(r'<[^>]+>', '', inner)))
    return '<h%s id="%s" class="%s">%s</h%s>' % (level, sid, cls, inner, level)


html = re.sub(r'<h([2-5])>(.*?)</h\1>', heading, html)
html = html.replace('<table>', '<div class="pd-table-wrap"><table class="pd-table">').replace('</table>', '</table></div>')
html = re.sub(r'<a href="(https?://[^"]+)">', r'<a href="\1" target="_blank" rel="noopener">', html)

nav = '<nav class="report-toc" aria-label="Report contents"><h2 class="pd-h3">Contents</h2><ol>' + \
    ''.join('<li><a href="#%s">%s</a></li>' % (s, t) for s, t in toc) + '</ol></nav>'
body = '<div class="report-layout">' + nav + '<article class="report-body">' + html + '</article></div>'

page = open(PAGE, encoding='utf-8').read()
i, j = page.index(START) + len(START), page.index(END)
page = page[:i] + '\n' + body + '\n' + page[j:]
open(PAGE, 'w', encoding='utf-8').write(page)
print('Report built:', len(toc), 'sections')
