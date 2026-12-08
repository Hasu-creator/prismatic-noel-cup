import { Fragment } from 'react';
import { FORMAT_DATA } from '../../data/landingData';
import { CrownIcon } from './LandingDefs';

/**
 * Tournament format timeline and two-stage scoring / checkmate rules.
 */
export default function FormatSection() {
  const { stage1, stage2 } = FORMAT_DATA;

  return (
    <div className="fmt" id="the-thuc">
      <div className="fmt-intro rv-scrub rv-scrub-rise" data-scrub-end="0.34">
        <span className="lbl">{FORMAT_DATA.eyebrow}</span>
        <h2 className="f-h">{FORMAT_DATA.heading}</h2>
        <div className="f-meta">
          {FORMAT_DATA.metaChips.map((chip, idx) => (
            <Fragment key={chip}>
              {idx > 0 && <i aria-hidden="true" />}
              <span>{chip}</span>
            </Fragment>
          ))}
        </div>
      </div>

      <div className="map rv rv-map">
        {FORMAT_DATA.nodes.map((node) => (
          <div key={node.title} className={node.isWin ? 'node win' : 'node'}>
            <span className="ic">{node.isWin ? <CrownIcon /> : node.iconText}</span>
            <b>{node.title}</b>
            <small>{node.subtitle}</small>
          </div>
        ))}
      </div>

      <div className="stages-grid">
        <section className="stg rv rv-left">
          <header>
            <span className="no">{stage1.no}</span>
            <div>
              <small>{stage1.subtitle}</small>
              <b>{stage1.title}</b>
            </div>
            <span className="tag">{stage1.tag}</span>
          </header>

          <div className="fmt-block">
            <div className="fmt-tip-head">
              <b>{stage1.ruleTitle}</b>
              <span className="fmt-inline-badge">{stage1.ruleBadge}</span>
            </div>
            <p className="fmt-sub-line">{stage1.ruleSummary}</p>
          </div>

          <div className="fmt-adv">
            <div className="fmt-convert">
              <span className="fmt-convert-chip">{stage1.advantageFlow.from}</span>
              <span className="fmt-convert-arrow" aria-hidden="true">
                →
              </span>
              <span className="fmt-convert-chip accent">{stage1.advantageFlow.to}</span>
            </div>
            <div className="fmt-podium" aria-hidden="true">
              <div className="fmt-tier t1">
                <em>#1</em>
                <i />
              </div>
              <div className="fmt-tier t2">
                <em>#2</em>
                <i />
              </div>
              <div className="fmt-tier t3">
                <em>#3</em>
                <i />
              </div>
              <div className="fmt-tier t4">
                <em>···</em>
                <i />
              </div>
            </div>
            <p className="fmt-sub-line">{stage1.advantageSummary}</p>
          </div>
        </section>

        <div className="flow rv rv-zoom">
          <i aria-hidden="true" />
          <span className="flow-label">{FORMAT_DATA.breakLabel}</span>
        </div>

        <section className="stg s2c rv rv-right">
          <header>
            <span className="no">{stage2.no}</span>
            <div>
              <small>{stage2.subtitle}</small>
              <b>{stage2.title}</b>
            </div>
            <span className="tag">{stage2.tag}</span>
          </header>

          <div className="fmt-carry">
            <div className="fmt-carry-formula">
              {stage2.carryFormula.map((item, idx) => (
                <Fragment key={item.title}>
                  {idx > 0 && (
                    <span className="fmt-plus" aria-hidden="true">
                      +
                    </span>
                  )}
                  <div className={item.isAccent ? 'fmt-carry-chip accent' : 'fmt-carry-chip'}>
                    <b>{item.title}</b>
                    <small>{item.sub}</small>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>

          <div className="cm-arena">
            <div className="cm-arena-head">
              <i aria-hidden="true" />
              <span>{stage2.arenaTitle}</span>
              <i aria-hidden="true" />
            </div>

            <div className="cm-duel">
              {stage2.steps.map((step, idx) => (
                <Fragment key={step.id}>
                  {idx > 0 && (
                    <span className="cm-duel-arrow" aria-hidden="true">
                      <i />
                    </span>
                  )}
                  <div className={step.isWin ? 'cm-card win' : 'cm-card'}>
                    <span className="cm-card-ic">
                      {step.isWin ? <CrownIcon /> : <i className="cm-gem" aria-hidden="true" />}
                    </span>
                    <b>{step.title}</b>
                    <small>{step.summary}</small>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="fmt-footer-note rv">
        <i className="fmt-diamond" aria-hidden="true" />
        <span className="fmt-footer-text">{FORMAT_DATA.footerSummary}</span>
      </div>
    </div>
  );
}
