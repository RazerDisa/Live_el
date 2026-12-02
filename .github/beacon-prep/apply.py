from pathlib import Path
here = Path(__file__).parent
f = Path('familiars.html')
s = f.read_bytes().decode()
def sub(old,new,count=1):
    global s
    assert s.count(old)==count, old
    s=s.replace(old,new)
sub('<script id="ranked-quests">', '<script id="moon-beacon">\n'+(here/'engine.js').read_text()+'</script>\n<script id="ranked-quests">')
sub("data=JSON.parse(localStorage.getItem(key)||'{}')", "({roster:data,state:beacon}=unpackRoster(JSON.parse(localStorage.getItem(key)||'{}')))",2)
sub("}catch{}const knownBots", "}catch{}if(demo)beacon=moonBeacon.empty();const knownBots")
sub('localStorage.setItem(key,JSON.stringify(data))','localStorage.setItem(key,JSON.stringify(packRoster(data,beacon)))')
sub("['босс', 'boss']", "['маяк', 'beacon'], ['босс', 'boss']")
sub("  quest: rankedQuests.help,", """  quest: rankedQuests.help,
  beacon: '🔮 Лунный маяк · !маяк/!beacon — общий сбор 300 золота. !маяк 10 — вложить 10. После сбора у каждого 1 голос за 30 с: !лунныйголос/!moonvote 1 или 2. При ничьей — жребий. Победителя вызывает модератор или стример командой !босс.',""")
sub('статистика, квесты, босс, модераторы','статистика, квесты, маяк, босс, модераторы',2)
sub('style, stats, quest, boss, mod.', 'style, stats, quest, beacon, boss, mod.')
sub('<p>!квест / !quest','<p>!маяк / !beacon — общий сбор 300 золота. !маяк 10 — внести вклад. После сбора у чата 30 секунд на выбор следующего босса. !лунныйголос / !moonvote 1 или 2 — один голос на зрителя.</p>\n<p>!квест / !quest')
sub("['!справка', '!elgame'],","['!справка', '!elgame'], ['!маяк', '!beacon'], ['!лунныйголос', '!moonvote'],")
sub("const knownCommands=new Set(['!addgold'", "const knownCommands=new Set(['!beacon','!moonvote','!addgold'")
sub("switch(cmd){case '!addgold'", "switch(cmd){case '!beacon':case '!moonvote':handleBeacon(id,p,cmd,words.slice(1),messageId);break;case '!addgold'")
sub("(?:📜 Квест · |🐾 Твой", "(?:🔮 Лунный маяк · |📜 Квест · |🐾 Твой")
sub('function adoptSavedRoster(raw)',(here/'live.js').read_text()+'\nfunction adoptSavedRoster(raw)')
sub('  const migrated = normalizeRoster(saved);', """  const snapshot = unpackRoster(saved);
  beacon = moonBeacon.valid(snapshot.state, RAID_BOSS_TYPES.map(b => b.name)) ? snapshot.state : moonBeacon.empty();
  const migrated = normalizeRoster(saved);""")
sub('    restoreQuests();\n    connectOnce();','    restoreQuests();\n    syncBeacon();\n    connectOnce();')
sub('    stopQuestTimers();','    stopQuestTimers();\n    clearTimeout(beaconTimer);\n    beaconOpening = null;')
sub('if(liveWriter){sendPendingRaidNotices();','if(liveWriter){sendPendingRaidNotices();syncBeacon();')
sub("if(m.kind==='action')action(m.action);", """if(m.kind==='action')action(m.action);if(m.kind==='raid-start'&&!liveWriter&&!demo)action('raid',m.name);""")
sub("if(m.kind==='state'){data=m.data;", "if(m.kind==='state'){data=m.data;beacon=m.beacon??moonBeacon.empty();")
sub("{kind:'state',data,revision:stateRevision}", "{kind:'state',data,beacon,revision:stateRevision}")
sub("if(m.kind==='import'){data=m.data;", "if(m.kind==='import'){beacon=m.beacon??moonBeacon.empty();data=m.data;")
sub('if(liveWriter){flushSave();restoreQuests()}', 'if(liveWriter){flushSave();restoreQuests();syncBeacon()}')
sub('new Blob([JSON.stringify(data)]','new Blob([JSON.stringify(packRoster(data,beacon))]')
sub("if(!d||typeof d!=='object'||Array.isArray(d)||!Object.values(d)", """if(!d||typeof d!=='object'||Array.isArray(d))throw Error();const imported=unpackRoster(d);if(!moonBeacon.valid(imported.state,RAID_BOSS_TYPES.map(b=>b.name))||!Object.values(d)""")
sub("bc.postMessage({kind:'import',data:d})","bc.postMessage({kind:'import',data:d,beacon:imported.state})")
a=s.index('function selectRaidBoss()')
b=s.index('function updateRaidBossAppearance',a)
s=s[:a]+"""function selectRaidBoss(announcedName) {
  if (!liveWriter) return RAID_BOSS_TYPES.find(b => b.name === announcedName);
  syncBeacon();
  if (beacon.choices.length && !beacon.winner) {
    beaconNotice('Дождитесь окончания голосования, затем вызовите !босс.');
    return null;
  }
  const previous = beaconPreviousBoss();
  const pool = RAID_BOSS_TYPES.filter(b => b.name !== previous);
  const chosen = pool.find(b => b.name === beacon.winner) ?? pool[Math.floor(Math.random() * pool.length)];
  if (beacon.winner) {
    const recent = beacon.recent;
    beacon = moonBeacon.empty();
    beacon.recent = recent;
    flushSave();
  }
  lastRaidBossType = RAID_BOSS_TYPES.indexOf(chosen);
  if (!demo) {
    try { localStorage.setItem(key + ':last-raid-boss', chosen.name); } catch {}
    bc.postMessage({kind:'raid-start',name:chosen.name});
  }
  return chosen;
}

"""+s[b:]
sub('function action(a){','function action(a,announcedName){')
sub('let type=selectRaidBoss();boss=', 'let type=selectRaidBoss(announcedName);if(!type)return;boss=')
f.write_bytes(s.encode())
f=Path('chat.html')
s=f.read_bytes().decode()
sub("  '!quest', '!квест',","  '!quest', '!квест', '!маяк', '!beacon', '!лунныйголос', '!moonvote',")
sub("content.startsWith('📜 Квест · ')", "(content.startsWith('📜 Квест · ') || content.startsWith('🔮 Лунный маяк · '))")
f.write_bytes(s.encode())
