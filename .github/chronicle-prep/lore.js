const chroniclePlaces = [
  {ru:'архив', en:'archive', name:'Королевский архив', pages:[
    'Первым хранителем королевской печати был лунный шелестун Ильви. Зверёк с ладонь спал в футляре печати, укрывшись ушами, тонкими, как берёзовые листья.',
    'Эльфийские писцы узнали дар Ильви случайно. Стоило писцу нарушить данное слово, как шелестун чихал, а воск под его лапками снова становился мягким.',
    'В ночь великого тумана королева Лена обещала вернуть домой дозорных из сада. Ильви прижал лапку к воску. На оттиске проступила тропа из семи точек.',
    'Под последним указом сохранилось пятнышко воска. Эльфы оставили его на месте: здесь Ильви свернулся клубком лишь после того, как последний дозорный вернулся домой.'
  ]},
  {ru:'сад', en:'garden', name:'Лунный сад', pages:[
    'В Лунном саду эльфы сажали у ворот по серебряной иве за каждого ушедшего в дозор. Родные узнавали своё дерево по ленте с вышитым именем.',
    'Когда с озера поднялся туман, даже старшая садовница заблудилась между ивами. Присев на корточки, она увидела семь светлых следов маленьких лап.',
    'Садовница привязала к ветвям чашечки из желудей. Ильви прыгал с ветки на ветку, и звон вёл дозорных туда, где сквозь туман пробивался свет башни.',
    'Весной на семи ивах распустились листья с серебряной каймой. Теперь в эльфийских семьях такой лист кладут в дорожный плащ тому, кто впервые уходит в дозор.'
  ]},
  {ru:'башня', en:'tower', name:'Старая башня', pages:[
    'На винтовой лестнице Старой башни есть крошечные ступени вдоль стены. Эльфийский каменщик высек их для Ильви: высокие пороги были зверьку по самые уши.',
    'Башенный фонарь погас в ту ночь, когда туман скрыл сад. На верхней площадке Лена распустила косу и протянула серебряную прядь сквозь ушко пустого фитиля.',
    'Ильви принёс на усах каплю росы с лунной ивы. Капля скользнула по пряди королевы, и в фонаре зажёгся тихий свет, видимый с обеих сторон тумана.',
    'На рассвете дозорные вручили Ильви напёрсток эльфийского серебра. Он до сих пор висит у фонаря. Хранители башни наливают в него воду для ночных гостей.'
  ]}
];
const chroniclePrice = 20;
const chroniclePrefix = '📖 Летопись · ';
function validChronicle(book) {
  return book === undefined || (book !== null && typeof book === 'object' && !Array.isArray(book) &&
    Object.entries(book).every(([key, receipts]) => {
      const place = chroniclePlaces.find(p => p.en === key);
      return place && Array.isArray(receipts) && receipts.length <= place.pages.length &&
        receipts.every(id => typeof id === 'string');
    }));
}
function handleChronicle(p, command, args, messageId) {
  if (!liveWriter || (!demo && (!chatReady || chatSocket?.readyState !== 1))) return;
  const reply = text => commandReply(p, chroniclePrefix + text, messageId);
  const book = p.d.chronicle ?? {};
  const place = chroniclePlaces.find(loc => loc.ru === args[0] || loc.en === args[0]);
  const explore = command === '!explore';
  if (!explore && !args.length) {
    const progress = chroniclePlaces.map(loc => loc.ru + ' ' + (book[loc.en]?.length ?? 0) + '/' + loc.pages.length);
    return reply(progress.join(' · ') + '. Открыть страницу за 20 золота — !исследовать архив. Перечитать — !летопись архив 1.');
  }
  if (!place || args.length > (explore ? 1 : 2))
    return reply('Места: архив, сад, башня. Для исследования — !исследовать сад. Для чтения — !летопись сад 1.');
  const receipts = book[place.en] ?? [];
  let page = receipts.length;
  if (explore) {
    if (messageId && Object.values(book).some(ids => ids.includes(messageId))) return;
    if (page === place.pages.length) return reply('Здесь уже открыты все страницы. Перечитать — !летопись ' + place.ru + ' 1.');
    if (p.d.gold < chroniclePrice) return reply('Для исследования нужно 20 золота. У тебя ' + goldAmount(p.d.gold) + '.');
    p.d.gold -= chroniclePrice;
    receipts.push(messageId || '');
    book[place.en] = receipts;
    p.d.chronicle = book;
    page++;
    flushSave();
    render(p);
  } else {
    if (args.length === 2) {
      if (!/^[1-9]\d*$/.test(args[1]) || Number(args[1]) > receipts.length) return reply('Эта страница ещё не открыта. Исследуй место командой !исследовать ' + place.ru + '.');
      page = Number(args[1]);
    }
    if (!page) return reply('Здесь пока нет открытых страниц. Начни с !исследовать ' + place.ru + '.');
  }
  return reply(place.name + ' · ' + page + '/' + place.pages.length + '. ' + place.pages[page - 1]);
}

