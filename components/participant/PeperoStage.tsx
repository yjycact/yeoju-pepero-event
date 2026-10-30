"use client";

import { useMemo } from "react";

const SPRINKLE_COLORS = ["#f0668f", "#7fd6c2", "#8cc8ff", "#ffd866", "#ffffff", "#ffc8d8", "#b99cff"];

const STAGE_LABEL = ["막대 과자 준비 완료!", "초콜릿 코팅 완료!", "스프링클 장식 완료!", "빼빼로 완성!"];

/** 결정적(매번 같은) 의사 난수 - 새로고침해도 스프링클 위치가 같도록 */
function seeded(i: number) {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function Star({ x, y, size = 1, className, delay = 0, fill = "#fff6c9" }: { x: number; y: number; size?: number; className: string; delay?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path
        className={className}
        style={{ animationDelay: `${delay}ms` }}
        d="M0,-7 L1.8,-1.8 L7,0 L1.8,1.8 L0,7 L-1.8,1.8 L-7,0 L-1.8,-1.8Z"
        fill={fill}
      />
    </g>
  );
}

function Heart({ x, y, size = 1, delay = 0, fill = "#f0668f" }: { x: number; y: number; size?: number; delay?: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path
        style={{ animationDelay: `${delay}ms` }}
        d="M0,-2 C0,-7 -8,-7 -8,-2 C-8,3 -2,6 0,9 C2,6 8,3 8,-2 C8,-7 0,-7 0,-2Z"
        fill={fill}
      />
    </g>
  );
}

/**
 * 미션 완료 개수(0~3)에 따라 단계적으로 완성되는 빼빼로
 * 0: 막대 과자 / 1: 초콜릿 코팅 / 2: 스프링클 / 3: 완성 + 축하 효과
 * 영상 없이 SVG + CSS 애니메이션으로만 구현 (prefers-reduced-motion 지원)
 */
export default function PeperoStage({ count }: { count: number }) {
  const stage = Math.max(0, Math.min(3, count));

  const sprinkles = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        x: 108 + seeded(i + 1) * 24,
        y: 44 + seeded(i + 101) * 140,
        r: Math.round(seeded(i + 201) * 180 - 90),
        color: SPRINKLE_COLORS[i % SPRINKLE_COLORS.length],
      })),
    [],
  );

  return (
    <figure className="relative mx-auto flex w-full flex-col items-center" aria-label={`빼빼로 완성 단계 ${stage}/3: ${STAGE_LABEL[stage]}`}>
      <svg viewBox="0 0 240 290" className="h-auto w-[200px] max-w-full sm:w-[220px]" role="img" aria-hidden="true">
        <defs>
          <radialGradient id="plate" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#fffaf0" />
            <stop offset="100%" stopColor="#f8ead2" />
          </radialGradient>
          <linearGradient id="biscuit" x1="0" x2="1">
            <stop offset="0%" stopColor="#f3d29e" />
            <stop offset="55%" stopColor="#e9c58f" />
            <stop offset="100%" stopColor="#d4a96c" />
          </linearGradient>
          <linearGradient id="choco" x1="0" x2="1">
            <stop offset="0%" stopColor="#7a4a2e" />
            <stop offset="45%" stopColor="#5e351f" />
            <stop offset="100%" stopColor="#3f2213" />
          </linearGradient>
        </defs>

        {/* 배경 접시 */}
        <circle cx="120" cy="150" r="112" fill="url(#plate)" />
        <circle cx="120" cy="150" r="112" fill="none" stroke="#f0d9b5" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />

        {/* 그림자 */}
        <ellipse cx="122" cy="276" rx="34" ry="6" fill="#c99a5b" opacity="0.25" />

        <g className={stage === 3 ? "pepero-float" : undefined}>
          <g transform="rotate(-4 120 150)">
            {/* 막대 과자 */}
            <rect x="106" y="30" width="28" height="240" rx="14" fill="url(#biscuit)" />
            {[210, 226, 242, 258].map((y) => (
              <path key={y} d={`M110 ${y} q10 -4 20 0`} stroke="#c99a5b" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.6" />
            ))}
            <rect x="111" y="36" width="5" height="228" rx="2.5" fill="#fff" opacity="0.25" />

            {/* 1단계: 초콜릿 코팅 (위에서 아래로) */}
            <g className={`pepero-coat ${stage >= 1 ? "is-on" : ""}`}>
              <path
                d="M103,44 a17,17 0 0 1 34,0 V194 q-4,12 -8,0 q-4,-8 -8,8 q-4,14 -8,-2 q-5,-10 -10,-6 Z"
                fill="url(#choco)"
              />
              <rect x="110" y="38" width="5" height="150" rx="2.5" fill="#fff" opacity="0.22" />
            </g>

            {/* 2단계: 스프링클 */}
            {sprinkles.map((s, i) => (
              <g key={i} transform={`translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`}>
                <rect
                  className={`pepero-sprinkle ${stage >= 2 ? "is-on" : ""}`}
                  style={{ animationDelay: `${300 + i * 70}ms`, ["--r" as string]: `${s.r}deg` }}
                  x="-1.8"
                  y="-4.5"
                  width="3.6"
                  height="9"
                  rx="1.8"
                  fill={s.color}
                />
              </g>
            ))}
          </g>
        </g>

        {/* 1단계 반짝임 */}
        <Star x={86} y={70} className={`pepero-sparkle ${stage >= 1 ? "is-on" : ""}`} />
        <Star x={156} y={108} size={0.8} delay={500} className={`pepero-sparkle ${stage >= 1 ? "is-on" : ""}`} />
        <Star x={84} y={150} size={0.7} delay={900} className={`pepero-sparkle ${stage >= 1 ? "is-on" : ""}`} />

        {/* 3단계 축하 효과 */}
        {stage === 3 && (
          <g className="pepero-burst">
            <Heart x={62} y={110} size={1.2} />
            <Heart x={180} y={84} size={1} delay={600} fill="#ff8fb1" />
            <Heart x={176} y={190} size={1.3} delay={1200} />
            <Heart x={66} y={206} size={0.9} delay={1800} fill="#ff8fb1" />
            <Star x={60} y={60} size={1.4} className="" delay={300} fill="#ffd866" />
            <Star x={186} y={140} size={1.2} className="" delay={900} fill="#ffd866" />
            <Star x={190} y={46} size={0.9} className="" delay={1500} fill="#8cc8ff" />
            <Star x={52} y={160} size={1} className="" delay={2100} fill="#7fd6c2" />
          </g>
        )}
      </svg>

      <figcaption className="mt-1 flex flex-col items-center gap-1">
        {stage === 3 ? (
          <span className="animate-pop-in font-display text-3xl text-berry-600 drop-shadow-[0_2px_0_#fff]">빼빼로 완성!</span>
        ) : (
          <span className="rounded-full bg-white/80 px-3 py-1 text-sm font-semibold text-choco-500 shadow-soft">
            {stage}/3 · {STAGE_LABEL[stage]}
          </span>
        )}
      </figcaption>
    </figure>
  );
}
