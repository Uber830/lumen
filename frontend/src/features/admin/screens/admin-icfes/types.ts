import type { SchoolCourseOptionsResult } from "@/lib/school/community";
import type {
  SchoolSimulatorsResult,
  SimulatorResultsResult,
  ActivateSimulatorResult,
} from "@/lib/school/icfes";

type SimulatorsQuery = SchoolSimulatorsResult;
type ResultsQuery = SimulatorResultsResult;
type CoursesQuery = SchoolCourseOptionsResult;
type ActivateMutation = ActivateSimulatorResult;
type SimulatorKpis = NonNullable<SimulatorsQuery["data"]>["kpis"];

export type { ActivateMutation, CoursesQuery, ResultsQuery, SimulatorKpis, SimulatorsQuery };
