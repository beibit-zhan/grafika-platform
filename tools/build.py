# -*- coding: utf-8 -*-
"""УМК (docx) -> data/content.js түрлендіргіш.
Іске қосу:  python tools/build.py
"""
import json, os, re, shutil, sys
import docx
from docx.oxml.ns import qn
from docx.text.paragraph import Paragraph
from docx.table import Table

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.dirname(ROOT)  # D:\ClaudeAI\Графика
DOCX = os.path.join(SRC, 'УМК_Графика_және_жобалау_А-9-26.docx')
IMG_DIR = os.path.join(ROOT, 'assets', 'img')
VID_DIR = os.path.join(ROOT, 'videos')
os.makedirs(IMG_DIR, exist_ok=True)
os.makedirs(VID_DIR, exist_ok=True)

VIDEO_DIRS = {
    1: 'ОН 14.1. Графикалық кескіндер',
    2: 'ОН 14.2. Қатты күйдегі және беттік модельдеу',
    3: 'ОН 14.3. 3D',
    4: 'ОН 14.4. Техникалық, сәулет құрылыс',
    5: 'ОН 14.5. Жобалық графика',
}

# Мамандық атауын жалпылау (мамандық сайтта көрсетілмейді)
REPL = [
    (r'Аспазшы жұмысындағы мысал', 'Мысал'),
    (r'аспазшы жұмысынан', 'кәсіби тәжірибеден'),
    (r'Аспазшы жұмысындағы', 'Кәсіптегі'),
    (r'аспазшылар', 'мамандар'), (r'Аспазшылар', 'Мамандар'),
    (r'аспазшы кәсібіне', 'кәсіпке'),
    (r'аспазшы', 'маман'), (r'Аспазшы', 'Маман'),
]

def clean(t):
    t = t.replace('\xa0', ' ').strip()
    for a, b in REPL:
        t = re.sub(a, b, t)
    return t

d = docx.Document(DOCX)
body = list(d.element.body.iterchildren())

# --- суреттерді шығару ---
img_counter = [0]
def extract_images(el):
    out = []
    for blip in el.findall('.//' + qn('a:blip')):
        rid = blip.get(qn('r:embed'))
        if not rid:
            continue
        part = d.part.related_parts[rid]
        ext = os.path.splitext(part.partname)[1] or '.png'
        img_counter[0] += 1
        name = f'img{img_counter[0]:02d}{ext}'
        with open(os.path.join(IMG_DIR, name), 'wb') as f:
            f.write(part.blob)
        out.append('assets/img/' + name)
    return out

def is_bold(p):
    runs = [r for r in p.runs if r.text.strip()]
    return bool(runs) and all(r.bold for r in runs)

items = []  # (kind, obj)
for el in body:
    if el.tag == qn('w:p'):
        p = Paragraph(el, d)
        imgs = extract_images(el)
        items.append(('p', {'text': clean(p.text), 'style': p.style.name, 'bold': is_bold(p), 'imgs': imgs}))
    elif el.tag == qn('w:tbl'):
        t = Table(el, d)
        rows = []
        for r in t.rows:
            cells = []
            prev = None
            for c in r.cells:
                if c._tc is prev:
                    continue
                prev = c._tc
                cells.append(clean('\n'.join(pp.text for pp in c.paragraphs)))
            rows.append(cells)
        items.append(('t', rows))

def table_block(rows):
    if len(rows) == 1 and len(rows[0]) == 1:
        txt = rows[0][0]
        lines = [l.strip() for l in txt.split('\n') if l.strip()]
        head = lines[0] if lines else ''
        if head.startswith('Назар'):
            return {'t': 'note', 'title': head, 'lines': lines[1:]}
        if head.startswith('Есеп'):
            return {'t': 'task', 'lines': lines}
        return {'t': 'example', 'lines': lines}
    return {'t': 'table', 'rows': rows}

