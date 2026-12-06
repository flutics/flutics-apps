function Frame({ title, columns, rows = 5 }: { title: string; columns?: string[]; rows?: number }) {
  return (
    <section className="cc-frame" aria-label={title}>
      <h2>{title}</h2>
      {columns && (
        <div className="cc-columns">
          {columns.map((c) => <span key={c}>{c}</span>)}
        </div>
      )}
      <div className="cc-blank cc-blank-rows" aria-hidden="true">
        {Array.from({ length: rows }, (_, i) => <i key={i} />)}
      </div>
    </section>
  );
}

export function Rules() {
  return (
    <div className="cc-stack">
      <Frame title="Regras centrais" columns={['Nome', 'Subsistema', 'Atenção', 'Crítico', 'Versão']} />
      <Frame title="Regras dos aplicativos" columns={['Nome', 'Aplicativo']} rows={3} />
      <Frame title="Políticas" rows={4} />
    </div>
  );
}
