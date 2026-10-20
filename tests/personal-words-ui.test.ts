import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { build } from 'esbuild';
import { mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { vocabularyKey } from '../lib/preferences/vocabulary';
test('polish displays saved words, sends the current account list, and warns on an old server',async()=>{
 const dom=new JSDOM('<div id="root"></div>',{url:'http://localhost'});
 for(const [key,value] of Object.entries({window:dom.window,document:dom.window.document,navigator:dom.window.navigator,localStorage:dom.window.localStorage,IS_REACT_ACT_ENVIRONMENT:true}))Object.defineProperty(globalThis,key,{configurable:true,value});
 dom.window.HTMLDialogElement.prototype.showModal=function(){};
 const words=[{name:'Elodie',heard:'Melody',context:'daughter'}];
 dom.window.localStorage.setItem(vocabularyKey('account'),JSON.stringify(words));
 dom.window.localStorage.setItem(vocabularyKey('other'),JSON.stringify([{name:'Different',heard:'',context:''}]));
 const dir=resolve('.test-cache');await mkdir(dir,{recursive:true});const file=resolve(dir,'personal-words-ui.mjs');
 await build({entryPoints:['components/AiDialog.tsx'],outfile:file,bundle:true,platform:'node',format:'esm',packages:'external',jsx:'automatic',plugins:[{name:'boundaries',setup(b){
 b.onResolve({filter:/^(\.\/AiAccess|\.\/CloudAccount|@\/lib\/ai\/session)$/},a=>({path:a.path,namespace:'fake'}));
 b.onLoad({filter:/.*/,namespace:'fake'},a=>({loader:'js',contents:a.path.includes('AiAccess')?'export function useAiAccess(){return {allowed:true}};export default function Access(){return null}':a.path.includes('CloudAccount')?'export function useJournalAccount(){return {account:{id:"account"}}}':'export async function aiHeaders(){return {}}'}));
 }}]});
 const {createElement,act}=await import('react');const {createRoot}=await import('react-dom/client');const {default:Dialog}=await import(pathToFileURL(file).href);
 const root=createRoot(dom.window.document.getElementById('root')!);const originalFetch=globalThis.fetch;let oldServer=false;
 globalThis.fetch=async(_url,options)=>{assert.deepEqual(JSON.parse(options!.body as string).vocabulary,words);return Response.json(oldServer?{text:'Draft'}:{text:'Draft',personalWordsUsed:1})};
 async function render(){await act(async()=>root.render(createElement(Dialog,{text:'Melody went to nursery.',close:()=>{},apply:async()=>{}})))}
 async function generate(){const button=[...dom.window.document.querySelectorAll('button')].find(b=>b.textContent==='Create a draft')!;await act(async()=>button.click())}
 try {
 await render();assert.match(dom.window.document.body.textContent!,/Using 1 saved personal word/);await generate();assert.match(dom.window.document.body.textContent!,/server included 1 personal word/);
 await act(async()=>root.render(null));oldServer=true;await render();await generate();assert.match(dom.window.document.body.textContent!,/server did not confirm/);
 await act(async()=>root.render(null));dom.window.localStorage.removeItem(vocabularyKey('account'));await render();assert.match(dom.window.document.body.textContent!,/No saved Personal words/);
 }finally{await act(async()=>root.unmount());globalThis.fetch=originalFetch;dom.window.close();await rm(file,{force:true})}
});
