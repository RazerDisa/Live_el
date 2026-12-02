const moonBeacon = (() => {
  const goal = 300;
  const prefix = '🔮 Лунный маяк · ';
  function empty() {
    return {total: 0, choices: [], deadline: 0, votes: {}, winner: '', recent: []};
  }
  function valid(s, names) {
    if (!s || !Number.isInteger(s.total) || s.total < 0 || s.total > goal ||
        !Array.isArray(s.choices) || !s.choices.every(n => names.includes(n)) ||
        !Number.isSafeInteger(s.deadline) || s.deadline < 0 ||
        !s.votes || typeof s.votes !== 'object' || Array.isArray(s.votes) ||
        !Object.entries(s.votes).every(([k,v]) => k.startsWith('u:') && (v === 1 || v === 2)) ||
        !Array.isArray(s.recent) || s.recent.length > 256 || !s.recent.every(k => typeof k === 'string')) return false;
    if (s.total < goal) return !s.choices.length && !s.deadline && s.winner === '' && !Object.keys(s.votes).length;
    return s.choices.length === 2 && s.choices[0] !== s.choices[1] &&
      (s.winner === '' || (s.choices.includes(s.winner) && !s.deadline));
  }
  function status(s, now) {
    if (s.winner) return 'Следующий босс — «' + s.winner + '». Вызов — у стримера или модератора.';
    if (s.choices.length) {
      const options = '1 — «' + s.choices[0] + '», 2 — «' + s.choices[1] + '».';
      if (!s.deadline) return 'Сбор завершён! ' + options + ' Голосование скоро откроется.';
      return options + ' Голосуй командой !лунныйголос 1 или !лунныйголос 2. Осталось ' +
        Math.max(0, Math.ceil((s.deadline - now) / 1000)) + ' с.';
    }
    return 'Собрано ' + s.total + ' из ' + goal + '. До цели — ' + (goal - s.total) + '. Вклад — !маяк 10.';
  }
  function contribute(s, wallet, args, names, previous, roll) {
    if (s.total === goal) return 'Сбор закрыт. !маяк покажет состояние.';
    if (args.length !== 1 || !/^[1-9]\d*$/.test(args[0]) || !Number.isSafeInteger(Number(args[0]))) return 'Введи целую сумму, например !маяк 10.';
    const amount = Math.min(Number(args[0]), goal - s.total);
    if (wallet.gold < amount) return 'Для этого вклада нужно ' + goldAmount(amount) + '. У тебя ' + goldAmount(wallet.gold) + '.';
    wallet.gold -= amount;
    s.total += amount;
    if (s.total === goal) {
      const pool = names.filter(n => n !== previous);
      for (let i = 0; i < 2; i++) s.choices.push(pool.splice(Math.floor(roll() * pool.length), 1)[0]);
    }
    return 'Твой вклад — ' + goldAmount(amount) + '. Собрано ' + s.total + ' из ' + goal + '.';
  }
  function vote(s, id, args, now) {
    if (!s.deadline || now >= s.deadline || s.winner) return 'Сейчас голосование закрыто. Проверь !маяк.';
    if (args.length !== 1 || !/^[12]$/.test(args[0])) return 'Выбери номер: !лунныйголос 1 или !лунныйголос 2.';
    const key = 'u:' + id;
    if (s.votes[key]) return 'Твой голос уже учтён.';
    s.votes[key] = Number(args[0]);
    return 'Твой голос за «' + s.choices[Number(args[0]) - 1] + '» учтён.';
  }
  function finish(s, now, roll) {
    if (!s.deadline || now < s.deadline) return '';
    const counts = [0, 0];
    for (const choice of Object.values(s.votes)) counts[choice - 1]++;
    const tied = counts[0] === counts[1];
    const index = tied ? Math.floor(roll() * 2) : Number(counts[1] > counts[0]);
    s.winner = s.choices[index];
    s.deadline = 0;
    return 'Голосование завершено (' + counts.join(' : ') + '). ' +
      (tied ? 'При равенстве решил жребий. ' : '') + 'Следующий босс — «' + s.winner + '».';
  }
  return {goal, prefix, empty, valid, status, contribute, vote, finish};
})();
let beacon = moonBeacon.empty();
function packRoster(roster, state) {
  return {...roster, $moonBeacon: state};
}
function unpackRoster(save) {
  const state = save.$moonBeacon ?? moonBeacon.empty();
  delete save.$moonBeacon;
  return {roster: save, state};
}
