import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { LogoMark } from "../landing/Logo";

export function RouteTransition() {
  const location = useLocation();
  useEffect(() => {
    if (!location.hash) window.scrollTo({ top: 0, behavior: "instant" });
  }, [location.pathname, location.hash]);
  return <div key={location.pathname} className="route-ink-stroke" aria-hidden="true" />;
}

// Only used for genuine pending work: no forced timer or theatrical progress %.
export function PageLoader({ message = "Opening your workspace…" }: { message?: string }) {
  return <div className="brand-loader" role="status" aria-live="polite" aria-label={message}>
    <div className="brand-loader-lockup">
      <div className="brand-loader-symbol" aria-hidden="true"><LogoMark size={60} assembling/></div>
      <p className="brand-loader-name">Gauntlex<span>.</span></p>
      <div className="brand-loader-line" aria-hidden="true"><span/></div>
      <p className="brand-loader-message">{message}</p>
    </div>
    <p className="brand-loader-signature">A little further, every day.</p>
  </div>;
}

export function RouteLoader({ message = "Loading…" }: { message?: string }) {
  return <PageLoader message={message}/>;
}
