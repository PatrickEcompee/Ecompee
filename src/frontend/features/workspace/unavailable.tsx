export function WorkspaceUnavailable({ title }: { title: string }) {
  return (
    <section className="workspace-page-heading" aria-labelledby="workspace-unavailable-title">
      <div>
        <p className="eyebrow">WORKSPACE</p>
        <h1 id="workspace-unavailable-title">{title}</h1>
        <p>This area is not connected to a production workflow yet.</p>
      </div>
    </section>
  );
}

