import './lanterns.css';

const LANTERNS = [
  {
    id: 'l1',
    src: '/landing/img/landing/lantern-big.png',
    left: '6%',
    height: '20px',
    alpha: '0.72',
    duration: '26s',
    delay: '-4s',
    sway: '16px',
  },
  {
    id: 'l2',
    src: '/landing/img/landing/lantern-small.png',
    left: '92%',
    height: '15px',
    alpha: '0.68',
    duration: '22s',
    delay: '-11s',
    sway: '-14px',
  },
  {
    id: 'l3',
    src: '/landing/img/landing/lantern-small.png',
    left: '18%',
    height: '14px',
    alpha: '0.6',
    duration: '28s',
    delay: '-17s',
    sway: '12px',
  },
  {
    id: 'l4',
    src: '/landing/img/landing/lantern-big.png',
    left: '82%',
    height: '19px',
    alpha: '0.66',
    duration: '24s',
    delay: '-7s',
    sway: '-18px',
  },
  {
    id: 'l5',
    src: '/landing/img/landing/lantern-big.png',
    left: '36%',
    height: '17px',
    alpha: '0.58',
    duration: '30s',
    delay: '-21s',
    sway: '14px',
  },
  {
    id: 'l6',
    src: '/landing/img/landing/lantern-small.png',
    left: '68%',
    height: '15px',
    alpha: '0.62',
    duration: '21s',
    delay: '-14s',
    sway: '-12px',
  },
  {
    id: 'l7',
    src: '/landing/img/landing/lantern-big.png',
    left: '52%',
    height: '18px',
    alpha: '0.55',
    duration: '27s',
    delay: '-2s',
    sway: '10px',
  },
];

/**
 * Pure-CSS GPU-composited floating lantern overlay (zero canvas, zero JS animation loop).
 */
export default function LanternCanvas({ count = 7, paused = false, opacity = 1 }) {
  return (
    <div
      className={`tyhb-lantern-layer${paused ? ' tyhb-lantern-layer--paused' : ''}`}
      style={opacity !== 1 ? { opacity } : undefined}
      aria-hidden="true"
    >
      {LANTERNS.slice(0, count).map((item) => (
        <img
          key={item.id}
          src={item.src}
          alt=""
          decoding="async"
          className="tyhb-lantern-item"
          style={{
            left: item.left,
            '--lh': item.height,
            '--la': item.alpha,
            '--ld': item.duration,
            '--ldl': item.delay,
            '--lx': item.sway,
          }}
        />
      ))}
    </div>
  );
}
