import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api, errMsg } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Button, Card, Field, Input } from '../components/ui';
import { Logo } from '../components/Logo';
import { t } from '../i18n';

function Frame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><Link to="/"><Logo /></Link></div>
        <Card className="rise !p-7"><h1 className="mb-5 text-2xl font-extrabold text-navy-800">{title}</h1>{children}</Card>
      </div>
    </div>
  );
}
const home = (role: string) => (['PARENT', 'ELEVE'].includes(role) ? '/parent' : role === 'ENSEIGNANT' ? '/enseignant' : '/admin');

export function Login() {
  const { me, refresh } = useAuth(); const nav = useNavigate();
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (me) return <Navigate to={home(me.user.role)} replace />;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(''); setBusy(true);
    const f = new FormData(e.currentTarget);
    try { await api('/auth/login', { body: { email: f.get('email'), password: f.get('password') } }); await refresh(); nav('/'); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <Frame title={t('auth.loginTitle')}>
      <form onSubmit={submit} className="space-y-4">
        {err && <Alert>{err}</Alert>}
        <Field label={t('auth.email')}><Input name="email" type="email" autoComplete="email" required /></Field>
        <Field label={t('auth.password')}><Input name="password" type="password" autoComplete="current-password" required /></Field>
        <Button type="submit" busy={busy} className="w-full">{t('nav.login')}</Button>
        <div className="flex justify-between text-sm"><Link className="text-navy-700 underline" to="/mot-de-passe-oublie">{t('auth.forgot')}</Link><Link className="font-semibold text-navy-700 underline" to="/inscription">{t('nav.register')}</Link></div>
      </form>
    </Frame>
  );
}

export function Register() {
  const { me, refresh } = useAuth(); const nav = useNavigate();
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const justRegistered = useRef(false);
  if (me && !justRegistered.current) return <Navigate to={home(me.user.role)} replace />;
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(''); setBusy(true);
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try { await api('/auth/register', { body: { ...f, phone: f.phone || undefined } }); justRegistered.current = true; await refresh(); nav('/parent/enfants'); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <Frame title={t('auth.registerTitle')}>
      <form onSubmit={submit} className="space-y-4">
        {err && <Alert>{err}</Alert>}
        <div className="grid grid-cols-2 gap-3"><Field label={t('auth.firstName')}><Input name="firstName" required autoComplete="given-name" /></Field><Field label={t('auth.lastName')}><Input name="lastName" required autoComplete="family-name" /></Field></div>
        <Field label={t('auth.email')}><Input name="email" type="email" required autoComplete="email" /></Field>
        <Field label={t('auth.phone')}><Input name="phone" type="tel" autoComplete="tel" placeholder="+229 …" /></Field>
        <Field label={t('auth.password')} hint={t('auth.passwordHint')}><Input name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
        <Button type="submit" busy={busy} variant="gold" className="w-full">Créer mon compte</Button>
        <p className="text-center text-sm text-slate-600">Déjà un compte ? <Link className="font-semibold text-navy-700 underline" to="/connexion">{t('nav.login')}</Link></p>
        <p className="text-xs text-slate-500">En créant un compte, vous acceptez la <Link className="underline" to="/confidentialite">politique de confidentialité</Link>.</p>
      </form>
    </Frame>
  );
}

export function Forgot() {
  const [sent, setSent] = useState<string | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { const r = await api<{ message: string; devToken?: string }>('/auth/forgot-password', { body: { email: new FormData(e.currentTarget).get('email') } }); setSent(r.message + (r.devToken ? ` [mode développement] /reinitialiser?token=${r.devToken}` : '')); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <Frame title="Mot de passe oublié">
      {sent ? <Alert kind="success">{sent}</Alert> : (
        <form onSubmit={submit} className="space-y-4">{err && <Alert>{err}</Alert>}
          <Field label={t('auth.email')}><Input name="email" type="email" required /></Field>
          <Button type="submit" busy={busy} className="w-full">Envoyer le lien</Button></form>)}
      <p className="mt-4 text-center text-sm"><Link className="underline" to="/connexion">{t('common.back')}</Link></p>
    </Frame>
  );
}

export function Reset() {
  const [sp] = useSearchParams(); const nav = useNavigate();
  const [err, setErr] = useState(''); const [done, setDone] = useState(false); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await api('/auth/reset-password', { body: { token: sp.get('token'), password: new FormData(e.currentTarget).get('password') } }); setDone(true); setTimeout(() => nav('/connexion'), 1800); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <Frame title="Nouveau mot de passe">
      {done ? <Alert kind="success">Mot de passe modifié. Redirection vers la connexion…</Alert> : (
        <form onSubmit={submit} className="space-y-4">{err && <Alert>{err}</Alert>}
          <Field label="Nouveau mot de passe" hint={t('auth.passwordHint')}><Input name="password" type="password" required minLength={8} autoComplete="new-password" /></Field>
          <Button type="submit" busy={busy} className="w-full">{t('common.save')}</Button></form>)}
    </Frame>
  );
}

export function Privacy() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 text-slate-700">
      <h1 className="text-3xl font-extrabold text-navy-800">Politique de confidentialité</h1>
      <Alert kind="info">Ce texte est un modèle de travail. Il doit être relu et validé par la direction (et un conseil juridique) avant la mise en production, notamment au regard de la loi béninoise sur la protection des données personnelles.</Alert>
      <h2 className="text-xl font-bold text-navy-800">Données concernées</h2>
      <p>Nous traitons les informations des parents (identité, coordonnées), des élèves (identité, scolarité, présences, résultats) et des paiements, uniquement pour la gestion de la scolarité et la communication avec les familles.</p>
      <h2 className="text-xl font-bold text-navy-800">Confidentialité des dossiers d'enfants</h2>
      <p>Chaque parent ne peut consulter que les dossiers des enfants auxquels il est officiellement rattaché. Les informations personnelles des élèves ne sont jamais affichées publiquement.</p>
      <h2 className="text-xl font-bold text-navy-800">Photos et vidéos</h2>
      <p>La photo ou la vidéo d'un mineur n'est publiée que si son parent a donné une autorisation explicite, que vous pouvez modifier à tout moment depuis « Mes enfants ».</p>
      <h2 className="text-xl font-bold text-navy-800">Vos droits</h2>
      <p>Vous pouvez demander l'accès, la rectification ou la suppression de vos données en contactant l'établissement.</p>
    </div>
  );
}