# --- бөлімдер мен тақырыптар ---
sections = []
topics = {}
cur_sec = None
cur_topic = None
mode = None  # plan / theory / questions / test
test_cur = None
i = 0
# Тек теориялық бөлім (I блок 1.1) бойынша жүреміз
start = next(k for k, (kd, o) in enumerate(items) if kd == 'p' and o['text'] == '1.1. Теориялық бөлім')
end = next(k for k, (kd, o) in enumerate(items) if kd == 'p' and o['text'] == '1.2. Практикум')
pending_caption_for = None
for kd, o in items[start + 1:end]:
    if kd == 'p':
        t = o['text']
        m = re.match(r'^ОН 14\.(\d)\. (.+)$', t)
        if m and 'бөлім тесті' not in t:
            cur_sec = {'id': f'on{m.group(1)}', 'num': int(m.group(1)), 'code': f'ОН 14.{m.group(1)}',
                       'title': m.group(2), 'topics': [], 'test': []}
            sections.append(cur_sec)
            cur_topic = None; mode = None
            continue
        m = re.match(r'^Тақырып (\d\.\d)\. (.+)$', t)
        if m and o['style'].startswith('Heading'):
            cur_topic = {'id': m.group(1), 'title': m.group(2), 'type': '', 'criterion': '', 'plan': [],
                         'blocks': [], 'questions': []}
            cur_sec['topics'].append(cur_topic); topics[m.group(1)] = cur_topic
            mode = None
            continue
        if re.match(r'^ОН 14\.\d бойынша бөлім тесті', t):
            mode = 'test'; cur_topic = None; continue
        if mode == 'test':
            if t.startswith('Нұсқау'):
                cur_sec['testInfo'] = t; continue
            m = re.match(r'^(\d+)\. \(([АAВBСC])\) (.+)$', t)
            if m:
                lvl = {'А': 'A', 'A': 'A', 'В': 'B', 'B': 'B', 'С': 'C', 'C': 'C'}[m.group(2)]
                test_cur = {'q': m.group(3), 'level': lvl, 'options': []}
                cur_sec['test'].append(test_cur); continue
            if test_cur is not None and re.match(r'^A\)', t):
                parts = re.split(r'\s*(?:^|\s)([ABCD])\)\s+', ' ' + t)
                opts = [parts[k + 1].strip() for k in range(1, len(parts) - 1, 2)]
                test_cur['options'] = opts
            continue
        if cur_topic is None:
            continue
        if t.startswith('Сабақ түрі:'):
            cur_topic['type'] = t.split(':', 1)[1].strip(); continue
        if t.startswith('Бағалау критерийі:'):
            cur_topic['criterion'] = t.split(':', 1)[1].strip(); continue
        if t == 'Жоспар:':
            mode = 'plan'; continue
        if t == 'Оқу ақпараты':
            mode = 'theory'; continue
        if t == 'Өзін-өзі бақылауға арналған сұрақтар':
            mode = 'questions'; continue
        if o['imgs']:
            for s in o['imgs']:
                cur_topic['blocks'].append({'t': 'img', 'src': s, 'caption': ''})
            pending_caption_for = cur_topic['blocks'][-1]
            continue
        if not t:
            continue
        if pending_caption_for is not None and re.match(r'^\d+-сурет', t):
            pending_caption_for['caption'] = t; pending_caption_for = None; continue
        pending_caption_for = None
        if mode == 'plan':
            cur_topic['plan'].append(re.sub(r'^\d+\.\s*', '', t))
        elif mode == 'theory':
            if re.match(r'^\d+\. \S', t) and len(t) < 120 and (o['bold'] or True) and o['style'] == 'Normal' and not t.endswith('.'):
                cur_topic['blocks'].append({'t': 'h', 'text': re.sub(r'^\d+\.\s*', '', t)})
            elif o['style'].startswith('List'):
                if cur_topic['blocks'] and cur_topic['blocks'][-1]['t'] == 'ul':
                    cur_topic['blocks'][-1]['items'].append(t)
                else:
                    cur_topic['blocks'].append({'t': 'ul', 'items': [t]})
            else:
                cur_topic['blocks'].append({'t': 'p', 'text': t})
        elif mode == 'questions':
            cur_topic['questions'].append(re.sub(r'^\d+\.\s*', '', t))
    else:
        if cur_topic is not None and mode == 'theory':
            cur_topic['blocks'].append(table_block(o))

# --- жауап кілттері ---
keys_rows = None
for kd, o in items:
    if kd == 't' and o and o[0][:2] == ['Бөлім', 'Жауаптар']:
        keys_rows = o[1:]
for row in keys_rows:
    sec = next(s for s in sections if s['code'] == row[0].strip())
    ans = dict(re.findall(r'(\d+)[–-]([ABCD])', row[1]))
    for n, q in enumerate(sec['test'], 1):
        q['answer'] = 'ABCD'.index(ans[str(n)])

