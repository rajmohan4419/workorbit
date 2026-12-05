import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react';
import { ToolsHomeHeader } from '../components/toolsHome/ToolsHomeHeader';
import { ToolsHomeFooter } from '../components/toolsHome/ToolsHomeSections';

export default function TermsOfService() {
  useEffect(() => {
    document.title = 'Terms of Service | OrbitBoard';
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="orbit-light ob-site min-h-screen bg-[var(--orbit-canvas)] text-stone-800 dark:text-stone-100 transition-colors flex">

      <div className="flex-1 min-w-0 flex flex-col justify-between">
        <div>
          <ToolsHomeHeader />

        <div className="border-b border-[var(--orbit-border)] bg-[var(--orbit-canvas)] py-8 sm:py-10">
          <div className="max-w-4xl mx-auto px-4 sm:px-6">
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent-700 dark:text-accent-400 hover:underline mb-4">
              <ArrowLeft size={14} /> Back to OrbitBoard
            </Link>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent-700 dark:text-accent-400">
              <FileText size={16} /> Legal Terms & Conditions
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              Terms of Service
            </h1>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
              Last updated: December 2026 • Please read these terms carefully before using OrbitBoard.
            </p>
          </div>
        </div>

        <main id="main-content" className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <CheckCircle2 size={18} className="text-accent-600" />
              1. Acceptance of Terms
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-7">
              By accessing or using OrbitBoard (located at <code>https://orbitboard.in</code>), you agree to be bound by these Terms of Service and all applicable laws and regulations. If you do not agree with any of these terms, you are prohibited from using or accessing this site.
            </p>
          </section>

          <section className="space-y-4 border-t border-[var(--orbit-border)] pt-8">
            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <FileText size={18} className="text-accent-600" />
              2. Description of Utilities & Services
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-7">
              OrbitBoard provides a suite of free web-based utilities for career, business, financial calculations, document/image conversion, and developer workflows. The utilities run client-side in the user’s browser. We reserve the right to modify, update, or discontinue any tool or feature at any time without prior notice.
            </p>
          </section>

          <section className="space-y-4 border-t border-[var(--orbit-border)] pt-8">
            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <AlertTriangle size={18} className="text-amber-600" />
              3. Disclaimer of Financial, Tax & Legal Advice
            </h2>
            <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 text-sm leading-6 text-stone-700 dark:text-stone-300 space-y-2">
              <p>
                Calculations provided by financial, tax, salary, loan, and investment tools on OrbitBoard are for informational and educational estimation purposes only. They do not constitute official accounting, tax, or legal advice.
              </p>
              <p>
                Actual payroll deductions, tax liabilities, or loan amortization schedules may vary depending on official government regulations, individual employer policies, and specific contract terms. Always consult a certified financial planner, Chartered Accountant, or tax professional before making financial decisions.
              </p>
            </div>
          </section>

          <section className="space-y-4 border-t border-[var(--orbit-border)] pt-8">
            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <ShieldAlert size={18} className="text-accent-600" />
              4. Limitation of Liability
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-7">
              In no event shall OrbitBoard or its maintainers be liable for any damages (including, without limitation, damages for loss of data or profit, or due to business interruption) arising out of the use or inability to use the tools on OrbitBoard, even if notified orally or in writing of the possibility of such damage.
            </p>
          </section>

          <section className="space-y-4 border-t border-[var(--orbit-border)] pt-8">
            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
              5. Governing Law & Contact
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-7">
              These terms shall be governed by and construed in accordance with the laws of India. Any questions regarding these terms should be directed to <a href="mailto:support@orbitboard.in" className="text-accent-600 font-semibold underline">support@orbitboard.in</a>.
            </p>
          </section>
          <section id="widgets" className="space-y-4 border-t border-[var(--orbit-border)] pt-8">
            <h2 className="text-xl font-bold">6. Embeddable widgets — limited licence and acceptable use</h2>
            <p className="text-sm leading-7">Subject to these terms, OrbitBoard grants you a limited, non-exclusive, revocable, non-transferable licence to display its designated widgets using the official embed code on lawful websites you own or are authorised to manage. Commercial use on those websites is permitted under the applicable widget plan. All rights in the widget software, branding and service are reserved to their respective owners.</p>
            <p className="text-sm leading-7">You must retain visible OrbitBoard attribution and the terms link unless expressly authorised in writing or under a paid plan. You must not copy, mirror, rehost, redistribute, sublicense, resell or offer the widget software or embed service as your own product; nor modify the embed to hide attribution, circumvent access controls or usage limits, or falsely imply endorsement. Sharing the official public tool link and lawful use of individual calculation results are permitted.</p>
            <p className="text-sm leading-7">Do not use widgets for unlawful, fraudulent, deceptive, discriminatory or abusive activities, malware delivery, misleading financial claims, unauthorised collection of personal data, automated traffic inflation, or interference with OrbitBoard's infrastructure. Website operators are responsible for their own content, privacy notices, permissions and applicable legal obligations.</p>
            <p className="text-sm leading-7">Widgets are informational estimates, not professional advice or guaranteed outcomes. Do not rely on them as the sole basis for safety-critical, financial, tax or legal decisions. OrbitBoard may restrict or revoke access for misuse, security risks or breach of these terms, subject to applicable law. For licensing or abuse reports, contact <a href="mailto:support@orbitboard.in" className="underline">support@orbitboard.in</a>.</p>
          </section>
        </main>
      </div>

      <ToolsHomeFooter />
      </div>
    </div>
  );
}
