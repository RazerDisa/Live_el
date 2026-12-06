'use strict';

const {createHash, createHmac, randomBytes, timingSafeEqual} = require('node:crypto');
const origin = 'https://razerdisa.github.io';
const login = 'live_el';
const scopes = ['user:write:chat', 'user:bot', 'channel:bot'];
let cached, acquiring, room;

function equal(a, b) {
  const digest = s => createHash('sha256').update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}
function sign(value) {
  return createHmac('sha256', process.env.OBS_KEY).update(value).digest('hex');
}
function validState(state) {
  const parts = String(state || '').split('.');
  const age = Date.now() - Number(parts[0]);
  return parts.length === 3 && /^\d{13}$/.test(parts[0]) && age >= 0 && age < 600000 &&
    /^[a-f0-9]{32}$/.test(parts[1]) && equal(sign(parts.slice(0, 2).join('.')), parts[2]);
}
function result(statusCode, body, plain = false) {
  return {statusCode, headers:{
    'Access-Control-Allow-Origin':origin, 'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type, X-OBS-Key', 'Cache-Control':'no-store',
    'Referrer-Policy':'no-referrer', 'Content-Type':plain ? 'text/plain; charset=utf-8' : 'application/json'
  }, body:plain ? body : JSON.stringify(body)};
}
function request(url, options = {}) {
  return fetch(url, {...options, redirect:'error', signal:AbortSignal.timeout(6000)});
}
async function tokenRequest(params) {
  const body = new URLSearchParams({client_id:process.env.TWITCH_CLIENT_ID,
    client_secret:process.env.TWITCH_CLIENT_SECRET, ...params});
  const response = await request('https://id.twitch.tv/oauth2/token', {method:'POST', body});
  if (!response.ok) throw Error('Twitch OAuth');
  return response.json();
}
async function appToken() {
  if (cached && Date.now() < cached.until) return cached.token;
  if (!acquiring) acquiring = tokenRequest({grant_type:'client_credentials'}).then(data => {
    if (!data.access_token || !(data.expires_in > 0)) throw Error('Twitch OAuth');
    cached = {token:data.access_token, until:Date.now() + (data.expires_in - 60) * 1000};
    return cached.token;
  }).finally(() => { acquiring = null; });
  return acquiring;
}
async function helix(path, options = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await appToken();
    const response = await request('https://api.twitch.tv/helix/' + path, {...options,
      headers:{'Client-Id':process.env.TWITCH_CLIENT_ID, Authorization:'Bearer ' + token, 'Content-Type':'application/json'}});
    if (response.status !== 401 || attempt) return response;
    if (cached?.token === token) cached = null;
  }
}
async function roomId() {
  if (room) return room;
  const response = await helix('users?login=' + login);
  if (!response.ok) throw Error('Twitch users');
  const user = (await response.json()).data?.[0];
  if (user?.login !== login || !/^\d+$/.test(user.id)) throw Error('Twitch user');
  return room = user.id;
}
async function grant(query) {
  if (!validState(query.state) || !query.code) return result(400,'Ссылка авторизации недействительна. Начните заново из панели OBS.',true);
  const grant = await tokenRequest({grant_type:'authorization_code',code:query.code,redirect_uri:process.env.RELAY_URL});
  const check = await request('https://id.twitch.tv/oauth2/validate', {headers:{Authorization:'OAuth ' + grant.access_token}});
  const user = check.ok && await check.json();
  if (user?.login !== login || user.client_id !== process.env.TWITCH_CLIENT_ID || !scopes.every(s=>user.scopes?.includes(s)))
    return result(403,'Войдите под аккаунтом live_el и разрешите приложению отправку в чат.',true);
  return result(200,'Twitch подключён. Вернитесь в док-панель OBS и включите ответы только в live_el.',true);
}
exports.handler = async event => {
  try {
    if (event.httpMethod === 'OPTIONS') return result(204,'',true);
    if (!process.env.TWITCH_CLIENT_ID || !process.env.TWITCH_CLIENT_SECRET ||
        !/^https:\/\/functions\.yandexcloud\.net\/[a-z0-9]+$/.test(process.env.RELAY_URL || '') ||
        (process.env.OBS_KEY || '').length < 32) return result(503,{error:'Проверьте настройки функции'});
    if (event.httpMethod === 'GET') return await grant(event.queryStringParameters || {});
    if (event.httpMethod !== 'POST') return result(405,{});
    const headers = Object.fromEntries(Object.entries(event.headers || {}).map(([k,v])=>[k.toLowerCase(),v]));
    if (!equal(String(headers['x-obs-key'] || ''),process.env.OBS_KEY)) return result(403,{error:'Неверный ключ подключения OBS'});
    let body;
    try {
      const raw = event.isBase64Encoded ? Buffer.from(event.body,'base64').toString() : event.body;
      if (typeof raw !== 'string' || raw.length > 6000) return result(400,{});
      body = JSON.parse(raw);
    } catch { return result(400,{}); }
    if (body?.action === 'authorize') {
      const nonce = Date.now() + '.' + randomBytes(16).toString('hex');
      const params = new URLSearchParams({client_id:process.env.TWITCH_CLIENT_ID,redirect_uri:process.env.RELAY_URL,
        response_type:'code',scope:scopes.join(' '),state:nonce + '.' + sign(nonce),force_verify:'true'});
      return result(200,{url:'https://id.twitch.tv/oauth2/authorize?' + params});
    }
    if (body?.action === 'check') { await roomId(); return result(200,{ok:true}); }
    if (body?.action !== 'send' || typeof body.message !== 'string' || !body.message.trim() ||
        [...body.message].length > 500 || /[\r\n\0]/.test(body.message) ||
        (body.parent !== undefined && !/^[a-zA-Z0-9-]{1,128}$/.test(body.parent))) return result(400,{error:'Некорректное сообщение'});
    const id = await roomId();
    const message = {broadcaster_id:id,sender_id:id,message:body.message,for_source_only:true};
    if (body.parent) message.reply_parent_message_id = body.parent;
    const response = await helix('chat/messages',{method:'POST',body:JSON.stringify(message)});
    if (!response.ok) return result(response.status,{error:'Twitch отклонил отправку (' + response.status + ')'});
    const sent = (await response.json()).data?.[0];
    if (!sent?.is_sent) return result(422,{error:'Twitch отклонил сообщение', reason:sent?.drop_reason?.code});
    return result(200,{ok:true,id:sent.message_id});
  } catch { return result(502,{error:'Не удалось получить подтверждение от Twitch'}); }
};
