import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";
import { identify } from "../../learning-service/cloud";
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
identify()
  .then((ok) => {
    if (ok)
      createRoot(document.getElementById("root")!).render(
        <StrictMode>
          <App />
        </StrictMode>,
      );
  })
  .catch(() => {
    document.getElementById("root")!.textContent =
      "无法验证登录状态，请联网后刷新。";
  });
