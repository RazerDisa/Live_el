from pathlib import Path
import json
f=Path('familiars.html')
s=f.read_bytes().decode()
root=Path(__file__).parent
def sub(old,new,n=1):
 global s
 assert s.count(old)==n,old[:150]
 s=s.replace(old,new)
meta=json.loads((root/'meta.json').read_text())
items={}
for k,(name,kw,area,desc) in meta.items():
 items[k]=dict(name=name,keyword=kw,area=area,description=desc,cost=0,image='data:image/webp;base64,'+(root/(k+'.b64')).read_text().strip())
sub('}};function inventory(d){if(d.style', '},'+json.dumps(items,ensure_ascii=False)[1:]+';function inventory(d){if(d.style')
sub('if(Object.hasOwn(accessories,d.style)&&!d.owned.includes(d.style))','grantChronicleRewards(d);if(Object.hasOwn(accessories,d.style)&&!accessories[d.style].area&&!d.owned.includes(d.style))')
sub('const shop = Object.entries(accessories).sort',"""const chroniclePrizes = Object.entries(accessories).filter(([, item]) => item.area);
for (const [id, item] of chroniclePrizes) {
  styleArguments.set(item.name.toLowerCase(), id);
  styleArguments.set(item.keyword, id);
}
const shop = Object.entries(accessories).filter(([, item]) => !item.area).sort""")
sub('function handleChronicle(', (root/'inventory.js').read_text()+'function handleChronicle(')
sub('const migrated = normalizeRoster(saved);','const typesChanged = normalizeRoster(saved);\n  const migrated = migrateChronicleRewards(saved) || typesChanged;')
sub('normalizeRoster(data);for(let k of [...pets.keys()])','normalizeRoster(data);migrateChronicleRewards(data);for(let k of [...pets.keys()])')
sub('  let page = receipts.length;','  let page = receipts.length, unlocked = [];')
sub('    p.d.chronicle = book;', '    p.d.chronicle = book;\n    unlocked = grantChronicleRewards(p.d);')
sub("  return reply(place.name + ' · ' + page + '/' + place.pages.length + '. ' + place.pages[page - 1]);", """  reply(place.name + ' · ' + page + '/' + place.pages.length + '. ' + place.pages[page - 1]);
  if (unlocked.length) reply('Новые украшения: ' + unlocked.map(id => accessories[id].name).join(', ') +
    '. Надеть бесплатно: !стиль инвентарь ' + accessories[unlocked[unlocked.length-1]].keyword + '.');""")
a=s.index('  const name = words.slice(1)',s.index("case '!style': {"));b=s.index("  if (itemId === 'none')",a)
s=s[:a]+(root/'stylecase.js').read_text()+s[b:]
sub('  const item = accessories[itemId];\n  if (p.d.gold', '  if (p.d.gold')
sub("'. !стиль снять · !стиль инвентарь. Повторное надевание платное.'","'. !стиль инвентарь. !стиль награды — летопись, смена бесплатна.'")
sub('посмотреть покупки. Каждое надевание платное.','открыть инвентарь. !стиль награды — список наград. Магазинные предметы платные при каждом надевании. Награды летописи надеваются бесплатно: !стиль инвентарь печать. !стиль описание гримуар — описание награды.')
sub('!летопись сад 1 — читать бесплатно.</p>', '!летопись сад 1 — читать бесплатно. За каждую изученную область — украшение, за всю летопись — эльфийский гримуар.</p>')
sub('function updateOrnament(p,i){',(root/'render.js').read_text()+'function updateOrnament(p,i,walking=false){')
sub('updateOrnament(p,idx);','updateOrnament(p,idx,moving && p.v !== 0 && !sleeping && now >= (p.fireUntil || 0));')
sub("  // The aura surrounds", "  if (Object.hasOwn(accessories,st) && accessories[st].area) { drawChronicleOrnament(p,k,st,i,walking); return; }\n  // The aura surrounds")
sub('.auraLight{animation:aura',(root/'styles.css').read_text()+'.auraLight{animation:aura')
sub('<option value="none">Снять</option></select><button onclick="previewStyle()', ''.join('<option value="'+k+'">'+v[0]+' (летопись)</option>' for k,v in meta.items())+'<option value="none">Снять</option></select><button onclick="previewStyle()')
f.write_bytes(s.encode())
