import type { ReactNode } from "react";

export type Mood = "calm" | "happy" | "sorry";
const LINE = "#5b3a29";
const FUR = "#c69370";
const DARK = "#a87554";
const CREAM = "#fff0dc";

// 마스코트 온수달. 팀 시안(mockup/온수달 마스코트 시안)의 지도와 청록색 가방을 살려, 테두리가 있는 통통한 그림체로 새로 그렸다.
// 꼬리·눈·머리·지도는 따로 움직이게 묶었다.
export function Onsudal({ busy = false, mood = "calm", className }: { busy?: boolean; mood?: Mood; className?: string }) {
  return (
    <svg aria-hidden viewBox="22 14 356 404" className={`onsudal ${busy ? "is-busy" : ""} ${className ?? ""}`} strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="200" cy="403" rx="112" ry="10" fill="#1d5fa8" opacity=".14" />
      <g className="cutout" stroke={LINE} strokeWidth="8">
        <path className="tail" d="M252 372C306 392 362 362 362 306C362 280 328 278 324 304C320 330 292 336 256 326Z" fill={DARK} />
        <ellipse cx="160" cy="388" rx="32" ry="17" fill={DARK} /><ellipse cx="240" cy="388" rx="32" ry="17" fill={DARK} />
        <path d="M200 252C142 252 112 296 112 338C112 376 148 392 200 392C252 392 288 376 288 338C288 296 258 252 200 252Z" fill={FUR} />
        <ellipse cx="200" cy="346" rx="54" ry="40" fill={CREAM} stroke="none" />
        <path d="M142 286Q214 316 268 352" fill="none" stroke={LINE} strokeWidth="20" /><path d="M142 286Q214 316 268 352" fill="none" stroke="#35a3a0" strokeWidth="9" />
        <rect x="244" y="334" width="54" height="44" rx="15" fill="#35a3a0" /><path d="M246 350Q271 366 296 350" fill="none" strokeWidth="5" /><circle cx="271" cy="359" r="5" fill="#ffe28a" strokeWidth="4" />
        <g className="head">
          <path d="M192 42Q190 22 206 20Q202 30 218 28Q212 34 212 44" fill={FUR} />
          <circle cx="84" cy="92" r="27" fill={FUR} /><circle cx="316" cy="92" r="27" fill={FUR} />
          <circle cx="82" cy="91" r="11" fill="#ffc4b5" stroke="none" /><circle cx="318" cy="91" r="11" fill="#ffc4b5" stroke="none" />
          <path d="M200 40C116 40 44 88 44 170C44 246 112 280 200 280C288 280 356 246 356 170C356 88 284 40 200 40Z" fill={FUR} />
          <path d="M200 168C172 150 108 160 108 210C108 248 150 264 200 264C250 264 292 248 292 210C292 160 228 150 200 168Z" fill={CREAM} stroke="none" />
          <circle cx="100" cy="204" r="27" fill="#ff9d98" stroke="none" opacity=".85" /><circle cx="300" cy="204" r="27" fill="#ff9d98" stroke="none" opacity=".85" />
          <circle cx="90" cy="194" r="6" fill="#fff" stroke="none" /><circle cx="290" cy="194" r="6" fill="#fff" stroke="none" />
          {mood === "happy" ? <path d="M146 180Q158 162 170 180M230 180Q242 162 254 180" fill="none" /> : (
            <g className="eyes" stroke="none">
              <ellipse cx="158" cy="174" rx="11" ry="13" fill="#3b251b" /><ellipse cx="242" cy="174" rx="11" ry="13" fill="#3b251b" />
              <circle cx="162" cy="169" r="4" fill="#fff" /><circle cx="246" cy="169" r="4" fill="#fff" />
            </g>
          )}
          {mood === "sorry" && <path d="M142 152L164 146M258 152L236 146" fill="none" strokeWidth="6" />}
          <path d="M200 200C190 200 184 193 186 187C188 182 212 182 214 187C216 193 210 200 200 200Z" fill="#3b251b" stroke="none" />
          {mood === "happy" ? <path d="M182 207Q200 214 218 207Q216 236 200 236Q184 236 182 207Z" fill="#f27f7a" strokeWidth="6" />
            : mood === "sorry" ? <path d="M188 224Q200 212 212 224" fill="none" strokeWidth="6" />
            : <path d="M180 208Q190 222 200 208Q210 222 220 208" fill="none" strokeWidth="6" />}
          <path d="M52 190L30 185M54 212L33 217M348 190L370 185M346 212L367 217" fill="none" strokeWidth="5" />
        </g>
        <g className="map">
          <path d="M120 306L157 296L195 308L232 296V350L195 362L157 350L120 360Z" fill="#ffe28a" strokeWidth="7" />
          <path d="M157 296V350M195 308V362" fill="none" stroke="#e8bd4b" strokeWidth="4" />
          <path d="M134 342Q152 314 172 332T216 316" fill="none" stroke="#5798d7" strokeWidth="6" strokeDasharray="2 11" />
          <circle cx="217" cy="314" r="6" fill="#ff8f8a" stroke="none" />
          <ellipse cx="117" cy="334" rx="19" ry="22" fill={FUR} /><ellipse cx="236" cy="330" rx="19" ry="22" fill={FUR} />
        </g>
      </g>
    </svg>
  );
}

// 온수달이 하는 말. 왼쪽 꼬리가 온수달을 가리킨다.
export function Speech({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative rounded-3xl border border-line bg-white px-4 py-4 sm:px-5 ${className}`}>
      <span aria-hidden className="absolute top-1/2 -left-2 size-4 -translate-y-1/2 rotate-45 border-b border-l border-line bg-white" />
      {children}
    </div>
  );
}

// 결과 화면에서 한마디 할 때 쓴다.
export function OnsudalSays({ busy, mood, children }: { busy?: boolean; mood?: Mood; children: ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <Onsudal busy={busy} mood={mood} className="w-22 shrink-0" />
      <Speech className="min-w-0"><p className="font-bold">{children}</p></Speech>
    </div>
  );
}
