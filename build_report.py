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
html = markdown.markdown(md, extensions=['tables'])

# The page already has an h1, so every report heading moves down one level.
for n in (4, 3, 2, 1):
    html = re.sub(r'<(/?)h%d>' % n, r'<\1h%d>' % (n + 1), html)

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
