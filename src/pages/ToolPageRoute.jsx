import { lazy, Suspense } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { TOOLS, SLUG_REDIRECTS } from '../data/toolCatalog';
import { TOOL_CONTENT } from '../data/toolContent';
import toolVariants from '../data/toolVariants.json';
import { loadToolPage } from '../lib/toolPageLoader';
import { ToolsHomeHeader } from '../components/toolsHome/ToolsHomeHeader';
import { ToolsHomeFooter } from '../components/toolsHome/ToolsHomeSections';
import { QuickAccessLeftSidebar } from '../components/layout/QuickAccessLeftSidebar';
import NotFound from './NotFound';

const ToolPage = lazy(loadToolPage);

function ToolShell({ tool, info }) {
  return (
    <div className="orbit-light orbit-tool min-h-screen bg-[var(--orbit-canvas)] text-stone-800 dark:text-stone-100 transition-colors flex">
      <QuickAccessLeftSidebar />
      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <ToolsHomeHeader />

          <main id="main-content">
            <section className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 pb-4">
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400"><Link to="/">Home</Link><span>/</span><Link to={`/tools?category=${tool.category}`}>{tool.category}</Link><span>/</span><span>{tool.name}</span></nav>
              <h1 className="mt-4 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">{info?.h1 || tool.name}</h1>
              <p className="mt-2 text-sm sm:text-base leading-relaxed max-w-3xl text-stone-600 dark:text-stone-300">{info?.intro || tool.description}</p>
              <div className="mt-4 flex gap-2 border-t border-[var(--orbit-border)] pt-3"><div className="h-11 w-24 rounded-xl skeleton-shimmer" /><div className="h-11 w-24 rounded-xl skeleton-shimmer" /></div>
            </section>

            <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pb-10">
              <section className="rounded-2xl border border-[var(--orbit-border)] bg-white dark:bg-stone-900 p-4 sm:p-6 shadow-sm transition-colors">
                <div className="mb-5 flex flex-wrap gap-2">
                  <div className="h-9 w-24 rounded-xl skeleton-shimmer" />
                  <div className="h-9 w-20 rounded-xl skeleton-shimmer" />
                </div>
                <div className="space-y-4">
                  <div className="h-8 w-40 rounded-lg skeleton-shimmer" />
                  <div className="h-12 w-full rounded-xl skeleton-shimmer" />
                  <div className="h-12 w-full rounded-xl skeleton-shimmer" />
                  <div className="h-10 w-28 rounded-xl skeleton-shimmer" />
                </div>
              </section>

            </div>
          </main>
        </div>

        <ToolsHomeFooter />
      </div>
    </div>
  );
}

export default function ToolPageRoute() {
  const { slug } = useParams();
  const variant = toolVariants.find(v => v.slug === slug);
  const baseTool = variant ? TOOLS.find(item => item.slug === variant.baseToolSlug) : null;
  const tool = variant
    ? {
        ...baseTool,
        slug: variant.slug,
        name: variant.name,
        description: variant.description,
        category: variant.category || baseTool?.category || 'Finance',
        status: 'live',
        isVariant: true,
      }
    : TOOLS.find(item => item.slug === slug);

  const baseInfo = variant ? TOOL_CONTENT[variant.baseToolSlug] : null;
  const info = variant
    ? {
        ...baseInfo,
        title: variant.name,
        metaDescription: variant.description,
        intro: variant.intro,
        h1: variant.name,
        faq: variant.faq,
      }
    : TOOL_CONTENT[slug];

  if (!tool && SLUG_REDIRECTS[slug]) {
    return <Navigate to={`/tools/${SLUG_REDIRECTS[slug]}`} replace />;
  }

  if (!tool || tool.status !== 'live') {
    return <NotFound />;
  }

  return (
    <Suspense fallback={<ToolShell tool={tool} info={info} />}>
      <ToolPage />
    </Suspense>
  );
}
