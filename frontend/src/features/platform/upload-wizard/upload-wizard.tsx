import { AlertTriangle } from "lucide-react";
import { useRef, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import {
  useCatalogOptions,
  useChangeMaterialStatus,
  useCreateMaterial,
  usePlatformSchools,
  useUploadFile,
} from "@/lib/platform/hooks";

import { MetadataStep } from "./metadata-step";
import { OriginStep } from "./origin-step";
import { ReviewStep } from "./review-step";
import { WizardFooter } from "./wizard-footer";
import { WizardSteps } from "./wizard-steps";

export function UploadWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const options = useCatalogOptions();
  const schools = usePlatformSchools({ per_page: 50 });
  const upload = useUploadFile();
  const create = useCreateMaterial();
  const changeStatus = useChangeMaterialStatus();

  const [step, setStep] = useState(1);
  const [origin, setOrigin] = useState<"upload" | "link">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [fileId, setFileId] = useState<string | null>(null);
  const [externalUrl, setExternalUrl] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState("");
  const [area, setArea] = useState("");
  const [grades, setGrades] = useState<string[]>([]);
  const [visibleTo, setVisibleTo] = useState("all");
  const [description, setDescription] = useState("");
  const [selectedSchools, setSelectedSchools] = useState<string[]>([]);
  // The decision about the schools comes before the list of them:
  // the piece goes to the whole network or to the schools that are
  // picked. The list only shows up when it is needed.
  const [schoolScope, setSchoolScope] = useState<"all" | "some">("all");
  const [problem, setProblem] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // The assistant starts from scratch every time it is opened: the
  // parent remounts it with a key, so no effect is needed to clean the
  // state of the previous run.

  async function onPickFile(picked: File | null) {
    if (!picked) return;
    setFile(picked);
    setProblem(null);
    // The name of the file proposes the title; the user can change it.
    setTitle(picked.name.replace(/\.[^.]+$/, ""));
    try {
      const result = await upload.mutateAsync(picked);
      setFileId(result.file_id);
      if (result.duplicate_of) {
        setProblem(
          `Este archivo ya existe en el catálogo como ${result.duplicate_of.code}. Puedes continuar, pero quedará como un material nuevo.`,
        );
      }
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "No se pudo subir el archivo.");
    }
  }

  function toggleGrade(grade: string) {
    setGrades((current) =>
      current.includes(grade) ? current.filter((value) => value !== grade) : [...current, grade],
    );
  }

  function toggleSchool(schoolId: string) {
    setSelectedSchools((current) =>
      current.includes(schoolId)
        ? current.filter((value) => value !== schoolId)
        : [...current, schoolId],
    );
  }

  // The step 2 cannot be left without the fields the backend asks for.
  const metadataReady = Boolean(title.trim() && type && area);
  const canContinue =
    step === 1 ? (origin === "upload" ? Boolean(fileId) : externalUrl) : metadataReady;
  // The backend publishes a piece with title, type and area. The grades
  // are optional: without them the piece is for every grade. The
  // schools are optional too: the decision "todos" takes them all.
  const schoolsReady = schoolScope === "all" || selectedSchools.length > 0;
  const canPublish = metadataReady && schoolsReady;

  async function publish() {
    setProblem(null);
    try {
      const material = await create.mutateAsync({
        title: title.trim(),
        type,
        area,
        grades,
        visible_to: visibleTo,
        description: description.trim() || null,
        origin,
        external_url: origin === "link" ? externalUrl.trim() : null,
        school_ids: schoolScope === "some" ? selectedSchools : [],
        all_schools: schoolScope === "all",
        file_id: origin === "upload" ? fileId : null,
      });
      // The material is born as a draft: publishing it is another call,
      // so the history says when it happened.
      await changeStatus.mutateAsync({ id: material.id, status: "published" });
      onClose();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "No se pudo crear el material.");
    }
  }

  const schoolName = (id: string) =>
    (schools.data?.items ?? []).find((school) => school.id === id)?.name ?? id;

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-h-[88vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cargar contenido</DialogTitle>
          <DialogDescription>
            Material de la editorial. Al publicar, queda disponible para los colegios que elijas.
          </DialogDescription>
        </DialogHeader>

        <WizardSteps step={step} />

        {problem && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning-soft px-3 py-2 text-xs text-warning"
          >
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.9} aria-hidden />
            {problem}
          </p>
        )}

        {step === 1 && (
          <OriginStep
            origin={origin}
            setOrigin={setOrigin}
            inputRef={inputRef}
            onPickFile={onPickFile}
            file={file}
            fileId={fileId}
            externalUrl={externalUrl}
            setExternalUrl={setExternalUrl}
          />
        )}

        {step === 2 && (
          <MetadataStep
            options={options}
            title={title}
            setTitle={setTitle}
            type={type}
            setType={setType}
            area={area}
            setArea={setArea}
            grades={grades}
            toggleGrade={toggleGrade}
            visibleTo={visibleTo}
            setVisibleTo={setVisibleTo}
            schoolScope={schoolScope}
            setSchoolScope={setSchoolScope}
            schools={schools}
            selectedSchools={selectedSchools}
            toggleSchool={toggleSchool}
            description={description}
            setDescription={setDescription}
          />
        )}

        {step === 3 && (
          <ReviewStep
            schoolScope={schoolScope}
            selectedSchools={selectedSchools}
            schoolName={schoolName}
            title={title}
            type={type}
            area={area}
            grades={grades}
            visibleTo={visibleTo}
            origin={origin}
            file={file}
            canPublish={canPublish}
          />
        )}

        <WizardFooter
          onClose={onClose}
          step={step}
          setStep={setStep}
          canContinue={canContinue}
          canPublish={canPublish}
          create={create}
          publish={publish}
        />
      </DialogContent>
    </Dialog>
  );
}
