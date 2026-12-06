const PageFootnote = () => (
  <>
    {/* The foot of the view: the state of the system, so that a page
          is never a blank rectangle. */}
    <p className="mt-6 flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
      <span>El filtro por curso y la búsqueda se ejecutan en el servidor.</span>
    </p>
  </>
);

export { PageFootnote };
