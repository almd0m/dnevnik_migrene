import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AsideScene, Logo } from "./Illustrations";

/** Login / register frame: illustrated panel on the left (desktop), form on the right. */
export function AuthShell({
  quote,
  text,
  children,
}: {
  quote: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <div className="auth">
      <aside className="auth-aside">
        <AsideScene />
        <Link to="/welcome" className="brand">
          <Logo />
          Dnevnik migrene
        </Link>
        <div className="auth-quote">
          <p className="auth-quote-title">{quote}</p>
          <p>{text}</p>
        </div>
      </aside>
      <main className="auth-main">
        <div className="auth-panel">{children}</div>
      </main>
    </div>
  );
}

export function StepBar({ step, total }: { step: number; total: number }) {
  return (
    <div className="steps">
      <div className="steps-bar" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i < step ? "on" : undefined} />
        ))}
      </div>
      <span className="steps-label">
        <span className="m-only">
          {step} / {total}
        </span>
        <span className="d-only">
          Korak {step} od {total}
        </span>
      </span>
    </div>
  );
}
