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
      <span className="lbl rv">{FORMAT_DATA.eyebrow}</span>
      <h2 className="f-h rv" style={{ '--d': '.05s' }}>
        {FORMAT_DATA.heading}
      </h2>
      <div className="f-meta rv" style={{ '--d': '.1s' }}>
        {FORMAT_DATA.metaChips.map((chip, idx) => (
          <Fragment key={chip}>
            {idx > 0 && <i />}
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

          <div className="games">
            {stage1.games.map((g) => (
              <span key={g}>{g}</span>
            ))}
          </div>

          <div className="sub">{stage1.pointsTitle}</div>
          <div className="pts">
            {stage1.points.map((pt) => (
              <div key={pt.rank} className={pt.isGold ? 'g' : ''}>
                <small>{pt.rank}</small>
                <b>{pt.score}</b>
                <em>điểm</em>
              </div>
            ))}
          </div>

          <div className="spec" style={{ marginTop: '10px' }}>
            {stage1.rankingNote}
          </div>

          <div className="sub">{stage1.seedTitle}</div>
          <div className="seed">
            {stage1.seeds.map((s) => (
              <div key={s.rank}>
                <span className={s.isGold ? 'rk g' : 'rk'}>{s.rank}</span>
                <span>{s.label}</span>
                <b>{s.bonus}</b>
              </div>
            ))}
          </div>

          <div className="stg-foot">
            <div className="stg-notes">
              <span>{stage1.note}</span>
            </div>
          </div>
        </section>

        <div className="flow rv" aria-hidden="true">
          <i />
          <b />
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

          <div className="formula">
            {stage2.formula.map((item, idx) => (
              <Fragment key={item.title}>
                {idx > 0 && (
                  <span className="formula-op" aria-hidden="true">
                    +
                  </span>
                )}
                <div className={item.isAccent ? 'formula-item accent' : 'formula-item'}>
                  <b>{item.title}</b>
                  <small>{item.sub}</small>
                </div>
              </Fragment>
            ))}
          </div>

          <div className="sub">{stage2.pointsTitle}</div>
          <div className="pts">
            {stage2.points.map((pt) => (
              <div key={pt.rank} className={pt.isGold ? 'g' : ''}>
                <small>{pt.rank}</small>
                <b>{pt.score}</b>
                <em>điểm</em>
              </div>
            ))}
          </div>

          <div className="sub">{stage2.winConditionTitle}</div>
          <div className="cm">
            <div className="cm-s">
              <b>{stage2.threshold}</b>
              <small>{stage2.thresholdLabel}</small>
              <em>{stage2.thresholdName}</em>
            </div>
            <div className="cm-a" aria-hidden="true">
              <i />
            </div>
            <div className="cm-s win">
              <span className="ic">
                <CrownIcon />
              </span>
              <small>{stage2.winRank}</small>
              <em>{stage2.winTitle}</em>
            </div>
          </div>

          <div className="stg-foot">
            <div className="stg-notes">
              {stage2.notes.map((note) => (
                <span key={note}>{note}</span>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
