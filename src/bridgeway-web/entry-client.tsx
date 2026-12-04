import { hydrateRoot } from "react-dom/client";
import "@fontsource-variable/dm-sans";
import "./app/globals.css";
import "./app/redesign.css";
import { Application, type PageData } from "./routes";

const data = JSON.parse(document.getElementById("page-data")!.textContent!) as PageData;
hydrateRoot(document.getElementById("root")!, <Application data={data} />);
