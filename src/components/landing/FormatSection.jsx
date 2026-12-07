import { Fragment, useState } from 'react';
import { Flame } from 'lucide-react';
import { FORMAT_DATA } from '../../data/landingData';
import { CrownIcon } from './LandingDefs';

/**
 * Tournament format timeline and two-stage scoring / checkmate rules.
 */
export default function FormatSection() {
  const { stage1, stage2 } = FORMAT_DATA;
  const [openTip, setOpenTip] = useState(null);

  const toggleTip = (id) => {
    setOpenTip((prev) => (prev === id ? null : id));
  };

  return (
    <div className="fmt" id="the-thuc">
      <span className="lbl rv">{FORMAT_DATA.eyebrow}</span>
      <h2 className="f-h rv" style={{ '--d': '.05s' }}>
        {FORMAT_DATA.heading}
      </h2>
      <div className="f-meta rv" style={{ '--d': '.1s' }}>
        {FORMAT_DATA.metaChips.map((chip, idx) => (
          <Fragment key={chip}>
            {idx > 0 && <i aria-hidden="true" />}
            <span>{chip}</span>
          </Fragment>
        ))}
      </div>

      <div className="map rv" style={{ '--d': '.15s' }}>
        {FORMAT_DATA.nodes.map((node) => (
          <div key={node.title} className={node.isWin ? 'node win' : 'node'}>
            <span className="ic">{node.isWin ? <CrownIcon /> : node.iconText}</span>
            <b>{node.title}</b>
            <small>{node.subtitle}</small>
          </div>
        ))}
      </div>

      <div className="stages-grid">
        <section className="stg rv">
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

          <button
            type="button"
            className={`fmt-adv fmt-has-pop ${openTip === 's1-adv' ? 'is-open' : ''}`}
            onClick={() => toggleTip('s1-adv')}
            aria-expanded={openTip === 's1-adv'}
          >
            <span className="fmt-adv-top">
              <span className="fmt-convert">
                <span className="fmt-convert-chip">{stage1.advantageFlow.from}</span>
                <span className="fmt-convert-arrow" aria-hidden="true">
                  →
                </span>
                <span className="fmt-convert-chip accent">{stage1.advantageFlow.to}</span>
              </span>
              <span className="fmt-tip-dot" aria-hidden="true">
                i
              </span>
            </span>
            <span className="fmt-podium" aria-hidden="true">
              <span className="fmt-tier t1">
                <em>#1</em>
                <i />
              </span>
              <span className="fmt-tier t2">
                <em>#2</em>
                <i />
              </span>
              <span className="fmt-tier t3">
                <em>#3</em>
                <i />
              </span>
              <span className="fmt-tier t4">
                <em>···</em>
                <i />
              </span>
            </span>
            <span className="fmt-sub-line">{stage1.advantageSummary}</span>
            <span className="fmt-pop" role="tooltip">
              {stage1.advantageTooltip}
            </span>
          </button>
        </section>

        <div className="flow rv">
          <i aria-hidden="true" />
          <button
            type="button"
            className={`flow-pill fmt-has-pop ${openTip === 'break' ? 'is-open' : ''}`}
            onClick={() => toggleTip('break')}
            aria-expanded={openTip === 'break'}
          >
            <strong>{FORMAT_DATA.breakLabel}</strong>
            <span className="fmt-tip-dot" aria-hidden="true">
              i
            </span>
            <span className="fmt-pop fmt-pop-center" role="tooltip">
              {FORMAT_DATA.breakTooltip}
            </span>
          </button>
        </div>

        <section className="stg s2c rv">
          <header>
            <span className="no">{stage2.no}</span>
            <div>
              <small>{stage2.subtitle}</small>
              <b>{stage2.title}</b>
            </div>
            <span className="tag">{stage2.tag}</span>
          </header>

          <button
            type="button"
            className={`fmt-carry fmt-has-pop ${openTip === 's2-carry' ? 'is-open' : ''}`}
            onClick={() => toggleTip('s2-carry')}
            aria-expanded={openTip === 's2-carry'}
          >
            <span className="fmt-carry-row">
              <span className="fmt-carry-formula">
                {stage2.carryFormula.map((item, idx) => (
                  <Fragment key={item.title}>
                    {idx > 0 && (
                      <span className="fmt-plus" aria-hidden="true">
                        +
                      </span>
                    )}
                    <span className={item.isAccent ? 'fmt-carry-chip accent' : 'fmt-carry-chip'}>
                      <b>{item.title}</b>
                      <small>{item.sub}</small>
                    </span>
                  </Fragment>
                ))}
              </span>
              <span className="fmt-tip-dot" aria-hidden="true">
                i
              </span>
            </span>
            <span className="fmt-pop" role="tooltip">
              {stage2.carryTooltip}
            </span>
          </button>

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
                  <button
                    type="button"
                    className={`${step.isWin ? 'cm-card win' : 'cm-card'} fmt-has-pop ${
                      openTip === step.id ? 'is-open' : ''
                    }`}
                    onClick={() => toggleTip(step.id)}
                    aria-expanded={openTip === step.id}
                  >
                    <span className="fmt-tip-dot" aria-hidden="true">
                      i
                    </span>
                    <span className="cm-card-ic">
                      {step.isWin ? <CrownIcon /> : <Flame size={18} strokeWidth={2.2} />}
                    </span>
                    <b>{step.title}</b>
                    <small>{step.summary}</small>
                    <span
                      className={step.isWin ? 'fmt-pop' : 'fmt-pop fmt-pop-left'}
                      role="tooltip"
                    >
                      {step.tooltip}
                    </span>
                  </button>
                </Fragment>
              ))}
            </div>

            <div className="cm-rail" aria-hidden="true">
              <span className="cm-rail-line" />
              {stage2.railLabels.map((label, idx) => (
                <span
                  key={label}
                  className={
                    idx === 2 ? 'cm-rail-node win' : idx === 1 ? 'cm-rail-node mid' : 'cm-rail-node'
                  }
                >
                  <i />
                  <em>{label}</em>
                </span>
              ))}
            </div>
          </div>
        </section>
      </div>

      <button
        type="button"
        className={`fmt-footer-note fmt-has-pop rv ${openTip === 'footer' ? 'is-open' : ''}`}
        onClick={() => toggleTip('footer')}
        aria-expanded={openTip === 'footer'}
      >
        <i className="fmt-diamond" aria-hidden="true" />
        <span className="fmt-footer-text">{FORMAT_DATA.footerSummary}</span>
        <span className="fmt-tip-dot" aria-hidden="true">
          i
        </span>
        <span className="fmt-pop fmt-pop-center" role="tooltip">
          {FORMAT_DATA.footerTooltip}
        </span>
      </button>
    </div>
  );
}
