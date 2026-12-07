export const CAREER_AREAS = {
  software: {
    label: 'Desenvolvimento de software', role: 'Desenvolvedor',
    signals: /\b(?:desenvolv\w* (?:de software|web|mobile|front end|back end|full stack)|software (?:engineer|developer)|engenhari\w* de software|ciencia da computacao|programador\w*|front\s?end|back\s?end|full\s?stack|javascript|typescript|react|node js|java|php|flutter|kotlin)\b/g,
    skills: 'Ex.: Java, React, testes automatizados'
  },
  data: {
    label: 'Dados e inteligência artificial', role: 'Analista de dados',
    signals: /\b(?:analist\w* de dados|engenhari\w* de dados|engenheir\w* de dados|ciencia de dados|data (?:engineer|scientist|analyst)|machine learning|power bi|sql|pandas|python)\b/g,
    skills: 'Ex.: SQL, Python, Power BI'
  },
  infrastructure: {
    label: 'Infraestrutura, redes e DevOps', role: 'Analista de infraestrutura',
    signals: /\b(?:infraestrutura (?:de ti|de redes)|administrador de redes|analist\w* de infraestrutura|devops|kubernetes|terraform|aws|azure|linux|docker)\b/g,
    skills: 'Ex.: Linux, AWS, redes'
  },
  security: {
    label: 'Segurança da informação', role: 'Analista de segurança da informação',
    signals: /\b(?:seguranca (?:da informacao|cibernetica)|ciberseguranca|cybersecurity|pentest|siem|soc analyst)\b/g,
    skills: 'Ex.: SIEM, gestão de acessos, resposta a incidentes'
  },
  support: {
    label: 'Suporte técnico e TI', role: 'Analista de suporte',
    signals: /\b(?:suporte (?:tecnico|de ti)|help\s?desk|service desk|tecnic\w* de informatica|tecnologia da informacao|analist\w* de ti|(?:area|curso|equipe|departamento|setor) (?:de )?ti|sistemas de informacao)\b/g,
    skills: 'Ex.: atendimento, manutenção, Active Directory'
  },
  design: {
    label: 'UX, UI e design de produto', role: 'Designer UX',
    signals: /\b(?:ux (?:design|research)|ui design|ux ui|ui ux|product designer|design de produto digital|figma)\b/g,
    skills: 'Ex.: Figma, pesquisa com usuários, prototipagem'
  },
  other: {label: 'Outra área', role: '', skills: 'Ex.: atendimento, vendas, Excel'}
};

export const CAREER_LEVELS = {intern: 'Estágio', junior: 'Júnior', mid: 'Pleno', senior: 'Sênior'};
export const CAREER_WORK = {any: 'Qualquer modalidade', remote: 'Remoto', hybrid: 'Híbrido', onsite: 'Presencial'};
const levelPatterns = {
  intern: /\b(?:estagi\w*|intern|internship)\b/,
  junior: /\b(?:juni\w*|jr|entry level)\b/,
  mid: /\b(?:plen[oa]|mid level|mid senior)\b/,
  senior: /\b(?:seni\w*|sr|lead|staff|principal|especialista)\b/
};
const workPatterns = {
  remote: /\b(?:remot\w*|anywhere|worldwide)\b/,
  hybrid: /\b(?:hibrid\w*|hybrid)\b/,
  onsite: /\b(?:presencial|on site|onsite)\b/
};

function plain(value) {
  return String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function words(value) {
  return plain(value).replace(/[^a-z0-9]+/g, ' ').trim();
}

export function suggestCareerArea(resumeText) {
  let area = 'other';
  let highest = 0;
  const text = words(resumeText);
  for (const [key, {signals}] of Object.entries(CAREER_AREAS)) {
    if (!signals) continue;
    const matches = new Set(text.match(signals));
    const score = [...matches].reduce((total, match) => total + (match.includes(' ') ? 3 : 1), 0);
    if (score > highest) {
      area = key;
      highest = score;
    }
  }
  return area;
}

export function normalizeCareerSearch(raw) {
  const area = String(raw?.area ?? '');
  const work = String(raw?.work ?? 'any');
  const level = area === 'other' ? '' : String(raw?.level ?? '');
  const role = String(raw?.role ?? '').trim();
  const skills = String(raw?.skills ?? '').trim();
  const location = String(raw?.location ?? '').trim();
  if (!Object.hasOwn(CAREER_AREAS, area) || !Object.hasOwn(CAREER_WORK, work) ||
      (area !== 'other' && !Object.hasOwn(CAREER_LEVELS, level)) || !role ||
      role.length > 100 || skills.length > 150 || location.length > 100) {
    throw new Error('Confira o cargo, a área e o nível da busca.');
  }
  return {area, level, role, skills, location, work};
}

function roleWithLevel(profile) {
  const level = CAREER_LEVELS[profile.level];
  return level && !levelPatterns[profile.level].test(words(profile.role)) ? profile.role + ' ' + level : profile.role;
}

export function linkedinSearchURL(profile) {
  const url = new URL('https://www.linkedin.com/jobs/search/');
  url.searchParams.set('keywords', profile.role);
  url.searchParams.set('location', profile.location || 'Brasil');
  url.searchParams.set('f_TPR', 'r2592000');
  const level = {intern: '1', junior: '2', mid: '4', senior: '4'}[profile.level];
  if (level) {
    url.searchParams.set('f_E', level);
    if (profile.level === 'mid' || profile.level === 'senior') {
      url.searchParams.set('keywords', roleWithLevel(profile));
    }
  }
  const work = {onsite: '1', remote: '2', hybrid: '3'}[profile.work];
  if (work) url.searchParams.set('f_WT', work);
  return url.href;
}

export function joonowSearchURL(profile) {
  const url = new URL('https://www.joonow.com/api/v1/jobs');
  const query = profile.level === 'intern' ? profile.role : roleWithLevel(profile);
  url.search = new URLSearchParams({q: query, country: 'BR', days: '30', limit: '30'});
  const location = profile.location.trim();
  if (location && !/^(brasil|brazil|br)$/i.test(location) && profile.work !== 'remote') {
    url.searchParams.set('l', location.split(',')[0].trim());
  }
  const work = {onsite: 'OnSite', remote: 'Remote', hybrid: 'Hybrid'}[profile.work];
  if (work) url.searchParams.set('work', work);
  if (profile.level === 'intern') url.searchParams.set('type', 'Intern');
  return url;
}

function safeJobURL(value, source) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.href.length > 1000) return '';
    if (source === 'LinkedIn' && /^(?:[a-z]{2,3}\.)?linkedin\.com$/.test(url.hostname)) {
      const id = /^\/jobs\/view\/(?:[^/]*-)?(\d+)\/?$/.exec(url.pathname)?.[1];
      return id ? 'https://www.linkedin.com/jobs/view/' + id + '/' : '';
    }
    if (source === 'Remotive' && url.hostname === 'remotive.com') return url.href;
    if (source === 'Joonow' && url.hostname === 'www.joonow.com') return url.href;
  } catch {}
  return '';
}

