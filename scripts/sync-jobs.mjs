import { writeFile, mkdir } from 'node:fs/promises';
import { normalizeSearchJobs } from '../web/career-search.js';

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
const linkedinQueries = [
  'vagas LinkedIn Brasil',
  'estágio júnior tecnologia LinkedIn Brasil',
  'vagas TI pleno sênior LinkedIn Brasil',
  'vagas atendimento vendas administração LinkedIn Brasil'
];

export function normalizeLinkedInIndex(payload) {
  const ads = payload?.jobs_results ?? [];
  if (!Array.isArray(ads)) throw new Error('Resposta de vagas inválida.');
  return normalizeSearchJobs(ads.flatMap(ad =>
    (Array.isArray(ad.apply_options) ? ad.apply_options : []).map(option => ({
      title:ad.title, company:ad.company_name, url:option.link,
      location:ad.location, type:ad.detected_extensions?.schedule_type,
      description:ad.description
    }))), 'LinkedIn');
}

async function syncLinkedInIndex(fetcher, key) {
  const results = await Promise.allSettled(linkedinQueries.map(async query => {
    const url = new URL('https://serpapi.com/search.json');
    url.search = new URLSearchParams({engine:'google_jobs',q:query,gl:'br',hl:'pt',api_key:key});
    const response = await fetcher(url, {signal:AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error('Índice de vagas indisponível.');
    const data = await response.json();
    if (data.error) throw new Error('Índice de vagas indisponível.');
    return normalizeLinkedInIndex(data);
  }));
  if (results.some(result => result.status === 'rejected')) {
    console.warn('O índice de vagas do LinkedIn respondeu parcialmente ou está indisponível.');
  }
  return normalizeSearchJobs(results.flatMap(result => result.status === 'fulfilled' ? result.value : []), 'LinkedIn');
}

export async function syncJobs({fetcher=fetch,path='dist/jobs.json',indexKey=process.env.SERPAPI_KEY}={}) {
 const response=await fetcher('https://remotive.com/api/remote-jobs?limit=150',{signal:AbortSignal.timeout(15000),headers:{'User-Agent':'MyRotine/0.1 (open-source job discovery)'}});
 if(!response.ok)throw new Error('Fonte de vagas indisponível: HTTP '+response.status);
 const data=normalizeRemotiveJobs(await response.json());if(!data.jobs.length)throw new Error('Fonte sem vagas válidas.');
 if(indexKey)data.linkedin={jobs:await syncLinkedInIndex(fetcher,indexKey)};
 await mkdir('dist',{recursive:true});await writeFile(path,JSON.stringify(data));
 return data.jobs.length+(data.linkedin?.jobs.length??0);
}
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href)syncJobs().then(n=>console.log(n+' vagas externas atualizadas')).catch(e=>{console.error(e);process.exitCode=1;});
