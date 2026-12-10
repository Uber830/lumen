// Inputs and results for the privileged /v1/users/* endpoints: inviting users (single and
// bulk) and issuing or revoking the PIN of a membership.

export type InviteUserInput = {
  /** The text the person signs in with. It is unique in the platform. */
  username: string;
  full_name: string;
  role: "school_admin" | "teacher" | "student";
  school_id?: string;
  is_primary?: boolean;
  course_ids?: string[];
  course_subject_ids?: string[];
};

export type InviteUserResult = {
  user_id: string;
  username: string;
  role: string;
  school_id: string;
  membership_id: string;
  // The PIN of the new account, in clear. The database only keeps the hash: the PIN travels in
  // this answer alone, so the admin can print it on the access card of the person.
  pin: string;
};

type BulkInviteFailure = {
  index: string;
  username: string | null;
  error: string;
};

export type BulkInviteResponse = {
  created: InviteUserResult[];
  failures: BulkInviteFailure[];
};

export type MembershipUpdateResult = {
  membership_id: string;
  school_id: string;
  user_id: string;
  role: string;
  revoked: boolean;
};

export type UpdateMembershipInput = {
  membershipId: string;
  revoked: boolean;
};

/** The PIN of a member, issued again. The plain PIN travels only here. */
export type MemberPinResult = {
  membership_id: string;
  user_id: string;
  username: string;
  pin: string;
};
