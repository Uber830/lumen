/** The branding as it travels in the session: what the app needs to paint itself, so the
 * first frame already has it. */
export type SchoolBranding = {
  id: string;
  name: string;
  display_name: string | null;
  logo_url: string | null;
  primary_color: string | null;
};

export type School = {
  id: string;
  name: string;
  short_code: string;
  status: string;
  display_name: string | null;
  logo_url: string | null;
  primary_color: string | null;
};
