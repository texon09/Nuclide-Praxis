import { lazy } from "react";
import site from "../content/site.json";
export const tools = [
  {
    slug: "plasma-gfr",
    title: "Plasma Clearance GFR",
    description: site.toolDescription,
    component: lazy(() => import("./plasma-gfr/Calculator")),
  },
  {
    slug: "radioactive-decay",
    title: "Radioactive decay calculator",
    description: "Calculate activity at a different reference time.",
  },
  {
    slug: "dose-activity",
    title: "Dose/activity calculator",
    description: "Convert and compare activity measurements.",
  },
];
