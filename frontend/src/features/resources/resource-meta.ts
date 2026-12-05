/**
 * The colour of each area; one outside the list takes the colour of the first letter of its name.
 */
const AREA_COVERS: Record<string, string> = {
  Matemáticas: "bg-chart-1",
  Lenguaje: "bg-chart-2",
  Ciencias: "bg-chart-3",
  Sociales: "bg-chart-4",
  Inglés: "bg-chart-5",
  Convivencia: "bg-chart-2",
  Orientación: "bg-chart-3",
  ICFES: "bg-chart-1",
  Artes: "bg-chart-4",
  Deportes: "bg-chart-5",
};

const FALLBACK_COVERS = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

/** The colour of the cover of an area. */
export function coverOf(area: string): string {
  const known = AREA_COVERS[area];
  if (known) return known;
  let sum = 0;
  for (const letter of area) sum += letter.charCodeAt(0);
  return FALLBACK_COVERS[sum % FALLBACK_COVERS.length];
}

/** Who a piece of material is for, in words: the catalogue speaks in keys, the panel in people. */
const AUDIENCE_LABEL: Record<string, string> = {
  all: "Para todos",
  teachers: "Solo docentes",
  students: "Solo estudiantes",
  admins: "Solo administradores",
};

/** The label of an audience, with the fallback for an unknown one. */
export function audienceLabel(audience: string): string {
  return AUDIENCE_LABEL[audience] ?? "Para todos";
}
