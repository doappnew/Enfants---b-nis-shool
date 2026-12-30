import { useAuth } from '../../lib/auth';
import { Card, PageTitle } from '../../components/ui';
import { useLang } from '../../i18n';
import { TestReceiveCard } from './TestReceiveCard';

/** Profil du parent : identité Pi et bloc « Test de réception ». */
export function ParentProfile() {
  const { me } = useAuth(); const fr = useLang() === 'fr'; const u = me?.user;
  return (
    <>
      <PageTitle title={fr ? 'Mon profil' : 'My profile'} />
      <div className="space-y-5">
        <Card>
          <p className="text-lg font-bold text-navy-800">{u?.firstName} {u?.lastName}</p>
          {u?.piUsername && <p className="mt-1 text-sm text-slate-600">{fr ? 'Compte Pi' : 'Pi account'} : {u.piUsername}</p>}
        </Card>
        <TestReceiveCard />
      </div>
    </>
  );
}
