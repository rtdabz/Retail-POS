// Layered rice fields for the register's welcome panel. No remote assets.
export function HarvestLandscape() {
  return (
    <svg aria-hidden="true" viewBox="0 0 480 620" preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 size-full" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="harvest-sky" x2="0" y2="1">
          <stop stopColor="#0b392f" />
          <stop offset=".27" stopColor="#226552" />
          <stop offset=".53" stopColor="#9cbea0" />
          <stop offset=".68" stopColor="#ffdda0" />
        </linearGradient>
        <radialGradient id="harvest-glow">
          <stop stopColor="#ffe9a7" stopOpacity=".68" />
          <stop offset="1" stopColor="#ffdf8a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="harvest-paddy" x2=".8" y2=".45">
          <stop stopColor="#e8d989" /><stop offset="1" stopColor="#8bb865" />
        </linearGradient>
        <linearGradient id="harvest-front" x2=".2" y2="1">
          <stop stopColor="#22664b" /><stop offset="1" stopColor="#07362d" />
        </linearGradient>
        <g id="harvest-tree">
          <path d="M-2 0L0-48 2 0Z" fill="#1d4f3d" />
          <path d="M0-5C-24-9-7-65 0-65S23-12 0-5Z" fill="#245e46" />
          <path d="M0-65Q17-18 0-6Q26-15 0-65" fill="#79a865" />
        </g>
        <g id="harvest-ear" fill="currentColor">
          <path d="M0 0Q2-98 23-142" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M2-12Q-1-62-17-91Q5-67 2-12M4-35Q13-78 40-94Q16-73 4-35" />
          {Array.from({length: 7}, (_, i) => <g key={i} transform={`translate(${9+i*1.95} ${-93-i*7.4}) rotate(16)`}>
            <ellipse cx="-3" cy="-4" rx="2.2" ry="6.4" transform="rotate(-32 -3 -4)" />
            <ellipse cx="3" cy="-6" rx="2.2" ry="6.4" transform="rotate(32 3 -6)" />
          </g>)}
        </g>
      </defs>
      <path fill="url(#harvest-sky)" d="M0 0H480V620H0z" />
      <circle cx="326" cy="312" r="198" fill="url(#harvest-glow)" />
      <circle cx="326" cy="312" r="61" fill="#fff1bd" />
      <g fill="none" stroke="#ffefc6" strokeLinecap="round">
        <path opacity=".23" d="M-8 221H91m7 0h22m-91 7h44m292 15h104m-64-6h90M202 304h88m62 13h102" />
        <path opacity=".46" d="M-4 264h145m5 0h19m212 6h120" />
      </g>
      <g fill="none" stroke="#184f41" strokeWidth="2" strokeLinecap="round">
        <path d="M171 226q9-3 16 4 3-9 14-11M212 203q6 0 10 4 4-6 10-6M218 244q5-1 10 4 2-6 8-7" />
      </g>
      <path d="M0 315 64 287 92 295 122 285 217 328 257 315 304 335 361 318 383 322 468 284 490 283V480H0" fill="#83a67e" />
      <path d="M0 296Q66 301 152 335T340 371Q421 317 480 318V470H0" fill="#54896c" />
      <path d="M0 372Q124 359 240 384Q344 338 480 356V480H0" fill="#326e55" />
      <path d="M0 398Q228 376 480 387V620H0" fill="url(#harvest-paddy)" />
      <path d="M0 406Q245 375 480 399M0 415Q203 396 480 417M0 436Q228 405 480 447" fill="none" stroke="#799c52" strokeWidth="4" />
      <path d="M0 382Q95 344 234 401T480 425V475Q294 417 179 415T0 443" fill="#90b663" />
      <g transform="translate(117 381)">
        <use href="#harvest-tree" transform="translate(-27 5) scale(.86)" />
        <use href="#harvest-tree" transform="translate(-10 2) scale(1.2)" />
        <path fill="#f9dfa0" d="M0 0V-24l24-22 25 23V3Z" />
        <path fill="#cdad6f" d="M49-23h52V4L49 3Z" />
        <path fill="#1e5745" d="M23-49h57l27 27H47zM-7-21l30-28 30 28h-7L23-41 1-21Z" />
        <path fill="#33614a" d="M17 0v-18h14V1ZM60-14h11v9H60zm21 0h11v9H81z" />
        <use href="#harvest-tree" transform="translate(112 7) scale(.7)" />
      </g>
      <path d="M0 401Q104 363 260 397Q146 379 0 422" fill="#3d794d" />
      <path d="M0 452Q144 413 304 436T480 465V620H0" fill="#528e4d" />
      <path d="M0 471Q178 408 480 490M0 494Q217 409 480 521M0 527Q227 414 480 565" fill="none" stroke="#a9c165" strokeWidth="6" />
      <path d="M480 399Q368 400 217 456T0 529V620H480" fill="url(#harvest-front)" />
      {Array.from({length: 7}, (_, i) => <path key={i}
        d={`M480 ${409+i*16}Q365 ${406+i*11} 209 ${465+i*23}T-25 ${544+i*28}`}
        fill="none" stroke="#8ab558" opacity={.83-i*.085} strokeWidth={3+i} />)}
      <path d="M0 505Q120 497 238 554T480 546V620H0" fill="#0a4335" />
      <path d="M0 532Q151 510 249 580Q390 528 480 517V620H0" fill="#09362e" />
      {[12,42,64,99,127,151,329,365,383,420,454,476].map((x,i) =>
        <use key={x} href="#harvest-ear" color={['#50855b','#97a85d','#387955','#c8bc68'][i%4]}
          transform={`translate(${x} 641) scale(${x>240?-1:1} ${[1.06,.86,.68,.81,.51,.36,.49,.65,.84,1.12,1,.72][i]}) rotate(${i%3*10-12})`} />)}
    </svg>
  );
}
