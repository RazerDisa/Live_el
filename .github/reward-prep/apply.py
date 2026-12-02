import re
from pathlib import Path

def replace_once(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)

for name in ('familiars', 'chat'):
    path = Path(name + '.html')
    text = path.read_bytes().decode()
    old_prize = '35 золота и 60 XP'
    new_prize = '40 золота и 65 XP'
    text = replace_once(text, old_prize + r'\.', '(?:' + new_prize + '|' + old_prize + r')\.')
    if name == 'familiars':
        start = text.index('  const ranks = [')
        end = text.index('rank.quests = rank.quests.map', start)
        def raise_prize(match):
            gold, xp = (int(match[n]) for n in (1, 2))
            return f', {(gold*11+5)//10}, {(xp*11+5)//10}]'
        catalog, count = re.subn(r', (\d+), (\d+)\](?=,?\r?$)', raise_prize, text[start:end], flags=re.M)
        assert count == 90, count
        text = text[:start] + catalog + text[end:]
        for old, new in [
            ('по 60 XP и 35 золота', 'по 65 XP и 40 золота'),
            ('reward(v,60,35)', 'reward(v,65,40)'),
            ('data[k].xp+=60;data[k].gold+=35', 'data[k].xp+=65;data[k].gold+=40'),
            (old_prize + ".'", new_prize + ".'")
        ]:
            text = replace_once(text, old, new)
    path.write_bytes(text.encode())
