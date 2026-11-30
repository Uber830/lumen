// =============================================================================
// The dialog of a new piece of content of a course subject.
// -----------------------------------------------------------------------------
// The material of a course subject is published by the teacher: a link,
// a note or a file. The three live in the same dialog, because they are
// the same act: putting something in front of the students.
//
// A file is uploaded to the material of the course subject, so the
// student opens it inside the app, the same as the rest of the material.
// =============================================================================

import { useState } from "react";

import { Button, SegmentedControl } from "@/components/ui-kit";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/dialog";
import { Field, TextArea, TextInput } from "@/features/teacher/activities/form-fields";
import { FileDrop } from "@/features/teacher/activities/file-pieces";
import { useCreateContentItem } from "@/lib/storage/hooks";
import { uploadClassContent } from "@/lib/storage/files";

/** The three kinds of content the teacher can publish. */
type ContentKind = "link" | "text" | "document";

const KINDS: { id: ContentKind; label: string }[] = [
  { id: "link", label: "Enlace" },
  { id: "text", label: "Texto" },
  { id: "document", label: "Archivo" },
];

export function NewContentDialog({
  open,
  onClose,
  schoolId,
  courseSubjectId,
}: {
  open: boolean;
  onClose: () => void;
  schoolId: string;
  courseSubjectId: string;
}) {
  const createItem = useCreateContentItem(schoolId);

  const [kind, setKind] = useState<ContentKind>("link");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  function reset() {
    setKind("link");
    setTitle("");
    setUrl("");
    setBody("");
    setFile(null);
    setProblem(null);
  }

  async function save() {
    setProblem(null);

    if (!title.trim()) {
      setProblem("El contenido necesita un título.");
      return;
    }
    if (kind === "link" && !url.trim()) {
      setProblem("Falta el enlace.");
      return;
    }
    if (kind === "text" && !body.trim()) {
      setProblem("Falta el texto.");
      return;
    }
    if (kind === "document" && !file) {
      setProblem("Elegí un archivo.");
      return;
    }

    // The file goes to the material of the course subject: the student
    // opens it inside the app.
    try {
      const storagePath =
        kind === "document" && file
          ? (await uploadClassContent({ courseSubjectId, file })).path
          : null;

      await createItem.mutateAsync({
        course_subject_id: courseSubjectId,
        title: title.trim(),
        kind,
        external_url: kind === "link" ? url.trim() : null,
        body: kind === "text" ? body.trim() : null,
        storage_path: storagePath,
      });
    } catch (error) {
      // The upload or the mutation failed: the teacher is told, and
      // the dialog stays open with what they wrote.
      setProblem(error instanceof Error ? error.message : "No se pudo guardar el contenido.");
      return;
    }

    reset();
    onClose();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          reset();
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nuevo contenido</DialogTitle>
          <DialogDescription>
            El material que tus estudiantes van a encontrar en la materia.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Field label="Título *" htmlFor="contenido-titulo">
            <TextInput
              id="contenido-titulo"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Guía de ejercicios: fracciones"
            />
          </Field>

          <Field label="Tipo">
            <SegmentedControl
              ariaLabel="Tipo de contenido"
              options={KINDS}
              value={kind}
              onChange={(id) => setKind(id as ContentKind)}
              className="w-fit"
            />
          </Field>

          {kind === "link" ? (
            <Field label="Enlace *" htmlFor="contenido-url">
              <TextInput
                id="contenido-url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://..."
              />
            </Field>
          ) : null}

          {kind === "text" ? (
            <Field label="Texto *" htmlFor="contenido-texto">
              <TextArea
                id="contenido-texto"
                rows={5}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder="La nota que lees los estudiantes"
              />
            </Field>
          ) : null}

          {kind === "document" ? (
            <Field label="Archivo *" hint="Se guarda en el material de la materia.">
              <FileDrop
                fileName={file?.name ?? null}
                hint="PDF, imagen o documento · máximo 10 MB"
                onSelect={setFile}
              />
            </Field>
          ) : null}

          {problem ? (
            <p role="alert" className="text-[13px] text-destructive">
              {problem}
            </p>
          ) : null}
          {createItem.isError ? (
            <p role="alert" className="text-[13px] text-destructive">
              {createItem.error.message}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              reset();
              onClose();
            }}
          >
            Cancelar
          </Button>
          <Button onClick={save} disabled={createItem.isPending}>
            {createItem.isPending ? "Guardando..." : "Guardar contenido"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
