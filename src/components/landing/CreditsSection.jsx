import { CREDITS_DATA } from '../../data/landingData';

/**
 * Organiser and sponsors showcase block at the bottom of the landing page.
 */
export default function CreditsSection() {
  return (
    <>
      <div className="blk org">
        <span className="lbl rv">{CREDITS_DATA.organiserLabel}</span>
        <span className="name rv rv-blur" style={{ '--d': '.12s' }}>
          {CREDITS_DATA.organiserName}
        </span>
      </div>

      <div className="blk spons">
        <span className="lbl rv">{CREDITS_DATA.sponsorsLabel}</span>
        <div className="row">
          {CREDITS_DATA.sponsors.map((sponsor, idx) => (
            <img
              key={sponsor.name}
              className={`${sponsor.className ? `${sponsor.className} ` : ''}rv pop`}
              style={{ '--d': idx === 0 ? '.14s' : '.32s' }}
              src={sponsor.src}
              alt={sponsor.name}
              loading="lazy"
              decoding="async"
            />
          ))}
        </div>
      </div>
    </>
  );
}
