import { writeFile, mkdir } from 'node:fs/promises';

export function normalizeRemotiveJobs(payload, updatedAt=new Date().toISOString()) {
  if (!Array.isArray(payload?.jobs)) throw new Error('Resposta de vagas inválida.');
  const jobs=payload.jobs.slice(0,150).map(job=>({
    id:String(job.id??'').slice(0,80),
    title:String(job.title??'').trim().slice(0,160),
    company:String(job.company_name??'').trim().slice(0,160),
    url:String(job.url??''),
    category:String(job.category??'').slice(0,100),
    location:String(job.candidate_required_location??'').slice(0,120),
    type:String(job.job_type??'').slice(0,60),
    published:String(job.publication_date??'').slice(0,30),
    description:String(job.description??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/\s+/g,' ').trim().slice(0,5000)
  })).filter(job=>job.id&&job.title&&job.company&&/^https:\/\/remotive\.com\//i.test(job.url));
  return {source:'Remotive',updatedAt,jobs};
}
export async function syncJobs({fetcher=fetch,path='dist/jobs.json'}={}) {
 const response=await fetcher('https://remotive.com/api/remote-jobs?limit=150',{headers:{'User-Agent':'MyRotine/0.1 (open-source job discovery)'}});
 if(!response.ok)throw new Error('Fonte de vagas indisponível: HTTP '+response.status);
 const data=normalizeRemotiveJobs(await response.json());if(!data.jobs.length)throw new Error('Fonte sem vagas válidas.');
 await mkdir('dist',{recursive:true});await writeFile(path,JSON.stringify(data));
 return data.jobs.length;
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href)syncJobs().then(n=>console.log(n+' vagas externas atualizadas')).catch(e=>{console.error(e);process.exitCode=1;});
