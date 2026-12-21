// Exercise the shipped Twitch dispatcher, economy and chat filter together.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createContext, runInContext, runInNewContext } from 'node:vm';

const html = readFileSync('familiars.html', 'utf8');
// Artwork is served from assets/ so OBS caches it and overlay updates only fetch code.
function isWebpAsset(src) {
  if (!/^assets\/familiars\/[a-z0-9-]+-[0-9a-f]{12}\.webp$/.test(src) || !existsSync(src)) return false;
  const bytes = readFileSync(src);
  return bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP';
}
assert.ok(!/data:image\//.test(html), 'familiars.html must not embed base64 images');
for (const [path] of html.matchAll(/assets\/familiars\/[^"'\s)]+/g)) assert.ok(existsSync(path), 'Missing asset ' + path);
const chatHtml = readFileSync('chat.html', 'utf8');
function between(text, start, end, includeStart = true) {
  const at = text.indexOf(start), stop = text.indexOf(end, at + start.length);
  assert.ok(at >= 0 && stop > at, 'Missing section ' + start);
  return text.slice(includeStart ? at : at + start.length, stop);
}
const accessories = JSON.parse(between(html, 'const accessories=', ';function inventory', false));
const types = JSON.parse(between(html, ',types=', ',pets=new Map()', false));
const aliases = JSON.parse(between(html, 'const aliases=', ',elements=', false));
const data = {}, pets = new Map(), replies = [], moves = [];
let now = 1700000000000;
function spawn(id, nick) {
  if (!pets.has(id)) {
    const d = data[id] = {nick, login:nick, type:'fire', style:'none', xp:0, gold:10000, last:now};
    pets.set(id, {d, nick, name:{textContent:nick}, cd:{}, el:{classList:{contains:()=>false}}});
  }
  return pets.get(id);
}
const noop = () => {};
const context = createContext({
  accessories, types, aliases, elements:{}, data, pets, demo:true, admin:false,
  Date:{now:()=>now}, spawn, isBot:()=>false,
  render:noop, persist:noop, fx:noop, pruneInactive:noop, syncRaid:noop,
  showHelp:lines=>replies.push(...lines), commandReply:(_p, line)=>replies.push(line), requestMotion:(_p,kind)=>moves.push(kind),
  startElementalHeart:()=>moves.push('heart'), massDance:()=>{moves.push('all dance');return 1;},
  massAttack:()=>{moves.push('all attack');return 1;}, boss:{end:now+1e8}
});
const source = [
  between(html,'<script id="ranked-quests">','</script>',false),
  between(html,'function level(d)','const aliases='),
  between(html,'const lunarKeeperName =','normalizeRoster(data);'),
  between(html,'function imperial(p)','// Standalone renderer'),
  between(html,'function inventory(d)','const bounds='),
  between(html,'function reward(p,x,g)','const speechOwners='),
  between(html,'const shortItemNames =','let chatSocket='),
  between(html,'function gameReply(p,arg,messageId)','function showHelp'),
  between(html,'function transferGold(','// Deadlines belong'),
  between(html,'function wakePet(', 'function runPending('),
  between(html,'const commandAliases =','function requestCombat')
].join('\n');
runInContext(source, context);
const dispatch = runInContext('chat', context);
function send(user, body, moderator = false, elapsed = 1600) {
  now += elapsed;
  const p = spawn(user, user);
  // Isolate command costs from the existing once-per-minute chat reward.
  p.d.last = now;
  replies.length = 0;
  dispatch(user, user, body, '', moderator, user, '');
  return replies.at(-1);
}
let savedAuth = '{"login":"game_bot"}', refreshAuth;
const filter = runInNewContext(between(chatHtml,'const familiarCommands =','const messageTimers=') +
  '\n({ isFamiliarCommandMessage, isFamiliarReply, rememberGameCommand })', {
  channel:'live_el', botName:v=>String(v || '').toLowerCase(),
  localStorage:{getItem:()=>savedAuth}, window:{addEventListener:(_event,handler)=>{refreshAuth=handler;}}
});
const aliasMap = runInContext('commandAliases', context);
const commands = new Set([...runInContext('knownCommands', context), '!elgame']);
for (const canonical of commands) {
  assert.ok([...aliasMap].some(([ru,en])=>en===canonical && /^![а-яё]+$/u.test(ru)), canonical);
}
for (const [ru,en] of aliasMap) {
  for (const cmd of [ru,en]) {
    const message = '\u200b' + cmd.toUpperCase() + ' пример';
    assert.ok(filter.isFamiliarCommandMessage(message));
    filter.rememberGameCommand('viewer',message,{id:cmd});
    assert.ok(filter.isFamiliarReply('game_bot','служебный ответ',{'reply-parent-msg-id':cmd}));
  }
}
for (const phrase of ['Хочу крылья', 'фонарик', 'Я написал !стиль аура', '!стильный', '!принять']) {
  assert.equal(filter.isFamiliarCommandMessage(phrase), false);
}
for (const reply of ['🎒 Ранее приобретённые украшения — Крылья фейри.', '🛍 Куплен и надет предмет «Корона».']) {
  assert.ok(filter.isFamiliarReply('game_bot', '@viewer, ' + reply));
  assert.equal(filter.isFamiliarReply('another_viewer', '@viewer, ' + reply), false);
}
savedAuth = null;
refreshAuth({key:null});
assert.ok(filter.isFamiliarReply('separate_bot','@viewer, 🛍 Куплен и надет предмет «Крылья фейри».'));
assert.equal(filter.isFamiliarReply('viewer','@friend, я купил крылья'),false);
for (const [ru,en] of Object.entries({питомцы:'pet',действия:'actions',украшения:'style',статистика:'stats',квесты:'quest',босс:'boss',модераторы:'mod'})) {
  const russian = send('viewer','!справка '+ru);
  assert.equal(russian,send('viewer','!elgame '+en));
  assert.equal(russian,send('viewer','!elgame '+ru));
}
const wakeUser = spawn('napper','napper');
wakeUser.sleep = true;
const wakeLine = send('napper','!ПРОСНУТЬСЯ');
assert.equal(wakeLine,'🐾 Твой фамильяр проснулся.');
assert.equal(wakeUser.sleep,false);
const awakeLine = send('napper','!wake');
assert.equal(awakeLine,'🐾 Твой фамильяр уже бодрствует.');
for (const line of [wakeLine, awakeLine]) {
  assert.ok(filter.isFamiliarReply('separate_bot','@napper, ' + line));
}
for (const text of ['Пора !проснуться', '!проснутьсяпора', '!wakeful']) {
  assert.equal(filter.isFamiliarCommandMessage(text),false);
}
assert.match(send('napper','!справка действия'), /!проснуться\/!wake/);
const shopHelp = send('viewer','!стиль');
send('viewer','!справка украшения');
assert.equal(replies[0],shopHelp);
for (const word of ['фонарик','крылья','аура']) assert.ok(shopHelp.includes(word));
for (const [id, item] of Object.entries(accessories).filter(([,item])=>!item.area)) {
  const user='buyer', record=spawn(user,user).d;
  const spelling = {lantern:'фонарик',wings:'крылья',aura:'аура'}[id] ?? item.name.toLowerCase();
  for (const [prefix, word] of [['!СТИЛЬ', spelling.toUpperCase()],['!style', item.name.replaceAll(' ', '   ')],['!стиль', id]]) {
    const before=record.gold;
    const reply=send(user,prefix+' '+word);
    assert.equal(record.style,id);
    assert.equal(record.gold,before-item.cost);
    assert.ok(reply.includes(item.name));
    assert.equal(record.owned.filter(k=>k===id).length,1);
  }
}
const buyer=data.buyer;
const balance=buyer.gold;
assert.match(send('buyer','!стиль инвентарь'), /Крылья фейри/);
send('buyer','!стиль снять');
assert.equal(buyer.style,'none');
assert.match(send('buyer','!стиль крылья лишнее'),/Список и цены/);
assert.equal(buyer.gold,balance);
buyer.gold=24;
assert.match(send('buyer','!стиль корона'), /25 золота/);
assert.equal(buyer.style,'none');
assert.equal(buyer.gold,24);
buyer.gold=100;
send('buyer','!стиль корона');
send('buyer','!style crown',false,30);
assert.equal(buyer.gold,75);
buyer.owned=['scarf'];buyer.style='scarf';
assert.match(send('buyer','!style owned'), /Магический фонарик/);
assert.equal(buyer.style,'lantern');

for (const [id, word] of Object.entries({fire:'огонь',water:'вода',nature:'лес',air:'воздух',thunder:'гроза',ice:'лед',cosmic:'космос',fairy:'фейри',mystic:'мистика'})) {
  send('viewer','!питомец '+word);
  assert.equal(data.viewer.type,id);
  send('viewer','!pet '+types[id][0]);
  assert.equal(data.viewer.type,id);
}
const descriptions = new Set();
for (const [type, [name]] of Object.entries(types)) {
  send('reader', '!pet ' + type);
  const { gold, xp, style } = data.reader;
  const profile = send('reader', '!мойфамильяр');
  const prefix = '🐾 Твой фамильяр — ' + name + '. ';
  assert.ok(profile.startsWith(prefix));
  const description = profile.slice(prefix.length);
  assert.ok(description.length > 20 && !description.includes('undefined'));
  descriptions.add(description);
  assert.equal(send('reader', '!MYPET'), profile);
  assert.deepEqual([data.reader.type, data.reader.gold, data.reader.xp, data.reader.style], [type, gold, xp, style]);
  assert.ok(filter.isFamiliarReply('separate_bot', '@reader, ' + profile));
}
assert.equal(descriptions.size, Object.keys(types).length);
assert.match(send('new_viewer', '!mypet'), /Твой фамильяр — Огненный/);
assert.match(send('reader', '!mypet'), /Твой фамильяр — Мистический/);
assert.match(send('reader', '!справка питомцы'), /!мойфамильяр или !mypet/);
for (const text of ['!ктоя', '!мойфамильярчик', 'Мне подсказали !mypet']) {
  assert.equal(filter.isFamiliarCommandMessage(text), false);
}
assert.equal(send('reader', '!ктоя'), undefined);
send('viewer','!питомец fox');
assert.equal(data.viewer.type,'water');
send('viewer','!прыжок');send('viewer','!сердце');
assert.deepEqual(moves,['jump','heart']);
send('viewer','!общийтанец');send('viewer','!общаяатака');
assert.equal(moves.length,2);
assert.equal(send('moder','!общийтанец',true), '🎵 Массовый танец: 1 фамильяр.');
assert.equal(send('moder','!общаяатака',true), '⚔ Массовая атака: 1 фамильяр.');
assert.deepEqual(moves.slice(-2),['all dance','all attack']);

const lunarProfile = send('live_el', '!мойфамильяр');
assert.match(lunarProfile, /^🌙 Твой фамильяр — Лунный хранитель\. В его золотой короне дремлет лунный свет\./u);
assert.equal(data.live_el.type, 'royal');
for (const cmd of ['!mypet', '!pet ice', '!питомец огонь']) {
  assert.equal(send('live_el', cmd), lunarProfile);
  assert.equal(data.live_el.type, 'royal');
}
assert.ok(filter.isFamiliarReply('separate_bot', '@live_el, ' + lunarProfile));
assert.equal(filter.isFamiliarReply('viewer', 'Мне нравится Лунный хранитель.'), false);
const normalize = runInContext('normalizeRoster', context);
const roster = {1:{login:'Live_EL', type:'ice', gold:21}, 2:{login:'viewer', nick:'Live_El', type:'water'}};
assert.equal(normalize(roster), true);
assert.deepEqual(roster[1], {login:'Live_EL', type:'royal', gold:21});
assert.equal(roster[2].type, 'water');
assert.equal(normalize(roster), false);
send('reader', '!питомец royal');
assert.equal(data.reader.type, 'mystic');
for (const spelling of ['mystic','psychic','мистика','Мистический']) {
  send('reader', '!pet fire');
  send('reader', '!pet ' + spelling);
  assert.equal(data.reader.type, 'mystic');
}
const legacyMystic = {login:'reader',type:'psychic',gold:21,xp:123,style:'aura'};
assert.equal(normalize({reader:legacyMystic}), true);
assert.deepEqual(legacyMystic, {login:'reader',type:'mystic',gold:21,xp:123,style:'aura'});

const initial=data.viewer.gold, other=data.buyer.gold;
send('viewer','!перевести @buyer 10');
assert.equal(data.viewer.gold,initial-10);
assert.equal(data.buyer.gold,other+10);
assert.match(send('viewer','!перевести @buyer -5'),/!перевести/);
send('moder','!выдатьзолото @viewer 50',true);send('moder','!задатьуровень @viewer 9',true);
assert.equal(data.viewer.gold,initial-10);assert.equal(data.viewer.xp,0);
send('live_el','!выдатьзолото @viewer 50');send('kr4v3r','!задатьуровень @viewer 9');
assert.equal(data.viewer.gold,initial+40);assert.equal(data.viewer.xp,50*8**2);
assert.match(send('viewer','!статистика @viewer'), /уровень 9/);
assert.match(send('viewer','!статистика @viewer extra'), /!статистика/);

const goldAmount = runInContext('goldAmount', context);
for (const [noun, amounts] of [
  ['золото', [1, 21, 31, 101, 121]],
  ['золота', [2, 3, 4, 5, 10, 11, 12, 13, 14, 20, 22, 25, 111, 112, 114]]
]) {
  for (const amount of amounts) {
    const phrase = amount + ' ' + noun;
    assert.equal(goldAmount(amount), phrase);
    assert.ok(send('viewer', '!перевести @buyer ' + amount).includes('Передано ' + phrase + ' @buyer.'));
    assert.ok(send('live_el', '!выдатьзолото @viewer ' + amount).includes('начислено ' + phrase + '.'));
    assert.ok(filter.isFamiliarReply('separate_bot', '@viewer, 🪙 Для «Корона» нужно ' + phrase + '. У тебя 0.'));
    assert.equal(filter.isFamiliarReply('viewer', '@friend, у меня ' + phrase), false);
  }
}
assert.equal(goldAmount(0), '0 золота');
assert.equal(goldAmount(Number.MAX_SAFE_INTEGER), Number.MAX_SAFE_INTEGER + ' золото');

// Exercise the actual raid label alongside both group commands.
const raidLabel = {textContent:''};
context.document = {
  body:{classList:{add:noop}},
  getElementById:id => id === 'raidHP' ? raidLabel : {classList:{add:noop}, style:{}}
};
const renderBoss = runInContext(between(html,'function bossText()','function raidDamage') + '\nbossText', context);
for (const [count, familiar, fighter] of [
  [0, 'фамильяров', 'бойцов'], [1, 'фамильяр', 'боец'], [2, 'фамильяра', 'бойца'],
  [5, 'фамильяров', 'бойцов'], [11, 'фамильяров', 'бойцов'], [14, 'фамильяров', 'бойцов'],
  [21, 'фамильяр', 'боец'], [22, 'фамильяра', 'бойца']
]) {
  context.massDance = context.massAttack = () => count;
  assert.equal(send('moder', '!общийтанец', true), '🎵 Массовый танец: ' + count + ' ' + familiar + '.');
  assert.equal(send('moder', '!общаяатака', true), '⚔ Массовая атака: ' + count + ' ' + familiar + '.');
  Object.assign(context.boss, {hp:100, max:100, roster:{size:count}});
  renderBoss();
  assert.equal(raidLabel.textContent, '100 / 100 HP · ' + count + ' ' + fighter);
}
console.log('Russian commands, shop prices and saves, privileges, bilingual help and chat filtering passed.');

// A sleeping familiar can remain on screen past the AFK timeout without scaling a raid.
const sleepPoses = JSON.parse(between(html, 'const sleepPoses = ', ';\nconst sleepBounds', false));
assert.deepEqual(Object.keys(sleepPoses).sort(), [...Object.keys(types), 'royal'].sort());
assert.equal(new Set(Object.values(sleepPoses)).size, 10);
for (const src of Object.values(sleepPoses)) assert.ok(isWebpAsset(src), src);
const sleepPets = new Map();
const sleepTest = {
  pets:sleepPets, demo:false, isBot:()=>false, raidDamage:()=>7, sessionCooldowns:new Map(),
  removePet:id=>sleepPets.delete(id), syncRaid:noop, cancelPetAttack:noop,
  startJump:noop, startDance:noop, fx:noop, boss:{ids:new Set(['sleeper'])}
};
const sleepGame = runInNewContext(
  between(html, 'const ACTIVE_MS=', 'const RAID_HP_MULTIPLIER=') +
  between(html, 'function requestMotion(', 'function runPending(') +
  '\n({requestMotion, raidRoster, pruneInactive})', sleepTest
);
const sleeper={id:'sleeper',last:Date.now(),d:{},el:{isConnected:true}};
sleepPets.set('sleeper',sleeper);
sleepPets.set('inactive',{...sleeper,id:'inactive'});
sleepGame.requestMotion(sleeper,'sleep',Date.now());
sleepGame.pruneInactive(Date.now()+125000);
assert.ok(sleepPets.has('sleeper'));
assert.ok(!sleepPets.has('inactive'));
assert.ok(!sleepTest.boss.ids.has('sleeper'));
assert.equal(sleepGame.raidRoster().size,0);
sleepGame.requestMotion(sleeper,'jump',Date.now());
assert.equal(sleepGame.raidRoster().get('sleeper'),7);
console.log('Sleep artwork, inactivity protection, raid exclusion and waking passed.');

// Start a real raid, damage the boss, then change the live roster in both directions.
const raidGame = runInNewContext(
  between(html,'const ACTIVE_MS=', 'const JUMP_MS=') +
  '\n({action,syncRaid,state:()=>boss,dirty:()=>{rosterDirty=true}})', {
    ...sleepTest, boss:null, rosterDirty:true, notifyRaid:noop, updateRaidBossAppearance:noop,
    selectRaidBoss:()=>({name:'Дракон'}), raidBossEntrance:noop, raidBossOutro:noop, bossText:noop,
    announce:noop, raidDamage:d=>d.hit
  }
);
const addFighter = (id,hit,sleep=false) => sleepPets.set(id,{id,last:Date.now(),el:{isConnected:true},d:{hit},sleep});
sleepPets.clear();
addFighter('first',7);
addFighter('sleepy',20,true);
raidGame.action('raid');
const raid = raidGame.state();
assert.equal(raid.max,490);
raid.damage=100;
raid.hp=390;
function checkRoster(expected) {
  raidGame.dirty();
  raidGame.syncRaid();
  assert.deepEqual([...raid.roster.keys()],expected);
  assert.deepEqual([raid.hp,raid.max,raid.damage],[390,490,100]);
}
sleepPets.get('sleepy').sleep=false;
checkRoster(['first','sleepy']);
addFighter('late',31);
checkRoster(['first','sleepy','late']);
sleepPets.get('late').d.hit++;
checkRoster(['first','sleepy','late']);
assert.equal(raid.roster.get('late'),32);
sleepPets.get('first').sleep=true;
sleepPets.delete('late');
checkRoster(['sleepy']);
sleepPets.get('sleepy').sleep=true;
raidGame.dirty();raidGame.syncRaid();
assert.equal(raidGame.state(),null);
raidGame.action('raid');
assert.equal(raidGame.state(),null);
addFighter('next',13);
raidGame.action('raid');
assert.equal(raidGame.state().max,910);
console.log('Boss HP fixed across wakes, joins, level changes, sleeps and departures. New encounters scale independently.');

// Test the live command path, pending chat delivery, saved terms and boss selection.
const beaconGame = createContext({
  ...context, demo:false, admin:false, liveWriter:true, chatReady:true, chatSocket:{readyState:1},
  setTimeout:()=>1, clearTimeout:noop, render:noop, flushSave:noop,
  localStorage:{getItem:()=>null,setItem:noop}, channel:'live_el', key:'test', bc:{postMessage:noop},
  enqueueTwitchReply:item=>outbox.push(item), notifyRaid:line=>broadcasts.push(line),
  sendTwitchLine:(_socket,line)=>broadcasts.push(line)
});
const outbox=[], broadcasts=[];
const gameBosses=['Дракон','Волк','Огонёк','Королева'].map(name=>({name}));
beaconGame.RAID_BOSS_TYPES=gameBosses;
runInContext(source + '\n' +
  between(html,'<script id="moon-beacon">','</script>',false) +
  between(html,'let beaconTimer =','function adoptSavedRoster') +
  between(html,'function selectRaidBoss(', 'function updateRaidBossAppearance') +
  '\nlet lastRaidBossType=0;',beaconGame);
function beaconCommand(id,command,messageId) {
  now+=1600;
  spawn(id,id).d.last=now;
  runInContext('chat',beaconGame)(id,id,command,'',false,id,messageId);
}
const keeper=spawn('donor','donor');
keeper.d.gold=300;
beaconCommand('donor','!маяк 301 лишнее','invalid');
assert.equal(keeper.d.gold,300);
beaconCommand('donor','!BEACON 10','first-gift');
beaconCommand('donor','!маяк 10','first-gift');
assert.equal(keeper.d.gold,290);
beaconCommand('donor','!маяк 500','finish');
assert.equal(keeper.d.gold,0);
const state=()=>JSON.parse(runInContext('JSON.stringify(beacon)',beaconGame));
assert.equal(state().total,300);
assert.equal(state().deadline,0);
assert.equal(new Set(state().choices).size,2);
assert.ok(!state().choices.includes('Дракон'));
assert.equal(runInContext('selectRaidBoss()',beaconGame),null);
assert.equal(outbox.length,1);
now+=40000;
await outbox.shift().deliver();
assert.equal(state().deadline,now+30000);
assert.ok(broadcasts.at(-1).includes('30 с.'));
const v=spawn('voter','voter'), gold=v.d.gold;
beaconCommand('voter','!лунныйголос 2','vote');
beaconCommand('voter','!moonvote 1','repeat-vote');
assert.deepEqual(state().votes,{'u:voter':2});
assert.equal(v.d.gold,gold);
runInContext('beacon=unpackRoster(JSON.parse(JSON.stringify(packRoster({},beacon)))).state',beaconGame);
now=state().deadline;
runInContext('syncBeacon()',beaconGame);
const chosen=state().choices[1];
assert.equal(state().winner,chosen);
assert.ok(filter.isFamiliarReply('separate_bot',broadcasts.at(-1)));
assert.ok(filter.isFamiliarReply('separate_bot','@voter, '+replies.at(-1)));
assert.equal(filter.isFamiliarCommandMessage('Мне понравился маяк'),false);
assert.equal(runInContext('selectRaidBoss().name',beaconGame),chosen);
assert.equal(state().total,0);
assert.ok(state().recent.includes('finish'));
assert.notEqual(runInContext('selectRaidBoss().name',beaconGame),chosen);
assert.ok(runInContext('moonBeacon.valid(unpackRoster({}).state,[])',beaconGame));
for (const votes of [{},{'u:a':1,'u:b':2}]) {
  const tie={...state(),total:300,choices:['А','Б'],deadline:now,votes};
  beaconGame.tie=tie;
  assert.match(runInContext('moonBeacon.finish(tie,Date.now(),()=>0.99)',beaconGame),/жребий/);
  assert.equal(tie.winner,'Б');
}
console.log('Moon Beacon deposits, duplicate messages, vote delivery and deadline, save restoration, filters, draws and raid selection passed.');

// Exercise personal chronicles through the same command dispatcher as Twitch.
context.liveWriter = true;
context.flushSave = noop;
const reader = spawn('archivist','archivist');
reader.sleep = true;
reader.d.questBook = {current:{phase:'active'}};
reader.d.gold = 2400;
assert.ok(send('archivist','!летопись').includes('архив 0/8'));
for (const [ru,en] of [['архив','archive'],['сад','garden'],['башня','tower'],['озеро','lake'],['кузня','forge'],['роща','grove']]) {
  const pages = [];
  for (let i=1;i<=8;i++) {
    const id = en+i, before = reader.d.gold;
    now+=2000;reader.d.last=now;
    dispatch('archivist','archivist','!исследовать '+ru,'',false,'archivist',id);
    const line=replies.findLast(text=>text.includes(i+'/8.'));
    assert.ok(line);
    if (i===8) assert.match(replies.at(-1),/Новые украшения/);
    assert.ok(filter.isFamiliarReply('game_bot','@archivist, '+line));
    assert.ok(Buffer.byteLength('@reply-parent-msg-id='+'a'.repeat(36)+' PRIVMSG #live_el :@'+'a'.repeat(25)+', '+line+'\r\n')<=512);
    assert.equal(reader.d.gold,before-50);
    pages.push(line);
    if(i===1 && en==='archive') assert.match(line,/Первым хранителем.*лунный шелестун Ильви/);
    now+=2000;reader.d.last=now;
    dispatch('archivist','archivist','!explore '+en,'',false,'archivist',id);
    assert.equal(reader.d.gold,before-50);
    reader.d.chronicle=JSON.parse(JSON.stringify(reader.d.chronicle));
  }
  assert.equal(new Set(pages).size,8);
  const gold=reader.d.gold;
  assert.match(send('archivist','!explore '+en),/все страницы/);
  pages.forEach((v,i)=>assert.equal(send('archivist','!chronicle '+en+' '+(i+1)),v));
  assert.equal(reader.d.gold,gold);
}
assert.equal(reader.sleep,true);
assert.equal(reader.d.questBook.current.phase,'active');
assert.equal(reader.d.gold,0);
const otherReader=spawn('otherreader','otherreader');
otherReader.d.gold=49;
assert.match(send('otherreader','!летопись архив 1'),/ещё не открыта/);
assert.match(send('otherreader','!исследовать сад'),/нужно 50/);
assert.equal(otherReader.d.gold,49);
assert.equal(otherReader.d.chronicle,undefined);
assert.equal(runInContext('validChronicle(undefined)',context),true);
assert.equal(runInContext('validChronicle({garden:[1]})',context),false);
assert.ok(send('otherreader','!справка летопись').includes('сад/garden'));
// Original four-page saves keep their receipts and continue with page five.
const returning = spawn('returning','returning');
returning.d.gold = 50;
returning.d.chronicle = {archive:['one','two','three','four']};
assert.ok(runInContext('validChronicle(data.returning.chronicle)',context));
assert.match(send('returning','!летопись архив 4'),/пятнышко воска/);
assert.match(send('returning','!исследовать архив'),/5\/8.*дорожную книгу/);
assert.equal(returning.d.gold,0);
assert.deepEqual(returning.d.chronicle.archive.slice(0,4),['one','two','three','four']);
const progress=send('returning','!летопись');
assert.match(progress,/архив 5\/8.*озеро 0\/8.*роща 0\/8.*50 золота/);
const guide=send('returning','!справка летопись');
assert.match(guide,/50 золота.*озеро\/lake.*кузня\/forge.*роща\/grove/);
for (const text of [guide,progress]) {
  const irc='@reply-parent-msg-id='+'a'.repeat(36)+' PRIVMSG #live_el :@'+'a'.repeat(25)+', ';
  assert.ok(Buffer.byteLength(irc+text+'\r\n')<=512);
}
console.log('Chronicle: 48 elf-lore pages, per-viewer balances, free reading, no duplicate charges and filtered replies passed.');

// Earned gear is permanent. Migrate inactive saves and grant the last two prizes together.
const prizes = Object.entries(accessories).filter(([,item])=>item.area);
assert.equal(prizes.length,7);
for (const [id,item] of prizes) {
  assert.ok(reader.d.owned.includes(id));
  assert.ok(isWebpAsset(item.image), item.image);
  const description=send('otherreader','!стиль описание '+item.keyword);
  assert.ok(description.includes(item.description));
  assert.ok(filter.isFamiliarReply('game_bot','@otherreader, '+description));
  assert.match(send('otherreader','!стиль '+item.keyword),/Чтобы получить/);
  assert.ok(!otherReader.d.owned.includes(id));
  for (const command of ['!стиль инвентарь '+item.keyword,'!style owned '+id,'!стиль '+item.name]) {
    assert.ok(send('archivist',command).includes('Надето бесплатно'));
    assert.equal(reader.d.style,id); assert.equal(reader.d.gold,0);
    send('archivist','!стиль снять');
  }
  assert.equal(reader.d.owned.filter(i=>i===id).length,1);
}
assert.ok(!send('archivist','!стиль').includes('гримуар 0'));
const bag=send('archivist','!стиль инвентарь');
assert.ok(prizes.every(([,item])=>bag.includes(item.keyword)));
const archiveOnly={gold:0,style:'bow',owned:['bow'],chronicle:{archive:Array(8).fill('')}};
assert.ok(runInContext('migrateChronicleRewards',context)({old:archiveOnly}));
assert.equal(runInContext('migrateChronicleRewards',context)({old:archiveOnly}),false);
assert.deepEqual(archiveOnly.owned,['bow','seal']);
assert.equal(archiveOnly.style,'bow');
const lastReader=spawn('lastreader','lastreader');
lastReader.d.chronicle=JSON.parse(JSON.stringify(reader.d.chronicle));
lastReader.d.chronicle.grove.pop();
lastReader.d.gold=50;
runInContext('migrateChronicleRewards',context)({old:lastReader.d});
assert.equal(lastReader.d.owned.length,5);
const earned=send('lastreader','!исследовать роща');
assert.match(earned,/Рожки певчего вяза, Эльфийский гримуар/);
assert.equal(lastReader.d.gold,0);
assert.equal(lastReader.d.owned.length,7);
for(const line of [bag,earned,...prizes.map(([,it])=>send('archivist','!стиль описание '+it.keyword))]) {
  const irc='@reply-parent-msg-id='+'a'.repeat(36)+' PRIVMSG #live_el :@'+'a'.repeat(25)+', ';
  assert.ok(Buffer.byteLength(irc+line+'\r\n')<=512);
}
console.log('All seven Chronicle rewards: descriptions, retroactive grants, final double unlock, filters and free equipment passed.');

// Exercise the live Twitch reply path as well as demo rendering.
context.demo = false;
context.chatReady = true; context.authLogin = 'game_bot'; context.chatSocket = {readyState:1};
const getGuide = message => {
  send('guideviewer', message);
  return [...replies];
};
const rewardHelp = ['📖 Летопись · Открой все 8 страниц одной области, чтобы получить её уникальное украшение. Собери все 48 страниц летописи, чтобы получить Эльфийский гримуар.'];
assert.deepEqual(getGuide('!стиль награды'),rewardHelp);
assert.match(shopHelp,/Награды летописи — !стиль награды\.$/);
for (const variant of ['!STYLE rewards','!стиль награды \u{e0000}','!стиль на\u2063грады','!стиль\u{e0000} НАГРАДЫ','!стиль\u00a0награды\u034f']) {
  assert.deepEqual(getGuide(variant),rewardHelp);
  assert.ok(filter.isFamiliarCommandMessage(variant));
}
for (const help of ['!справка украшения','!elgame style']) {
  assert.deepEqual(getGuide(help),[shopHelp]);
}
for (const line of [shopHelp,...rewardHelp]) {
  const full='@reply-parent-msg-id='+'a'.repeat(36)+' PRIVMSG #'+'a'.repeat(25)+' :@'+'a'.repeat(25)+', '+line+'\r\n';
  assert.ok(Buffer.byteLength(full)<=512, Buffer.byteLength(full)+' bytes: '+line);
  assert.ok(filter.isFamiliarReply('game_bot','@guideviewer, '+line));
}
const freeUser=spawn('freeviewer','freeviewer');freeUser.d.gold=0;
freeUser.d.chronicle=JSON.parse(JSON.stringify(reader.d.chronicle));
for (const [id,item] of prizes) {
  assert.ok(!shopHelp.includes(item.description));
  assert.ok(send('freeviewer','!стиль описание '+item.keyword).includes(item.description));
  for (let i=0;i<2;i++) {
    assert.match(send('freeviewer','!стиль '+item.keyword+' \u{e0000}'),/Надето бесплатно/);
    assert.equal(freeUser.d.style,id); assert.equal(freeUser.d.gold,0);
    assert.match(send('otherreader','!стиль '+item.keyword),/Чтобы получить/);
  }
}
assert.equal(getGuide('!стиль награды лишнее').length,1);
console.log('Live style reward catalog, Unicode chat suffixes, ornament help, filters and all seven direct re-equips passed.');

// Feed real IRC lines through the game socket with an empty send history, as in
// a second OBS source. Calling chat() here would spawn the pet and show a bubble.
const received = [];
let socket;
class OverlaySocket {
  constructor() { socket=this; }
}
const incoming = {
  readAuth:()=>({}), WebSocket:OverlaySocket, setInterval:noop, channel:'live_el',
  isBot:()=>false, botName:name=>name.toLowerCase(), ownReplies:[],
  noteMessage:noop, chat:(...args)=>received.push(args)
};
runInNewContext(between(html,'const raidNoticePattern','function makeReplyLine') +
  '\nlet authLogin,chatReady,chatSocket;\n' +
  between(html,'function isChannelPointMessage(', 'bc.onmessage=') + '\nconnect()',incoming);
function incomingLine(login,text,tags='') {
  socket.onmessage({data:tags + ':' + login + '!' + login + '@tmi.twitch.tv PRIVMSG #live_el :' + text + '\r\n'});
}
const gameReplies=[
  ...Object.values(runInContext('gameHelp',context)), runInContext('helpMenu',context),
  send('viewer','!статистика'), send('viewer','!стиль инвентарь'), send('viewer','!покормить'),
  send('viewer','!покормить'), send('viewer','!общийтанец',true), send('viewer','!общаяатака',true),
  '🍓 Недостаточно золота: нужно 5, у тебя 1.', '🪙 Передано 10 золота @other. Твой баланс: 5.',
  '⚔️ Сейчас нет активного босса! Дождись начала рейда.', '⏳ Ультимативная способность ещё восстанавливается!',
  '🏆 Рейд завершён! Босс «Теневой дракон» повержен! Награда участникам — 40 золота и 65 XP.'
];
for (const reply of gameReplies) {
  assert.ok(reply);
  for (const prefix of ['', '@viewer, ', '@viewer @viewer, \u200b']) {
    incomingLine('live_el',prefix+reply);
    assert.ok(filter.isFamiliarReply('live_el',prefix+reply),reply);
  }
}
assert.equal(received.length,0);
for (const text of ['Всем привет!', '@viewer, ✨ спасибо за рейд!', '!покормить']) {
  incomingLine('live_el',text,'@reply-parent-msg-id=command-1 ');
  assert.equal(received.at(-1)[2],text);
  assert.equal(filter.isFamiliarReply('live_el',text,{'reply-parent-msg-id':'command-1'}),false);
}
incomingLine('viewer',gameReplies[0]);
assert.equal(received.at(-1)[0],'viewer');
console.log('Automatic Twitch replies bypass pet spawning and speech on an independent OBS source.');

const gameSocket = socket;
const shown = [], inspected = [];
runInNewContext(between(chatHtml,'function tagsOf(raw)', 'const perfStats=') +
  between(chatHtml,'let activeSocket=', "if(q.get('demo')") + '\nconnect()', {
  WebSocket:OverlaySocket, setInterval:noop, channel:'live_el', isBot:()=>false,
  rememberGameCommand:(_login,text)=>inspected.push(text), isFamiliarCommandMessage:()=>false,
  isFamiliarReply:()=>false, noteMessage:noop, add:(_name,text)=>shown.push(text)
});
const link = 'https://music.yandex.ru/album/1/track/2';
const irc = (tags,text) => '@room-id=1;' + tags + ' :viewer!viewer@tmi.twitch.tv PRIVMSG #live_el :' + text;
const messages = [
  irc('custom-reward-id=reward-1',link), irc('custom-reward-id=reward-1','!покормить'),
  irc('msg-id=highlighted-message','подсветка'), irc('msg-id=skip-subs-mode-message','пропуск'),
  irc('source-room-id=2','из другого канала'), irc('id=normal',link), irc('id=next','привет')
].join('\r\n');
const beforeRewards = received.length;
for (const client of [gameSocket,socket]) client.onmessage({data:messages});
assert.deepEqual(shown,[link,'привет']);
assert.deepEqual(inspected,shown);
assert.deepEqual(received.slice(beforeRewards).map(args=>args[2]),shown);
console.log('Channel-point input skips both overlays while regular chat and links pass.');

const musicCases = [
  ...'sr songrequest заказ song np трек queue очередь mysong wrongsong отмена skip sropen srclose srclear фон bg srhelp'
    .split(' ').map(command => '!' + command),
  '!SR ' + link, '!фон вкл', ' !ТРЕК\u{e0000}', 'Сейчас ничего не играет.', 'Очередь пуста.',
  'Сейчас играет: Артист — Трек (заказал(а) viewer) ' + link,
  'В очереди 2: 1. Артист — Трек | 2. Группа — Песня',
  '@viewer, добавлено: Группа — Песня [3:11, Яндекс Музыка] — позиция в очереди: 2.',
  '@viewer, трек по ссылке не найден. Баллы возвращены.',
  '@viewer, удалено из очереди: Группа — Песня. Баллы вернутся.',
  '🎵 Проверка: бот заказа музыки на связи',
  '@viewer, фоновый плейлист не добавлен — добавьте его в панели.',
  '@viewer, видео YouTube не найдено (удалено или закрыто). Баллы возвращены.',
  '@viewer, добавлено: Автор — Песня [4:12, YouTube] — играет сейчас.',
  '@viewer, исчерпан дневной лимит запросов YouTube, попробуйте завтра или пришлите ссылку.',
  '@viewer, ключ YouTube API недействителен.',
  '@viewer, YouTube не отвечает, попробуйте позже.',
  '@viewer, видео YouTube не найдено (удалено или закрыто).',
  '@viewer, «Клип» нельзя включить: автор запретил встраивание или это трансляция.',
  '@viewer, заказ с YouTube не настроен — пришлите ссылку на трек Яндекс Музыки или VK.',
  '@viewer, поддерживаются ссылки на треки Яндекс Музыки, VK или YouTube.',
  '@viewer, пришлите ссылку на трек Яндекс Музыки или YouTube, либо «исполнитель — название».',
  '@viewer, добавлено: Артист — '.padEnd(499, 'я') + '.',
  'Фоновый плейлист включён — заиграет после заказов 🎵'
];
const regular = ['!фонарик', 'А что делает !song?', 'Сейчас играет: любимая песня', link];
for (const client of [gameSocket,socket]) {
  const offset = client === gameSocket ? received.length : shown.length;
  client.onmessage({data:[...musicCases,...regular].map((text,i)=>irc('id=music-'+i,text)).join('\r\n')});
  const visible = client === gameSocket ? received.slice(offset).map(args=>args[2]) : shown.slice(offset);
  assert.deepEqual(visible,regular);
}
console.log('Music commands and automatic replies bypass both overlays.');

// Storage upkeep: compaction keeps the save format, and cleanup only removes viewers with nothing to lose.
{
  const storage = runInNewContext(between(html,'<script id="viewer-storage">','</script>',false) + '\nviewerStorage');
  const hour = 3600000, day = 24 * hour, now = 1800000000000;
  // Values created inside the VM have that realm's prototypes; compare plain copies.
  const plain = value => JSON.parse(JSON.stringify(value));
  const lv = d => Math.min(100, 1 + Math.floor(Math.sqrt(Math.max(0, Number(d.xp) || 0) / 50)));
  const id = n => 'aaaaaaaa-bbbb-cccc-dddd-' + String(n).padStart(12, '0');
  const roster = {
    fresh: {login:'fresh', last:now - 5 * 60000, xp:0, style:'none',
      questBook:{notes:[], recent:[id(1)], nextOffer:0, rest:0, current:null}, chronicle:{archive:[id(2)]}},
    idle: {login:'idle', last:now - 2 * hour, xp:0, style:'none',
      questBook:{notes:[], recent:[id(3), id(4)], nextOffer:0, rest:0, current:null}, chronicle:{archive:[id(5), id(6)], garden:[id(7)]}},
    questing: {login:'questing', last:now - 2 * hour, xp:0, style:'none',
      questBook:{notes:[], recent:[id(8)], nextOffer:0, rest:0, current:{id:'yarn', phase:'active', due:now + 1000, chance:50, gold:10, xp:26, fee:1, duration:30000, won:true}}},
    $moonBeacon: {recent:[id(9)]}
  };
  assert.equal(storage.compact(roster, now), 1);
  assert.deepEqual(plain(roster.idle.questBook.recent), []);
  assert.deepEqual(plain(roster.idle.chronicle), {archive:['', ''], garden:['']});
  assert.deepEqual(plain(roster.fresh.questBook.recent), [id(1)]);
  assert.deepEqual(plain(roster.fresh.chronicle.archive), [id(2)]);
  assert.deepEqual(plain(roster.questing.questBook.recent), [id(8)]);
  assert.deepEqual(plain(roster.$moonBeacon.recent), [id(9)]);
  assert.equal(storage.compact(roster, now), 0);
  // Compacted records still pass the import validators and keep their page counts.
  assert.ok(runInContext('validChronicle', context)(roster.idle.chronicle));
  assert.ok(runInContext('rankedQuests.validBook', context)(roster.idle.questBook));

  const old = now - 120 * day;
  const viewers = {
    newbie: {login:'newbie', last:old, xp:0, gold:31, style:'none'},
    unknownAge: {login:'unknownage', last:0, xp:0, style:'none'},
    recent: {login:'recent', last:now - 10 * day, xp:0, style:'none'},
    levelled: {login:'levelled', last:old, xp:50 * 9, style:'none'},
    shopper: {login:'shopper', last:old, xp:0, style:'none', owned:['crown']},
    wearing: {login:'wearing', last:old, xp:0, style:'crown'},
    reader: {login:'reader', last:old, xp:0, style:'none', chronicle:{archive:['']}},
    waiting: {login:'waiting', last:old, xp:0, style:'none', questBook:{notes:[{text:'x', replyId:'', offer:false}], recent:[], nextOffer:0, rest:0, current:null}},
    owner: {login:'live_el', last:old, xp:0, style:'none'},
    admin: {login:'kr4v3r', last:old, xp:0, style:'none'},
    onScreen: {login:'onscreen', last:old, xp:0, style:'none'},
    $moonBeacon: {total:0}
  };
  assert.deepEqual(plain(storage.prunable(viewers, now, 90, 2, lv, key => key === 'onScreen')), ['newbie']);
  assert.deepEqual(plain(storage.prunable(viewers, now, 90, 5, lv).sort()), ['levelled', 'newbie', 'onScreen']);
  assert.deepEqual(plain(storage.prunable(viewers, now, 0, 2, lv)), []);
  const usage = storage.usage(JSON.stringify(viewers), viewers);
  assert.equal(usage.viewers, 11);
  assert.ok(usage.share > 0 && usage.share < 0.01);
}
console.log('Storage compaction and inactive-viewer cleanup passed.');

// Chat reconnects back off while Twitch stays unreachable and reset after a
// successful login, and the admin panel learns when the next attempt is due.
{
  const sockets = [], timers = [], posted = [];
  const context = {
    readAuth:()=>({}), setInterval:()=>0, clearInterval:noop, channel:'live_el',
    WebSocket:class { constructor() { sockets.push(this); } send() {} close() { this.onclose?.(); } },
    setTimeout:(fn, ms) => timers.push([fn, ms]), liveWriter:true,
    bc:{postMessage:m => posted.push(m)}, perfStats:{reconnects:0}, replyQueue:[],
    sendPendingRaidNotices:noop, syncBeacon:noop, questMail:new Set(), queueQuestMail:noop,
    isBot:()=>false, botName:name=>name.toLowerCase(), ownReplies:[], noteMessage:noop, chat:noop
  };
  runInNewContext(between(html,'const raidNoticePattern','function makeReplyLine') +
    '\nlet authLogin,chatReady,chatSocket,connected;\n' +
    between(html,'function isChannelPointMessage(', 'bc.onmessage=') + '\nconnect()', context);
  const fail = () => { sockets.at(-1).onclose(); const [fn, ms] = timers.at(-1); fn(); return ms; };
  assert.deepEqual([fail(), fail(), fail(), fail(), fail(), fail()], [5000, 10000, 20000, 40000, 60000, 60000]);
  const retry = posted.filter(m => m.kind === 'status').at(-1);
  assert.equal(retry.connected, false);
  assert.ok(retry.retryAt > Date.now() + 55000);
  sockets.at(-1).onmessage({data:':tmi.twitch.tv 001 justinfan :Welcome\r\n'});
  assert.equal(posted.at(-1).connected, true);
  assert.equal(fail(), 5000);
  console.log('Chat reconnects back off from 5 to 60 seconds and reset after login.');
}
