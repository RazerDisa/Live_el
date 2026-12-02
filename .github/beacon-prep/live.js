let beaconTimer = null, beaconOpening = null;
function beaconPreviousBoss() {
  if (!demo) {
    try {
      const name = localStorage.getItem(key + ':last-raid-boss');
      if (name) return name;
    } catch {}
  }
  return RAID_BOSS_TYPES[lastRaidBossType]?.name;
}
function beaconNotice(text) {
  if (demo) showHelp([moonBeacon.prefix + text]);
  else notifyRaid(moonBeacon.prefix + text);
}
function syncBeacon() {
  if (!liveWriter) return;
  clearTimeout(beaconTimer);
  beaconTimer = null;
  const result = moonBeacon.finish(beacon, Date.now(), Math.random);
  if (result) {
    flushSave();
    beaconNotice(result);
  } else if (beacon.deadline) {
    beaconTimer = setTimeout(syncBeacon, Math.max(0, beacon.deadline - Date.now()));
  } else if (beacon.choices.length && !beacon.winner) {
    const state = beacon;
    const open = () => {
      if (state !== beacon || state.deadline || state.winner || !liveWriter) return;
      const now = Date.now();
      state.deadline = now + 30000;
      const line = moonBeacon.prefix + moonBeacon.status(state, now);
      try {
        if (demo) showHelp([line]);
        else sendTwitchLine(chatSocket, 'PRIVMSG #' + channel + ' :' + line);
      } catch (error) { state.deadline = 0; throw error; }
      flushSave();
      syncBeacon();
    };
    if (demo) { open(); return; }
    if (!chatReady || chatSocket?.readyState !== 1 ||
        (beaconOpening?.socket === chatSocket && beaconOpening.state === state)) return;
    beaconOpening = {socket: chatSocket, state};
    enqueueTwitchReply({socket: chatSocket, deliver() { beaconOpening = null; open(); }});
  }
}
function handleBeacon(id, pet, command, args, messageId) {
  if (!liveWriter || (!demo && (!chatReady || chatSocket?.readyState !== 1))) return;
  syncBeacon();
  const now = Date.now();
  if (command === '!beacon' && !args.length) {
    commandReply(pet, moonBeacon.prefix + moonBeacon.status(beacon, now), messageId);
    return;
  }
  if (messageId && beacon.recent.includes(messageId)) return;
  const before = pet.d.gold;
  const votesBefore = beacon.votes['u:' + id];
  const text = command === '!beacon'
    ? moonBeacon.contribute(beacon, pet.d, args, RAID_BOSS_TYPES.map(b => b.name), beaconPreviousBoss(), Math.random)
    : moonBeacon.vote(beacon, id, args, now);
  if (pet.d.gold !== before || beacon.votes['u:' + id] !== votesBefore) {
    if (messageId) beacon.recent = [...beacon.recent.slice(-255), messageId];
    flushSave();
    if (pet.d.gold !== before) render(pet);
  }
  commandReply(pet, moonBeacon.prefix + text, messageId);
  syncBeacon();
}
