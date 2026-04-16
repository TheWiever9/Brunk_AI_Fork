import type { ReactNode } from "react";
import {
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { createTranslator } from "./lib/languages";
import { AdminScreen } from "./screens/AdminScreen";
import { ClientScreen } from "./screens/ClientScreen";
import { useMarket } from "./state/market-provider";

export default function App() {
  const { state } = useMarket();
  const location = useLocation();
  const language = state.ui.language;
  const tr = createTranslator(language);
  const isClientDisplay = location.pathname.startsWith("/client");
  const isAdminDisplay = location.pathname.startsWith("/admin");

  return (
    <div
      className={
        isClientDisplay
          ? "h-[100dvh] overflow-hidden bg-background text-foreground"
          : "min-h-screen bg-background text-foreground"
      }
    >
      {!isClientDisplay && (
        <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur">
          <div
            className={
              isAdminDisplay
                ? "mx-auto flex w-full max-w-[1800px] items-center justify-between px-2 py-3 sm:px-3 lg:px-4"
                : "mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3 sm:px-6"
            }
          >
            <Link
              to="/client"
              className="text-lg font-semibold tracking-tight sm:text-xl"
            >
              {tr("Beursfuif Beurs", "Beursfuif Market")}
            </Link>
            <nav className="flex items-center gap-2">
              <TabLink to="/client">{tr("Klanten", "Clients")}</TabLink>
              <TabLink to="/admin">{tr("Bar", "Bar")}</TabLink>
            </nav>
          </div>
        </header>
      )}

      <main
        className={
          isClientDisplay
            ? "h-[100dvh] w-full overflow-hidden"
            : isAdminDisplay
              ? "mx-auto min-h-[calc(100dvh-72px)] w-full max-w-[1800px] px-2 py-4 sm:px-3 lg:px-4"
              : "mx-auto w-full max-w-6xl px-4 py-6 sm:px-6"
        }
      >
        <Routes>
          <Route path="/admin" element={<AdminScreen />} />
          <Route path="/client" element={<ClientScreen />} />
          <Route path="*" element={<Navigate to="/client" replace />} />
        </Routes>
      </main>
    </div>
  );
}

type TabLinkProps = {
  children: ReactNode;
  to: string;
};

function TabLink({ children, to }: TabLinkProps) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          "rounded-full px-4 py-1.5 text-sm font-medium transition",
          isActive
            ? "bg-primary text-primary-foreground"
            : "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ].join(" ")
      }
    >
      {children}
    </NavLink>
  );
}
