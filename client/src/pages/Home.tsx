import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, GraduationCap, HeartHandshake, MapPin, Mail, Phone, ShieldCheck, Baby, Wrench, Smartphone, LineChart, Clock, CalendarDays, Hammer, UserPlus, FileCheck2, Wallet, MessagesSquare, ClipboardCheck, Images, BellRing, ChevronRight, Scissors, Check } from 'lucide-react';
import { api, fmtDate } from '../lib/api';
import { useAsync } from '../lib/useAsync';
import { Button, Card, Empty, Loadable } from '../components/ui';
import { t } from '../i18n';

interface School { id: string; name: string; address: string | null; city: string | null; phone: string | null; email: string | null; latitude: number | null; longitude: number | null; vitrine: { history?: string; vision?: string; values?: string; infrastructure?: string; hours?: string } }
interface Ann { id: string; title: string; body: string; kind: string; imageUrl: string | null; eventDate: string | null; createdAt: string }

interface Order { slug: string; icon: typeof Baby; title: string; tag: string; text: string; items: string[]; hours: string; tone: string }
const orders: Order[] = [
  { slug: 'maternelle', icon: Baby, title: 'Maternelle', tag: '2 niveaux', text: 'Éveil, langage et découverte dans un cadre bienveillant et sécurisant.', items: ['Maternelle 1', 'Maternelle 2'], hours: '8h30–11h30 · 15h00–17h00', tone: 'from-pink-500 to-orange-400' },
  { slug: 'primaire', icon: BookOpen, title: 'Primaire', tag: 'CI au CM2', text: 'Les fondamentaux de la lecture, de l\'écriture et du calcul, pour bien démarrer.', items: ['CI', 'CP', 'CE1', 'CE2', 'CM1', 'CM2'], hours: '7h00–12h00 · 14h30–17h00', tone: 'from-sky-500 to-blue-600' },
  { slug: 'secondaire', icon: GraduationCap, title: 'Secondaire général', tag: '6e à Tle', text: 'Du collège au lycée, avec les séries A, B, C et D pour préparer l\'examen et l\'avenir.', items: ['6e', '5e', '4e', '3e', '2nde', '1ère', 'Tle · séries A B C D'], hours: '7h00–12h00 · 14h30–17h00', tone: 'from-navy-600 to-navy-800' },
  { slug: 'technique', icon: Wrench, title: 'Enseignement technique', tag: 'Seconde à Terminale', text: 'Des filières tournées vers un métier, avec une solide base générale.', items: ['Comptabilité', 'Secrétariat', 'Mode', 'Génie civil', '1ère, 2ème, 3ème année (Compta/Secrétariat)'], hours: '7h00–12h00 · 14h30–17h00', tone: 'from-amber-500 to-orange-600' },
  { slug: 'professionnel', icon: Hammer, title: 'Formation professionnelle', tag: '3 ans · 7 métiers', text: 'Apprendre un métier avec ses mains, de la pratique dès la première année.', items: ['Maçonnerie', 'Couture', 'Broderie', 'Coiffure', 'Construction métallique', 'Tissage et tricotage', 'Joaillerie'], hours: '7h00–12h00 · 14h30–17h00', tone: 'from-emerald-500 to-teal-700' },
];
const defaultValues = ['Excellence', 'Rigueur', 'Bienveillance', 'Respect', 'Ouverture sur l\'avenir'];


function LevelPhoto({ o }: { o: Order }) {
  const [ok, setOk] = useState(true); const I = o.icon;
  return (
    <div className={`relative h-44 overflow-hidden bg-gradient-to-br ${o.tone}`}>
      {ok && <img src={`/brand/levels/${o.slug}.webp`} alt={o.title} loading="lazy" onError={() => setOk(false)} className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />}
      {!ok && <><div className="dots absolute inset-0" /><I className="absolute -bottom-4 -right-3 h-36 w-36 text-white/25" /></>}
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
      <span className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-navy-800 shadow"><I className="h-4 w-4" />{o.tag}</span>
      <h3 className="absolute bottom-3 left-4 right-4 text-xl font-extrabold text-white drop-shadow">{o.title}</h3>
    </div>
  );
}

