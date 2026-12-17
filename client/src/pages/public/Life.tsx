import { CalendarDays, Images, Megaphone, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Block, PageHero } from '../../components/PublicUi';
import { Card, Empty, Loadable } from '../../components/ui';
import { fmtDate } from '../../lib/api';
import { useAnnouncements, useGallery, type Ann } from '../../lib/publicData';

export function AnnGrid({ items, empty }: { items: Ann[]; empty: string }) {
  if (!items.length) return <Empty>{empty}</Empty>;
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {items.map((a) => (
        <Card key={a.id} className="card-lift rise">
          {a.imageUrl && <img src={a.imageUrl} alt="" loading="lazy" className="mb-3 h-40 w-full rounded-xl object-cover" />}
          <p className="text-xs font-semibold text-slate-500">{fmtDate(a.eventDate ?? a.createdAt)}</p>
          <h3 className="mt-1 text-lg font-bold text-navy-800">{a.title}</h3>
          <p className="mt-2 line-clamp-5 text-slate-600">{a.body}</p>
        </Card>
      ))}
    </div>
  );
}

/** Onglet « Vie scolaire » : actualités, événements, résultats, témoignages, galerie. */
export default function Life() {
  const anns = useAnnouncements(); const media = useGallery();
  const by = (k: string) => (anns.data?.announcements ?? []).filter((a) => a.kind === k);
  return (
    <>
      <PageHero kicker="Vie scolaire" title="Ce qui se passe à Enfants Bénis" text="Actualités, événements, résultats et photos : la vie de l'école, publiée par la direction.">
        <div className="flex flex-wrap gap-2 text-sm font-bold">{[['#actus', 'Actualités'], ['#events', 'Événements'], ['#resultats', 'Résultats'], ['#galerie', 'Galerie']].map(([h, l]) => <a key={h} href={h} className="rounded-full bg-white/10 px-4 py-2 ring-1 ring-white/20 hover:bg-white/20">{l}</a>)}</div>
      </PageHero>
      <Loadable loading={anns.loading} error={anns.error} retry={anns.reload}>
        <Block id="actus" kicker="À la une" title="Actualités"><div className="mb-1 flex items-center gap-2 text-slate-500"><Megaphone className="h-5 w-5 text-gold-600" /></div><AnnGrid items={by('ACTUALITE')} empty="Aucune actualité publiée pour le moment." /></Block>
        <Block id="events" tint kicker="À venir" title="Événements"><div className="mb-1 flex items-center gap-2 text-slate-500"><CalendarDays className="h-5 w-5 text-gold-600" /></div><AnnGrid items={by('EVENEMENT')} empty="Aucun événement annoncé pour le moment." /></Block>
        <Block id="resultats" kicker="Fierté" title="Résultats et distinctions"><div className="mb-1 flex items-center gap-2 text-slate-500"><Trophy className="h-5 w-5 text-gold-600" /></div><AnnGrid items={by('RESULTAT')} empty="Les résultats et distinctions seront publiés ici." />
          {by('TEMOIGNAGE').length > 0 && <><h3 className="mb-3 mt-8 text-xl font-bold text-navy-800">Témoignages</h3><AnnGrid items={by('TEMOIGNAGE')} empty="" /></>}</Block>
      </Loadable>
      <Block id="galerie" tint kicker="En images" title="Galerie photos et vidéos">
        <Loadable loading={media.loading} error={media.error} retry={media.reload}>
          {media.data?.media.length ? (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {media.data.media.map((m) => m.kind === 'video'
                ? <video key={m.id} src={m.url} controls preload="none" className="aspect-video w-full rounded-xl bg-black" />
                : <figure key={m.id}><img src={m.url} alt={m.caption ?? ''} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />{m.caption && <figcaption className="mt-1 text-sm text-slate-600">{m.caption}</figcaption>}</figure>)}
            </div>
          ) : <div className="rounded-2xl bg-white p-8 text-center ring-1 ring-slate-200"><Images className="mx-auto h-10 w-10 text-slate-300" /><p className="mt-2 text-slate-500">Les photos et vidéos de l'école seront publiées ici, avec l'accord des familles.</p></div>}
        </Loadable>
        <p className="mt-6 text-sm text-slate-500">Des questions ? <Link to="/contact" className="font-bold text-navy-800 underline">Contactez-nous</Link>.</p>
      </Block>
    </>
  );
}
