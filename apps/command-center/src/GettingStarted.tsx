import { useState } from 'react';
import { Button } from 'antd';
import { CheckCircleFilled } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { appHref } from './appLink';
import type { StationRow } from './station-data';
import { STEPS, doneKeys } from './steps';

const STORAGE_KEY = 'cc.primeiros-passos.dismissed';

function readDismissed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(dismissed: boolean) {
  try {
    if (dismissed) localStorage.setItem(STORAGE_KEY, '1');
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* in-memory only */
  }
}

export function GettingStarted() {
  const [dismissed, setDismissed] = useState(readDismissed);
  const q = useQuery<StationRow>('station_volume');
  const done = q.error || !q.rows.length ? new Set<string>() : doneKeys(q.rows);
  const completed = STEPS.filter((s) => done.has(s.key)).length;

  const dismiss = () => {
    setDismissed(true);
    writeDismissed(true);
  };

  const reopen = () => {
    setDismissed(false);
    writeDismissed(false);
  };

  if (dismissed) {
    return (
      <Button type="link" size="small" onClick={reopen} aria-expanded={false}>
        Primeiros passos
      </Button>
    );
  }

  return (
    <section className="cc-start" role="region" aria-label="Primeiros passos">
      <header className="cc-starthead">
        <div className="cc-starttitle">
          <h2>Primeiros passos</h2>
          <span className="cc-startprog">{completed} de {STEPS.length} concluídos</span>
        </div>
        <Button type="link" size="small" onClick={dismiss}>
          Dispensar
        </Button>
      </header>
      <ol className="cc-startsteps">
        {STEPS.map((step, i) => {
          const isDone = done.has(step.key);
          return (
            <li key={step.key} className="cc-startstep">
              <span className={`cc-startnum${isDone ? ' cc-startdone' : ''}`}>
                {isDone ? <CheckCircleFilled /> : i + 1}
              </span>
              <div className="cc-startbody">
                <strong>{step.title}</strong>
                <p>{step.hint}</p>
                <div className="cc-startlinks">
                  {step.links.map((link) => (
                    <Button
                      key={`${link.app}${link.path ?? ''}`}
                      type="link"
                      href={appHref(link.app, link.path)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {link.label}
                    </Button>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}