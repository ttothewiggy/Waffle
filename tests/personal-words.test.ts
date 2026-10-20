import test from 'node:test';
import assert from 'node:assert/strict';
import { validateVocabulary, vocabularyKey, transcriptionHints } from '../lib/preferences/vocabulary';
import { microphoneLevel, MicrophoneMeter } from '../lib/transcription/level';
import { transcribeRequest } from '../lib/transcription/server';
import { rewriteRequest } from '../lib/ai/server';
import { aiEnv, authFetch, sessionToken } from './ai-fixture';
const words=[{name:'Elodie',heard:'Melody',context:'My daughter, not music'},{name:'Fonchi',heard:'Chonchi',context:'My wife'}];
const headers={origin:'https://waffle.test',authorization:`Bearer ${sessionToken}`};
test('personal vocabulary is bounded, rejects malformed fields and isolates account storage keys',()=>{
  assert.deepEqual(validateVocabulary(undefined),[]);assert.deepEqual(validateVocabulary(words),words);
  for (const value of [null,{},[{name:'',heard:'',context:''}],[{...words[0],context:'x'.repeat(161)}],[{...words[0],name:'a\nb'}],Array(21).fill(words[0])])assert.throws(()=>validateVocabulary(value));
  assert.notEqual(vocabularyKey('one'),vocabularyKey('two'));
  assert.notEqual(vocabularyKey(),vocabularyKey('one'));
  assert.match(transcriptionHints(words),/clues, not find-and-replace/);
  assert.match(transcriptionHints(words),/nice melody in a song must NOT become a nice Elodie/);
});
test('transcription passes context as hints, keeps its existing model and does no string replacement',async()=>{
  const form=new FormData();form.set('audio',new Blob(['audio'],{type:'audio/webm'}),'voice.webm');form.set('vocabulary',JSON.stringify(words));
  const response=await transcribeRequest(new Request('https://waffle.test/api/transcribe',{method:'POST',headers,body:form}),aiEnv,async(_url,options)=>{
    const data=options!.body as FormData;assert.equal(data.get('model'),'gpt-4o-mini-transcribe');assert.match(String(data.get('prompt')),/Fonchi/);
    return Response.json({text:'Elodie enjoyed the melody.'});
  },authFetch);
  assert.deepEqual(await response.json(),{text:'Elodie enjoyed the melody.'});
});
test('all polishing modes receive reference data and context rules without rewriting the input locally',async()=>{
  for(const mode of ['spellcheck','tidy','flow','rewrite']){
    const response=await rewriteRequest(new Request('https://waffle.test/api/rewrite',{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({text:'Melody likes the melody.',mode,vocabulary:words})}),aiEnv,async(_url,options)=>{
      const data=JSON.parse(options!.body as string);assert.match(data.instructions,/If a name or reference is ambiguous, leave it unchanged/);
      assert.deepEqual(JSON.parse(data.input),{journal:'Melody likes the melody.',personalVocabulary:words});
      return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Elodie likes the melody.'}]}]});
    },authFetch);assert.equal(response.status,200);assert.equal((await response.json()).personalWordsUsed,2);
  }
});
test('invalid personal words never reach the paid provider',async()=>{
  const never=async()=>{assert.fail('Provider must not run')};
  const form=new FormData();form.set('audio',new Blob(['audio'],{type:'audio/webm'}),'voice.webm');form.set('vocabulary','not json');
  assert.equal((await transcribeRequest(new Request('https://waffle.test/api/transcribe',{method:'POST',headers,body:form}),aiEnv,never,authFetch)).status,400);
  assert.equal((await rewriteRequest(new Request('https://waffle.test/api/rewrite',{method:'POST',headers:{...headers,'content-type':'application/json'},body:JSON.stringify({text:'Hello',mode:'spellcheck',vocabulary:Array(21).fill(words[0])})}),aiEnv,never,authFetch)).status,400);
});
test('microphone meter measures silence and volume, and closes its audio context',async()=>{
  assert.equal(microphoneLevel(new Uint8Array(256).fill(128)),0);
  assert.ok(microphoneLevel(new Uint8Array(256).fill(140))>0);
  assert.equal(microphoneLevel(new Uint8Array(256).fill(255)),1);
  let closed=0,disconnected=0; const old=globalThis.AudioContext;
  class Context {state='running';async resume(){}createAnalyser(){return {fftSize:256,getByteTimeDomainData:(s:Uint8Array)=>s.fill(144)}}createMediaStreamSource(){return {connect:()=>{},disconnect:()=>{disconnected++}}}async close(){this.state='closed';closed++}}
  Object.defineProperty(globalThis,'AudioContext',{configurable:true,writable:true,value:Context});
  const meter=new MicrophoneMeter();const levels:(number|null)[]=[];
  try {await meter.start({} as MediaStream,n=>levels.push(n));await new Promise(r=>setTimeout(r,120));meter.stop();assert.ok(levels.some(n=>n!==null&&n>0));assert.equal(closed,1);assert.equal(disconnected,1);}
  finally {meter.stop();Object.defineProperty(globalThis,'AudioContext',{configurable:true,writable:true,value:old});}
});
