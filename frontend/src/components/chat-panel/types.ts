/** Someone the reader can start a conversation with. */
export type ChatContact = {
  user_id: string;
  full_name: string;
  /** What the reader knows of them: their role, or their subject. */
  detail?: string;
  /**
   * The group the contact belongs to. The picker of a new conversation
   * filters by it: choosing "docentes" shows only the teachers.
   */
  group?: ChatContactGroup;
};

/** The groups a conversation can start with. */
export type ChatContactGroup = "admin" | "teacher" | "student";
