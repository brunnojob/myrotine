import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeLinkedInIndex} from '../scripts/sync-jobs.mjs';
import {blankState,validateBackup} from '../web/domain.js';
import {
  suggestCareerArea,normalizeCareerSearch,linkedinSearchURL,
  normalizeSearchJobs,rankCareerJobs,searchJoonow
} from '../web/career-search.js';

const profile = normalizeCareerSearch({
  area:'data',level:'mid',role:'Analista de dados',skills:'SQL Power BI',work:'remote',location:'Brasil'
});
const resumeText = 'Experiência como Analista de Dados com SQL, Power BI e Python';

test('sugere TI e conserva as respostas no backup, com nível exigido só para TI', () => {
  assert.equal(suggestCareerArea(resumeText),'data');
  assert.equal(suggestCareerArea('Experiência em vendas, preparação de pedidos e atendimento.'),'other');
  assert.throws(() => normalizeCareerSearch({...profile,level:''}));
  assert.equal(normalizeCareerSearch({...profile,area:'other'}).level,'');
  const data = {...blankState(),career:{resumeText,searchProfile:profile,applications:[]}};
  assert.deepEqual(validateBackup(data).career.searchProfile,profile);
});

test('gera filtros do LinkedIn e envia à Joonow apenas os critérios da consulta', async () => {
  const url = new URL(linkedinSearchURL(profile));
  assert.equal(url.searchParams.get('keywords'),'Analista de dados Pleno');
  assert.equal(url.searchParams.get('f_WT'),'2');
  assert.equal(url.searchParams.get('f_E'),'4');
  const jobs = await searchJoonow(profile,{fetcher:async (url,options) => {
    assert.equal(url.hostname,'www.joonow.com');
    assert.equal(url.searchParams.get('q'),'Analista de dados Pleno');
    assert.equal(url.searchParams.get('work'),'Remote');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.doesNotMatch(url.href,/SQL|Power|Python/);
    return Response.json({data:[{
      title:'Analista de Dados Pleno',company:{name:'Empresa Teste'},
      url:'https://www.joonow.com/pt-br/vaga/analista-teste',workModel:'Remote'
    }]});
  }});
  assert.deepEqual(jobs.map(job => job.source),['Joonow']);
});

test('ordena vagas relacionadas e exclui nível ou modalidade explicitamente incompatíveis', () => {
  const rows = [
    {title:'Analista de Dados',description:'SQL Python'},
    {title:'Analista de Dados Pleno',description:'SQL Power BI Python'},
    {title:'Analista de Dados Sênior',description:'SQL Power BI Python'},
    {title:'Analista de Dados Pleno',description:'SQL Power BI Python',work:'onsite'},
    {title:'Motorista',description:'Entregas'}
  ].map((job,index) => ({...job,company:'Teste',url:'https://remotive.com/remote-jobs/'+index}));
  const ranked = rankCareerJobs(normalizeSearchJobs(rows,'Remotive'),{resumeText,searchProfile:profile});
  assert.deepEqual(ranked.map(job => job.title),['Analista de Dados Pleno','Analista de Dados']);
});

test('índice aceita somente links de anúncio do LinkedIn e deduplica URLs com rastreamento', () => {
  const jobs = normalizeLinkedInIndex({jobs_results:[{
    title:'Analista de Dados Pleno',company_name:'Teste',
    apply_options:[
      {link:'https://br.linkedin.com/jobs/view/analista-de-dados-123?trackingId=teste'},
      {link:'https://www.linkedin.com/jobs/view/123/'},
      {link:'https://www.linkedin.com/jobs/search/'},
      {link:'https://linkedin.com.example.com/jobs/view/321'},
      {link:'https://www.linkedin.com@evil.example/jobs/view/456'}
    ]
  }]});
  assert.deepEqual(jobs.map(job => job.url),['https://www.linkedin.com/jobs/view/123/']);
});
