import { useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Banknote, Coins, Receipt, Wallet, BookOpenCheck, CalendarCheck, ClipboardCheck, FileBadge, Library, Bell, Building2, CalendarDays, ClipboardList, FileText, GraduationCap, Home, LayoutDashboard, Layers, LogOut, Menu, Newspaper, ScrollText, ShieldCheck, Users, X, Baby, Mail, Images } from 'lucide-react';
import { Logo } from './Logo';
import { SPACE_HOME, useAuth } from '../lib/auth';
import { t } from '../i18n';
import { Button } from './ui';

export function PublicLayout() {
  const { me, space } = useAuth(); const dest = space ? SPACE_HOME[space] : '/'; const isStaff = space !== 'parent';
  const [open, setOpen] = useState(false);
  const links = [['/#ecole', t('nav.about')], ['/#enseignements', t('nav.levels')], ['/#actualites', t('nav.news')], ['/#contact', t('nav.contact')]];
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" aria-label="Accueil"><Logo /></Link>
          <nav className="hidden items-center gap-6 md:flex" aria-label="Navigation principale">
            {links.map(([h, l]) => <a key={h} href={h} className="font-medium text-slate-700 hover:text-navy-700">{l}</a>)}
            {me ? <Link to={dest}><Button size="sm">{isStaff ? t('nav.admin') : t('nav.parentSpace')}</Button></Link> : <>
              <Link to="/connexion" className="font-semibold text-navy-800">{t('nav.login')}</Link>
              <Link to="/inscription"><Button variant="gold" size="sm">{t('nav.register')}</Button></Link></>}
          </nav>
          <button className="md:hidden rounded-lg p-2 ring-1 ring-slate-300" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>{open ? <X /> : <Menu />}</button>
        </div>
        {open && (
          <nav className="space-y-1 border-t border-slate-200 bg-white px-4 py-3 md:hidden" onClick={() => setOpen(false)}>
            {links.map(([h, l]) => <a key={h} href={h} className="block rounded-lg px-3 py-3 font-medium hover:bg-slate-50">{l}</a>)}
            {me ? <Link to={dest} className="block rounded-lg bg-navy-800 px-3 py-3 text-center font-semibold text-white">{isStaff ? t('nav.admin') : t('nav.parentSpace')}</Link> : <>
              <Link to="/connexion" className="block rounded-lg px-3 py-3 font-semibold text-navy-800">{t('nav.login')}</Link>
              <Link to="/inscription" className="block rounded-lg bg-gold-500 px-3 py-3 text-center font-semibold text-navy-900">{t('nav.register')}</Link></>}
          </nav>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="bg-navy-900 py-8 text-sm text-navy-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4">
          <Logo light />
          <p>© {new Date().getFullYear()} ENFANTS BÉNIS Schools — Bénin · <Link className="underline" to="/confidentialite">Politique de confidentialité</Link> · <Link className="underline" to="/conditions">Conditions</Link></p>
        </div>
      </footer>
    </div>
  );
}

type Item = { to: string; label: string; icon: ReactNode; end?: boolean; perm?: string };
function Shell({ items, title, children }: { items: Item[]; title: string; children?: ReactNode }) {
  const { me, logout, can } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const visible = items.filter((i) => !i.perm || can(i.perm));
  const bar = (
    <nav className="space-y-1" aria-label={title} onClick={() => setOpen(false)}>
      {visible.map((i) => (
        <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 font-medium transition ${isActive ? 'bg-gold-500 text-navy-900' : 'text-navy-100 hover:bg-navy-700'}`}>
          {i.icon}{i.label}
        </NavLink>
      ))}
    </nav>
  );
  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 bg-navy-800 p-4 lg:block">
        <Link to="/" className="mb-6 block"><Logo light /></Link>{bar}
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <button className="rounded-lg p-2 ring-1 ring-slate-300 lg:hidden" onClick={() => setOpen(true)} aria-label="Menu"><Menu /></button>
          <span className="hidden font-semibold text-navy-800 lg:block">{title}</span>
          <div className="flex items-center gap-3">
            <span className="hidden text-right text-sm leading-tight sm:block"><b>{me?.user.firstName} {me?.user.lastName}</b><br /><span className="text-slate-500">{t(`role.${me?.user.role}`)}</span></span>
            <Button variant="ghost" size="sm" onClick={async () => { await logout(); nav('/'); }} aria-label={t('nav.logout')}><LogOut className="h-4 w-4" /><span className="hidden sm:inline">{t('nav.logout')}</span></Button>
          </div>
        </header>
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-navy-800 p-4"><div className="mb-6 flex items-center justify-between"><Logo light /><button onClick={() => setOpen(false)} className="text-white" aria-label="Fermer"><X /></button></div>{bar}</div></div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children ?? <Outlet />}</main>
      </div>
    </div>
  );
}

const ic = 'h-5 w-5 shrink-0';
export const AdminLayout = () => (
  <Shell title="Administration" items={[
    { to: '/admin', label: 'Tableau de bord', icon: <LayoutDashboard className={ic} />, end: true, perm: 'students.read' },
    { to: '/admin/inscriptions', label: 'Inscriptions', icon: <ClipboardList className={ic} />, perm: 'applications.review' },
    { to: '/admin/eleves', label: 'Élèves', icon: <GraduationCap className={ic} />, perm: 'students.read' },
    { to: '/admin/classes', label: 'Classes et niveaux', icon: <Layers className={ic} />, perm: 'structure.manage' },
    { to: '/admin/annees', label: 'Années scolaires', icon: <CalendarDays className={ic} />, perm: 'structure.manage' },
    { to: '/admin/matieres', label: 'Matières et enseignants', icon: <Library className={ic} />, perm: 'structure.manage' },
    { to: '/admin/periodes', label: 'Périodes et calcul', icon: <BookOpenCheck className={ic} />, perm: 'structure.manage' },
    { to: '/admin/bulletins', label: 'Bulletins', icon: <FileBadge className={ic} />, perm: 'grades.validate' },
    { to: '/admin/presences', label: 'Présences', icon: <ClipboardCheck className={ic} />, perm: 'attendance.write' },
    { to: '/admin/calendrier', label: 'Calendrier', icon: <CalendarCheck className={ic} /> },
    { to: '/admin/finances', label: 'Finances', icon: <Wallet className={ic} />, perm: 'finance.read' },
    { to: '/admin/factures', label: 'Factures', icon: <Receipt className={ic} />, perm: 'finance.read' },
    { to: '/admin/caisse', label: 'Caisse', icon: <Banknote className={ic} />, perm: 'finance.read' },
    { to: '/admin/frais', label: 'Barème des frais', icon: <Coins className={ic} />, perm: 'finance.read' },
    { to: '/admin/etablissements', label: 'Établissements', icon: <Building2 className={ic} /> },
    { to: '/admin/utilisateurs', label: 'Utilisateurs', icon: <Users className={ic} />, perm: 'users.manage' },
    { to: '/admin/actualites', label: 'Actualités', icon: <Newspaper className={ic} />, perm: 'content.manage' },
    { to: '/admin/reseau', label: 'Vue réseau', icon: <Building2 className={ic} />, perm: 'students.read' },
    { to: '/admin/galerie', label: 'Galerie', icon: <Images className={ic} />, perm: 'content.manage' },
    { to: '/admin/messages', label: 'Messages', icon: <Mail className={ic} />, perm: 'messages.send' },
    { to: '/admin/notifications', label: 'Notifications', icon: <Bell className={ic} /> },
    { to: '/admin/audit', label: "Journal d'audit", icon: <ScrollText className={ic} />, perm: 'audit.read' },
  ]} />
);
export const TeacherLayout = () => (
  <Shell title="Espace enseignant" items={[
    { to: '/enseignant', label: 'Mes classes', icon: <GraduationCap className={ic} />, end: true },
    { to: '/enseignant/calendrier', label: 'Calendrier', icon: <CalendarCheck className={ic} /> },
    { to: '/enseignant/messages', label: 'Messages', icon: <Mail className={ic} /> },
    { to: '/enseignant/notifications', label: 'Notifications', icon: <Bell className={ic} /> },
  ]} />
);
export const ParentLayout = () => (
  <Shell title="Espace parent" items={[
    { to: '/parent', label: 'Accueil', icon: <Home className={ic} />, end: true },
    { to: '/parent/enfants', label: 'Mes enfants', icon: <Baby className={ic} /> },
    { to: '/parent/inscriptions', label: 'Inscriptions', icon: <FileText className={ic} /> },
    { to: '/parent/calendrier', label: 'Calendrier', icon: <CalendarCheck className={ic} /> },
    { to: '/parent/messages', label: 'Messages', icon: <Mail className={ic} /> },
    { to: '/parent/notifications', label: 'Notifications', icon: <Bell className={ic} /> },
  ]} />
);
export { ShieldCheck };
