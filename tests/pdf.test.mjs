import test from 'node:test';
import assert from 'node:assert/strict';
import {extractPDFText} from '../web/pdf-resume.js';

const file={name:'curriculo.pdf',type:'application/pdf',size:120,
 slice:()=>new Blob(['%PDF-']),arrayBuffer:async()=>new TextEncoder().encode('%PDF-'+'.'.repeat(115)).buffer};
test('extrai o texto e encerra a tarefa de carregamento, sem chamar destroy no documento',async()=>{
 let destroyed=0;
 const doc={numPages:1,getPage:async()=>({getTextContent:async()=>({items:[{str:'Experiência em Java TypeScript e desenvolvimento de software.'}]})})};
 const pdfjs={getDocument:()=>({promise:Promise.resolve(doc),destroy:async()=>{destroyed++;}})};
 assert.match(await extractPDFText(file,pdfjs),/TypeScript/);
 assert.equal(destroyed,1);
});
test('libera a tarefa também quando o PDF não tem texto selecionável',async()=>{
 let destroyed=0;
 const pdfjs={getDocument:()=>({promise:Promise.resolve({numPages:1,getPage:async()=>({getTextContent:async()=>({items:[]})})}),destroy:async()=>{destroyed++;}})};
 await assert.rejects(extractPDFText(file,pdfjs),/texto selecionável/);
 assert.equal(destroyed,1);
});
