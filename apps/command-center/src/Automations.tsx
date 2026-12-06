import { Alert, Table } from 'antd';
import { SUBS, type Sub } from './flow-data';
import { StatusGlyph } from './status';

/** What the manifests declare. Delivery counters and failures live in the events service, which an app cannot read yet. */
export function Automations() {
  const live = SUBS.filter((s) => !s.planned);
  return (
    <div className="cc-stack">
      <Alert type="info" showIcon message="Mostrando as assinaturas declaradas pelos aplicativos."
        description="O estado de cada entrega (concluídas, em nova tentativa, com falha) é lido do serviço de eventos por um administrador do espaço; este aplicativo ainda não tem esse acesso." />
      <section className="cc-kpis" aria-label="Resumo das automações">
        <div><b>{new Set(SUBS.map((s) => s.event)).size}</b><span>eventos publicados</span></div>
        <div><b>{live.length}</b><span>assinaturas declaradas</span></div>
        <div><b>{SUBS.length - live.length}</b><span>planejadas</span></div>
      </section>
      <section className="cc-frame" aria-label="Assinaturas">
        <div className="cc-fhead"><h2>Quem reage a cada evento</h2></div>
        <Table<Sub> size="middle" pagination={false} rowKey="id" dataSource={SUBS} scroll={{ x: 640 }}
          columns={[
            { title: 'Evento', dataIndex: 'event', render: (v, s) => <span><b className="cc-mono">{v}</b><br /><span className="cc-note">publicado por {s.publisher}</span></span> },
            { title: 'Reação', dataIndex: 'action', render: (v, s) => <span><b>{s.consumer}</b><br /><span className="cc-note"><span className="cc-mono">{v}</span>. {s.note}</span></span> },
            { title: 'Situação', key: 'st', render: (_, s) => <span className="cc-status"><StatusGlyph status={s.planned ? 'unknown' : 'healthy'} />{s.planned ? 'Planejada' : 'Declarada'}</span> },
          ]} />
      </section>
    </div>
  );
}
