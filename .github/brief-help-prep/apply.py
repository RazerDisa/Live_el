from pathlib import Path
p=Path('familiars.html')
s=p.read_bytes().decode()
def sub(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
sub("  style: '👑 !стиль фонарик или !style lantern — купить и надеть. Цены в золоте — ' + shopPrices +\n    '. !стиль инвентарь · !стиль награды.',", """  style: '👑 !стиль фонарик или !style lantern. Цены в золоте: ' + shopPrices +
    '. !стиль снять · !стиль инвентарь. Награды летописи — !стиль награды.',""")
sub("  if (section === 'style') sendStyleGuide(p,messageId,true);\n  else commandReply(p,line,messageId);","  commandReply(p,line,messageId);")
a=s.index('function sendStyleGuide(')
b=s.index('function showHelp(',a)
s=s[:a]+s[b:]
sub("    sendStyleGuide(p,messageId,false);","    reply(chroniclePrefix + 'Открой все 8 страниц одной области, чтобы получить её уникальное украшение. Собери все 48 страниц летописи, чтобы получить Эльфийский гримуар.');")
sub('!стиль награды — список наград.', 'Награды летописи — !стиль награды.')
sub('!справка украшения — описания и условия.', '!справка украшения — цены и команды магазина.')
p.write_bytes(s.encode())
