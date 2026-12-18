export type Role = 'SUPER_ADMIN' | 'DIRECTEUR' | 'ADMINISTRATEUR' | 'COMPTABLE' | 'SECRETAIRE' | 'ENSEIGNANT' | 'PARENT' | 'ELEVE' | 'CENSEUR';

export const PERMISSIONS: Record<string, string> = {
  'schools.manage': 'Créer et configurer les établissements',
  'users.manage': 'Gérer les comptes du personnel',
  'structure.manage': 'Gérer années scolaires, niveaux, classes',
  'students.read': 'Consulter les élèves et parents',
  'students.write': 'Modifier les élèves et affectations',
  'applications.review': 'Traiter les inscriptions',
  'finance.read': 'Consulter la comptabilité',
  'finance.write': 'Enregistrer des opérations financières',
  'finance.adjust': 'Annuler une facture ou un paiement (écritures correctives)',
  'discounts.grant': 'Accorder des remises',
  'moratoriums.grant': 'Accorder des moratoires',
  'grades.write': 'Saisir les notes',
  'grades.validate': 'Valider et publier les résultats',
  'attendance.write': 'Saisir les présences',
  'content.manage': 'Gérer actualités, galerie, vitrine',
  'audit.read': "Consulter le journal d'audit",
  'reports.read': 'Consulter et exporter les rapports',
  'messages.send': 'Envoyer des messages',
  'permissions.manage': 'Attribuer des permissions particulières',
  'calendar.manage': 'Gérer le calendrier scolaire',
  'observations.write': 'Rédiger des observations sur les élèves',
};

const ALL = Object.keys(PERMISSIONS);

export const ROLE_DEFAULTS: Record<Role, string[]> = {
  SUPER_ADMIN: ALL,
  DIRECTEUR: ALL.filter((p) => p !== 'schools.manage'),
  ADMINISTRATEUR: ['users.manage', 'structure.manage', 'students.read', 'students.write', 'applications.review',
    'content.manage', 'reports.read', 'messages.send', 'audit.read', 'grades.validate', 'calendar.manage',
    'finance.read', 'discounts.grant', 'moratoriums.grant'],
  COMPTABLE: ['students.read', 'finance.read', 'finance.write', 'reports.read', 'messages.send', 'discounts.grant', 'moratoriums.grant'],
  CENSEUR: ['students.read', 'grades.validate', 'calendar.manage', 'reports.read', 'messages.send', 'observations.write'],
  SECRETAIRE: ['students.read', 'students.write', 'applications.review', 'content.manage', 'messages.send', 'calendar.manage'],
  ENSEIGNANT: ['grades.write', 'attendance.write', 'observations.write', 'messages.send'],
  PARENT: [],
  ELEVE: [],
};

export const STAFF_ROLES: Role[] = ['DIRECTEUR', 'ADMINISTRATEUR', 'COMPTABLE', 'SECRETAIRE', 'CENSEUR', 'ENSEIGNANT'];
export const isStaff = (r: Role) => r === 'SUPER_ADMIN' || STAFF_ROLES.includes(r);
