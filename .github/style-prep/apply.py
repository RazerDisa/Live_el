from pathlib import Path
p=Path('familiars.html')
s=p.read_bytes().decode()
def sub(old,new,n=1):
 global s
 assert s.count(old)==n,old
 s=s.replace(old,new)
old=r'[\u200b-\u200f\u2060\ufeff]/g'
new=r'[\p{Cf}\u034f\u{e0000}]/gu'
sub('words=msg.replace(/'+old,'words=msg.replace(/'+new)
sub("  if(!demo&&(!chatReady||!authLogin||!chatSocket||chatSocket.readyState!==1)){fx(p,'Справка: нужна авторизация');return}commandReply(p,line,messageId)}function showHelp", """  if(!demo&&(!chatReady||!authLogin||!chatSocket||chatSocket.readyState!==1)){fx(p,'Справка: нужна авторизация');return}
  if (section === 'style') sendStyleGuide(p,messageId,true);
  else commandReply(p,line,messageId);
}
function sendStyleGuide(p,messageId,includeShop) {
  const lines = includeShop ? [gameHelp.style] : [];
  lines.push(
    chroniclePrefix + 'За 8/8 страниц. Архив: !стиль печать — лента с оттиском лапки Ильви. Сад: !стиль ветвь — серебряная ива у уха. Башня: !стиль пелерина — накидка со звездой.',
    chroniclePrefix + 'За 8/8 страниц. Озеро: !стиль жемчужина — бирюзовый плавник с жемчужиной. Кузня: !стиль наруч — медь с янтарной руной. Роща: !стиль рожки — побеги вяза с листьями.',
    chroniclePrefix + 'За 48/48 страниц: !стиль гримуар — парящая книга с лунной руной. Все открытые награды надеваются бесплатно. Подробное описание: !стиль описание гримуар.'
  );
  if (demo) showHelp(lines);
  else for (const text of lines) commandReply(p,text,messageId);
}
function showHelp""")
sub("    reply(chroniclePrefix + 'Украшения: ' + chroniclePrizes.map(([,it]) => it.keyword).join(', ') +\n      '. Условие и описание: !стиль описание печать.');","    sendStyleGuide(p,messageId,false);")
sub("'. Надеть бесплатно: !стиль инвентарь '","'. Надеть бесплатно: !стиль '",2)
sub('Награды летописи надеваются бесплатно: !стиль инвентарь печать.','Награды летописи надеваются бесплатно: !стиль печать, !стиль ветвь, !стиль пелерина, !стиль жемчужина, !стиль наруч, !стиль рожки, !стиль гримуар. !справка украшения — описания и условия.')
sub('. !стиль инвентарь. !стиль награды — летопись, смена бесплатна.', '. !стиль инвентарь · !стиль награды.')
p.write_bytes(s.encode())
p=Path('chat.html')
s=p.read_bytes().decode()
sub(' const body=String(message||\'\').replace(/'+old, ' const body=String(message||\'\').replace(/'+new,2)
p.write_bytes(s.encode())
