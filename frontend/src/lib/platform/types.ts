// They mirror `backend/app/platform/catalog_schemas.py`. The closed catalogs (types, areas,
// grades) are never hardcoded here: they come from `GET /v1/platform/catalog-options`.

export type MaterialStatus = "draft" | "review" | "published" | "archived";

type MaterialOrigin = "upload" | "link";

interface SchoolRef {
  id: string;
  name: string;
}

export interface MaterialSummary {
  id: string;
  code: string;
  title: string;
  type: string;
  area: string;
  grades: string[];
  status: MaterialStatus;
  origin: MaterialOrigin;
  visible_to: string;
  size_label: string;
  updated_at: string;
  schools: SchoolRef[];
  /** How many schools are not shown: the backend counts them. */
  schools_extra: number;
}

interface MaterialFile {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  size_label: string;
  is_primary: boolean;
  created_at: string;
}

interface MaterialSchool {
  id: string;
  name: string;
  short_code: string;
  students: number;
}

interface HistoryEntry {
  id: string;
  action: string;
  detail: Record<string, unknown>;
  actor_id: string | null;
  actor_name: string | null;
  created_at: string;
}

export interface MaterialDetail {
  id: string;
  code: string;
  title: string;
  type: string;
  area: string;
  grades: string[];
  visible_to: string;
  publication_year: number | null;
  description: string | null;
  origin: MaterialOrigin;
  external_url: string | null;
  status: MaterialStatus;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  archived_at: string | null;
  size_label: string;
  files: MaterialFile[];
  schools: MaterialSchool[];
  history: HistoryEntry[];
  /** The states the material can move to: the backend decides. */
  available_transitions: MaterialStatus[];
  /** What it still needs to be published. Empty when it can be. */
  missing: string[];
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
}

interface SchoolCoverage {
  school_id: string;
  name: string;
  short_code: string;
  status: string;
  students: number;
  teachers: number;
  covered: number;
  total: number;
}

export interface PlatformMetrics {
  schools: number;
  teachers: number;
  students: number;
  materials: number;
  materials_by_status: Record<string, number>;
  materials_by_area: Record<string, number>;
  school_coverage: SchoolCoverage[];
}

export interface SchoolSummary {
  id: string;
  name: string;
  short_code: string;
  city: string | null;
  status: string;
  students: number;
  teachers: number;
  covered: number;
  total: number;
  /** Whether somebody runs the school. A school without an administrator is closed: nobody
   * can sign in to it yet. */
  has_admin: boolean;
}

interface SchoolCatalogItem {
  id: string;
  code: string;
  title: string;
  type: string;
  area: string;
  status: MaterialStatus;
  enabled: boolean;
}

/** One administrator of a school, as the platform console shows it. */
export interface SchoolAdminInfo {
  username: string;
  full_name: string | null;
  /** The rank inside the school: the principal runs it, the secondary one helps. */
  admin_role: string;
}

export interface SchoolDetail {
  id: string;
  name: string;
  short_code: string;
  city: string | null;
  status: string;
  /** The digits that identify the school before the platform team. */
  access_code: string;
  students: number;
  teachers: number;
  covered: number;
  total: number;
  /** The administrators of the school. Empty means it is waiting for its first one. */
  admins: SchoolAdminInfo[];
  /** The help sessions of the platform team inside the school. */
  admin_sessions: PlatformSession[];
  catalog: SchoolCatalogItem[];
}

/** One help session of the platform team inside a school.
 *
 * It is what a school that is starting up asks for: the team enters the
 * school as its administrator for a couple of hours, to create its
 * students, its teachers or its administrators. */
export interface PlatformSession {
  membership_id: string;
  school_id: string;
  user_id: string;
  username: string;
  full_name: string | null;
  /** When the session ends by itself. */
  expires_at: string;
  /** The case the help works on. */
  reason: string;
  state: "activo" | "expirado" | "cerrado";
}

/** The school that was erased, with the figures it had. */
export interface DeletedSchool {
  school_id: string;
  name: string;
  short_code: string;
  students: number;
  teachers: number;
  admins: number;
  courses: number;
}

/** A new PIN for the administrator of a school. It is shown once. */
export interface AdminPinResponse {
  user_id: string;
  username: string;
  pin: string;
}

