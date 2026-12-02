import { Link, useSearchParams } from 'react-router-dom';
import { useMemo } from 'react';
import { Search, ArrowRight, Star } from 'lucide-react';
import { useState } from 'react';
import { LISTED_TOOLS } from '../data/toolCatalog';
import { preloadToolPage } from '../lib/toolPageLoader';
import { ToolsHomeHeader } from '../components/toolsHome/ToolsHomeHeader';
import { SupportCheckoutSection, ToolsHomeFooter } from '../components/toolsHome/ToolsHomeSections';
import { UpcomingFestivals } from '../components/UpcomingFestivals';
import '../styles/product-site.css';

const categories = ['Everyday','Developer','Finance','Career','Business'];
const names = { Everyday:'Files & everyday tools', Developer:'Developer tools', Finance:'Finance calculators', Career:'Career & salary', Business:'Business tools' };
const featured = ['pdf-merge','image-compressor','video-to-gif','json-formatter','emi','gst-invoice-generator','excel-engine','ctc-to-inhand'];
function readList(key) { try { const data=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(data)?data:[]; } catch {return [];} }

export default function ToolsHome() {
 const [params,setParams] = useSearchParams();
 const query = params.get('q') || params.get('search') || '';
 const category = params.get('category') || '';
 const [favorites,setFavorites] = useState(()=>readList('orbitboard:favorites'));
 const recent = useMemo(()=>readList('orbitboard:recent').map(slug=>LISTED_TOOLS.find(t=>t.slug===slug)).filter(Boolean).slice(0,4),[]);
 const all = useMemo(()=>LISTED_TOOLS.filter(t=>t.status==='live'),[]);
 const visible = useMemo(()=>all.filter(t=>(!category||t.category===category)&&query.trim().toLowerCase().split(/\s+/).every(word=>[t.name,t.description,t.slug,t.category].join(' ').toLowerCase().includes(word))),[all,category,query]);
 const update = (q,cat)=>{const next={};if(q)next.q=q;if(cat)next.category=cat;setParams(next,{replace:true});};
 const toggle = slug => {const next=favorites.includes(slug)?favorites.filter(s=>s!==slug):[slug,...favorites];setFavorites(next);try{localStorage.setItem('orbitboard:favorites',JSON.stringify(next));}catch{ /* storage unavailable */ }};
 const remember=slug=>{try{localStorage.setItem('orbitboard:recent',JSON.stringify([slug,...readList('orbitboard:recent').filter(s=>s!==slug)].slice(0,6)));}catch{ /* storage unavailable */ }import('../lib/telemetry').then(({logEvent})=>logEvent('tool.opened',{tool:slug})).catch(()=>{});};
 const renderTool=t=><div key={t.slug} className="ob-directory-item" data-ob-category={t.category}><Link to={`/tools/${t.slug}`} onClick={()=>remember(t.slug)} onMouseEnter={()=>preloadToolPage(t.slug)} onFocus={()=>preloadToolPage(t.slug)}><strong>{t.name}</strong><span>{t.description}</span></Link><button type="button" aria-label={favorites.includes(t.slug)?`Remove ${t.name} from favorites`:`Save ${t.name}`} aria-pressed={favorites.includes(t.slug)} onClick={()=>toggle(t.slug)} className="ob-save"><Star size={17} fill={favorites.includes(t.slug)?'currentColor':'none'}/></button></div>;
 return <div className="orbit-light ob-site min-h-screen flex flex-col"><ToolsHomeHeader/><main id="main-content" className="ob-container flex-1">
  <section className="ob-intro"><h1>Online tools for <span>everyday work.</span></h1><p>Convert files, calculate numbers, format code and manage business documents.</p>
   <div className="ob-search"><Search size={21} aria-hidden="true"/><input aria-label="Search tools" placeholder="Search tools, e.g. PDF, JSON, salary" value={query} onChange={e=>update(e.target.value,category)}/>{query&&<button onClick={()=>update('',category)}>Clear</button>}</div>
   <nav aria-label="Tool categories" className="ob-tabs"><button aria-pressed={!category} onClick={()=>update(query,'')}>All tools</button>{categories.map(cat=><button key={cat} data-ob-category={cat} aria-pressed={category===cat} onClick={()=>update(query,cat)}>{names[cat]}</button>)}</nav>
  </section>
  {!query&&!category&&<><section className="ob-section"><div className="ob-section-heading"><h2>Popular tools</h2><Link to="/tools">Browse all <ArrowRight size={15}/></Link></div><div className="ob-directory">{featured.map(slug=>all.find(t=>t.slug===slug)).filter(Boolean).map(renderTool)}</div></section>{recent.length>0&&<section className="ob-section"><h2>Recently used</h2><div className="ob-directory">{recent.map(renderTool)}</div></section>}{favorites.length>0&&<section className="ob-section"><h2>Saved tools</h2><div className="ob-directory">{all.filter(t=>favorites.includes(t.slug)).map(renderTool)}</div></section>}</>}
  <section className="ob-section">{query||category?<><h2>{query?'Search results':names[category]||'Tools'}</h2><p className="ob-muted" role="status">{visible.length} tools found</p><div className="ob-directory">{visible.map(renderTool)}</div>{!visible.length&&<p>No matching tools. Try another search.</p>}</>:categories.map(cat=><div key={cat} className="ob-category" data-ob-category={cat}><div className="ob-section-heading"><h2>{names[cat]}</h2><Link to={`/tools?category=${cat}`}>View all <ArrowRight size={15}/></Link></div><div className="ob-directory">{all.filter(t=>t.category===cat).slice(0,6).map(renderTool)}</div></div>)}</section>
  {!query&&!category&&<><UpcomingFestivals/><SupportCheckoutSection/></>}
 </main><ToolsHomeFooter/></div>;
}
