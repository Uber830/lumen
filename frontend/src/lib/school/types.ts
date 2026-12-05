// School domain types: the school profile and its visible identity.
// Consumed by the admin "Personalización" view, the brand of the app-shell and the dashboard.
// The visible identity of a school is its name, its shield and its colour.

/** The school's branding, as it travels in the session: the colour, the logo and the name the
 *  app needs to paint itself, so the first frame already has them. */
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
