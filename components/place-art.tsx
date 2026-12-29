// 쓸 수 있는 사진이 없는 식당과 카페에 넣는 그림. 식당은 수저, 카페는 커피다.
export const ART_NOTE = "그림이에요. 실제 모습과 달라요";

export function PlaceArt({ name, cafe }: { name: string; cafe: boolean }) {
  return (
    <svg role="img" aria-label={`${name} 자리에 넣은 ${cafe ? "커피" : "수저"} 그림`} viewBox="0 0 400 300" className="block size-full"
      style={{ background: cafe ? "linear-gradient(#fdeee0, #f9d6bd)" : "linear-gradient(#fff1d6, #ffdca8)" }}
      stroke="#5b3a29" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
      {cafe ? <>
        <path d="M168 104q-10-12 0-24t0-24M200 98q-10-12 0-24t0-24M232 104q-10-12 0-24t0-24" fill="none" stroke="#fff" strokeWidth="10" />
        <ellipse cx="200" cy="260" rx="118" ry="15" fill="#fff" />
        <path d="M116 134H284V190C284 234 254 256 200 256S116 234 116 190Z" fill="#8cc8f5" />
        <path d="M284 154h14a27 27 0 0 1 0 56h-20" fill="none" strokeWidth="10" />
        <ellipse cx="200" cy="134" rx="84" ry="19" fill="#9c6242" />
        <path d="M170 134q30-11 60 0" fill="none" stroke="#c98d63" />
      </> : <g transform="translate(0 6)">
        <path d="M150 146h16l5 118a13 13 0 0 1-26 0Z" fill="#f2b55c" />
        <ellipse cx="158" cy="106" rx="31" ry="44" fill="#f7cf86" />
        <path d="M143 92q3-17 14-20" fill="none" stroke="#fff" strokeWidth="7" />
        <path d="M222 66h13l-2 208h-9ZM255 66h13l-2 208h-9Z" fill="#f2b55c" />
        <path d="M222.500 92h12M255.500 92h12" stroke="#5798d7" strokeWidth="8" />
      </g>}
    </svg>
  );
}
