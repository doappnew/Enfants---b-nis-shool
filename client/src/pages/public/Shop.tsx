import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, FileText, Lock } from 'lucide-react';
import { api, fmtMoney } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { useAuth } from '../../lib/auth';
import { Empty, Loadable } from '../../components/ui';
import { Block, PageHero } from '../../components/PublicUi';
import { fmtSize, kindLabel, ORDER_TABS, type ShopProduct } from '../../lib/shop';

/** Catalogue public de la boutique d'accompagnement : cours et guides par niveau. L'achat se fait dans l'espace parent. */
export default function Shop() {
  const { space } = useAuth();
  const list = useAsync(() => api<{ products: ShopProduct[] }>('/public/shop'), []);
  const [order, setOrder] = useState('ALL'); const [level, setLevel] = useState('ALL');
  const all = list.data?.products ?? [];
  const inOrder = all.filter((p) => order === 'ALL' || p.order === order || !p.levelCode);
  const levels = [...new Map(inOrder.filter((p) => p.levelCode).map((p) => [p.levelCode!, p.levelName!])).entries()];
  const shown = inOrder.filter((p) => level === 'ALL' || p.levelCode === level || !p.levelCode);
  const chip = (on: boolean) => `min-h-[40px] shrink-0 rounded-full px-4 text-sm font-semibold ${on ? 'bg-navy-800 text-white' : 'bg-white text-navy-800 ring-1 ring-slate-200'}`;
  return (
    <>
      <PageHero kicker="Espace d'accompagnement" title="Boutique pédagogique" text="Cours et guides d'accompagnement, classe par classe et niveau par niveau, pour aider votre enfant à la maison. Documents numériques téléchargeables après paiement." />
      <Block>
        <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
          <button className={chip(order === 'ALL')} onClick={() => { setOrder('ALL'); setLevel('ALL'); }}>Tous</button>
          {ORDER_TABS.map(([k, l]) => <button key={k} className={chip(order === k)} onClick={() => { setOrder(k); setLevel('ALL'); }}>{l}</button>)}
        </div>
        {levels.length > 1 && <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1">
          <button className={chip(level === 'ALL')} onClick={() => setLevel('ALL')}>Tous les niveaux</button>
          {levels.map(([c, n]) => <button key={c} className={chip(level === c)} onClick={() => setLevel(c)}>{n}</button>)}
        </div>}
        <Loadable loading={list.loading} error={list.error} retry={list.reload}>
          {!shown.length ? <Empty>Aucun document pour le moment. De nouveaux cours et guides sont ajoutés régulièrement.</Empty> :
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{shown.map((p) => (
              <article key={p.id} className="card-lift flex flex-col rounded-2xl bg-white p-5 ring-1 ring-slate-200">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-gold-600"><BookOpen className="h-4 w-4" />{kindLabel(p.kind)}<span className="text-slate-400">·</span><span className="text-navy-700">{p.levelName ?? 'Tous niveaux'}</span></div>
                <h3 className="mt-2 text-lg font-extrabold text-navy-800">{p.title}</h3>
                {p.description && <p className="mt-1 flex-1 text-sm text-slate-600">{p.description}</p>}
                <p className="mt-3 flex items-center gap-1 text-xs text-slate-500"><FileText className="h-3.5 w-3.5" />PDF · {fmtSize(p.sizeBytes)}</p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-xl font-extrabold text-navy-800">{fmtMoney(p.price)}</p>
                  {space === 'parent' ? <Link to="/parent/boutique" className="inline-flex min-h-[44px] items-center rounded-xl bg-gold-500 px-4 text-sm font-bold text-navy-900">Acheter</Link>
                    : <Link to="/connexion" className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-navy-800 px-4 text-sm font-bold text-white"><Lock className="h-4 w-4" />Se connecter</Link>}
                </div>
              </article>))}</div>}
        </Loadable>
        <p className="mt-6 text-sm text-slate-500">Les achats se font depuis l'espace parent, pour un enfant inscrit : le catalogue affiché correspond alors à sa classe. Paiement en Pi Network via le Pi Browser.</p>
      </Block>
    </>
  );
}
