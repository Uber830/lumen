import type { Dispatch, SetStateAction } from "react";

import { type SchoolMember } from "@/features/academics/types";
import { MemberEditDialog } from "@/features/admin/member-edit-dialog";
import { MemberManageDialog } from "@/features/admin/member-manage-dialog";
import { type SchoolMemberRow } from "@/lib/school/community";

type MemberDialogsProps = {
  selectedStudent: SchoolMemberRow | null;
  setSelectedStudent: Dispatch<SetStateAction<SchoolMemberRow | null>>;
  editingStudent: SchoolMemberRow | null;
  setEditingStudent: Dispatch<SetStateAction<SchoolMemberRow | null>>;
  asMember: (row: SchoolMemberRow) => SchoolMember;
};

const MemberDialogs = ({
  selectedStudent,
  setSelectedStudent,
  editingStudent,
  setEditingStudent,
  asMember,
}: MemberDialogsProps) => (
  <>
    {selectedStudent && (
      <MemberManageDialog
        member={asMember(selectedStudent)}
        roleLabel="estudiante"
        onClose={() => setSelectedStudent(null)}
        onEdit={() => {
          setEditingStudent(selectedStudent);
          setSelectedStudent(null);
        }}
      />
    )}

    {editingStudent && (
      <MemberEditDialog
        member={{
          membership_id: editingStudent.membership_id,
          full_name: editingStudent.full_name,
          username: editingStudent.username,
          course_ids: editingStudent.course_ids,
        }}
        role="student"
        onClose={() => setEditingStudent(null)}
        onSaved={() => setEditingStudent(null)}
      />
    )}
  </>
);

export { MemberDialogs };
