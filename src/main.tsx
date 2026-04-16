import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import App from "./App";
import "./index.css";
import { MarketProvider } from "./state/market-provider";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <MarketProvider>
        <App />
        <Toaster richColors position="bottom-right" closeButton />
      </MarketProvider>
    </BrowserRouter>
  </StrictMode>,
);
