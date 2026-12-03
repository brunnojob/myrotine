export async function extractPDFText(file,pdfjs){
 if(file.size>5_000_000)throw new Error('PDF maior que 5 MB.');
 if(file.size<100||(file.type&&file.type!=='application/pdf')||!file.name.toLowerCase().endsWith('.pdf'))throw new Error('Selecione um PDF válido.');
 const signature=new TextDecoder('ascii').decode(new Uint8Array(await file.slice(0,5).arrayBuffer()));
 if(signature!=='%PDF-')throw new Error('Arquivo não é um PDF válido.');
 const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer())});
 try{
  const doc=await task.promise;
  if(doc.numPages>30)throw new Error('PDF com mais de 30 páginas.');
  const parts=[];
  for(let n=1;n<=doc.numPages;n++){
   const page=await doc.getPage(n),content=await page.getTextContent();
   parts.push(content.items.map(x=>x.str||'').join(' '));
  }
  const text=parts.join('\n').trim();
  if(text.length<30)throw new Error('Não foi possível extrair texto. Use um PDF com texto selecionável, não digitalização em imagem.');
  return text.slice(0,40000);
 }finally{
  await task.destroy();
 }
}
