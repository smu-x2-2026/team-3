import type { Status } from "../lib/recommend";

const LOOK: Record<Status, { mark: string; className: string }> = {
  확인됨: { mark: "✓", className: "border-ok-line bg-ok-soft text-ok" },
  주의: { mark: "!", className: "border-warn-line bg-warn-soft text-warn" },
  없음: { mark: "✕", className: "border-control bg-paper text-sub" },
  미확인: { mark: "?", className: "border-control bg-paper text-sub" },
};

// 고른 시설은 색으로, 고르지 않은 시설은 회색으로 보여 준다. 색 말고 기호와 글자로도 알 수 있다.
export function NeedPill({ label, status, chosen }: { label: string; status: Status; chosen: boolean }) {
  const { mark, className } = LOOK[status];
  return (
    <li className={`rounded-lg border-2 px-2.5 py-1 text-sm leading-snug ${chosen ? `font-bold ${className}` : "border-transparent bg-unknown-soft text-sub"}`}>
      <span className="block">{label}</span>
      <span className="block"><span aria-hidden>{mark} </span>{status}</span>
    </li>
  );
}
