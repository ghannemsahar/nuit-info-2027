import { createRoot } from "react-dom/client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import App from "./App.jsx";
import { I18nProvider } from "./i18n.jsx";
import "./styles.css";
import "./oldschool.css";
import "./retro.css";

gsap.registerPlugin(ScrollTrigger);
createRoot(document.getElementById("root")).render(<I18nProvider><App /></I18nProvider>);
