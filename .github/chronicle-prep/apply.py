from pathlib import Path
def sub(old,new,n=1):
 global s
 assert s.count(old)==n,old
 s=s.replace(old,new)
f=Path('familiars.html')
s=f.read_bytes().decode()
sub('// Deadlines belong',Path(__file__).with_name('lore.js').read_text()+'// Deadlines belong')
sub("['маяк', 'beacon'], ['босс'", "['летопись', 'chronicle'], ['маяк', 'beacon'], ['босс'")
sub("  beacon: '🔮", "  chronicle: '📖 Летопись · !летопись/!chronicle — прогресс. !исследовать/!explore и место (архив/archive, сад/garden, башня/tower) — новая страница за 20 золота. !летопись архив 1 — перечитать бесплатно.',\n  beacon: '🔮")
sub('квесты, маяк, босс, модераторы','квесты, летопись, маяк, босс, модераторы',2)
sub('quest, beacon, boss, mod.', 'quest, chronicle, beacon, boss, mod.')
sub('<p>!маяк / !beacon', '<p>!летопись / !chronicle — личные страницы зрителя. !исследовать / !explore и место (архив, сад, башня) — следующая страница за 20 золота. !летопись сад 1 — читать бесплатно.</p>\n<p>!маяк / !beacon')
sub("['!маяк', '!beacon'],", "['!летопись', '!chronicle'], ['!исследовать', '!explore'], ['!маяк', '!beacon'],")
sub("new Set(['!beacon','!moonvote'", "new Set(['!chronicle','!explore','!beacon','!moonvote'")
sub("switch(cmd){case '!beacon'", "switch(cmd){case '!chronicle':case '!explore':handleChronicle(p,cmd,words.slice(1),messageId);break;case '!beacon'")
sub('(?:🔮 Лунный маяк · |📜','(?:📖 Летопись · |🔮 Лунный маяк · |📜')
sub('&&rankedQuests.validBook(v.questBook)))', '&&rankedQuests.validBook(v.questBook)&&validChronicle(v.chronicle)))')
f.write_bytes(s.encode())
f=Path('chat.html')
s=f.read_bytes().decode()
sub("'!квест', '!маяк'", "'!квест', '!летопись', '!chronicle', '!исследовать', '!explore', '!маяк'")
sub("content.startsWith('🔮 Лунный маяк · ')", "content.startsWith('🔮 Лунный маяк · ') || content.startsWith('📖 Летопись · ')")
f.write_bytes(s.encode())
