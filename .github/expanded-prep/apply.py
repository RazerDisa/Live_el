from pathlib import Path
import json
f=Path('familiars.html')
s=f.read_bytes().decode()
def sub(old,new,n=1):
 global s
 assert s.count(old)==n,old
 s=s.replace(old,new)
entries=json.loads(Path(__file__).with_name('stories.json').read_text())
start=s.index('const chroniclePlaces = [')
end=s.index('const chroniclePrefix',start)
section=s[start:end]
for entry in entries:
 pages=',\n'.join('    '+repr(page) for page in entry['pages'])
 if 'en' in entry:
  pos=section.index('\n];')
  section=section[:pos]+",\n  {ru:%r, en:%r, name:%r, pages:[\n%s\n  ]}"%(entry['ru'],entry['en'],entry['name'],pages)+section[pos:]
 else:
  pos=section.index('\n  ]}',section.index("{ru:'"+entry['ru']+"'"))
  section=section[:pos]+',\n'+pages+section[pos:]
section=section.replace('const chroniclePrice = 20;', 'const chroniclePrice = 50;')
s=s[:start]+s[end:]
sub('const gameHelp = {',section+'const gameHelp = {')
old=next(l for l in s.splitlines() if l.startswith('  chronicle: '))
sub(old,"  chronicle: '📖 Летопись · !летопись/!chronicle — прогресс. !исследовать/!explore — страница за ' + goldAmount(chroniclePrice) + '. Места: ' + chroniclePlaces.map(p => p.ru + '/' + p.en).join(', ') + '. Читать бесплатно: !летопись архив 1.',")
sub('место (архив, сад, башня) — следующая страница за 20 золота','место (архив, сад, башня, озеро, кузня, роща) — следующая страница за 50 золота')
sub("'. Открыть страницу за 20 золота — !исследовать архив. Перечитать — !летопись архив 1.'","'. Страница — ' + goldAmount(chroniclePrice) + ' (!исследовать архив). Читать: !летопись архив 1.'")
sub("'Места: архив, сад, башня. Для исследования", "'Места: ' + chroniclePlaces.map(p => p.ru).join(', ') + '. Для исследования")
sub("'Для исследования нужно 20 золота. У тебя '","'Для исследования нужно ' + goldAmount(chroniclePrice) + '. У тебя '")
f.write_bytes(s.encode())
