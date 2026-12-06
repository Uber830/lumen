import type { SchoolStudentsResult, SchoolCourseOptionsResult } from "@/lib/school/community";
import type { InviteUserMutation, UpdateMembershipResult } from "@/lib/users/invitations";

type StudentsQuery = SchoolStudentsResult;
type CoursesQuery = SchoolCourseOptionsResult;
type InviteMutation = InviteUserMutation;
type UpdateMembershipMutation = UpdateMembershipResult;

export type { CoursesQuery, InviteMutation, StudentsQuery, UpdateMembershipMutation };
