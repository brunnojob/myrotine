import {normalizeRemotiveJobs} from '../scripts/sync-jobs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {alertKey,dismissAlerts,visibleAlerts,financeSummary,normalizeFinance,nextMonth,addDays,validCNPJ,normalizeRecord,completeRecord,calendar,validateBackup,blankState,percent,money,demoState,normalizeAssets,assetForecast,assetAlertRecords,renewAsset,normalizeCareer,parseLinkedInApplications,careerMatch} from '../web/domain.js';
const record=(x={})=>normalizeRecord({id:'r1',type:'bill',title:'Fatura',date:'2026-01-31',amount:12345,...x});
test('mensalidade respeita fevereiro e ano bissexto',()=>{assert.equal(nextMonth('2026-01-31'),'2026-02-28');assert.equal(nextMonth('2028-01-31'),'2028-02-29');assert.equal(nextMonth('2026-12-31'),'2027-01-31');});
test('dias atravessam meses e anos',()=>assert.equal(addDays('2026-12-31',1),'2027-01-01'));
test('CNPJ numérico válido e inválido',()=>{assert.ok(validCNPJ('11.222.333/0001-81'));assert.ok(!validCNPJ('11.222.333/0001-82'));assert.ok(!validCNPJ('00.000.000/0000-00'));});
test('CNPJ alfanumérico conforme exemplo da Receita',()=>{assert.ok(validCNPJ('12.ABC.345/01DE-35'));assert.ok(!validCNPJ('12.ABC.345/01DE-36'));assert.ok(!validCNPJ('12@ABC34501DE35'));});
test('valor monetário fica em centavos',()=>assert.equal(record().amount,12345));
test('rejeita datas inexistentes e horário inválido',()=>{assert.throws(()=>record({date:'2026-02-30'}));assert.throws(()=>record({time:'25:00'}));});
test('rejeita valor negativo, fracionário e infinito',()=>{for(const amount of [-1,0.5,Infinity])assert.throws(()=>record({amount}));});
test('meta não aceita progresso maior que objetivo',()=>assert.throws(()=>record({type:'goal',target:10,current:11})));
test('recorrência cria próximo vencimento sem duplicar',()=>{const r=record({repeat:'monthly'});let rows=completeRecord([r],r.id);assert.equal(rows.length,2);assert.equal(rows[1].date,'2026-02-28');rows=completeRecord(rows,r.id);rows=completeRecord(rows,r.id);assert.equal(rows.length,2);});
test('registro sem recorrência apenas muda estado',()=>{const r=record();const rows=completeRecord([r],r.id);assert.equal(rows.length,1);assert.equal(rows[0].status,'done');assert.equal(r.status,'pending');});
test('calendário escapa quebras e não inclui notas privadas',()=>{const ics=calendar([record({title:'Consulta; médico, A\nB',notes:'segredo',reminder:1440})]);assert.ok(ics.includes('Consulta\\; médico\\, A\\nB'));assert.ok(ics.includes('TRIGGER:-PT1440M'));assert.ok(!ics.includes('segredo'));assert.ok(ics.endsWith('\r\n'));});
test('calendário exporta recorrência e omite concluídos',()=>{const ics=calendar([record({repeat:'monthly'}),record({id:'done',status:'done',title:'não exportar'})]);assert.ok(ics.includes('RRULE:FREQ=MONTHLY'));assert.ok(!ics.includes('não exportar'));});
test('calendário dobra linhas UTF-8 longas',()=>{const ics=calendar([record({title:'Á'.repeat(100)})]);for(const l of ics.split('\r\n'))assert.ok(Buffer.byteLength(l)<=75);});
test('backup valida estrutura e duplicatas sem aceitar dados arbitrários',()=>{assert.deepEqual(validateBackup(blankState()),blankState());assert.throws(()=>validateBackup({version:2}));assert.throws(()=>validateBackup({...blankState(),records:[record(),record()]}));});
test('demonstração passa pela validação e contém todos os módulos',()=>{const d=validateBackup(demoState());assert.equal(new Set(d.records.map(r=>r.type)).size,7);assert.equal(d.companies.length,1);});
test('percentual é limitado a 100',()=>assert.equal(percent({target:10,current:20}),100));
test('real brasileiro usa centavos',()=>assert.match(money(12345),/123,45/));
test('mensalidade retoma dia original após mês curto',()=>{const r=record({repeat:'monthly'});let rows=completeRecord([r],r.id);const next=rows[1];rows=completeRecord(rows,next.id);assert.equal(rows[2].date,'2026-03-31');});
test('ICS de fim de mês contém ajuste ao último dia válido',()=>assert.ok(calendar([record({repeat:'monthly'})]).includes('BYMONTHDAY=28,29,30,31;BYSETPOS=-1')));
test('rejeita lembretes negativos ou não finitos',()=>{assert.throws(()=>record({reminder:-1}));assert.throws(()=>record({reminder:Infinity}));});

