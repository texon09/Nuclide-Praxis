import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const base = new URL(process.env.PAGES_URL.replace(/\/$/, "") + "/");
const { navigation } = JSON.parse(
  await readFile("src/content/site.json", "utf8"),
);
const routes = [...navigation.map(([route]) => route), "/tools/plasma-gfr"];
const location = (route) => new URL(route.replace(/^\//, ""), base).href;
const sitemap = routes
  .map((route) => "  <url><loc>" + location(route) + "</loc></url>")
  .join("\n");
await writeFile(
  "dist/sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    sitemap +
    "\n</urlset>\n",
);
await writeFile(
  "dist/robots.txt",
  "User-agent: *\nAllow: /\nSitemap: " +
    new URL("sitemap.xml", base).href +
    "\n",
);

for (const route of [...routes, "/disclaimer"].filter(
  (route) => route !== "/",
)) {
  const directory = "dist" + route;
  await mkdir(directory, { recursive: true });
  await copyFile("dist/index.html", directory + "/index.html");
}
await copyFile("dist/index.html", "dist/404.html");
