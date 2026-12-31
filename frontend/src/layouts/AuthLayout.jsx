import { ArrowLeft } from 'lucide-react';
import { MealPicture } from '../components/MealPicture.jsx';
import { Logo } from './Logo.jsx';
import { useGoBack } from './ScreenBar.jsx';

export const AUTH_LINK = 'font-semibold text-wood-700 underline underline-offset-4';

// Food that circles the plate (and the logo on phones). Only for looks.
const ORBIT = ['🍛', '🫓', '🥗', '🍚', '🌶️', '🍋', '🥘', '🌿'];
// The strip that scrolls along the bottom of the green panel.
const STRIP = ['🍛 Dal & rice', '🫓 Fresh rotis', '🥘 Sabzi of the day', '🍚 Pulao', '🥗 Kosambari', '🍮 Sweets', '🏠 From home kitchens', '🛵 Delivered warm'];

/** A title ending in an emoji gets the emoji waving, like a hello. */
function Title({ text }) {
  const [, words, emoji] = text.match(/^(.*\s)(\p{Extended_Pictographic}\S*)$/u) ?? [];
  if (!emoji) return text;
  return <>{words}<span className="wave" aria-hidden="true">{emoji}</span></>;
}

const Orbit = ({ className }) => (
  <div className={`orbit ${className}`} aria-hidden="true">
    {ORBIT.map((emoji, index) => (
      <span key={emoji} style={{ '--a': `${(360 / ORBIT.length) * index}deg` }}><i>{emoji}</i></span>
    ))}
  </div>
);

/** The form in a floating card, next to a green panel with the meal on desktop and under it on phones. */
export function AuthLayout({ title, subtitle, children, footer }) {
  const goBack = useGoBack('/');
  return (
    <main className="min-h-dvh bg-wood-50 md:grid md:grid-cols-[1.1fr_1fr] md:gap-4 md:p-4">
      <section className="auth-panel safe-top relative flex flex-col overflow-hidden rounded-b-[2.5rem] pb-12 text-white md:sticky md:top-4 md:h-[calc(100dvh-2rem)] md:rounded-[2.5rem] md:p-10 md:pb-0">
        <button type="button" onClick={goBack} aria-label="Back"
          className="tap absolute left-1.5 top-1.5 z-10 grid size-12 place-items-center rounded-full md:hidden">
          <ArrowLeft aria-hidden="true" />
        </button>
        {/* Phones: the logo with food circling it. */}
        <div className="relative mx-auto grid h-56 w-56 place-items-center md:hidden">
          <Orbit className="orbit-small" />
          <div className="auth-pop"><Logo className="h-24" maxWidth="max-w-64" /></div>
        </div>
        {/* Desktop: logo, the plate with food circling it, then a big line. */}
        <div className="auth-pop hidden md:block"><Logo className="h-20 lg:h-24 [@media(max-height:720px)]:h-16" maxWidth="max-w-72" /></div>
        <div className="hidden md:block">
          <p className="auth-rise mt-4 inline-flex rounded-full bg-gold-400 [@media(max-height:720px)]:mt-2 px-4 py-1 font-display text-lg font-bold" style={{ '--i': 0 }}>Order now.</p>
        </div>
        <div className="auth-stage relative hidden min-h-0 flex-1 place-items-center md:grid">
          <Orbit className="orbit-big" />
          <div className="auth-plate relative">
            <MealPicture steam photoClass="mx-auto w-full" drawingClass="mx-auto w-full" />
          </div>
        </div>
        <p className="auth-rise hidden max-w-lg pb-6 font-display text-4xl font-bold leading-[1.05] md:block xl:text-5xl" style={{ '--i': 1 }}>
          Homemade meals, <span className="text-gold-300">made with love.</span>
        </p>
        <div className="marquee -mx-10 hidden border-t border-white/10 bg-black/15 py-3 md:block" aria-hidden="true">
          <div>{[...STRIP, ...STRIP].map((item, index) => <span key={index}>{item}</span>)}</div>
        </div>
      </section>
      <section className="safe-bottom relative -mt-8 flex flex-col px-4 pb-8 md:mt-0 md:justify-center md:px-8 md:pb-0">
        <div className="auth-card mx-auto w-full max-w-md rounded-4xl p-6 shadow-card md:p-9">
          <div className="auth-stagger">
            <h1 className="text-3xl md:text-4xl" aria-label={title}><Title text={title} /></h1>
            <p className="mt-1 text-lg text-muted">{subtitle}</p>
            <div className="auth-form mt-6">{children}</div>
            <div className="mt-6 text-center text-lg">{footer}</div>
          </div>
        </div>
      </section>
    </main>
  );
}
