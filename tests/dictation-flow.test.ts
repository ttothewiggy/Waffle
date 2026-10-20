import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';

test('dictation automatically records and saves, with safe interruption, cancellation and retry paths', async () => {
  const dom = new JSDOM('<div id="root"></div>', {url:'http://localhost'});
  for (const [key,value] of Object.entries({window:dom.window,document:dom.window.document,localStorage:dom.window.localStorage,navigator:{userAgent:"test",mediaDevices:{getUserMedia:()=>{}}},MediaRecorder:class{},IS_REACT_ACT_ENVIRONMENT:true}))
    Object.defineProperty(globalThis,key,{configurable:true,value});
  dom.window.HTMLDialogElement.prototype.showModal = function() {};
  dom.window.confirm=()=>true;
  const {createElement,act}=await import('react');
  const {createRoot}=await import('react-dom/client');
  const dir=resolve('.test-cache'); await mkdir(dir,{recursive:true}); const file=resolve(dir,'dictation-flow.mjs');
  const state: any = {allowed:true,draft:undefined,starts:0,appends:[],closed:0,sends:0,failSend:false,failSave:false};
  (globalThis as any).__dictationTest=state;
  await build({entryPoints:['components/DictationDialog.tsx'],outfile:file,bundle:true,platform:'node',format:'esm',packages:'external',jsx:'automatic',plugins:[{name:'test-boundaries',setup(b){
    b.onResolve({filter:/^(\.\/AiAccess|\.\/CloudAccount|@\/lib\/ai\/session|@\/lib\/transcription\/(draft|recorder))$/},args=>({path:args.path,namespace:'fake'}));
    b.onLoad({filter:/.*/,namespace:'fake'},args=>({loader:'js',contents:
      args.path.includes('AiAccess') ? `export function useAiAccess(){return {allowed:globalThis.__dictationTest.allowed}};export default function Access(){return null}` :
      args.path.includes('CloudAccount') ? `export function useJournalAccount(){return {account:{id:'a'}}}` :
      args.path.includes('session') ? `export async function aiHeaders(){return {}}` :
      args.path.endsWith('draft') ? `export const recordingDrafts={read:async()=>globalThis.__dictationTest.draft,save:async d=>{globalThis.__dictationTest.draft=d},remove:async()=>{globalThis.__dictationTest.draft=undefined}}` :
      `export class JournalRecorder {constructor(c){this.c=c;globalThis.__dictationTest.recorder=this}async start(){globalThis.__dictationTest.starts++}async stop(reason='finished'){if(this.done)return;this.done=true;this.c.ready({audio:new Blob(['audio'],{type:'audio/webm'}),seconds:2,reason})}}`
    }));
  }}]});
  const {default:Dialog}=await import(pathToFileURL(file).href);
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>{state.sends++; if(state.deferSend) await new Promise<void>(resolve=>{state.releaseSend=resolve}); if(state.failSend)return Response.json({error:'Offline'},{status:502});return Response.json({text:'My new paragraph.'})};
  const root=createRoot(dom.window.document.getElementById('root')!);
  async function flush(){await act(async()=>{await new Promise(r=>setTimeout(r,20))})}
  async function open(){await act(async()=>root.render(createElement(Dialog,{date:'2026-10-21',close:()=>{state.closed++},append:async(t:string)=>{if(state.failSave)throw Error('Save failed');state.appends.push(t)}})));await flush()}
  async function reset(){await act(async()=>root.render(null)); Object.assign(state,{draft:undefined,starts:0,appends:[],closed:0,sends:0,failSend:false,failSave:false,allowed:true,deferSend:false});}
  async function click(text:string){const button=[...dom.window.document.querySelectorAll('button')].find(b=>b.textContent?.includes(text));assert.ok(button,text);await act(async()=>button.click());await flush()}
  try {
    await open();assert.equal(state.starts,1);await click('Stop and add');assert.deepEqual(state.appends,['My new paragraph.']);assert.equal(state.closed,1);assert.equal(state.sends,1);assert.equal(dom.window.document.querySelector('textarea'),null);
    await reset();state.failSend=true;await open();await click('Stop and add');assert.equal(state.closed,0);assert.ok(state.draft.audio);state.failSend=false;await click('Transcribe and add');assert.equal(state.appends.length,1);
    await reset();state.failSave=true;await open();await click('Stop and add');assert.equal(state.sends,1);assert.equal(state.draft.transcript,'My new paragraph.');state.failSave=false;await click('Retry adding');assert.equal(state.appends.length,1);assert.equal(state.sends,1);
    await reset();await open();await act(async()=>state.recorder.stop('hidden'));await flush();assert.equal(state.sends,0);assert.ok(state.draft.audio);
    await reset();state.draft={id:'old',audio:new Blob(['old']),seconds:3,transcript:''};await open();assert.equal(state.starts,0);assert.equal(state.sends,0);
    await reset();await open();const close=dom.window.document.querySelector('[aria-label="Close dictation"]') as HTMLButtonElement;await act(async()=>close.click());await flush();assert.equal(state.closed,1);assert.equal(state.sends,0);assert.ok(state.draft.audio);
    await reset();state.deferSend=true;await open();await click('Stop and add');await click('Cancel transcription');await act(async()=>state.releaseSend());await flush();assert.equal(state.appends.length,0);assert.equal(state.closed,0);assert.ok(state.draft.audio);
    await reset();state.allowed=false;await open();assert.equal(state.starts,0);
  } finally {await act(async()=>root.unmount());globalThis.fetch=originalFetch;dom.window.close();delete (globalThis as any).__dictationTest;await rm(file,{force:true});}
});
