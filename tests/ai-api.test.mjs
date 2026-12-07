import test from 'node:test';
import {strict as assert} from 'node:assert';
import {createGroqClient} from '../scripts/groq.mjs';
import {createApp} from '../scripts/server.mjs';

test('Groq adapter sends user-selected context to the Qwen open-model endpoint',async()=>{
  let sent;
  const client=createGroqClient({key:'server-secret',model:'qwen/qwen3.8-27b',baseURL:'https://api.groq.com/openai/v1/',fetchImpl:async(url,options)=>{sent={url,...options};return Response.json({choices:[{message:{content:'Divida o tema em três blocos.'}}],private:'secret'});}});
  const reply=await client.chat({message:' Ajude com meus estudos ',mode:'estudos',context:{age:'28',preferences:'prova em duas semanas'}});
  assert.equal(sent.url,'https://api.groq.com/openai/v1/chat/completions');
  assert.equal(sent.headers.Authorization,'Bearer server-secret');
  assert.equal(sent.redirect,'error');
  const body=JSON.parse(sent.body);
  assert.equal(body.model,'qwen/qwen3.8-27b');
  assert.match(body.messages[0].content,/menores de 18 anos/);
  assert.match(body.messages[1].content,/prova em duas semanas/);
  assert.deepEqual(reply.content,'Divida o tema em três blocos.');
  assert.equal(reply.model,'qwen/qwen3.8-27b');
  assert.equal(typeof reply.id,'string');
  assert.equal('private' in reply,false);
});

test('Groq adapter validates requests and hides upstream errors',async()=>{
  const client=createGroqClient({key:'secret',fetchImpl:async()=>new Response('secret',{status:401})});
  for(const message of ['',null,{},'x'.repeat(4001)])await assert.rejects(()=>client.chat({message}),{status:400});
  await assert.rejects(()=>client.chat({message:'hello'}),err=>err.status===502&&!err.message.includes('secret'));
  await assert.rejects(()=>createGroqClient().chat({message:'hello'}),{status:503});
  const local=createGroqClient({baseURL:'http://127.0.0.1:11434/v1',model:'qwen2.5:7b',fetchImpl:async(_url,options)=>{assert.equal(options.headers.Authorization,undefined);return Response.json({choices:[{message:{content:'Resposta local'}}]});}});\n  assert.equal(local.available,true);\n  assert.equal((await local.chat({message:'Teste'})).content,'Resposta local');\n  const limited=createGroqClient({key:'x',fetchImpl:async()=>new Response('',{status:429})});
  await assert.rejects(()=>limited.chat({message:'hello'}),{status:429});
});

test('HTTP API enforces same-origin writes, rate limits, and static isolation',async t=>{
  let received;
  const server=createApp({key:'server-secret',model:'model-test',client:{model:'model-test',chat:async(body)=>{received=body;return {id:crypto.randomUUID(),content:'Olá',model:'model-test'};}}});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base=`http://127.0.0.1:${server.address().port}`;
  const request=(path,body,headers={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',Origin:base,...headers},body:JSON.stringify(body)});
  const status=await fetch(base+'/api/ai/status');
  assert.deepEqual(await status.json(),{available:true,model:'model-test'});
  assert.equal((await request('/api/ai/chat',{message:'hi'},{Origin:'https://evil.example'})).status,403);
  assert.equal((await request('/api/ai/chat',{message:'x'.repeat(21000)})).status,413);
  const chat=await request('/api/ai/chat',{message:'hi',mode:'rotina',context:{age:'30'}});
  assert.equal(chat.status,200);
  assert.deepEqual(received,{message:'hi',mode:'rotina',context:{age:'30'}});
  const cookie=chat.headers.get('set-cookie').split(';')[0];
  for(let i=0;i<7;i++)assert.equal((await request('/api/ai/chat',{message:'hi'},{Cookie:cookie})).status,200);
  assert.equal((await request('/api/ai/chat',{message:'hi'},{Cookie:cookie})).status,429);
  assert.equal((await fetch(base+'/.env')).status,404);
  assert.equal((await fetch(base+'/scripts/groq.mjs')).status,404);
  assert.equal((await fetch(base+'/')).status,200);
});
