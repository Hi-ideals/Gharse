import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronRight, FileText, KeyRound, LogOut, MapPin, MessageCircleQuestion } from 'lucide-react';
import { Link } from 'react-router';
import { meQuery } from '../api/mine.js';
import { MenuList, MenuRow } from '../components/MenuList.jsx';
import { InstallRow } from '../components/InstallPopup.jsx';
import { PushRow } from '../components/PushAlerts.jsx';
import { MealPicture } from '../components/MealPicture.jsx';
import { Button } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useLogout } from '../hooks/useLogout.js';
import { useTitle } from '../hooks/useTitle.js';

export function AccountPage() {
  useTitle('Account');
  const { user } = useAuth();
  return (
    <div className="md:mx-auto md:max-w-2xl md:px-6 md:pt-10">
      {user ? <Profile /> : <Welcome />}
      <Menu />
    </div>
  );
}

function Profile() {
  const { user } = useAuth();
  const { data: me } = useQuery(meQuery());
  return (
    <header className="safe-top rounded-b-4xl bg-wood-800 px-5 pb-7 text-white md:rounded-4xl">
      <div className="flex items-center gap-4 pt-7">
        <span className="grid size-18 shrink-0 place-items-center rounded-full bg-gold-400 font-display text-4xl font-bold text-white" aria-hidden="true">
          {user.fullName[0].toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl">{user.fullName}</h1>
          <p className="truncate text-wood-100">{me ? me.email : '\u00a0'}</p>
          <p className="text-wood-100">{me ? me.phone : '\u00a0'}</p>
        </div>
      </div>
    </header>
  );
}

const PERKS = [
  { emoji: '🏠', text: 'Home cooks near you' },
  { emoji: '⏰', text: 'Order ahead' },
  { emoji: '🛵', text: 'Brought to your door' },
];

const Welcome = () => (
  <>
    <header className="safe-top relative overflow-hidden rounded-b-4xl bg-wood-800 px-5 pb-7 text-center text-white md:rounded-4xl">
      <div className="pointer-events-none absolute -left-16 -top-16 size-56 rounded-full bg-wood-700/60" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-20 -right-14 size-64 rounded-full bg-wood-900/50" aria-hidden="true" />
      <div className="relative mx-auto mt-8 grid size-52 place-items-center">
        <span className="welcome-glow absolute inset-2 rounded-full bg-gold-300/25 blur-2xl" aria-hidden="true" />
        <MealPicture photoClass="welcome-plate relative w-52" drawingClass="welcome-plate relative w-56" />
      </div>
      <div className="relative">
        <h1 className="mt-3 text-3xl">Good food needs a name 😋</h1>
        <p className="mt-1.5 text-lg text-wood-100">Log in to order home-cooked food ahead.</p>
        <ul className="mt-5 flex justify-center gap-2">
          {PERKS.map(({ emoji, text }) => (
            <li key={text} className="flex flex-1 flex-col items-center gap-1 rounded-2xl bg-white/10 px-2 py-2.5 text-sm leading-tight text-wood-100">
              <span className="text-xl" aria-hidden="true">{emoji}</span>
              {text}
            </li>
          ))}
        </ul>
        <div className="mt-6 grid gap-3">
          <Button to="/login" className="w-full">Log in</Button>
          <Button to="/register" variant="outline" className="w-full">New here? Sign up</Button>
        </div>
      </div>
    </header>
    <section className="mx-4 mt-6 md:mx-0" aria-labelledby="join-title">
      <h2 id="join-title" className="px-1 text-xl">Earn with Gharse</h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <JoinTile to="/register?next=/seller" emoji="🍲" title="Sell your food" note="Cook at home, sell nearby" tone="bg-gold-100" />
        <JoinTile to="/register?as=delivery" emoji="🛵" title="Deliver with us" note="Earn on every order" tone="bg-leaf-50" />
      </div>
    </section>
  </>
);

const JoinTile = ({ to, emoji, title, note, tone }) => (
  <Link to={to} viewTransition className={`tap flex flex-col rounded-3xl p-4 shadow-card ${tone}`}>
    <span className="grid size-12 place-items-center rounded-2xl bg-white text-2xl" aria-hidden="true">{emoji}</span>
    <span className="mt-3 font-display text-lg font-semibold leading-tight">{title}</span>
    <span className="mt-0.5 text-sm leading-snug text-muted">{note}</span>
    <span className="mt-2 flex items-center gap-1 text-sm font-semibold text-wood-700">
      Start <ChevronRight className="size-4" aria-hidden="true" />
    </span>
  </Link>
);

function Menu() {
  const { user } = useAuth();
  const [logOut, isLeaving] = useLogout();
  return (
    <div className="m-4 md:mx-0 has-[>div:empty]:hidden">
      <MenuList>
        {user && <MenuRow to="/account/addresses" Icon={MapPin}>My addresses</MenuRow>}
        {user && <MenuRow to="/notifications" Icon={Bell}>Notifications</MenuRow>}
        {user && <PushRow />}
        {user && <MenuRow to="/help" Icon={MessageCircleQuestion}>Help</MenuRow>}
        {user && <MenuRow to="/account/password" Icon={KeyRound}>Change password</MenuRow>}
        <InstallRow />
        <MenuRow to="/terms" Icon={FileText}>Terms &amp; Conditions</MenuRow>
        {user && <MenuRow Icon={LogOut} onClick={logOut} disabled={isLeaving}>Log out</MenuRow>}
      </MenuList>
    </div>
  );
}
