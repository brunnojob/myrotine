export const TYPES = {task:'Rotina',bill:'Fatura',appointment:'Consulta',service:'Serviço',goal:'Meta',meal:'Alimentação',exercise:'Exercício'};
export const CATEGORIES = ['Pessoal','Saúde','Finanças','Trabalho','Estudos','Família'];
export const today = () => localDate(new Date());
export function localDate(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
export function addDays(date,n) {const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return localDate(d);}
export function nextMonth(date,anchorDay=Number(date.slice(-2))) {const [y,m,d]=date.split('-').map(Number);const last=new Date(y,m+1,0).getDate();return localDate(new Date(y,m,Math.min(anchorDay,last),12));}
export function money(n){return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n/100);}
export function percent(r){return r.target>0?Math.min(100,Math.max(0,Math.round((r.current||0)/r.target*100))):0;}
export function validDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s) && localDate(new Date(s+'T12:00:00'))===s;}
export function validCNPJ(value){
 const s=value.replace(/[.\/\-\s]/g,'').toUpperCase();
 if(!/^[A-Z\d]{12}\d{2}$/.test(s)||/^(.)\1{13}$/.test(s))return false;
 const digits=[...s].map(c=>c.charCodeAt(0)-48);
 for(let len=12;len<14;len++){let sum=0,w=len-7;for(let i=0;i<len;i++){sum+=digits[i]*w;if(--w<2)w=9;}const rem=sum%11;if(digits[len]!== (rem<2?0:11-rem))return false;}return true;
}
export function validateRecord(r){
 if(!TYPES[r.type])throw new Error('Tipo de registro inválido.');
 if(typeof r.title!=='string'||!r.title.trim()||r.title.length>160)throw new Error('Informe um título com até 160 caracteres.');
 if(!validDate(r.date))throw new Error('Informe uma data válida.');
 if(r.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time))throw new Error('Horário inválido.');
 if(!Number.isSafeInteger(r.amount)||r.amount<0)throw new Error('Valor inválido.');
 if(!Number.isFinite(r.target)||!Number.isFinite(r.current)||r.target<0||r.current<0)throw new Error('Progresso inválido.');
 if(r.type==='goal'&&(r.target<=0||r.current>r.target))throw new Error('A meta deve ser positiva e o progresso não pode ultrapassá-la.');
 if(!Number.isInteger(r.anchorDay)||r.anchorDay<1||r.anchorDay>31)throw new Error('Dia de recorrência inválido.');
 if(!Number.isInteger(r.reminder)||r.reminder<0||r.reminder>43200)throw new Error('Antecedência inválida.');
 if(r.paidAt&&!validDate(r.paidAt))throw new Error('Data do pagamento inválida.');
 if(!['pending','doing','done'].includes(r.status))throw new Error('Status inválido.');
 if(!['none','daily','weekly','monthly'].includes(r.repeat))throw new Error('Recorrência inválida.');
 return r;
}
export function normalizeRecord(x){return validateRecord({id:String(x.id||crypto.randomUUID()).slice(0,100),type:x.type,title:String(x.title||'').trim(),date:x.date,anchorDay:Number(x.anchorDay||String(x.date).slice(-2)),time:String(x.time||''),amount:Number(x.amount||0),target:Number(x.target||0),current:Number(x.current||0),status:x.status||'pending',repeat:x.repeat||'none',category:CATEGORIES.includes(x.category)?x.category:'Pessoal',notes:String(x.notes||'').slice(0,2000),contact:String(x.contact||'').slice(0,160),companyId:String(x.companyId||'').slice(0,100),unit:String(x.unit||'').slice(0,30),reminder:Number(x.reminder ?? 60),paidAt:String(x.paidAt||'')});}
export function completeRecord(records,id){const item=records.find(r=>r.id===id);if(!item)return records;const wasDone=item.status==='done';const result=records.map(r=>r.id===id?{...r,status:wasDone?'pending':'done',paidAt:r.type==='bill'?(wasDone?'':today()):r.paidAt,current:r.type==='goal'&&!wasDone?r.target:r.current}:r);if(!wasDone&&item.repeat!=='none'){const date=item.repeat==='monthly'?nextMonth(item.date,item.anchorDay):addDays(item.date,item.repeat==='weekly'?7:1);if(!result.some(r=>r.title===item.title&&r.type===item.type&&r.date===date))result.push({...item,id:crypto.randomUUID(),date,status:'pending',paidAt:'',current:0});}return result;}
function escapeICS(s){return String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');}
export function calendar(records){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MyRotine//PT-BR','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
 for(const r of records.filter(r=>r.status!=='done')){const start=new Date(`${r.date}T${r.time||'09:00'}:00`);const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');lines.push('BEGIN:VEVENT',`UID:${escapeICS(r.id)}@myrotine.local`,`DTSTAMP:${stamp(new Date())}`,`DTSTART:${stamp(start)}`,`DTEND:${stamp(new Date(start.getTime()+3600000))}`,`SUMMARY:${escapeICS(r.title)}`);if(r.repeat!=='none'){let rule=`RRULE:FREQ=${{daily:'DAILY',weekly:'WEEKLY',monthly:'MONTHLY'}[r.repeat]}`;if(r.repeat==='monthly'&&r.anchorDay>28)rule+=';BYMONTHDAY='+Array.from({length:r.anchorDay-27},(_,i)=>28+i).join(',')+';BYSETPOS=-1';lines.push(rule);}lines.push('BEGIN:VALARM',`TRIGGER:-PT${Number.isFinite(r.reminder)?Math.max(0,Math.round(r.reminder)):60}M`,'ACTION:DISPLAY','DESCRIPTION:Lembrete MyRotine','END:VALARM','END:VEVENT');}
 lines.push('END:VCALENDAR');return lines.map(line=>{let out='',len=0;for(const ch of line){const size=new TextEncoder().encode(ch).length;if(len+size>73){out+='\r\n ';len=1;}out+=ch;len+=size;}return out;}).join('\r\n')+'\r\n';
}
export function blankState(){return {version:1,profile:{name:'',focus:'Uma coisa de cada vez.',age:null,student:false,mode:null,tourDone:false},records:[],companies:[],assets:[],career:{resumeText:'',resumeName:'',resumeId:'',applications:[]},finance:{monthlyIncome:0,monthlyExpenses:0,transactions:[],capital:0,cards:[],investment:{target:0,invested:0,currentValue:0}},alerts:{dismissed:[],notified:[]}};}
export function financeSummary(finance,month,companyId=''){const entries=finance.transactions.filter(t=>t.date.startsWith(month)&&t.companyId===companyId);const income=entries.filter(t=>t.kind==='income').reduce((sum,t)=>sum+t.amount,0)+(companyId===''?finance.monthlyIncome:0);const expenses=entries.filter(t=>t.kind==='expense').reduce((sum,t)=>sum+t.amount,0)+(companyId===''?finance.monthlyExpenses:0);const balance=income-expenses;return {income,expenses,balance,percentage:income?Math.round(Math.abs(balance)/income*100):null};}
export function normalizeFinance(raw={},companies=[]){const monthlyIncome=Number(raw.monthlyIncome??0),monthlyExpenses=Number(raw.monthlyExpenses??0);if(![monthlyIncome,monthlyExpenses].every(n=>Number.isSafeInteger(n)&&n>=0))throw new Error('Renda ou despesa mensal inválida.');if(!Array.isArray(raw.transactions??[])||(raw.transactions??[]).length>10000)throw new Error('Lançamentos inválidos.');const transactions=(raw.transactions??[]).map(t=>{const amount=Number(t.amount);if(!['income','expense'].includes(t.kind)||!Number.isSafeInteger(amount)||amount<=0||!validDate(t.date)||typeof t.title!=='string'||!t.title.trim()||t.title.length>160||typeof t.id!=='string'||!t.id||t.id.length>100||typeof t.companyId!=='string'||(t.companyId&&!companies.some(c=>c.id===t.companyId)))throw new Error('Lançamento financeiro inválido.');return {id:t.id,kind:t.kind,title:t.title.trim(),date:t.date,amount,companyId:t.companyId};});if(new Set(transactions.map(t=>t.id)).size!==transactions.length)throw new Error('Lançamentos duplicados.');const capital=Number(raw.capital??0);if(!Number.isSafeInteger(capital)||capital<0)throw new Error('Capital inválido.');const investmentRaw=raw.investment??{};const investment={target:Number(investmentRaw.target??0),invested:Number(investmentRaw.invested??0),currentValue:Number(investmentRaw.currentValue??0)};if(!Object.values(investment).every(n=>Number.isSafeInteger(n)&&n>=0))throw new Error('Investimento inválido.');const cards=(raw.cards??[]);if(!Array.isArray(cards)||cards.length>100)throw new Error('Cartões inválidos.');const normalizedCards=cards.map(c=>{if(typeof c.id!=='string'||!c.id||c.id.length>100||typeof c.name!=='string'||!c.name.trim()||c.name.length>80||!Number.isInteger(c.closingDay)||c.closingDay<1||c.closingDay>31||!Number.isInteger(c.dueDay)||c.dueDay<1||c.dueDay>31||!Number.isSafeInteger(c.limit)||c.limit<0)throw new Error('Cartão inválido.');return {id:c.id,name:c.name.trim(),closingDay:c.closingDay,dueDay:c.dueDay,limit:c.limit};});if(new Set(normalizedCards.map(c=>c.id)).size!==normalizedCards.length)throw new Error('Cartões duplicados.');return {monthlyIncome,monthlyExpenses,transactions,capital,cards:normalizedCards,investment};}

export function normalizeAlerts(raw={}){const clean=xs=>{if(!Array.isArray(xs)||xs.length>10000||xs.some(x=>typeof x!=='string'||x.length>180))throw new Error('Notificações inválidas.');return [...new Set(xs)];};return {dismissed:clean(raw.dismissed??[]),notified:clean(raw.notified??[])};}
export function alertKey(r){return [r.id,r.date,r.time,r.reminder].join(':');}
export function dismissAlerts(alerts,records){return {...alerts,dismissed:[...new Set([...alerts.dismissed,...records.map(alertKey)])]};}
export function visibleAlerts(records,alerts,date){return records.filter(r=>r.status!=='done'&&r.type!=='goal'&&r.date<=date&&!alerts.dismissed.includes(alertKey(r)));}
export const MODES=['finance','agenda','exercise','life'];
export function normalizeProfile(raw={}){const age=raw.age===null||raw.age===undefined||raw.age===''?null:Number(raw.age);if(age!==null&&(!Number.isInteger(age)||age<1||age>120))throw new Error('Informe uma idade válida.');if(raw.mode!=null&&!MODES.includes(raw.mode))throw new Error('Escolha um modo válido.');return {name:String(raw.name||'').slice(0,60),focus:String(raw.focus||'').slice(0,200),age,student:raw.student===true,mode:raw.mode??null,tourDone:raw.tourDone===true};}
export function validateBackup(data){
 if(data?.version!==1||!Array.isArray(data.records)||!Array.isArray(data.companies)||data.records.length>10000||data.companies.length>1000)throw new Error('Backup inválido ou grande demais.');
 const records=data.records.map(normalizeRecord);if(new Set(records.map(r=>r.id)).size!==records.length)throw new Error('IDs duplicados no backup.');
 const companies=data.companies.map(c=>{if(!validCNPJ(String(c.cnpj))||!String(c.name||'').trim())throw new Error('Empresa inválida no backup.');return {id:String(c.id).slice(0,100),name:String(c.name).slice(0,160),cnpj:String(c.cnpj).slice(0,30)};});
 return {version:1,profile:normalizeProfile(data.profile),records,companies,assets:normalizeAssets(data.assets??[],companies),career:normalizeCareer(data.career),finance:normalizeFinance(data.finance??{},companies),alerts:normalizeAlerts(data.alerts)};
}
export function demoState(){const date=today();return {version:1,profile:{name:'Alex',focus:'Fazer espaço para o que importa.',age:28,student:false,mode:'life',tourDone:true},career:{resumeText:'',applications:[]},finance:{monthlyIncome:450000,monthlyExpenses:210000,transactions:[],capital:0,cards:[]},alerts:{dismissed:[],notified:[]},assets:[],companies:[{id:'demo-company',name:'Estúdio Horizonte',cnpj:'11.222.333/0001-81'}],records:[
 {type:'exercise',title:'Caminhada no parque',date,time:'07:00',category:'Saúde',status:'done',repeat:'daily'},
 {type:'task',title:'Planejar as prioridades do dia',date,time:'08:30',category:'Pessoal',status:'done'},
 {type:'service',title:'Identidade visual · Café Aurora',date,time:'10:00',category:'Trabalho',status:'doing',amount:240000,companyId:'demo-company',contact:'Café Aurora'},
 {type:'appointment',title:'Consulta de acompanhamento',date:addDays(date,1),time:'14:30',category:'Saúde',contact:'Clínica Jardim'},
 {type:'bill',title:'Cartão principal',date:addDays(date,2),amount:128450,category:'Finanças',repeat:'monthly'},
 {type:'meal',title:'Organizar as refeições da semana',date,time:'18:30',category:'Saúde'},
 {type:'goal',title:'Construir minha reserva',date:addDays(date,90),category:'Finanças',target:10000,current:4200,unit:'reais'},
 {type:'goal',title:'Ler com mais frequência',date:addDays(date,30),category:'Estudos',target:12,current:4,unit:'livros'},
 {type:'goal',title:'Ter tempo para me movimentar',date:addDays(date,7),category:'Saúde',target:5,current:3,unit:'dias'},
 {type:'service',title:'Landing page · Flor de Sal',date:addDays(date,5),category:'Trabalho',amount:180000,contact:'Flor de Sal',companyId:'demo-company'}
 ].map(r=>normalizeRecord({...r,id:crypto.randomUUID()}))};}

export const CAREER_STAGES=['Salva','Candidatura enviada','Entrevista','Teste','Proposta','Contratada','Encerrada'];
export function normalizeCareer(raw={}){
 const resumeText=String(raw?.resumeText??'');if(resumeText.length>40000)throw new Error('Currículo muito longo.');
 const list=raw?.applications??[];if(!Array.isArray(list)||list.length>5000)throw new Error('Candidaturas inválidas.');
 const applications=list.map(x=>{
  if(!x||typeof x!=='object')throw new Error('Candidatura inválida.');
  const a={id:String(x.id??''),title:String(x.title??'').trim(),company:String(x.company??'').trim(),url:String(x.url??'').trim(),appliedAt:String(x.appliedAt??''),stage:String(x.stage??''),nextDate:String(x.nextDate??''),nextAction:String(x.nextAction??'').trim(),notes:String(x.notes??'').trim(),vacancyText:String(x.vacancyText??'').trim()};
  if(!a.id||a.id.length>100||!a.title||a.title.length>160||!a.company||a.company.length>160||a.url.length>1000||(a.url&&!/^https:\/\//i.test(a.url))||(a.appliedAt&&!validDate(a.appliedAt))||(a.nextDate&&!validDate(a.nextDate))||!CAREER_STAGES.includes(a.stage)||a.nextAction.length>160||a.notes.length>2000||a.vacancyText.length>12000)throw new Error('Dados de candidatura inválidos.');
  return a;
 });if(new Set(applications.map(x=>x.id)).size!==applications.length)throw new Error('Candidaturas duplicadas.');
 const resumeName=String(raw?.resumeName??'').slice(0,160),resumeId=String(raw?.resumeId??'').slice(0,100);if(resumeName&&!/\.pdf$/i.test(resumeName))throw new Error('Currículo deve ser PDF.');return {resumeText,resumeName,resumeId,applications};
}
export function parseCareerCSV(text){
 if(typeof text!=='string'||text.length>5_000_000)throw new Error('CSV muito grande.');
 text=text.replace(/^\uFEFF/,'');const delimiter=(text.split(/\r?\n/,1)[0].match(/;/g)||[]).length>(text.split(/\r?\n/,1)[0].match(/,/g)||[]).length?';':',';
 const rows=[],row=[];let field='',quoted=false;
 for(let i=0;i<text.length;i++){const ch=text[i];if(quoted){if(ch==='"'&&text[i+1]==='"'){field+='"';i++;}else if(ch==='"')quoted=false;else field+=ch;}else if(ch==='"'&&field==='')quoted=true;else if(ch===delimiter){row.push(field);field='';}else if(ch==='\n'){row.push(field.replace(/\r$/,''));rows.push([...row]);row.length=0;field='';}else field+=ch;}
 if(quoted)throw new Error('CSV com aspas incompletas.');if(field||row.length){row.push(field.replace(/\r$/,''));rows.push(row);}return rows;
}
function importDate(value){const v=String(value||'').trim();if(!v)return '';if(validDate(v))return v;const m=v.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);if(m){const [_,a,b,y]=m;const date=y+'-'+b.padStart(2,'0')+'-'+a.padStart(2,'0');if(validDate(date))return date;const us=y+'-'+a.padStart(2,'0')+'-'+b.padStart(2,'0');if(validDate(us))return us;}const iso=v.match(/^(\d{4})-(\d{2})-(\d{2})/);return iso&&validDate(iso[0])?iso[0]:'';}
export function parseLinkedInApplications(text){
 const [headers,...rows]=parseCareerCSV(text);if(!headers)throw new Error('Arquivo CSV vazio.');
 const key=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const h=headers.map(key),col=(...names)=>h.findIndex(v=>names.some(n=>v===key(n)));
 const title=col('Job Title','Cargo','Position Title','Title'),company=col('Company Name','Company','Empresa'),url=col('Job Posting URL','Job URL','Job Link','URL da vaga','Job Posting Link'),date=col('Application Date','Date Applied','Data da candidatura','Applied On');
 if(title<0||company<0)throw new Error('CSV sem as colunas de cargo e empresa. Extraia o arquivo Job Applications.csv da exportação do LinkedIn.');
 const applications=[];for(const row of rows){if(!row.some(x=>x.trim()))continue;const t=String(row[title]||'').trim(),c=String(row[company]||'').trim();if(!t||!c)continue;const link=String(row[url]||'').trim();applications.push({id:crypto.randomUUID(),title:t.slice(0,160),company:c.slice(0,160),url:/^https:\/\//i.test(link)?link.slice(0,1000):'',appliedAt:date<0?'':importDate(row[date]),stage:'Candidatura enviada',nextDate:'',nextAction:'',notes:'',vacancyText:''});if(applications.length>5000)throw new Error('CSV com candidaturas demais.');}
 if(!applications.length)throw new Error('Nenhuma candidatura encontrada no CSV.');return applications;
}
const STOP_WORDS=new Set('a o as os de da do das dos em para por com e ou um uma no na nos nas que como seu sua seus suas the and for with from this that are you your job role vaga trabalho experiencia experience requisitos requirements desejavel obrigatorio sobre empresa our will have mais menos ser ter'.split(' '));
export function careerMatch(resume,vacancy){
 const tokens=s=>[...new Set(String(s||'').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9+#.]{3,}/g)||[])].filter(w=>!STOP_WORDS.has(w));
 const terms=tokens(vacancy);if(!terms.length)return {score:null,matched:[],missing:[]};
 const own=new Set(tokens(resume)),matched=terms.filter(w=>own.has(w)),missing=terms.filter(w=>!own.has(w));return {score:Math.round(matched.length/terms.length*100),matched:matched.slice(0,12),missing:missing.slice(0,12)};
}

export const ASSET_KINDS={domain:'Domínio',hosting:'Hospedagem',subscription:'Assinatura',license:'Licença',certificate:'Certificado',warranty:'Garantia',contract:'Contrato',maintenance:'Manutenção',other:'Outro'};
export function normalizeAssets(raw=[],companies=[]){
 if(!Array.isArray(raw)||raw.length>1000)throw new Error('Inventário inválido.');
 const list=raw.map(x=>{if(!x||typeof x!=='object')throw new Error('Item inválido.');
  const a={id:String(x.id??''),kind:String(x.kind??''),name:String(x.name??'').trim(),provider:String(x.provider??'').trim(),url:String(x.url??'').trim(),expiresAt:String(x.expiresAt??''),anchorDay:Number(x.anchorDay??String(x.expiresAt??'').slice(-2)),cycle:String(x.cycle??''),cost:Number(x.cost??0),autoRenew:x.autoRenew===true,companyId:String(x.companyId??''),notes:String(x.notes??'').trim(),status:String(x.status??'active'),remindDays:Number(x.remindDays??30),purchaseDate:String(x.purchaseDate??''),contractEnd:String(x.contractEnd??''),contractEndAnchorDay:Number(x.contractEndAnchorDay??(String(x.contractEnd??'').slice(-2)||0)),lastMaintenance:String(x.lastMaintenance??''),invoiceName:String(x.invoiceName??'').slice(0,160),invoiceId:String(x.invoiceId??'').slice(0,100)};
  if(!a.id||a.id.length>100||!ASSET_KINDS[a.kind]||!a.name||a.name.length>160||a.provider.length>160||a.url.length>1000||(a.url&&!/^https:\/\//i.test(a.url))||!validDate(a.expiresAt)||!Number.isInteger(a.anchorDay)||a.anchorDay<1||a.anchorDay>31||!['weekly','monthly','quarterly','yearly','one_time'].includes(a.cycle)||!Number.isSafeInteger(a.cost)||a.cost<0||!['active','paused'].includes(a.status)||![0,7,30,60].includes(a.remindDays)||a.notes.length>2000||(a.purchaseDate&&!validDate(a.purchaseDate))||(a.contractEnd&&!validDate(a.contractEnd))||(a.lastMaintenance&&!validDate(a.lastMaintenance))||(a.contractEnd&&a.contractEnd<a.expiresAt)||(a.invoiceName&&!/\.(pdf|png|jpe?g)$/i.test(a.invoiceName))||(a.invoiceId.length>0&&!a.invoiceName)||(a.companyId&&!companies.some(c=>c.id===a.companyId)))throw new Error('Dados do inventário inválidos.');
  return a;});
 if(new Set(list.map(x=>x.id)).size!==list.length)throw new Error('Itens duplicados no inventário.');
 return list;
}
export function nextAssetDate(asset){
 if(asset.cycle==='weekly')return addDays(asset.expiresAt,7);
 const n={monthly:1,quarterly:3,yearly:12}[asset.cycle];if(!n)return '';
 const [y,m]=asset.expiresAt.split('-').map(Number),anchor=asset.anchorDay||Number(asset.expiresAt.slice(-2));
 return localDate(new Date(y,m-1+n,Math.min(anchor,new Date(y,m+n,0).getDate()),12));
}
export function renewAsset(asset,completed=today()){
 if(asset.cycle==='one_time')return {...asset,status:'paused',lastMaintenance:asset.kind==='maintenance'?completed:asset.lastMaintenance};
 let next=nextAssetDate(asset),contractEnd=asset.contractEnd,count=0;
 while(next<=completed&&count++<120){next=nextAssetDate({...asset,expiresAt:next});}
 if(contractEnd&&asset.kind==='contract'){let end=nextAssetDate({...asset,expiresAt:contractEnd,anchorDay:asset.contractEndAnchorDay||Number(contractEnd.slice(-2))});let n=0;while(end<=completed&&n++<120)end=nextAssetDate({...asset,expiresAt:end,anchorDay:asset.contractEndAnchorDay||Number(contractEnd.slice(-2))});contractEnd=end;}
 return {...asset,expiresAt:next,contractEnd,lastMaintenance:asset.kind==='maintenance'?completed:asset.lastMaintenance};
}
export function assetForecast(assets,start=today(),days=90){
 const end=addDays(start,days);let due=0,amount=0;
 for(const asset of assets.filter(x=>x.status==='active')){let date=asset.expiresAt,count=0;while(date<=end&&count++<100){if(date>=start){due++;amount+=asset.kind==='warranty'?0:asset.cost;}if(asset.cycle==='one_time')break;date=nextAssetDate({...asset,expiresAt:date});}}
 return {due,amount};
}
export function assetAlertRecords(assets){return assets.filter(a=>a.status==='active').map(a=>({id:'asset-'+a.id,type:'task',title:(a.kind==='warranty'?'Fim da garantia: ':a.kind==='contract'?'Prazo de cancelamento: ':a.kind==='maintenance'?'Manutenção: ':'Renovação: ')+a.name,date:addDays(a.expiresAt,-a.remindDays),time:'09:00',reminder:0,status:'pending',assetDue:a.expiresAt,assetId:a.id}));}