test('backup antigo mantém registros e migra finanças sem apagar dados',()=>{const old={...blankState()};delete old.finance;old.records=[record()];const restored=validateBackup(old);assert.equal(restored.records[0].amount,12345);assert.deepEqual(restored.finance,{monthlyIncome:0,monthlyExpenses:0,transactions:[],capital:0,cards:[],investment:{target:0,invested:0,currentValue:0}});});
test('resumo financeiro separa pessoal e CNPJ e indica déficit',()=>{const companies=[{id:'c1'}];const finance=normalizeFinance({monthlyIncome:300000,monthlyExpenses:200000,transactions:[{id:'1',kind:'expense',title:'Mercado',date:'2026-12-01',amount:50000,companyId:''},{id:'2',kind:'income',title:'Venda',date:'2026-12-01',amount:100000,companyId:'c1'},{id:'3',kind:'expense',title:'Custo',date:'2026-12-01',amount:120000,companyId:'c1'}]},companies);assert.equal(financeSummary(finance,'2026-12').balance,50000);assert.deepEqual(financeSummary(finance,'2026-12','c1'),{income:100000,expenses:120000,balance:-20000,percentage:20});assert.equal(financeSummary(finance,'2026-11').income,300000);});

test('marcar todos os avisos persiste no backup e não reaparece em nova sessão',()=>{const r=record({date:'2026-12-01'});const state={...blankState(),records:[r]};const alerts=dismissAlerts(state.alerts,[r]);const restored=validateBackup({...state,alerts});assert.equal(visibleAlerts(restored.records,restored.alerts,'2026-12-02').length,0);assert.equal(restored.alerts.dismissed[0],alertKey(r));assert.equal(visibleAlerts([record({id:'nova',date:'2026-12-02'})],restored.alerts,'2026-12-02').length,1);});

test('capital e cartões persistem sem expor número ou CVV',()=>{const data={...blankState(),finance:{...blankState().finance,capital:125000,cards:[{id:'card-1',name:'Principal',closingDay:5,dueDay:12,limit:300000}]}};assert.deepEqual(validateBackup(data).finance,data.finance);assert.throws(()=>validateBackup({...data,finance:{...data.finance,cards:[{...data.finance.cards[0],dueDay:40}]}}));});

test('investimentos persistem e valores antigos migram com segurança',()=>{
 const legacy={...blankState(),finance:{monthlyIncome:100000,monthlyExpenses:40000,transactions:[],capital:200000,cards:[]}};
 assert.deepEqual(validateBackup(legacy).finance.investment,{target:0,invested:0,currentValue:0});
 const data={...blankState(),finance:{...blankState().finance,investment:{target:1000000,invested:200000,currentValue:220000}}};
 assert.deepEqual(validateBackup(data).finance.investment,data.finance.investment);
 assert.throws(()=>validateBackup({...data,finance:{...data.finance,investment:{target:-1,invested:0,currentValue:0}}}));
});
test('fatura paga antes do vencimento mantém data de pagamento no backup',()=>{
 const due=record({date:'2026-12-20',status:'pending'});
 const updated=completeRecord([due],due.id)[0];
 assert.match(updated.paidAt,/^\d{4}-\d{2}-\d{2}$/);
 assert.equal(validateBackup({...blankState(),records:[updated]}).records[0].paidAt,updated.paidAt);
});

test('carreira migra backup antigo sem perder registros e valida os novos',()=>{
 const previous=blankState();delete previous.career;
 assert.deepEqual(validateBackup(previous).career,{resumeText:'',resumeName:'',resumeId:'',applications:[]});
 const entry={id:'job1',title:'Desenvolvedora',company:'Empresa',url:'https://www.linkedin.com/jobs/view/123',appliedAt:'2026-12-01',stage:'Entrevista',nextDate:'2026-12-05',nextAction:'Preparar entrevista',notes:'',vacancyText:'Java TypeScript'};
 const data={...blankState(),career:{resumeText:'Java e TypeScript',applications:[entry]}};
 assert.deepEqual(validateBackup(data).career,normalizeCareer(data.career));
 assert.throws(()=>normalizeCareer({applications:[{...entry,url:'javascript:alert(1)'}]}));
});
test('importa CSV do LinkedIn com aspas, dedução de colunas e data',()=>{
 const csv='Job Title,Company Name,Application Date,Job Posting URL\r\n"Engenheiro, Software",Empresa,2026-12-01,https://www.linkedin.com/jobs/view/12\r\n';
 const apps=parseLinkedInApplications(csv);assert.equal(apps.length,1);assert.equal(apps[0].title,'Engenheiro, Software');assert.equal(apps[0].appliedAt,'2026-12-01');
 assert.throws(()=>parseLinkedInApplications('Coluna,Errada\nA,B'));
});
test('comparação de vaga explica termos comuns e ausentes',()=>{
 const match=careerMatch('Java TypeScript React','Vaga com Java e Python');
 assert.ok(match.matched.includes('java'));assert.ok(match.missing.includes('python'));
 assert.equal(careerMatch('Java','').score,null);
});

