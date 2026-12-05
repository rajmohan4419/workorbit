import { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Search, Sun, Moon, ChevronDown, ArrowRight, Files, Code2, Calculator, BriefcaseBusiness, LayoutGrid, UserRound } from 'lucide-react';
import NotificationCenter from '../feedback/NotificationCenter';
import { useAccountSession } from '../../lib/monetization/useAccountSession';
import { OrbitBoardIcon } from '../brand/OrbitBoardIcon';
import { LISTED_TOOLS } from '../../data/toolCatalog';

const groups = [
  { label:'All tools', icon:LayoutGrid, category:'All', slugs:['experience','image-compressor','emi','percentage','gst-invoice-generator','pdf-merge','json-formatter'] },
  { label:'File tools', icon:Files, category:'Files', slugs:['image-compressor','image-resizer','gif-maker','video-to-gif','pdf-merge','pdf-compressor','image-to-pdf','pdf-to-jpg'] },
  { label:'Developer', icon:Code2, category:'Developer', slugs:['json-formatter','diff-checker','html-viewer','base64','jwt-decoder','uuid-generator','password-generator','unix-timestamp'] },
  { label:'Calculators', icon:Calculator, category:'Calculators', slugs:['emi','percentage','experience','area-converter','weight-converter','income-tax-india','fd-maturity-calculator','ctc-to-inhand','gst'] },
  { label:'Business', icon:BriefcaseBusiness, category:'Business', slugs:['gst-invoice-generator','hsn-sac-search','bank-reconciliation','excel-engine','invoice-aging-report','saas-pricing-calculator'] },
];
const catalogueUrl = group => group.category === 'All' ? '/tools' : '/tools?category='+group.category;
const toolBySlug = new Map(LISTED_TOOLS.map(tool => [tool.slug, tool]));

function ToolLinks({ group, onNavigate }) {
  return <>
    <p className="px-3 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">Top tools</p>
    <div className="grid grid-cols-1 gap-0.5">
      {group.slugs.map(slug => {
        const tool = toolBySlug.get(slug);
        return tool && <Link key={slug} to={'/tools/'+slug} onClick={onNavigate} className="block rounded-lg px-3 py-2.5 text-sm font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-accent-600">{tool.name}</Link>;
      })}
    </div>
    <div className="mt-2 border-t border-[var(--orbit-border)] pt-2">
      <Link to={catalogueUrl(group)} onClick={onNavigate} className="flex items-center justify-between gap-2 rounded-lg bg-accent-50 dark:bg-accent-950/50 px-3 py-3 text-sm font-semibold text-accent-700 dark:text-accent-300">{group.category==='All'?'View all tools':group.category==='Business'?'View all business tools':group.category==='Developer'?'View all developer tools':'View all '+group.label.toLowerCase()} <ArrowRight size={16} aria-hidden="true"/></Link>
      {group.category==='Calculators' && <Link to="/tools?category=Career" onClick={onNavigate} className="block rounded-lg px-3 py-2 text-sm text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800">All career calculators</Link>}
    </div>
  </>;
}

