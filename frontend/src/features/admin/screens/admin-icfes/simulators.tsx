import { useRouteContext } from "@tanstack/react-router";
import { useState } from "react";

import { PageHeader } from "@/components/ui-kit";
import { useSchoolCourseOptions } from "@/lib/school/community";
import {
  useActivateSimulator,
  useSchoolSimulators,
  useSimulatorResults,
  type GradeAverage,
  type SchoolSimulator,
} from "@/lib/school/icfes";

import { ActivationCard } from "./activation-card";
import { PageNotes } from "./page-notes";
import { ResultsDrawer } from "./results-drawer";
import { SimulatorsTable } from "./simulators-table";
import { StatCards } from "./stat-cards";

function SimuladoresDeLaEscuela() {
  const { session } = useRouteContext({ from: "/admin" });

  const simulators = useSchoolSimulators();
  const courses = useSchoolCourseOptions();
  const activate = useActivateSimulator();

  // The simulator the admin is about to activate, and the one whose
  // results are open.
  const [toActivate, setToActivate] = useState<SchoolSimulator | null>(null);
  const [selected, setSelected] = useState<SchoolSimulator | null>(null);
  const [courseIds, setCourseIds] = useState<string[]>([]);
  const [deadline, setDeadline] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const results = useSimulatorResults(selected?.id ?? null);

  // The frontend does not decide what the rank may do: it receives the
  // list from the API.
  const canActivate = session.permissions.includes("icfes.activate");

  const kpis = simulators.data?.kpis;
  // The averages that are shown are the grades where the school actually
  // ran a simulation; the rest complete the two cards of the row. The
  // grades come from the API: none is written down here.
  const averages = (() => {
    const byGrade = new Map((kpis?.averages_by_grade ?? []).map((item) => [item.grade, item]));
    const ordered: GradeAverage[] = [];
    for (const simulator of simulators.data?.items ?? []) {
      if (!simulator.activated) continue;
      const average = byGrade.get(simulator.grade);
      if (average && !ordered.some((item) => item.grade === average.grade)) ordered.push(average);
    }
    for (const average of byGrade.values()) {
      if (ordered.length >= 2) break;
      if (!ordered.some((item) => item.grade === average.grade)) ordered.push(average);
    }
    return ordered.slice(0, 2);
  })();

  function openActivation(simulator: SchoolSimulator) {
    setToActivate(simulator);
    setCourseIds([]);
    setDeadline("");
    setFormError(null);
  }

  async function onActivate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!toActivate) return;
    if (courseIds.length === 0) {
      setFormError("Elige al menos un curso para activar el simulacro.");
      return;
    }
    if (!deadline) {
      setFormError("Elige la fecha límite de la prueba.");
      return;
    }
    setFormError(null);
    try {
      await activate.mutateAsync({
        simulatorId: toActivate.id,
        course_ids: courseIds,
        deadline,
      });
      setToActivate(null);
    } catch {
      // The error is shown under the form, in Spanish.
    }
  }

  return (
    <>
      <PageHeader
        title="ICFES"
        subtitle="Simulacros que el equipo de Lumen habilitó para tu colegio. Tú decides en qué cursos se activan y hasta cuándo."
      />

      <StatCards simulators={simulators} kpis={kpis} averages={averages} />
      <SimulatorsTable
        simulators={simulators}
        kpis={kpis}
        canActivate={canActivate}
        setSelected={setSelected}
        openActivation={openActivation}
      />
      <ActivationCard
        toActivate={toActivate}
        setToActivate={setToActivate}
        onActivate={onActivate}
        courses={courses}
        courseIds={courseIds}
        setCourseIds={setCourseIds}
        deadline={deadline}
        setDeadline={setDeadline}
        formError={formError}
        activate={activate}
      />
      <ResultsDrawer selected={selected} setSelected={setSelected} results={results} />

      <PageNotes canActivate={canActivate} kpis={kpis} />
    </>
  );
}

export { SimuladoresDeLaEscuela };
