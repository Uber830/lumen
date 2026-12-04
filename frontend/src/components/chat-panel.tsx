// =============================================================================
// The panel of messages.
// -----------------------------------------------------------------------------
// The thread of a conversation, read the way the rest of the platform is
// read: the list of conversations on the left, the thread on the right,
// and every piece of chrome taken from the same kit.
//
// The corners are the square ones of the design system, the labels are
// in the mono of the system, and the conversation that is being read
// says who is on the other side.
// =============================================================================

import { useRouteContext } from "@tanstack/react-router";
import { Loader2, MessageSquare, Plus, Send } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import {
  Button,
  Chip,
  EmptyState,
  SearchField,
  SectionCard,
  SegmentedControl,
  Toolbar,
} from "@/components/ui-kit";
import { useChatConversations, useChatMessages, useSendChatMessage } from "@/lib/storage/hooks";
import { useCreateChatConversation } from "@/features/chat/use-conversations";
import { cn } from "@/lib/utils";
import type { SessionContext } from "@/lib/auth/functions";

/** The hour of a message, as the thread shows it. */
function timeLabel(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
}

/** The day of a message, when it is not today. */
function dayLabel(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const sameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  if (sameDay) return "Hoy";
  return date.toLocaleDateString("es-CO", { day: "2-digit", month: "short" });
}

/**
 * The height the panel of messages takes: the space that is left on the
 * screen.
 *
 * It was a fixed amount of rem subtracted from the height of the
 * window, and that number assumed the header of the page was always
 * one line tall. When the header of a role wraps (the subtitle of the
 * teacher is longer than the one of the student), the panel grew past
 * the bottom of the screen and the field of writing fell out of
 * view. Now the panel measures the space it has.
 */
function usePanelHeight(ref: React.RefObject<HTMLElement | null>): number | null {
  const [height, setHeight] = useState<number | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => {
      const main = element.closest("main");
      // The margin of the foot of the page: the panel ends where the
      // page ends, not at the edge of the window.
      const foot = main ? parseFloat(getComputedStyle(main).paddingBottom) || 0 : 0;
      // The card that holds the panel draws a line under itself, and
      // that line is part of the height of the page.
      const card = element.closest("section");
      const edge = card ? parseFloat(getComputedStyle(card).borderBottomWidth) || 0 : 0;
      const available = window.innerHeight - element.getBoundingClientRect().top - foot - edge;
      // The height is cut down, never up: a panel one pixel taller
      // than the space it has would put a scrollbar on the page.
      setHeight(Math.max(520, Math.floor(available)));
    };

    measure();
    window.addEventListener("resize", measure);
    // The letters of the system arrive after the first paint: the
    // header can change its height with them.
    void document.fonts?.ready.then(measure);

    return () => {
      window.removeEventListener("resize", measure);
    };
  }, [ref]);

  return height;
}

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

/** The name of each group, as the picker shows it. */
const GROUP_LABELS: Record<ChatContactGroup, string> = {
  admin: "Administración",
  teacher: "Docentes",
  student: "Estudiantes",
};