export function ToolsHomeHeader({ visitorCount }) {
  const { session, loading } = useAccountSession();
  const signedIn = session && !session.user?.is_anonymous;
  const location = useLocation();
  const [open,setOpen] = useState(false);
  const [active,setActive] = useState(null);
  const headerRef = useRef(null);
  const triggerRefs = useRef({});
  const [isDark,setIsDark] = useState(()=>{try{return localStorage.getItem('orbitboard:theme')==='dark'||document.documentElement.classList.contains('dark');}catch{return false;}});
  useEffect(()=>{document.documentElement.classList.toggle('dark',isDark);try{localStorage.setItem('orbitboard:theme',isDark?'dark':'light');}catch{/* storage unavailable */}},[isDark]);
  useEffect(()=>{
    const outside = event => { if (!headerRef.current?.contains(event.target)) { setActive(null); setOpen(false); } };
    const escape = event => { if (event.key==='Escape') { if(active!==null) triggerRefs.current[(open?'mobile-':'desktop-')+active]?.focus(); setActive(null); if(active===null)setOpen(false); } };
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[active,open]);
  const close = ()=>{setActive(null);setOpen(false);};
  const accountLabel = loading || signedIn ? 'Account' : 'Sign up / Sign in';
  const selected = group => location.pathname+location.search===catalogueUrl(group) || (location.pathname.startsWith('/tools/') && group.category!=='All' && group.slugs.includes(location.pathname.split('/')[2]));
  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:text-slate-900 focus:p-3">Skip to content</a>
      <header ref={headerRef} className="ob-header relative z-40 border-b border-[var(--orbit-border)] bg-[var(--orbit-surface)] shadow-sm">
        <div className="mx-auto max-w-[1280px] px-3 sm:px-6 flex min-h-16 items-center gap-2 lg:gap-4">
          <Link to="/" onClick={close} className="flex shrink-0 items-center gap-2 text-base sm:text-xl font-bold tracking-tight" aria-label="OrbitBoard home"><OrbitBoardIcon size={29}/><span>OrbitBoard</span></Link>
          <nav aria-label="Primary navigation" className="hidden xl:flex items-center gap-1 flex-1 text-sm font-medium">
            {groups.map((group,i)=><div key={group.label} className="relative">
              <button ref={node=>{triggerRefs.current['desktop-'+i]=node;}} type="button" aria-expanded={active===i&&!open} aria-controls={'ob-desktop-group-'+i} onClick={()=>{setOpen(false);setActive(active===i?null:i);}} className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 whitespace-nowrap transition-colors ${selected(group)||active===i?'bg-accent-50 text-accent-700 dark:bg-accent-950/50 dark:text-accent-300':'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'}`}>
                {group.label}<ChevronDown size={14} aria-hidden="true" className={active===i?'rotate-180':''}/>
              </button>
              <div id={'ob-desktop-group-'+i} hidden={active!==i||open} className="absolute left-0 top-full mt-2 w-[300px] max-h-[70vh] overflow-y-auto rounded-xl border border-[var(--orbit-border)] bg-[var(--orbit-surface)] p-2 shadow-xl">
                <div className="flex items-center gap-2 px-3 py-2 font-semibold"><group.icon size={18} aria-hidden="true" className="text-accent-600"/>{group.label}</div>
                <ToolLinks group={group} onNavigate={close}/>
              </div>
            </div>)}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Link to="/tools" onClick={close} aria-label="Find tools" className="hidden sm:flex items-center justify-center w-10 h-10 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"><Search size={19}/></Link>
            <button type="button" onClick={()=>setIsDark(v=>!v)} className="flex shrink-0 items-center justify-center w-10 h-10 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800" aria-label={isDark?'Switch to light mode':'Switch to dark mode'}>{isDark?<Sun size={18}/>:<Moon size={18}/>}</button>
            <NotificationCenter owner={signedIn?session.user.id:null} loading={loading}/>
            <Link to="/account" aria-label={accountLabel} onClick={close} className="border border-[var(--orbit-border)] rounded-lg px-2 sm:px-3 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap hover:bg-stone-100 dark:hover:bg-stone-800"><span className="hidden sm:inline">{accountLabel}</span><UserRound size={18} className="sm:hidden" aria-hidden="true"/></Link>
            <button type="button" className="xl:hidden flex items-center justify-center w-10 h-11 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls="ob-mobile-nav" onClick={()=>{setOpen(!open);setActive(null);}}>{open?<X size={21}/>:<Menu size={21}/>}</button>
          </div>
        </div>
        <nav id="ob-mobile-nav" hidden={!open} aria-label="Mobile navigation" className="xl:hidden max-h-[75vh] overflow-y-auto border-t border-[var(--orbit-border)] px-4 py-2">
          {groups.map((group,i)=><div key={group.label} className="border-b border-[var(--orbit-border)] last:border-0">
            <button ref={node=>{triggerRefs.current['mobile-'+i]=node;}} type="button" aria-expanded={active===i} aria-controls={'ob-mobile-group-'+i} onClick={()=>setActive(active===i?null:i)} className="flex w-full items-center justify-between gap-3 py-3 text-sm font-semibold">
              <span className="flex items-center gap-2"><group.icon size={18} aria-hidden="true"/>{group.label}</span><ChevronDown size={16} aria-hidden="true" className={active===i?'rotate-180':''}/>
            </button>
            <div id={'ob-mobile-group-'+i} hidden={active!==i} className="pb-3"><ToolLinks group={group} onNavigate={close}/></div>
          </div>)}
        </nav>
        {typeof visitorCount==='number' && Number.isFinite(visitorCount) && <span className="sr-only">{visitorCount.toLocaleString()} sessions</span>}
      </header>
    </>
  );
}
export default ToolsHomeHeader;
