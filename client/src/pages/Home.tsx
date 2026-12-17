import { Link } from 'react-router-dom';
import { BookOpen, GraduationCap, HeartHandshake, MapPin, Mail, Phone, ShieldCheck, Sparkles, Baby, Wrench, Smartphone, LineChart } from 'lucide-react';
import { api, fmtDate } from '../lib/api';
import { useAsync } from '../lib/useAsync';
import { Button, Card, Empty, Loadable } from '../components/ui';
import { LogoMark } from '../components/Logo';
import { t } from '../i18n';

interface School { id: string; name: string; address: string | null; city: string | null; phone: string | null; email: string | null; latitude: number | null; longitude: number | null; vitrine: { history?: string; vision?: string; values?: string; infrastructure?: string; hours?: string } }
interface Ann { id: string; title: string; body: string; kind: string; imageUrl: string | null; eventDate: string | null; createdAt: string }

const orders = [
  { icon: Baby, title: 'Maternel', text: 'Petite, moyenne et grande section : éveil, langage et découverte dans un cadre bienveillant.' },
  { icon: BookOpen, title: 'Primaire', text: 'Du CI au CM2 : les fondamentaux de la lecture, de l\'écriture et du calcul.' },
  { icon: GraduationCap, title: 'Secondaire général', text: 'Collège et lycée, avec les séries proposées par l\'établissement.' },
  { icon: Wrench, title: 'Technique et professionnel', text: 'Filières et spécialités orientées vers un métier.' },
];
const defaultValues = ['Excellence', 'Rigueur', 'Bienveillance', 'Respect', 'Ouverture sur l\'avenir'];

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
        <Card key={a.id} className="rise">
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
      <section className="relative overflow-hidden bg-navy-800 text-white">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-gold-500/10" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div className="rise">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-gold-400"><Sparkles className="h-4 w-4" />Bénin · Éducation</p>
            <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">Des enfants bénis, un avenir <span className="text-gold-400">éclairé</span>.</h1>
            <p className="mt-5 max-w-xl text-lg text-navy-100">ENFANTS BÉNIS Schools réunit la vie de l'école et celle des familles : inscriptions, suivi scolaire, communication et règlement des frais, dans un seul espace sécurisé.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/inscription"><Button variant="gold">Inscrire mon enfant</Button></Link>
              <Link to="/connexion"><Button variant="ghost">Accéder à l'espace parent</Button></Link>
            </div>
          </div>
          <div className="hidden justify-center md:flex"><div className="rounded-[2rem] bg-white/5 p-10 ring-1 ring-white/10"><LogoMark size={190} /></div></div>
        </div>
      </section>

      <Section id="ecole" kicker="L'école" title="Présentation, vision et valeurs">
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="md:col-span-2">
            <h3 className="mb-2 text-lg font-bold text-navy-800">Notre établissement</h3>
            <p className="whitespace-pre-line text-slate-600">{main?.vitrine.history || "Le Complexe scolaire Enfants Bénis accompagne les élèves de la maternelle au secondaire. L'historique détaillé de l'école sera publié ici par la direction."}</p>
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

      <Section id="enseignements" kicker="Parcours" title="Nos ordres d'enseignement" tint>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {orders.map(({ icon: I, title, text }) => <Card key={title}><div className="mb-3 inline-flex rounded-xl bg-navy-50 p-3 text-navy-700"><I className="h-6 w-6" /></div><h3 className="text-lg font-bold text-navy-800">{title}</h3><p className="mt-1 text-slate-600">{text}</p></Card>)}
        </div>
      </Section>

      <Section id="actualites" kicker="Vie de l'école" title="Actualités et événements">
        <Loadable loading={anns.loading} error={anns.error} retry={anns.reload}>
          <h3 className="mb-3 font-bold text-navy-800">Actualités</h3><AnnList items={by('ACTUALITE')} empty="Aucune actualité publiée pour le moment." />
          <h3 className="mb-3 mt-8 font-bold text-navy-800">Événements à venir</h3><AnnList items={by('EVENEMENT')} empty="Aucun événement annoncé pour le moment." />
          {(by('RESULTAT').length > 0) && <><h3 className="mb-3 mt-8 font-bold text-navy-800">Résultats et distinctions</h3><AnnList items={by('RESULTAT')} empty="" /></>}
          {(by('TEMOIGNAGE').length > 0) && <><h3 className="mb-3 mt-8 font-bold text-navy-800">Témoignages</h3><AnnList items={by('TEMOIGNAGE')} empty="" /></>}
        </Loadable>
      </Section>

      {!!media.data?.media.length && (
        <Section title="Galerie" tint>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {media.data.media.map((m) => m.kind === 'video'
              ? <video key={m.id} src={m.url} controls preload="none" className="aspect-video w-full rounded-xl bg-black" />
              : <img key={m.id} src={m.url} alt={m.caption ?? ''} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />)}
          </div>
        </Section>
      )}

      <Section id="contact" kicker="Nous trouver" title="Coordonnées et localisation" tint={!media.data?.media.length}>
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
        <div className="mt-10 rounded-2xl bg-navy-800 p-8 text-center text-white">
          <h3 className="text-2xl font-extrabold">Prêt à rejoindre la famille Enfants Bénis ?</h3>
          <p className="mx-auto mt-2 max-w-xl text-navy-100">Créez votre compte, ajoutez vos enfants et déposez votre demande d'inscription en ligne.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3"><Link to="/inscription"><Button variant="gold">{t('nav.register')}</Button></Link><Link to="/connexion"><Button variant="ghost">{t('nav.login')}</Button></Link></div>
        </div>
      </Section>
    </>
  );
}