export function ChatPanel({
  session: sessionProp,
  contacts,
}: {
  /**
   * The signed-in user. The routes pass it; when it is missing the
   * panel falls back to the closest route context, which is where the
   * role layouts put it.
   */
  session?: SessionContext;
  /**
   * When present, the panel offers to start a direct conversation with
   * one of them. A reader only sees the conversations they are in.
   */
  contacts?: ChatContact[];
}) {
  const routeContext = useRouteContext({ strict: false }) as unknown as
    { session?: SessionContext } | undefined;
  const session = sessionProp ?? routeContext?.session;
  const schoolId = session?.primarySchoolId ?? null;
  const userId = session?.user.id ?? null;

  const conversations = useChatConversations(schoolId);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [contactId, setContactId] = useState<string>("");
  // The group the picker is showing: the reader says who they write to
  // before saying to whom.
  const [group, setGroup] = useState<ChatContactGroup | "all">("all");

  const activeConversation = useMemo(() => {
    if (activeId) return conversations.data?.find((c) => c.id === activeId) ?? null;
    return conversations.data?.[0] ?? null;
  }, [activeId, conversations.data]);

  const messages = useChatMessages(activeConversation?.id ?? null);
  const send = useSendChatMessage(schoolId ?? "");
  const createConversation = useCreateChatConversation(schoolId ?? "");

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  // The name the reader types in the picker of a new conversation.
  const [query, setQuery] = useState("");

  // The thread of the conversation, the part that scrolls.
  const hiloRef = useRef<HTMLDivElement>(null);
  // The panel itself: its height is the space that is left on screen.
  const panelRef = useRef<HTMLDivElement>(null);
  const panelHeight = usePanelHeight(panelRef);

  /**
   * The thread opens on the newest message.
   *
   * The panel is as tall as the screen, and a chat that opens on its
   * oldest message hides what the reader came for: the last thing that
   * was said.
   */
  useEffect(() => {
    const hilo = hiloRef.current;
    if (!hilo) return;
    hilo.scrollTop = hilo.scrollHeight;
  }, [messages.data, activeConversation?.id]);

  /**
   * The contacts the reader can write to, and the groups they are in.
   *
   * The picker only offers the groups that have someone: an empty
   * group is not a choice.
   */
  const { groups, visibleContacts, chosen } = useMemo(() => {
    const all = contacts ?? [];
    const counts = new Map<ChatContactGroup, number>();
    for (const contact of all) {
      if (!contact.group) continue;
      counts.set(contact.group, (counts.get(contact.group) ?? 0) + 1);
    }
    const options = (Object.keys(GROUP_LABELS) as ChatContactGroup[])
      .filter((key) => (counts.get(key) ?? 0) > 0)
      .map((key) => ({ id: key, label: GROUP_LABELS[key], count: counts.get(key) ?? 0 }));

    // The group chosen may not have anyone (the reader picked it when
    // the list was different): the picker falls back to the first one
    // that does, without asking the reader again.
    const chosen =
      group !== "all" && options.some((option) => option.id === group)
        ? group
        : options.length > 0
          ? (options[0].id as ChatContactGroup)
          : "all";

    // The search narrows the group that is chosen.
    const search = query.trim().toLowerCase();
    const inGroup = chosen === "all" ? all : all.filter((contact) => contact.group === chosen);
    const matching = search
      ? inGroup.filter(
          (contact) =>
            contact.full_name.toLowerCase().includes(search) ||
            (contact.detail ?? "").toLowerCase().includes(search),
        )
      : inGroup;

    return { groups: options, visibleContacts: matching, chosen };
  }, [contacts, group, query]);

  if (!schoolId) {
    return (
      <div className="surface-card mx-auto max-w-md p-8 text-center">
        <h1 className="text-xl font-semibold">No hay colegio activo</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Tu cuenta no está asociada a un colegio.
        </p>
      </div>
    );
  }

  async function onSend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeConversation || sending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    setSending(true);
    try {
      await send.mutateAsync({
        conversationId: activeConversation.id,
        body: trimmed,
      });
      setDraft("");
    } finally {
      setSending(false);
    }
  }

  async function onStartConversation() {
    if (!contactId || createConversation.isPending) return;
    const contact = contacts?.find((item) => item.user_id === contactId);
    const created = await createConversation.mutateAsync({
      title: contact ? contact.full_name : null,
      kind: "direct",
      memberIds: [contactId],
    });
    setActiveId(created.id);
    setStarting(false);
    setContactId("");
  }

  const hasContacts = Boolean(contacts && contacts.length > 0);
  const list = conversations.data ?? [];

  return (
    <SectionCard className="overflow-hidden" bodyClassName="p-0">
      {/*
        The panel takes the height of the screen that is left: the thread
        is the work of the page and it deserves the space, instead of
        floating in the middle of a short box. The height is measured,
        so it is the same for every role and for every width of the
        window.

        The column of the phone is bound to the width of the panel: without
        it the thread asks for the width of its longest message and the
        panel grows past the screen.
      */}
      <div
        ref={panelRef}
        style={panelHeight ? { height: `${panelHeight}px` } : undefined}
        className="grid min-h-[520px] grid-cols-[minmax(0,1fr)] md:grid-cols-[340px_minmax(0,1fr)]"
      >
        {/* La lista de conversaciones */}
        <aside className="flex min-h-0 flex-col border-b border-border md:border-b-0 md:border-r">
          <Toolbar className="bg-secondary">
            <span className="font-mono text-[10.8px] uppercase tracking-[0.16em] text-muted-foreground">
              Conversaciones
            </span>
            <div className="ml-auto flex items-center gap-2">
              <Chip tone="muted">{list.length}</Chip>
              {hasContacts ? (
                starting ? (
                  <Button variant="ghost" size="xs" onClick={() => setStarting(false)}>
                    Cancelar
                  </Button>
                ) : (
                  <Button variant="outline" size="xs" icon={Plus} onClick={() => setStarting(true)}>
                    Nueva
                  </Button>
                )
              ) : null}
            </div>
          </Toolbar>

          {hasContacts && starting ? (
            <div className="space-y-3 border-b border-border p-3">
              {/*
                The reader says who they write to before saying to
                whom: choosing a group filters the list below.
              */}
              {groups.length > 1 ? (
                <SegmentedControl
                  options={groups}
                  value={chosen}
                  onChange={(id) => {
                    setGroup(id as ChatContactGroup);
                    setContactId("");
                  }}
                  ariaLabel="Con quién querés hablar"
                  className="w-full flex-wrap"
                />
              ) : null}

              <SearchField
                value={query}
                onChange={(value) => {
                  setQuery(value);
                  setContactId("");
                }}
                placeholder="Buscar por nombre"
                label="Buscar por nombre"
                className="w-full"
              />

              <div className="max-h-[220px] overflow-y-auto rounded-idx border border-border">
                {visibleContacts.length === 0 ? (
                  <p className="px-3 py-4 text-center text-[12.6px] text-muted-foreground">
                    {query.trim()
                      ? "Nadie coincide con la búsqueda."
                      : "No hay nadie en este grupo."}
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {visibleContacts.map((contact) => (
                      <li key={contact.user_id}>
                        <button
                          type="button"
                          onClick={() => setContactId(contact.user_id)}
                          aria-pressed={contactId === contact.user_id}
                          className={cn(
                            "flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left transition-colors",
                            contactId === contact.user_id ? "bg-primary-soft" : "hover:bg-muted",
                          )}
                        >
                          <span className="text-[13px] font-medium">{contact.full_name}</span>
                          {contact.detail ? (
                            <span className="text-[11.6px] text-muted-foreground">
                              {contact.detail}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Button
                variant="primary"
                size="sm"
                onClick={() => void onStartConversation()}
                disabled={!contactId || createConversation.isPending}
                className="w-full"
              >
                {createConversation.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                ) : null}
                Iniciar conversación
              </Button>
              {createConversation.isError ? (
                <p role="alert" className="text-xs text-destructive">
                  {createConversation.error.message}
                </p>
              ) : null}
            </div>
          ) : null}

          {conversations.isLoading ? (
            <p className="px-[18px] py-4 text-[13px] text-muted-foreground">
              Cargando conversaciones...
            </p>
          ) : conversations.error ? (
            <p role="alert" className="px-[18px] py-4 text-[13px] text-destructive">
              {conversations.error.message}
            </p>
          ) : list.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="Sin conversaciones"
              description={
                hasContacts
                  ? "Todavía no tenés conversaciones. Iniciá una con alguien."
                  : "Cuando alguien te escriba, la conversación aparece acá."
              }
            />
          ) : (
            <ul className="flex-1 divide-y divide-border overflow-y-auto">
              {list.map((conversation) => (
                <li key={conversation.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(conversation.id)}
                    className={cn(
                      "flex w-full items-center gap-3 px-[18px] py-3 text-left transition-colors",
                      activeConversation?.id === conversation.id
                        ? "bg-primary-soft"
                        : "hover:bg-muted",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.4px] font-medium">
                        {conversation.title ?? "Conversación"}
                      </span>
                      <span className="mt-px block font-mono text-[10.8px] uppercase tracking-[0.14em] text-muted-foreground">
                        {conversation.kind === "direct" ? "Directa" : "Grupo"}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* El hilo */}
        <section className="flex min-h-0 flex-col">
          <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border px-[18px] py-3.5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">
                {activeConversation?.title ?? "Sin conversación abierta"}
              </p>
              <p className="mt-px text-[12px] text-muted-foreground">
                {activeConversation
                  ? activeConversation.kind === "direct"
                    ? "Conversación directa"
                    : "Conversación de grupo"
                  : "Elegí una conversación de la lista"}
              </p>
            </div>
            {messages.data && messages.data.length > 0 ? (
              <Chip tone="muted">
                {messages.data.length} {messages.data.length === 1 ? "mensaje" : "mensajes"}
              </Chip>
            ) : null}
          </header>

          <div
            ref={hiloRef}
            className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-secondary/40 px-[18px] py-4"
          >
            {/*
              The thread reads like a chat: the oldest message is the
              first one and the newest one is the last, right above the
              field of writing. The server sends them the other way
              around (the newest first, the way a list of the newest
              things is sent), so they are turned here.
            */}
            <div className="mt-auto space-y-3">
              {messages.isLoading ? (
                <p className="text-[13px] text-muted-foreground">Cargando mensajes...</p>
              ) : messages.error ? (
                <p role="alert" className="text-[13px] text-destructive">
                  {messages.error.message}
                </p>
              ) : !messages.data || messages.data.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-muted-foreground">
                  Todavía no hay mensajes en esta conversación.
                </p>
              ) : (
                [...messages.data].reverse().map((message) => {
                  const mine = message.sender_id === userId;
                  return (
                    <div
                      key={message.id}
                      className={cn("flex", mine ? "justify-end" : "justify-start")}
                    >
                      <div
                        className={cn(
                          "max-w-[78%] rounded-idx border px-[14px] py-[10px]",
                          mine ? "border-primary/30 bg-primary-soft" : "border-border bg-card",
                        )}
                      >
                        {!mine && message.sender_name ? (
                          <p className="mb-1 font-mono text-[10.6px] uppercase tracking-[0.14em] text-muted-foreground">
                            {message.sender_name}
                          </p>
                        ) : null}
                        <p className="text-[13.2px] leading-relaxed whitespace-pre-wrap">
                          {message.body}
                        </p>
                        <p className="mt-1 text-right font-mono text-[10.6px] text-muted-foreground">
                          {dayLabel(message.sent_at)} {timeLabel(message.sent_at)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/*
            The field of writing: a box that grows, because a message
            is not always one line. The button sits at its foot, so the
            whole area reaches the bottom of the panel.
          */}
          <form
            onSubmit={onSend}
            className="flex shrink-0 items-end gap-2 border-t border-border px-[18px] py-3"
          >
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                // Enter sends the message; Shift+Enter breaks the line.
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              rows={3}
              placeholder="Escribí un mensaje..."
              disabled={!activeConversation || sending}
              aria-label="Mensaje"
              className="min-h-[86px] min-w-0 flex-1 resize-y rounded-idx border border-input bg-card px-[13px] py-[10px] text-[13.4px] leading-relaxed outline-none transition-colors focus:border-ring disabled:cursor-not-allowed disabled:opacity-60"
            />
            <Button
              type="submit"
              icon={Send}
              disabled={!activeConversation || sending || !draft.trim()}
            >
              Enviar
            </Button>
          </form>
        </section>
      </div>
    </SectionCard>
  );
}
