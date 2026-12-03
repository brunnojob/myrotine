import { cp, mkdir, rm } from 'node:fs/promises';
await rm('dist', {recursive:true, force:true});
await mkdir('dist', {recursive:true});
await cp('web', 'dist', {recursive:true});
await mkdir('dist/vendor', {recursive:true});
await cp('node_modules/pdfjs-dist/build/pdf.mjs', 'dist/vendor/pdf.mjs');
await cp('node_modules/pdfjs-dist/build/pdf.worker.mjs', 'dist/vendor/pdf.worker.mjs');
console.log('MyRotine: arquivos estáticos gerados em dist/');
