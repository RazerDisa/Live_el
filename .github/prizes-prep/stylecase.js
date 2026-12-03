  const args = words.slice(1);
  if (!args.length) { reply(gameHelp.style); break; }
  if (args.length === 1 && ['награды','rewards'].includes(args[0])) {
    reply(chroniclePrefix + 'Украшения: ' + chroniclePrizes.map(([,it]) => it.keyword).join(', ') +
      '. Условие и описание: !стиль описание печать.');
    break;
  }
  const inBag = ['инвентарь','owned'].includes(args[0]);
  const inspect = ['описание','info'].includes(args[0]);
  if (inBag || inspect) args.shift();
  const name = args.join(' ');
  const itemId = styleArguments.get(name) ?? name;
  const owned = inventory(p.d);
  if (inBag && !name) {
    const purchases = owned.filter(id => !accessories[id].area).map(id => accessories[id].name);
    const prizes = owned.filter(id => accessories[id].area).map(id => accessories[id].keyword);
    if (purchases.length || !prizes.length)
      reply('🎒 Ранее приобретённые украшения — ' + (purchases.join(', ') || 'пока пусто') + '.');
    if (prizes.length)
      reply(chroniclePrefix + 'В инвентаре: ' + prizes.join(', ') + '. Надеть бесплатно: !стиль инвентарь ' + prizes[0] + '. Подробнее: !стиль описание ' + prizes[0] + '.');
    persist();
    break;
  }
  const item = Object.hasOwn(accessories,itemId) ? accessories[itemId] : null;
  if (inspect) {
    if (item?.area) reply(chroniclePrefix + item.name + '. ' + item.description + ' Награда: ' + rewardRequirement(item) + '.');
    else reply(chroniclePrefix + 'Укажи название награды, например !стиль описание гримуар.');
    break;
  }
  if (item?.area) {
    if (!owned.includes(itemId)) {
      reply(chroniclePrefix + 'Чтобы получить «' + item.name + '», открой все страницы: ' + rewardRequirement(item) + '.');
      break;
    }
    p.d.style = itemId;
    reward(p,0,0);
    reply(chroniclePrefix + 'Надето бесплатно: «' + item.name + '». ' + item.description);
    break;
  }
  if (inBag && !owned.includes(itemId) && itemId !== 'none') {
    reply(chroniclePrefix + 'Такого украшения в твоём инвентаре нет.');
    break;
  }