# --- практикумдар ---
pstart = end
pend = next(k for k, (kd, o) in enumerate(items) if k > pstart and kd == 'p' and o['text'].startswith('1.3. Пәнді оқыту'))
cur_pr = None; pmode = None
for kd, o in items[pstart + 1:pend]:
    if kd == 'p':
        t = o['text']
        m = re.match(r'^(.+?№\s*\d+)\. Тақырып (\d\.\d)\.', t)
        if m and o['style'].startswith('Heading'):
            cur_pr = {'name': m.group(1), 'goal': '', 'tools': '', 'levels': [], 'control': '', 'guide': []}
            topics[m.group(2)]['practicum'] = cur_pr; pmode = None; continue
        if cur_pr is None or not t:
            continue
        if t.startswith('Жұмыстың мақсаты:'):
            cur_pr['goal'] = t.split(':', 1)[1].strip()
        elif t.startswith('Құрал-жабдықтар:'):
            cur_pr['tools'] = t.split(':', 1)[1].strip()
        elif t.startswith('Бақылау сұрақтары'):
            pmode = 'control'
        elif t.startswith('Жұмысты орындауға нұсқаулар'):
            pmode = 'guide'
        elif t in ('Жоспар:', 'Тапсырмалар мен сұрақтар'):
            pmode = None
        elif pmode == 'control':
            cur_pr['control'] = t
        elif pmode == 'guide':
            cur_pr['guide'].append(re.sub(r'^\d+\)\s*', '', t))
    else:
        if cur_pr is not None and o and len(o[0]) >= 2 and 'деңгейі' in o[0][0]:
            for r in o:
                lv = r[0].split('\n')[0].strip()
                tasks = [x.strip() for x in r[1].split('\n') if x.strip()]
                cur_pr['levels'].append({'level': lv, 'tasks': tasks})

# --- глоссарий, есептер, сынақ сұрақтары, ресурстар ---
glossary, problems, exam, resources = [], [], [], []
for kd, o in items:
    if kd == 't' and o and o[0][:2] == ['№', 'Термин']:
        glossary = [{'term': r[1], 'def': r[2]} for r in o[1:]]
    if kd == 't' and o and o[0][:2] == ['Деңгей', 'Есеп']:
        problems = [{'level': r[0], 'q': r[1], 'a': r[2]} for r in o[1:]]
    if kd == 't' and o and o[0][0].startswith('Бағдарлама / ресурс'):
        resources = [{'name': r[0], 'use': r[1], 'url': r[2]} for r in o[1:]]
ex_start = next(k for k, (kd, o) in enumerate(items) if kd == 'p' and o['text'] == 'Сынаққа дайындалу сұрақтары')
for kd, o in items[ex_start + 1:]:
    if kd != 'p':
        break
    if re.match(r'^\d+\. ', o['text']):
        exam.append(re.sub(r'^\d+\.\s*', '', o['text']))
    elif o['text'].startswith('III.'):
        break

# --- видео ---
OWN = '_менің_дауысым'
for s in sections:
    folder = os.path.join(SRC, VIDEO_DIRS[s['num']])
    mains = [f for f in os.listdir(folder) if f.lower().endswith('.mp4')]
    mains.sort(key=lambda f: OWN not in f)  # автордың өз дауысымен жасалған нұсқа басым
    if mains:
        dst = os.path.join(VID_DIR, f"{s['id']}.mp4")
        srcf = os.path.join(folder, mains[0])
        if not os.path.exists(dst) or os.path.getsize(dst) != os.path.getsize(srcf):
            shutil.copy2(srcf, dst)
        s['video'] = f"videos/{s['id']}.mp4" + ('?v=2' if OWN in mains[0] else '')  # ?v= браузердің ескі бейнені көрсетпеуі үшін
        s['videoTitle'] = os.path.splitext(mains[0])[0].replace(OWN, '').replace('_', ' ')

course = {'title': 'Графика және жобалау', 'sections': sections, 'glossary': glossary,
          'problems': problems, 'exam': exam, 'resources': resources}

# тексеру
for s in sections:
    assert len(s['test']) == 15, (s['code'], len(s['test']))
    for q in s['test']:
        assert len(q['options']) == 4, q
print('Бөлімдер:', len(sections), 'Тақырыптар:', sum(len(s['topics']) for s in sections),
      'Суреттер:', img_counter[0], 'Глоссарий:', len(glossary), 'Практикум:',
      sum(1 for t in topics.values() if 'practicum' in t))

os.makedirs(os.path.join(ROOT, 'data'), exist_ok=True)
with open(os.path.join(ROOT, 'data', 'content.js'), 'w', encoding='utf-8') as f:
    f.write('// Автоматты түрде tools/build.py арқылы жасалған\nwindow.COURSE = ')
    json.dump(course, f, ensure_ascii=False, indent=1)
    f.write(';\n')
