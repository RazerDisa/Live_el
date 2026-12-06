'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {handler} = require('./index');
const key = 'x'.repeat(48);
Object.assign(process.env,{TWITCH_CLIENT_ID:'test-client',TWITCH_CLIENT_SECRET:'test-secret',OBS_KEY:key,RELAY_URL:'https://functions.yandexcloud.net/abc'});
const post = (body, obsKey = key) => handler({httpMethod:'POST',headers:{'X-OBS-Key':obsKey},body:JSON.stringify(body)});
const response = (body,status=200) => Response.json(body,{status});

test('Local-only sends, signed authorization, caching, automatic recovery and Twitch rejection', async t => {
  let tokens=0, deny=false, drop=false, attempts=0, ttl=3600;
  let sent;
  const clock=t.mock.method(Date,'now',()=>1800000000000);
  t.mock.method(global,'fetch',async (url, opts) => {
    if (url.endsWith('oauth2/token')) {
      if (opts.body.get('grant_type') === 'authorization_code') return response({access_token:'grant'});
      assert.equal(opts.body.get('grant_type'),'client_credentials');
      return response({access_token:'app'+(++tokens),expires_in:ttl});
    }
    if (url.endsWith('oauth2/validate')) return response({login:'live_el',client_id:'test-client',scopes:['channel:bot','user:bot','user:write:chat']});
    if (url.endsWith('users?login=live_el')) return response({data:[{id:'42',login:'live_el'}]});
    assert.ok(url.endsWith('/chat/messages'));
    attempts++;
    sent=JSON.parse(opts.body);
    if (deny) { deny=false; return response({},401); }
    return response({data:[drop ? {is_sent:false,drop_reason:{code:'blocked'}} : {is_sent:true,message_id:'sent'}]});
  });
  const body={action:'send',message:'квест',parent:'p-1',broadcaster_id:'other',for_source_only:false};
  assert.equal((await post(body,'wrong')).statusCode,403);
  assert.equal(tokens,0);
  const authorization=JSON.parse((await post({action:'authorize'})).body);
  const state=new URL(authorization.url).searchParams.get('state');
  const callback=state=>handler({httpMethod:'GET',queryStringParameters:{code:'test',state}});
  assert.equal((await callback(state+'x')).statusCode,400);
  assert.equal((await callback(state)).statusCode,200);
  assert.equal((await post(body)).statusCode,200);
  assert.deepEqual(sent,{message:'квест',broadcaster_id:'42',sender_id:'42',for_source_only:true,reply_parent_message_id:'p-1'});
  assert.equal((await post({action:'send',message:'notice'})).statusCode,200);
  assert.equal(sent.reply_parent_message_id,undefined);
  assert.equal(tokens,1);
  deny=true;
  assert.equal((await post(body)).statusCode,200);
  assert.equal(attempts,4);
  assert.equal(tokens,2);
  clock.mock.mockImplementation(()=>1800003550000);
  await Promise.all([post(body),post(body)]);
  assert.equal(tokens,3);
  assert.equal((await callback(state)).statusCode,400);
  drop=true;
  assert.equal((await post(body)).statusCode,422);
});
