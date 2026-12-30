import { useState } from 'react';
import { t } from './i18n';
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
  const q = useQuery<StationRow>('station_volume', undefined, { enabled: !dismissed });
  const done = q.error || !q.rows.length ? new Set<string>() : doneKeys(q.rows);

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
        {t('Getting started')}
      </Button>
    );
  }

  return (
    <section className="cc-start" role="region" aria-label={t('Getting started')}>
      <header className="cc-starthead">
        <div className="cc-starttitle">
          <h2>{t('Getting started')}</h2>
        </div>
        <Button type="link" size="small" onClick={dismiss}>
          {t('Dismiss')}
        </Button>
      </header>
      <ol className="cc-startsteps">
        {STEPS.map((step, i) => {
          const isDone = done.has(step.key);
          return (
            <li key={step.key} className="cc-startstep">
              <span className={`cc-startnum${isDone ? ' cc-startdone' : ''}`}>
                {isDone ? <CheckCircleFilled aria-label={t('Done')} /> : i + 1}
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
