from pathlib import Path
import re
p = Path('familiars.html')
s = p.read_text()
# Rename code keys and user-facing names without touching encoded artwork.
s = re.sub(r'\bpsychic\b', 'mystic', s)
def replace(old, new):
    global s
    assert s.count(old) == 1, old
    s = s.replace(old, new)

replace('const aliases={"dragon":', 'const aliases={"psychic": "mystic", "dragon":')
replace('HP босса равны 70 × суммарный урон активных фамильяров и меняются с их составом.', 'HP босса при старте — 70 × суммарный урон активных бодрствующих фамильяров. Новые бойцы могут вступить в бой.')
replace('let max=raidHealth(roster);let changed=max!==boss.max||roster.size!==boss.roster.size||[...roster].some(([k,v])=>boss.roster.get(k)!==v);boss.roster=roster;if(changed){boss.max=max;boss.hp=Math.max(1,max-boss.damage);bossText()}}', '''
  // Only the starting roster determines HP. Later changes affect fighters and their damage.
  const countChanged = roster.size !== boss.roster.size;
  boss.roster = roster;
  if (countChanged) bossText();
}
''')
p.write_text(s)