const steps = [
  { icon: UserPlus, title: 'Créer son compte', text: 'Le parent se connecte (compte Pi dans Pi Browser) et renseigne ses enfants.' },
  { icon: FileCheck2, title: 'Inscrire son enfant', text: 'Demande en ligne, pièces jointes, suivi de l\'examen du dossier par le secrétariat.' },
  { icon: ClipboardCheck, title: 'Suivre la scolarité', text: 'Notes, bulletins, présences et calendrier, classe par classe.' },
  { icon: Wallet, title: 'Régler les frais', text: 'Factures, échéances, reçus PDF. Remises et moratoires accordés par la direction.' },
];
const features = [
  { icon: ClipboardCheck, title: 'Résultats et bulletins', text: 'Notes par matière, moyennes, bulletins validés par la direction.' },
  { icon: CalendarDays, title: 'Présences et calendrier', text: 'Absences, retards, examens et vacances sur un seul calendrier.' },
  { icon: Wallet, title: 'Frais et paiements', text: 'Situation financière claire, paiement en Pi, reçus téléchargeables.' },
  { icon: MessagesSquare, title: 'Messagerie école-parents', text: 'Échanges avec les enseignants et la direction, par ordre d\'enseignement.' },
  { icon: BellRing, title: 'Annonces et notifications', text: 'Réunions, événements, résultats : vous êtes prévenu au bon moment.' },
  { icon: Images, title: 'Galerie photos et vidéos', text: 'Les moments de l\'école, publiés avec le consentement des familles.' },
];

function Reveal({ children }: { children: React.ReactNode }) { return <div className="rise">{children}</div>; }

function Section({ id, title, kicker, children, tint }: { id?: string; title: string; kicker?: string; children: React.ReactNode; tint?: boolean }) {
  return (
    <section id={id} className={`scroll-mt-20 py-14 ${tint ? 'bg-white' : ''}`}>
      <div className="mx-auto max-w-6xl px-4">
        {kicker && <p className="text-sm font-bold uppercase tracking-widest text-gold-600">{kicker}</p>}
        <h2 className="mb-8 mt-1 text-3xl font-extrabold text-navy-800">{title}</h2>
        {children}
      </div>
    </section>
  );
}

function AnnList({ items, empty }: { items: Ann[]; empty: string }) {
  if (!items.length) return <Empty>{empty}</Empty>;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {items.map((a) => (
        <Card key={a.id} className="rise card-lift">
          {a.imageUrl && <img src={a.imageUrl} alt="" loading="lazy" className="mb-3 h-40 w-full rounded-xl object-cover" />}
          <p className="text-xs font-semibold text-slate-500">{fmtDate(a.eventDate ?? a.createdAt)}</p>
          <h3 className="mt-1 text-lg font-bold text-navy-800">{a.title}</h3>
          <p className="mt-2 line-clamp-4 text-slate-600">{a.body}</p>
        </Card>
      ))}
    </div>
  );
}