export interface RegisteredSchool {
  school_id: string;
  /** The administrator is null when the school was registered without one: it is waiting
   * for the team to give it one. */
  admin_user_id: string | null;
  /** The text the administrator signs in with. */
  admin_username: string | null;
  /** The PIN of the administrator, in clear. It is shown once. */
  admin_pin: string | null;
  /** The six digits that identify the school before the platform team. */
  access_code: string;
}

/** The administrator the platform team just created, with the data of access. The PIN is
 * shown once. */
export interface SchoolAdminCreated {
  user_id: string;
  username: string;
  pin: string;
  /** The rank inside the school: principal when it is the first one. */
  admin_role: string;
}

export interface AuditEntry {
  id: string;
  event_type: string;
  level: "info" | "warning" | "error";
  actor_id: string | null;
  actor_name: string | null;
  school_id: string | null;
  subject_type: string | null;
  subject_id: string | null;
  detail: Record<string, unknown>;
  created_at: string;
}

export interface CatalogOptions {
  types: string[];
  areas: string[];
  grades: string[];
  statuses: string[];
  visible_to: string[];
}

export interface CreateMaterialInput {
  title: string;
  type: string;
  area: string;
  grades?: string[];
  visible_to?: string;
  publication_year?: number | null;
  description?: string | null;
  origin: MaterialOrigin;
  external_url?: string | null;
  school_ids?: string[];
  /** When it is true, the piece goes to every school of the network. */
  all_schools?: boolean;
  file_id?: string | null;
}

export interface UploadResult {
  file_id: string;
  file_name: string;
  size_bytes: number;
  size_label: string;
  mime_type: string;
  duplicate_of: { id: string; code: string } | null;
}

/** The lifecycle as the panel shows it; the backend decides the moves. */
export const MATERIAL_STATUS_LABEL: Record<MaterialStatus, string> = {
  draft: "Borrador",
  review: "En revisión",
  published: "Publicado",
  archived: "Archivado",
};

/** The tone of each state: a pill with a dot and its name. */
export const MATERIAL_STATUS_TONE: Record<
  MaterialStatus,
  "muted" | "warning" | "success" | "danger"
> = {
  draft: "muted",
  review: "warning",
  published: "success",
  archived: "danger",
};

/** What each state means for the school that gets the piece: the names say where the piece is,
 * these lines say what the school can expect from it. */
export const MATERIAL_STATUS_HINT: Record<MaterialStatus, string> = {
  draft: "Se puede seguir completando",
  review: "Pendiente de visto bueno",
  published: "Visible en los cursos",
  archived: "Retirado del catálogo",
};

// The levels, the states and the channels come from the API (`GET /v1/platform/case-options`):
// the frontend never hardcodes them.

export type CaseLevel = "info" | "aviso" | "urgente";

export type CaseStatus = "abierto" | "en_espera" | "resuelto";

export type CaseChannel =
  | "formulario_colegio"
  | "formulario_web"
  | "correo"
  | "llamada"
  /** A message of "Mensajes" that the school wrote to its administration. */
  | "mensaje_colegio";

export type CaseCategory = "problema_tecnico" | "solicitud_material" | "duda_acceso" | "otro";

interface CaseMessage {
  id: string;
  author_id: string | null;
  author_name: string;
  /** `colegio` or `plataforma`: who wrote it. */
  author_role: string;
  body: string;
  /** The files the author attached: the paths they have in the store. */
  attachment_ids: string[];
  created_at: string;
}

interface CaseAuditEvent {
  id: string;
  event_type: string;
  level: string;
  actor_name: string | null;
  detail: Record<string, unknown>;
  created_at: string;
}

export interface CaseSummary {
  id: string;
  code: string;
  title: string;
  category: CaseCategory;
  school_id: string | null;
  school_name: string | null;
  opened_by: string | null;
  opened_by_name: string;
  channel: CaseChannel;
  level: CaseLevel;
  status: CaseStatus;
  message_count: number;
  last_message_at: string | null;
  opened_at: string;
}

export interface CaseDetail extends CaseSummary {
  messages: CaseMessage[];
  audit: CaseAuditEvent[];
  can_resolve: boolean;
}

export interface CaseOptions {
  levels: string[];
  statuses: string[];
  channels: string[];
  categories: string[];
}

