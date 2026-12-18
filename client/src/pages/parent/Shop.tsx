import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ShoppingBag } from 'lucide-react';
import { api, errMsg, fmtMoney } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import { Alert, Button, Card, Empty, Loadable, PageTitle, Select } from '../../components/ui';
import { fmtSize, kindLabel, type ShopProduct } from '../../lib/shop';

type Item = ShopProduct & { state: 'AVAILABLE' | 'PENDING' | 'OWNED' };
interface Kid { id: string; firstName: string; lastName: string; status: string }

/** Boutique côté parent : documents du niveau de l'enfant, achat (facture payable en Pi) et bibliothèque. */
export function ParentShop() {
  const kids = useAsync(() => api<{ children: Kid[] }>('/students/mine'), []);
  const active = kids.data?.children.filter((k) => k.status === 'ACTIF') ?? [];
  const [kid, setKid] = useState('');
  useEffect(() => { if (!kid && active[0]) setKid(active[0].id); }, [active, kid]);
  const cat = useAsync(() => (kid ? api<{ eligible: boolean; level: { name: string } | null; products: Item[] }>(`/shop/catalog?studentId=${kid}`) : Promise.resolve(null)), [kid]);
  const lib = useAsync(() => api<{ items: (ShopProduct & { studentId: string; childName: string })[] }>('/shop/library'), []);
  const [busy, setBusy] = useState(''); const [err, setErr] = useState(''); const [done, setDone] = useState(false);
  const buy = async (p: Item) => {
    setErr(''); setBusy(p.id);
    try { await api('/shop/orders', { body: { productId: p.id, studentId: kid } }); setDone(true); cat.reload(); }
    catch (x) { setErr(errMsg(x)); } finally { setBusy(''); }
  };
  return (
    <>
      <PageTitle title="Boutique d'accompagnement" sub="Cours et guides du niveau de votre enfant. Après l'achat, réglez la facture dans « Mes enfants » ; le document est ensuite téléchargeable ici." />
      {err && <div className="mb-4"><Alert>{err}</Alert></div>}
      {done && <div className="mb-4"><Alert kind="success">Commande enregistrée. <Link className="font-bold underline" to="/parent/enfants">Payer la facture</Link> pour débloquer le téléchargement.</Alert></div>}
      <Loadable loading={kids.loading} error={kids.error} retry={kids.reload}>
        {!active.length ? <Empty>La boutique est disponible dès qu'un enfant est inscrit.</Empty> : <>
          {active.length > 1 && <div className="mb-4 max-w-xs"><Select value={kid} onChange={(e) => { setKid(e.target.value); setDone(false); }} aria-label="Enfant">{active.map((k) => <option key={k.id} value={k.id}>{k.firstName} {k.lastName}</option>)}</Select></div>}
          <Loadable loading={cat.loading} error={cat.error} retry={cat.reload}>
            {cat.data && (!cat.data.eligible ? <Empty>Cet enfant n'a pas d'inscription active pour l'année en cours.</Empty> :
              !cat.data.products.length ? <Empty>Aucun document pour {cat.data.level?.name} pour le moment.</Empty> :
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{cat.data.products.map((p) => (
                <Card key={p.id}>
                  <p className="text-xs font-bold uppercase tracking-wide text-gold-600">{kindLabel(p.kind)} · {p.levelName ?? 'Tous niveaux'}</p>
                  <h3 className="mt-1 text-lg font-extrabold text-navy-800">{p.title}</h3>
                  {p.description && <p className="mt-1 text-sm text-slate-600">{p.description}</p>}
                  <p className="mt-2 text-xs text-slate-500">PDF · {fmtSize(p.sizeBytes)}</p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <p className="text-xl font-extrabold text-navy-800">{fmtMoney(p.price)}</p>
                    {p.state === 'AVAILABLE' && <Button variant="gold" busy={busy === p.id} onClick={() => buy(p)}><ShoppingBag className="mr-1 h-4 w-4" />Acheter</Button>}
                    {p.state === 'PENDING' && <Link to="/parent/enfants" className="inline-flex min-h-[44px] items-center rounded-xl bg-amber-100 px-3 text-sm font-bold text-amber-800">À payer</Link>}
                    {p.state === 'OWNED' && <a className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-emerald-600 px-3 text-sm font-bold text-white" href={`/api/shop/files/${p.id}?studentId=${kid}`}><Download className="h-4 w-4" />Télécharger</a>}
                  </div>
                </Card>))}</div>)}
          </Loadable>
        </>}
      </Loadable>
      <h2 className="mb-3 mt-8 text-xl font-extrabold text-navy-800">Ma bibliothèque</h2>
      <Loadable loading={lib.loading} error={lib.error} retry={lib.reload}>
        {!lib.data?.items.length ? <Empty>Vos documents payés apparaîtront ici.</Empty> :
          <ul className="divide-y divide-slate-100 rounded-2xl bg-white ring-1 ring-slate-200">{lib.data.items.map((i) => (
            <li key={i.id + i.studentId} className="flex items-center justify-between gap-3 p-4">
              <div><p className="font-semibold text-navy-800">{i.title}</p><p className="text-xs text-slate-500">{kindLabel(i.kind)} · {i.levelName ?? 'Tous niveaux'} · pour {i.childName}</p></div>
              <a className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-navy-800 px-3 text-sm font-bold text-white" href={`/api/shop/files/${i.id}?studentId=${i.studentId}`}><Download className="h-4 w-4" />PDF</a>
            </li>))}</ul>}
      </Loadable>
    </>
  );
}
