import { useSchoolCourseOptions } from "@/lib/school/community";
import { useActivateSimulator, useSchoolSimulators, useSimulatorResults } from "@/lib/school/icfes";

type SimulatorsQuery = ReturnType<typeof useSchoolSimulators>;
type ResultsQuery = ReturnType<typeof useSimulatorResults>;
type CoursesQuery = ReturnType<typeof useSchoolCourseOptions>;
type ActivateMutation = ReturnType<typeof useActivateSimulator>;
type SimulatorKpis = NonNullable<SimulatorsQuery["data"]>["kpis"];

export type { ActivateMutation, CoursesQuery, ResultsQuery, SimulatorKpis, SimulatorsQuery };
