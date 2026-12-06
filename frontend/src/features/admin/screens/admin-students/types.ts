import { useSchoolCourseOptions, useSchoolStudents } from "@/lib/school/community";
import { useInviteUser, useUpdateMembership } from "@/lib/users/invitations";

type StudentsQuery = ReturnType<typeof useSchoolStudents>;
type CoursesQuery = ReturnType<typeof useSchoolCourseOptions>;
type InviteMutation = ReturnType<typeof useInviteUser>;
type UpdateMembershipMutation = ReturnType<typeof useUpdateMembership>;

export type { CoursesQuery, InviteMutation, StudentsQuery, UpdateMembershipMutation };