test('currículo PDF mantém metadados e texto extraído no backup',()=>{
 const career=normalizeCareer({resumeText:'Java e TypeScript',resumeName:'curriculo.pdf',resumeId:'pdf-1',applications:[]});
 assert.equal(validateBackup({...blankState(),career}).career.resumeName,'curriculo.pdf');
 assert.throws(()=>normalizeCareer({...career,resumeName:'arquivo.txt'}));
});

test('vagas externas preservam fonte, endereço seguro e descrição em texto',()=>{
 const data=normalizeRemotiveJobs({jobs:[{id:1,title:'Estágio em desenvolvimento',company_name:'Empresa',url:'https://remotive.com/remote-jobs/software-dev/123',candidate_required_location:'Worldwide',description:'<p>Java &amp; TypeScript</p>'},{id:2,title:'Ruim',company_name:'Outra',url:'javascript:alert(1)'}]},'2026-12-03T00:00:00Z');
 assert.equal(data.jobs.length,1);assert.equal(data.jobs[0].description,'Java & TypeScript');assert.equal(data.source,'Remotive');
 assert.throws(()=>normalizeRemotiveJobs({jobs:null}));
});

test('inventário migra backup antigo, mantém vinculação e valida datas',()=>{
 const legacy=blankState();delete legacy.assets;assert.deepEqual(validateBackup(legacy).assets,[]);
 const company={id:'c1',name:'Empresa',cnpj:'11.222.333/0001-81'};
 const asset={id:'a1',kind:'domain',name:'exemplo.com',provider:'Registro',url:'https://registro.br',expiresAt:'2026-12-20',cycle:'yearly',cost:4900,autoRenew:false,companyId:'c1',notes:'',status:'active',remindDays:30};
 const list=normalizeAssets([asset],[company]);assert.equal(list[0].anchorDay,20);
 assert.deepEqual(validateBackup({...blankState(),companies:[company],assets:list}).assets,list);
 assert.throws(()=>normalizeAssets([{...asset,url:'javascript:alert(1)'}],[company]));
});
test('renovação mensal preserva dia original e previsão considera ciclos',()=>{
 const asset=normalizeAssets([{id:'a',kind:'subscription',name:'Serviço',provider:'',url:'',expiresAt:'2026-01-31',cycle:'monthly',cost:1000,autoRenew:false,companyId:'',notes:'',status:'active',remindDays:7}])[0];
 const feb=renewAsset(asset,'2026-01-31');assert.equal(feb.expiresAt,'2026-02-28');assert.equal(renewAsset(feb,'2026-02-28').expiresAt,'2026-03-31');
 assert.deepEqual(assetForecast([asset],'2026-01-01',90),{due:3,amount:3000});
 assert.equal(assetAlertRecords([asset])[0].date,'2026-01-24');
});

test('garantias, contratos e manutenção usam prazo e custo corretos',()=>{
 const base={id:'x',name:'Notebook',provider:'Loja',url:'',expiresAt:'2026-12-20',cost:250000,autoRenew:false,companyId:'',notes:'',status:'active',remindDays:30,cycle:'one_time'};
 const warranty=normalizeAssets([{...base,kind:'warranty',purchaseDate:'2026-01-10',invoiceName:'nota.pdf',invoiceId:'doc1'}])[0];
 assert.equal(assetForecast([warranty],'2026-12-01',30).amount,0);
 assert.match(assetAlertRecords([warranty])[0].title,/Fim da garantia/);
 assert.equal(renewAsset(warranty,'2026-12-20').status,'paused');
 const contract=normalizeAssets([{...base,kind:'contract',cycle:'yearly',expiresAt:'2026-12-05',contractEnd:'2026-12-31',cost:120000}])[0];
 const renewed=renewAsset(contract,'2026-12-05');assert.equal(renewed.expiresAt,'2027-12-05');assert.equal(renewed.contractEnd,'2027-12-31');
 assert.match(assetAlertRecords([contract])[0].title,/Prazo de cancelamento/);
 const maintenance=normalizeAssets([{...base,kind:'maintenance',cycle:'quarterly',expiresAt:'2026-01-31',cost:10000}])[0];
 assert.equal(renewAsset(maintenance,'2026-02-01').expiresAt,'2026-04-30');
 assert.equal(renewAsset(maintenance,'2026-02-01').lastMaintenance,'2026-02-01');
 assert.throws(()=>normalizeAssets([{...warranty,invoiceName:'segredo.exe'}]));
});