export const CASE_LEVEL_LABEL: Record<CaseLevel, string> = {
  info: "Info",
  aviso: "Aviso",
  urgente: "Urgente",
};

export const CASE_LEVEL_TONE: Record<CaseLevel, "info" | "warning" | "danger"> = {
  info: "info",
  aviso: "warning",
  urgente: "danger",
};

export const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  abierto: "Abierto",
  en_espera: "En espera",
  resuelto: "Resuelto",
};

export const CASE_STATUS_TONE: Record<CaseStatus, "info" | "warning" | "success"> = {
  abierto: "info",
  en_espera: "warning",
  resuelto: "success",
};

/** How the case arrived. */
export const CASE_CHANNEL_LABEL: Record<CaseChannel, string> = {
  formulario_colegio: "Formulario del colegio",
  formulario_web: "Formulario web",
  correo: "Correo",
  llamada: "Llamada",
  mensaje_colegio: "Mensaje del colegio",
};

/** What the school is asking for. */
export const CASE_CATEGORY_LABEL: Record<CaseCategory, string> = {
  problema_tecnico: "Problema técnico",
  solicitud_material: "Solicitud de material",
  duda_acceso: "Duda de acceso",
  otro: "Otro",
};

// The access of the platform team to a school: read-only, audited and expiring on its own.
export type SupportAccessStatus = "activo" | "expirado" | "revocado";

export interface SupportAccess {
  membership_id: string;
  school_id: string;
  user_id: string;
  username: string;
  full_name: string | null;
  /** When the access ends by itself. */
  support_until: string;
  /** Why the access was given: the case it works on. */
  reason: string;
  status: SupportAccessStatus;
}

export const SUPPORT_ACCESS_STATUS_LABEL: Record<SupportAccessStatus, string> = {
  activo: "Activo",
  expirado: "Expirado",
  revocado: "Revocado",
};

export const SUPPORT_ACCESS_STATUS_TONE: Record<
  SupportAccessStatus,
  "success" | "muted" | "danger"
> = {
  activo: "success",
  expirado: "muted",
  revocado: "danger",
};

/** The states a school can have. The platform never suspends one: it registers it
 * and gives it its plan, and that is all it can do with it. */
export const SCHOOL_STATUS_LABEL: Record<string, string> = {
  active: "Activo",
  trial: "En prueba",
};

export const SCHOOL_STATUS_TONE: Record<string, "success" | "muted"> = {
  active: "success",
  trial: "muted",
};

/** The roles of a school, as the console of the support reads them. */
export const SCHOOL_ROLE_LABEL: Record<string, string> = {
  school_admin: "Administración",
  teacher: "Docente",
  student: "Estudiante",
  support: "Soporte",
};

export interface SupportMember {
  user_id: string;
  full_name: string | null;
  username: string;
  role: string;
  status: string;
  joined_at: string;
}

export interface SupportCourse {
  id: string;
  name: string;
  grade_label: string;
  students: number;
}

/** The read-only view of a school: its figures, its courses and its people. */
export interface SupportSchoolView {
  school_id: string;
  name: string;
  short_code: string;
  city: string | null;
  status: string;
  /** The digits the members of the school type to sign in. */
  access_code: string;
  students: number;
  teachers: number;
  courses: SupportCourse[];
  members: SupportMember[];
}

/** The movements of the platform as the panel reads them. The backend writes the type of the
 * event; the label is the one the platform team reads. */
const AUDIT_EVENT_LABEL: Record<string, string> = {
  "material.created": "Material creado en el catálogo",
  "material.updated": "Metadatos del material editados",
  "material.deleted": "Material eliminado del catálogo",
  "material.status_changed": "Cambió el estado del material",
  "school.access_granted": "Acceso al material habilitado",
  "school.access_revoked": "Acceso al material retirado",
  "support.case_answered": "El equipo respondió un caso",
  "support.case_resolved": "Caso cerrado",
  "support.access_granted": "El equipo entró a mirar el colegio",
  "support.access_revoked": "El equipo dejó de mirar el colegio",
  "platform.session_started": "El equipo entró a ayudar al colegio",
  "platform.session_closed": "El equipo salió del colegio",
  "school.deleted": "El colegio fue borrado",
};

export function auditEventLabel(eventType: string): string {
  return AUDIT_EVENT_LABEL[eventType] ?? eventType;
}