export default function Home() {
  const schools = useAsync(() => api<{ schools: School[] }>('/public/schools'));
  const anns = useAsync(() => api<{ announcements: Ann[] }>('/public/announcements'));
  const media = useAsync(() => api<{ media: { id: string; kind: string; url: string; caption: string | null }[] }>('/public/gallery'));
  const list = schools.data?.schools ?? [];
  const main = list[0];
  const by = (k: string) => (anns.data?.announcements ?? []).filter((a) => a.kind === k);

  return (
    <>
      <section className="hero-bg relative overflow-hidden text-white">
        <div className="dots absolute inset-0 opacity-60" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 pt-10 md:pt-16">
          <div className="grid items-center gap-8 md:grid-cols-[1.25fr_1fr]">
            <div className="rise text-center md:text-left">
              <p className="mx-auto inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-gold-400 ring-1 ring-white/15 md:mx-0">Bénin · De la maternelle au secondaire, technique et professionnel</p>
              <h1 className="mt-4 text-4xl font-extrabold leading-[1.1] sm:text-5xl lg:text-6xl">Apprendre, <span className="text-gold-400">grandir</span>, réussir<span className="text-gold-400">.</span></h1>
              <p className="mx-auto mt-5 max-w-xl text-lg text-navy-100 md:mx-0">Le Complexe scolaire <b className="text-white">Enfants Bénis</b> réunit en une seule application l'inscription, le suivi scolaire, la communication avec l'école et le règlement des frais.</p>
              <div className="mt-7 flex flex-wrap justify-center gap-3 md:justify-start">
                <Link to="/inscription"><Button variant="gold" className="shadow-lg shadow-black/20">Inscrire mon enfant</Button></Link>
                <Link to="/connexion"><Button variant="ghost">Accéder à mon espace</Button></Link>
              </div>
            </div>
            <div className="floaty mx-auto hidden w-64 md:block lg:w-72">
              <img src="/brand/logo.webp" alt="Logo ENFANTS BÉNIS Schools — Apprendre · Grandir · Réussir" className="w-full drop-shadow-[0_20px_40px_rgba(0,0,0,.45)]" />
            </div>
          </div>
          <figure className="relative mt-10 overflow-hidden rounded-t-[2rem] shadow-2xl shadow-black/40 ring-1 ring-white/20 md:rounded-t-[2.5rem]">
            <picture>
              <source media="(max-width: 640px)" srcSet="/brand/hero-mobile.webp" />
              <img src="/brand/hero.webp" alt="Élèves souriants du Complexe scolaire Enfants Bénis devant le bâtiment de l'école" className="aspect-[4/3] w-full object-cover object-top sm:aspect-[1254/487]" fetchPriority="high" />
            </picture>
            <img src="/brand/logo.webp" alt="" aria-hidden className="absolute left-4 top-4 h-16 w-16 rounded-full bg-white shadow-lg ring-2 ring-gold-400 md:hidden" />
          </figure>
        </div>
      </section>

      <section aria-label="L'école en bref" className="relative z-10 mx-auto -mt-1 max-w-6xl px-4">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-b-3xl bg-slate-200 shadow-xl ring-1 ring-slate-200 md:grid-cols-4">
          {[[`${list.length || 2} site${(list.length || 2) > 1 ? 's' : ''}`, 'ouvert' + ((list.length || 2) > 1 ? 's' : '') + ' à votre service'], ['Maternelle → Tle', 'général, technique, professionnel'], ['7 métiers', 'en formation professionnelle (3 ans)'], ['Sept. → Juin', "l'année scolaire, de mi-septembre à fin juin"]].map(([a, b]) => (
            <div key={a} className="bg-white p-4 text-center md:p-6"><p className="text-xl font-extrabold text-navy-800 md:text-2xl">{a}</p><p className="mt-0.5 text-sm text-slate-500">{b}</p></div>
          ))}
        </div>
      </section>

      <Section id="ecole" kicker="L'école" title="Présentation, vision et valeurs">
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="md:col-span-2">
            <h3 className="mb-2 text-lg font-bold text-navy-800">Notre établissement</h3>
            <p className="whitespace-pre-line text-slate-600">{main?.vitrine.history || "Le Complexe scolaire Enfants Bénis accompagne les élèves de la maternelle au secondaire."}</p>
            {main?.vitrine.infrastructure && <><h3 className="mb-2 mt-5 text-lg font-bold text-navy-800">Infrastructures</h3><p className="whitespace-pre-line text-slate-600">{main.vitrine.infrastructure}</p></>}
          </Card>
          <Card>
            <h3 className="mb-2 flex items-center gap-2 text-lg font-bold text-navy-800"><HeartHandshake className="h-5 w-5 text-gold-600" />Vision et valeurs</h3>
            {main?.vitrine.vision && <p className="mb-3 whitespace-pre-line text-slate-600">{main.vitrine.vision}</p>}
            <ul className="flex flex-wrap gap-2">{(main?.vitrine.values ? main.vitrine.values.split('\n').filter(Boolean) : defaultValues).map((v) => <li key={v} className="rounded-full bg-gold-100 px-3 py-1 text-sm font-semibold text-navy-800">{v}</li>)}</ul>
          </Card>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[[ShieldCheck, 'Données protégées', "Les informations des enfants restent privées et accessibles uniquement à leurs parents."], [Smartphone, 'Pensé pour le mobile', 'Utilisable sur smartphone Android et dans Pi Browser, même avec une connexion limitée.'], [LineChart, 'Suivi clair', 'Résultats, absences et paiements consultables en quelques touches.']].map(([I, h, p]) => {
            const Icon = I as typeof ShieldCheck; return <div key={h as string} className="flex gap-3"><Icon className="mt-1 h-6 w-6 shrink-0 text-success-500" /><div><b className="text-navy-800">{h as string}</b><p className="text-slate-600">{p as string}</p></div></div>;
          })}
        </div>
      </Section>

      <Section id="enseignements" kicker="Parcours" title="Un parcours complet, de la maternelle au métier" tint>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {orders.map((o) => (
            <article key={o.slug} className="group card-lift overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
              <LevelPhoto o={o} />
              <div className="p-5">
                <p className="text-slate-600">{o.text}</p>
                <ul className="mt-3 flex flex-wrap gap-1.5">{o.items.map((i) => <li key={i} className="rounded-full bg-navy-50 px-2.5 py-1 text-xs font-semibold text-navy-700">{i}</li>)}</ul>
                <p className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-sm font-medium text-slate-500"><Clock className="h-4 w-4 text-gold-600" />{o.hours}</p>
              </div>
            </article>
          ))}
          <article className="flex flex-col justify-center rounded-2xl bg-gradient-to-br from-gold-500 to-gold-400 p-6 text-navy-900 shadow-sm">
            <Scissors className="h-8 w-8" /><h3 className="mt-3 text-xl font-extrabold">Un métier, un diplôme, un avenir</h3>
            <p className="mt-2">Technique ou professionnel : les élèves repartent avec des compétences concrètes, recherchées dans la région.</p>
            <Link to="/inscription" className="mt-4 inline-flex items-center gap-1 font-bold">Demander une inscription <ChevronRight className="h-5 w-5" /></Link>
          </article>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Card className="flex gap-4"><CalendarDays className="h-8 w-8 shrink-0 text-gold-600" /><div><h3 className="font-bold text-navy-800">Calendrier de l'année</h3><p className="text-slate-600">L'année scolaire s'étend de la mi-septembre à la fin juin, avec les évaluations, les examens et les vacances publiés dans l'application.</p></div></Card>
          <Card className="flex gap-4"><Clock className="h-8 w-8 shrink-0 text-gold-600" /><div><h3 className="font-bold text-navy-800">Horaires</h3><p className="text-slate-600"><b>Primaire et secondaire :</b> 7h00–12h00 puis 14h30–17h00.<br /><b>Maternelle :</b> 8h30–11h30 puis 15h00–17h00.</p></div></Card>
        </div>
      </Section>

      <Section id="application" kicker="L'application" title="Tout l'établissement dans votre poche">
        <ol className="grid gap-4 md:grid-cols-4">
          {steps.map((st, i) => (
            <li key={st.title} className="relative rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <span className="absolute -top-3 left-5 rounded-full bg-gold-500 px-3 py-0.5 text-sm font-extrabold text-navy-900">{i + 1}</span>
              <st.icon className="mt-2 h-8 w-8 text-navy-700" /><h3 className="mt-3 font-bold text-navy-800">{st.title}</h3><p className="mt-1 text-sm text-slate-600">{st.text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="card-lift flex gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-navy-800 text-gold-400"><f.icon className="h-6 w-6" /></span>
              <div><h3 className="font-bold text-navy-800">{f.title}</h3><p className="text-sm text-slate-600">{f.text}</p></div>
            </div>
          ))}
        </div>
        <ul className="mt-8 grid gap-2 rounded-2xl bg-navy-50 p-5 text-navy-800 sm:grid-cols-2 lg:grid-cols-4">
          {['Données des enfants protégées', 'Accès selon le rôle (parent, enseignant, secrétariat, comptabilité, direction)', 'Journal des actions sensibles', 'Utilisable sur téléphone, même avec une connexion limitée'].map((x) => <li key={x} className="flex gap-2 text-sm font-medium"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success-500" />{x}</li>)}
        </ul>
      </Section>

      <Section id="actualites" kicker="Vie de l'école" title="Actualités et événements" tint>
        <Loadable loading={anns.loading} error={anns.error} retry={anns.reload}>
          <h3 className="mb-3 font-bold text-navy-800">Actualités</h3><AnnList items={by('ACTUALITE')} empty="Aucune actualité publiée pour le moment." />
          <h3 className="mb-3 mt-8 font-bold text-navy-800">Événements à venir</h3><AnnList items={by('EVENEMENT')} empty="Aucun événement annoncé pour le moment." />
          {(by('RESULTAT').length > 0) && <><h3 className="mb-3 mt-8 font-bold text-navy-800">Résultats et distinctions</h3><AnnList items={by('RESULTAT')} empty="" /></>}
          {(by('TEMOIGNAGE').length > 0) && <><h3 className="mb-3 mt-8 font-bold text-navy-800">Témoignages</h3><AnnList items={by('TEMOIGNAGE')} empty="" /></>}
        </Loadable>
      </Section>

      {!!media.data?.media.length && (
        <Section title="Galerie">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {media.data.media.map((m) => m.kind === 'video'
              ? <video key={m.id} src={m.url} controls preload="none" className="aspect-video w-full rounded-xl bg-black" />
              : <img key={m.id} src={m.url} alt={m.caption ?? ''} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />)}
          </div>
        </Section>
      )}

      <Section id="contact" kicker="Nous trouver" title="Nos sites, coordonnées et localisation" tint={!!media.data?.media.length}>
        <Loadable loading={schools.loading} error={schools.error} retry={schools.reload}>
          {!list.length ? <Empty>Les coordonnées seront publiées prochainement.</Empty> : (
            <div className="grid gap-6 md:grid-cols-2">
              {list.map((s) => (
                <Card key={s.id}>
                  <h3 className="text-lg font-bold text-navy-800">{s.name}</h3>
                  {s.vitrine.hours && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{s.vitrine.hours}</p>}
                  <ul className="mt-3 space-y-2 text-slate-700">
                    {(s.address || s.city) && <li className="flex gap-2"><MapPin className="h-5 w-5 shrink-0 text-gold-600" />{[s.address, s.city].filter(Boolean).join(', ')}</li>}
                    {s.phone && <li className="flex gap-2"><Phone className="h-5 w-5 shrink-0 text-gold-600" /><a href={`tel:${s.phone}`}>{s.phone}</a></li>}
                    {s.email && <li className="flex gap-2"><Mail className="h-5 w-5 shrink-0 text-gold-600" /><a href={`mailto:${s.email}`}>{s.email}</a></li>}
                  </ul>
                  {s.latitude != null && s.longitude != null && (
                    <iframe title={`Carte — ${s.name}`} loading="lazy" className="mt-4 h-56 w-full rounded-xl ring-1 ring-slate-200"
                      src={`https://www.openstreetmap.org/export/embed.html?bbox=${s.longitude - 0.01}%2C${s.latitude - 0.006}%2C${s.longitude + 0.01}%2C${s.latitude + 0.006}&layer=mapnik&marker=${s.latitude}%2C${s.longitude}`} />
                  )}
                </Card>
              ))}
            </div>
          )}
        </Loadable>
        <div className="hero-bg relative mt-10 overflow-hidden rounded-3xl p-8 text-center text-white md:p-12"><img src="/brand/logo.webp" alt="" aria-hidden className="mx-auto mb-4 h-24 w-24 rounded-full bg-white p-0.5 shadow-lg ring-2 ring-gold-400" />
          <h3 className="text-2xl font-extrabold">Prêt à rejoindre la famille Enfants Bénis ?</h3>
          <p className="mx-auto mt-2 max-w-xl text-navy-100">Créez votre compte, ajoutez vos enfants et déposez votre demande d'inscription en ligne.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3"><Link to="/inscription"><Button variant="gold">{t('nav.register')}</Button></Link><Link to="/connexion"><Button variant="ghost">{t('nav.login')}</Button></Link></div>
        </div>
      </Section>
    </>
  );
}
