import { memo } from 'react';
import shard from '../assets/moon-shard.webp';

// The three sockets follow the actual slot positions, including gaps in a link.
export const RelicSeal = memo(function RelicSeal({ ids }: { ids: (number | null)[] }) {
  return (
    <div className="verdict-seal" aria-hidden="true">
      <svg className="verdict-rings" viewBox="-120 -120 240 240" fill="none" stroke="currentColor">
        <g className="dial-engraving">
          <circle r="103" strokeWidth=".6" />
          <circle r="96" strokeWidth="1.1" />
          <circle r="80" strokeWidth=".5" />
          <path d="M0 -96 83.14 48H-83.14Z M0 96 83.14 -48H-83.14Z" opacity=".55" strokeWidth=".7"/>
          {Array.from({ length: 72 }, (_, i) =>
            <path d={i % 6 ? 'M0 -100v2.5' : 'M0 -106v17'} key={i} transform={`rotate(${i * 5})`} strokeWidth={i % 6 ? '.65' : '1'} />
          )}
          {[0, 120, 240].map(a => <g key={a} transform={`rotate(${a})`}>
            <path d="M-78 -45A90 90 0 0 1 78 -45M-66 -38Q0 -117 66 -38" strokeWidth=".8"/>
            <path d="M0 77 3 91 0 112 -3 91Z" fill="currentColor" stroke="none" />
          </g>)}
        </g>
        {ids.map((id, i) => (
          <g key={i} transform={`rotate(${i * 120})`} className={id == null ? 'dial-socket' : 'dial-socket lit'}>
            <path className="dial-arc" d="M-78 -55A95.4 95.4 0 0 1 78 -55" strokeWidth="1.8" />
            <path d="M0 -117 11 -96 0 -80 -11 -96Z" fill="#0c111b" strokeWidth=".9" />
            <path className="socket-core" d="M0 -108 6 -96 0 -87 -6 -96Z" strokeWidth=".9" />
          </g>
        ))}
      </svg>
      <img className="relic-shard" src={shard} alt="" width="480" height="480" />
    </div>
  );
});
