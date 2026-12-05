/** The answer of a successful login: a teacher of a school, nothing else. */
export function signedInSession() {
  return {
    tokens: {
      access_token: "a",
      refresh_token: "r",
      token_type: "Bearer",
      expires_at: new Date().toISOString(),
      expires_in: 900,
    },
    session: {
      user: { id: "1", email: "ana@colegio.edu.co" },
      profile: null,
      memberships: [
        {
          id: "m",
          school_id: "s",
          role: "teacher",
          admin_role: null,
          is_primary: true,
          joined_at: "",
        },
      ],
      platform_role: null,
      primary_school_id: "s",
      school: null,
    },
  };
}