export function normalizeSearchJobs(list, source) {
  if (!Array.isArray(list)) throw new Error('Lista de vagas inválida.');
  const jobs = new Map();
  for (const item of list) {
    const url = safeJobURL(item?.url, source);
    const title = String(item?.title ?? '').trim().slice(0,160);
    const company = String(item?.company ?? '').trim().slice(0,160);
    if (!url || !title || !company || jobs.has(url)) continue;
    jobs.set(url, {
      url, title, company, source,
      applyUrl: source === 'Joonow' ? safeJobURL(item.applyUrl, source) : '',
      category: String(item.category ?? '').slice(0,100),
      location: String(item.location ?? '').slice(0,120),
      work: String(item.work ?? '').slice(0,30),
      type: String(item.type ?? '').slice(0,60),
      published: String(item.published ?? '').slice(0,30),
      description: String(item.description ?? '').slice(0,5000)
    });
  }
  return [...jobs.values()];
}

export async function searchJoonow(profile, {signal, fetcher = fetch} = {}) {
  const response = await fetcher(joonowSearchURL(profile), {signal, referrerPolicy: 'no-referrer'});
  if (!response.ok) throw new Error('Busca na Joonow indisponível.');
  const {data} = await response.json();
  if (!Array.isArray(data)) throw new Error('Lista de vagas inválida.');
  return normalizeSearchJobs(data.map(job => ({
    title: job.title, company: job.company?.name, url: job.url, applyUrl: job.applyUrl,
    location: [job.location?.city, job.location?.region, job.location?.country].filter(Boolean).join(', '),
    work: {Remote: 'remote', Hybrid: 'hybrid', OnSite: 'onsite'}[job.workModel],
    type: job.employmentType === 'Intern' ? 'Estágio' : '',
    published: job.postedAt
  })), 'Joonow');
}

const STOP_WORDS=new Set('a o as os de da do das dos em para por com e ou um uma no na nos nas que como seu sua seus suas the and for with from this that are you your job role vaga trabalho experiencia experience requisitos requirements desejavel obrigatorio sobre empresa our will have mais menos ser ter'.split(' '));
export function careerMatch(resume,vacancy){
 const tokens=s=>[...new Set(String(s||'').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9+#.]{3,}/g)||[])].filter(w=>!STOP_WORDS.has(w));
 const terms=tokens(vacancy);if(!terms.length)return {score:null,matched:[],missing:[]};
 const own=new Set(tokens(resume)),matched=terms.filter(w=>own.has(w)),missing=terms.filter(w=>!own.has(w));return {score:Math.round(matched.length/terms.length*100),matched:matched.slice(0,12),missing:missing.slice(0,12)};
}

export function rankCareerJobs(jobs, {resumeText, searchProfile: profile}, query = '') {
  const results = [];
  const search = plain(query);
  for (const job of jobs) {
    if (search && ![job.title, job.company, job.category, job.location].some(value => plain(value).includes(search))) continue;
    const title = words(job.title + ' ' + job.type);
    const work = job.work || Object.keys(workPatterns).find(key => workPatterns[key].test(words(job.title + ' ' + job.location))) ||
      (job.source === 'Remotive' ? 'remote' : '');
    const knownLevels = Object.keys(levelPatterns).filter(key => levelPatterns[key].test(title));
    if (profile?.work && profile.work !== 'any' && work && work !== profile.work) continue;
    if (profile?.level && knownLevels.length && !knownLevels.includes(profile.level)) continue;

    const posting = [job.title, job.category, job.description].join(' ');
    const match = resumeText ? careerMatch(resumeText, posting) : null;
    const fit = profile ? careerMatch(posting, profile.role + ' ' + profile.skills) : null;
    if (profile && job.source !== 'Joonow' && !fit.matched.length) continue;
    const location = words(profile?.location);
    const locality = location && words(job.location).includes(location) ? 12 : 0;
    const score = (match?.score ?? 0) + (fit?.score ?? 0) * 2 + locality + (knownLevels.includes(profile?.level) ? 25 : 0);
    results.push({...job, match, score});
  }
  return results.sort((a,b) => b.score - a.score || b.published.localeCompare(a.published));
}
