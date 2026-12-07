import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Icon, type IconName } from "../components/Icon";
import { Logo, NightSceneDesktop, NightSceneMobile } from "../components/Illustrations";
import { clearFlash, peekFlash } from "../lib/flash";

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "gauge",
    title: "Barometar svaki sat",
    text: "Vrijeme se povlači samo, sa Open-Meteo servisa. Ne moraš ništa da upisuješ.",
  },
  {
    icon: "check",
    title: "Unos u dva dodira",
    text: "„Dobro sam“ ili „Boli me“. Detalje dodaješ kad glavobolja prođe.",
  },
  {
    icon: "trend",
    title: "Lični rizik za sjutra",
    text: "Procjena uči iz tvoje istorije: koje vrijeme tebi donosi glavobolju.",
  },
];

export function Welcome() {
  // e.g. "Nalog je obrisan." after account deletion
  const [notice] = useState(() => peekFlash());
  useEffect(() => clearFlash(), []);

  return (
    <div className="welcome">
      <header className="welcome-header">
        <span className="brand">
          <Logo />
          Dnevnik migrene
        </span>
        <Link to="/login" className="btn btn-outline">
          Prijavi se
        </Link>
      </header>

      {notice && (
        <p className="notice" role="status">
          <Icon name="check" size={18} />
          {notice}
        </p>
      )}

      <section className="welcome-hero">
        <NightSceneMobile />
        <div className="welcome-copy a-rise">
          <div className="eyebrow eyebrow-accent">
            DNEVNIK MIGRENE<span className="d-only"> · PODGORICA</span>
          </div>
          <h1>Znaj šta dolazi, prije nego što zaboli.</h1>
          <p className="welcome-lead">
            <span className="m-only">Pratimo pritisak i vlažnost svaki sat i povezujemo ih sa tvojim glavoboljama.</span>
            <span className="d-only">
              Svaki sat pratimo pritisak, temperaturu i vlažnost za tvoj grad i povezujemo ih sa tvojim
              glavoboljama. Ujutru vidiš lični rizik za taj dan.
            </span>
          </p>
          <ul className="welcome-features m-only">
            {FEATURES.map((f) => (
              <li key={f.title}>
                <Icon name={f.icon} strokeWidth={1.8} />
                <span>{f.title}</span>
              </li>
            ))}
          </ul>
          <div className="welcome-actions">
            <Link to="/login" className="btn btn-primary btn-lg">
              Prijavi se
            </Link>
            <p className="welcome-register">
              Nemaš nalog? <Link to="/register">Napravi ga za minut</Link>
            </p>
          </div>
        </div>
        <div className="welcome-art d-only">
          <NightSceneDesktop />
        </div>
      </section>

      <section className="welcome-cards d-only">
        {FEATURES.map((f) => (
          <div key={f.title} className="feature-card">
            <Icon name={f.icon} size={28} strokeWidth={1.8} />
            <h2>{f.title}</h2>
            <p>{f.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
