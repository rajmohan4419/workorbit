import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Search } from 'lucide-react';
import { useAccountSession } from '../../lib/monetization/useAccountSession';
import { OrbitBoardIcon } from '../brand/OrbitBoardIcon';

const links = [
  ['All tools','/tools'],
  ['File tools','/tools?category=Everyday'],
  ['Developer','/tools?category=Developer'],
  ['Calculators','/tools?category=Finance'],
  ['Business','/tools?category=Business'],
];

export function ToolsHomeHeader({ visitorCount }) {
  const { session, loading } = useAccountSession();
  const signedIn = session && !session.user?.is_anonymous;
  const location = useLocation();
  const [open,setOpen] = useState(false);
  const accountLabel = loading || signedIn ? 'Account' : 'Sign up / Sign in';
  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:text-slate-900 focus:p-3">Skip to content</a>
      <header className="ob-header border-b border-[var(--orbit-border)] bg-[var(--orbit-surface)]">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8 flex h-16 items-center gap-6">
          <Link to="/" className="flex shrink-0 items-center gap-2 text-xl font-bold tracking-tight" aria-label="OrbitBoard home"><OrbitBoardIcon size={27}/><span>OrbitBoard</span></Link>
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-5 flex-1 text-sm font-medium">
            {links.map(([name,to]) => <Link key={to} to={to} aria-current={location.pathname+location.search===to?'page':undefined} className="text-stone-600 dark:text-stone-300 hover:text-accent-600 aria-[current=page]:text-accent-700 dark:aria-[current=page]:text-accent-300">{name}</Link>)}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/tools" aria-label="Find tools" className="hidden sm:flex items-center justify-center w-10 h-10 hover:bg-stone-100 dark:hover:bg-stone-800"><Search size={19}/></Link>
            <Link to="/account" className="border border-[var(--orbit-border)] rounded-md px-3 py-2 text-xs sm:text-sm font-medium whitespace-nowrap">{accountLabel}</Link>
            <button type="button" className="lg:hidden flex items-center justify-center w-11 h-11" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls="ob-mobile-nav" onClick={()=>setOpen(!open)}>{open?<X size={21}/>:<Menu size={21}/>}</button>
          </div>
        </div>
        {open && <nav id="ob-mobile-nav" aria-label="Mobile navigation" className="lg:hidden border-t border-[var(--orbit-border)] px-4 py-2">{links.map(([name,to])=><Link key={to} to={to} onClick={()=>setOpen(false)} className="block py-3 text-sm border-b border-[var(--orbit-border)] last:border-0">{name}</Link>)}</nav>}
        {typeof visitorCount==='number' && Number.isFinite(visitorCount) && <span className="sr-only">{visitorCount.toLocaleString()} sessions</span>}
      </header>
    </>
  );
}
export default ToolsHomeHeader;
