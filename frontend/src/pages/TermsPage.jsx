import { ArrowLeft, House } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { TERMS } from '../content/terms.js';
import { TermsText } from '../components/TermsText.jsx';
import { useTitle } from '../hooks/useTitle.js';
import { Page } from '../layouts/Page.jsx';

/** All of Gharse's terms on one page, with a jump to each part: /terms#customers and so on. */
export function TermsPage() {
  useTitle('Terms & Conditions');
  const navigate = useNavigate();
  // Back where the person came from, such as sign-up; opened on its own, home instead.
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { viewTransition: true }));
  const pill = 'tap inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-line bg-white px-4 font-semibold hover:border-wood-200';
  return (
    <Page title="Terms & Conditions" fallback="/">
      {/* Phones have the bar's back arrow; on a computer the page has no header, so these show there. */}
      <div className="mb-6 hidden gap-2 md:flex">
        <button type="button" onClick={back} className={pill}><ArrowLeft className="size-5" aria-hidden="true" /> Back</button>
        <Link to="/" viewTransition className={pill}><House className="size-5" aria-hidden="true" /> Home</Link>
      </div>
      <nav aria-label="Parts of the terms" className="scroll-row -mx-4 mb-6 gap-2 px-4 md:mx-0 md:flex-wrap md:px-0">
        {TERMS.map((part) => (
          <a key={part.id} href={`#${part.id}`}
            className="tap inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border-2 border-line bg-white px-4 font-semibold hover:border-wood-200">
            <span aria-hidden="true">{part.emoji}</span> {part.title}
          </a>
        ))}
      </nav>
      <div className="rounded-3xl bg-white p-5 shadow-card md:p-8">
        <TermsText />
      </div>
      <div className="mt-6 flex justify-center">
        <Link to="/" viewTransition className={pill}><House className="size-5" aria-hidden="true" /> Back to home</Link>
      </div>
    </Page>
  );
}
