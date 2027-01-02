import { TERMS, TERMS_UPDATED } from '../content/terms.js';

/** The terms, or only the parts named in `parts`, in that order. */
export function TermsText({ parts = TERMS.map((part) => part.id), compact = false }) {
  const shown = parts.map((id) => TERMS.find((part) => part.id === id)).filter(Boolean);
  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted">Last updated {TERMS_UPDATED}</p>
      {shown.map((part) => (
        <section key={part.id} id={part.id} aria-labelledby={`${part.id}-title`} className="scroll-mt-24">
          <h2 id={`${part.id}-title`} className={compact ? 'text-2xl' : 'text-3xl'}>
            <span aria-hidden="true">{part.emoji}</span> {part.title}
          </h2>
          <p className="mt-1 text-muted">{part.intro}</p>
          <div className="mt-4 flex flex-col gap-5">
            {part.sections.map((section, index) => (
              <div key={section.heading}>
                <h3 className="text-xl">{index + 1}. {section.heading}</h3>
                <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 leading-relaxed marker:text-gold-400">
                  {section.points.map((point) => <li key={point}>{point}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
