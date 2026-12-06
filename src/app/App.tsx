import { Suspense, useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation } from "react-router-dom";
import site from "../content/site.json";
import publications from "../content/publications.json";
import resources from "../content/resources.json";
import { Button, Card, Chip } from "../components/ui";
import { ClearanceIllustration } from "../components/ClearanceIllustration";
import { tools } from "../tools/registry";

function Interests() {
  return (
    <div className="chips">
      {site.interests.map((x) => (
        <Chip key={x}>{x}</Chip>
      ))}
    </div>
  );
}
function Certifications() {
  return (
    <section>
      <h2>Certifications</h2>
      <ul>
        {site.certifications.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </section>
  );
}
function ToolGrid() {
  return (
    <div className="tool-list">
      {tools
        .filter((tool) => tool.component)
        .map((tool) => (
          <Card key={tool.slug} className="tool-row">
            <div>
              <h2>{tool.title}</h2>
              <p>{tool.description}</p>
            </div>
            <Link className="button primary" to={"/tools/" + tool.slug}>
              Open calculator <span aria-hidden>↗</span>
            </Link>
          </Card>
        ))}
      <Card className="planned-tools">
        <h2>Coming soon</h2>
        <ul>
          {tools
            .filter((tool) => !tool.component)
            .map((tool) => (
              <li key={tool.slug}>{tool.title}</li>
            ))}
        </ul>
      </Card>
    </div>
  );
}
function Home() {
  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">Nuclear medicine</p>
          <h1>Plasma Clearance GFR</h1>
          <p className="lead">{site.toolDescription}</p>
          <Link className="button primary" to="/tools/plasma-gfr">
            Open the GFR calculator <span aria-hidden>↗</span>
          </Link>
        </div>
        <ClearanceIllustration />
      </section>
      <section className="home-about">
        <div>
          <h2>About the author</h2>
          <p>{site.bio}</p>
          <Link to="/about">Education and career →</Link>
        </div>
        <div>
          <h2>Areas of interest</h2>
          <Interests />
        </div>
      </section>
      <div className="home-about">
        <Certifications />
        <section>
          <h2>Contact</h2>
          <p>{site.institution}</p>
          <Link to="/contact">Contact details →</Link>
        </section>
      </div>
    </>
  );
}
function About() {
  return (
    <div className="profile-layout">
      <section className="profile-identity">
        <p className="eyebrow">About the author</p>
        {site.photo && (
          <img className="portrait" src={site.photo} alt={site.owner} />
        )}
        <h1>{site.owner}</h1>
        <p>{site.role}</p>
        <p>{site.institution}</p>
        <p className="profile-prior">{site.formerAffiliation}</p>
      </section>
      <div className="profile-details">
        <section className="card">
          <h2>Education and training</h2>
          <ol className="timeline">
            {site.education.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>
        <Card>
          <Certifications />
        </Card>
        <section className="card">
          <h2>Areas of interest</h2>
          <Interests />
        </section>
      </div>
    </div>
  );
}
function Resources() {
  return (
    <>
      <h1>Resources</h1>
      <Card>
        <ol className="references bibliography">
          {resources.map((x) => (
            <li key={x.text}>
              {x.url ? <a href={x.url}>{x.text}</a> : x.text}
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
function Publications() {
  const entries: { title: string; url: string }[] = publications.entries;
  return (
    <>
      <h1>Publications &amp; Teaching</h1>
      <Card>
        {entries.length ? (
          <ul>
            {entries.map((x) => (
              <li key={x.url}>
                <a href={x.url}>{x.title}</a>
              </li>
            ))}
          </ul>
        ) : (
          <p>{publications.empty}</p>
        )}
      </Card>
    </>
  );
}
function Contact() {
  return (
    <>
      <h1>Contact</h1>
      <Card>
        <h2>{site.owner}</h2>
        <p>{site.role}</p>
        <address>{site.institution}</address>
        <p>
          {site.email ? (
            <a href={"mailto:" + site.email}>{site.email}</a>
          ) : (
            "Email address pending"
          )}
        </p>
      </Card>
    </>
  );
}
export function App() {
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("np-theme") ?? "";
    } catch {
      return "";
    }
  });
  useEffect(() => {
    if (theme) document.documentElement.dataset.theme = theme;
    else delete document.documentElement.dataset.theme;
    try {
      if (theme) localStorage.setItem("np-theme", theme);
    } catch {
      /* Theme remains available for this visit. */
    }
  }, [theme]);
  useEffect(() => {
    const tool = tools.find(
      (x) => pathname === "/tools/" + x.slug && x.component,
    );
    const title =
      tool?.title ??
      site.navigation.find(([path]) => path === pathname)?.[1] ??
      (pathname === "/disclaimer" ? "Disclaimer" : "Page not found");
    const description =
      tool?.description ??
      (title === "Home" ? site.position : title + " · " + site.position);
    document.title = title === "Home" ? site.name : title + " | " + site.name;
    for (const [selector, value] of [
      ["meta[name=description]", description],
      ['meta[property="og:title"]', document.title],
      ['meta[property="og:description"]', description],
    ])
      document.querySelector(selector)?.setAttribute("content", value);
    const image = document.querySelector('meta[property="og:image"]');
    if (site.ogImage) {
      const tag = image ?? document.createElement("meta");
      tag.setAttribute("property", "og:image");
      tag.setAttribute("content", site.ogImage);
      if (!image) document.head.append(tag);
    }
    if (site.domain) {
      const routeUrl = new URL(pathname, site.domain).href;
      const canonical =
        document.querySelector('link[rel="canonical"]') ??
        document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      canonical.setAttribute("href", routeUrl);
      if (!canonical.isConnected) document.head.append(canonical);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/">
            <img
              src={import.meta.env.BASE_URL + "favicon.svg"}
              width="36"
              height="36"
              alt=""
            />
            {site.name}
          </Link>
          <Button
            className="menu-toggle"
            aria-expanded={menu}
            aria-controls="site-nav"
            onClick={() => setMenu(!menu)}
          >
            Menu
          </Button>
          <nav
            id="site-nav"
            className={menu ? "nav-open" : ""}
            aria-label="Main navigation"
          >
            {site.navigation.map(([path, label]) => (
              <NavLink
                key={path}
                end={path === "/"}
                to={path}
                onClick={() => setMenu(false)}
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <Button
            aria-label="Toggle light and dark theme"
            onClick={() =>
              setTheme(
                (theme ||
                  (matchMedia("(prefers-color-scheme: dark)").matches
                    ? "dark"
                    : "light")) === "dark"
                  ? "light"
                  : "dark",
              )
            }
          >
            ◐
          </Button>
        </div>
      </header>
      <main id="main" className="container" tabIndex={-1}>
        <Suspense fallback={<p role="status">Loading calculator…</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route
              path="/tools"
              element={
                <>
                  <h1>Tools</h1>
                  <ToolGrid />
                </>
              }
            />
            <Route path="/publications" element={<Publications />} />
            <Route path="/resources" element={<Resources />} />
            <Route path="/contact" element={<Contact />} />
            <Route
              path="/disclaimer"
              element={
                <>
                  <h1>Disclaimer</h1>
                  <p>{site.disclaimer}</p>
                </>
              }
            />
            {tools.map(
              (t) =>
                t.component && (
                  <Route
                    key={t.slug}
                    path={"/tools/" + t.slug}
                    element={<t.component />}
                  />
                ),
            )}
            <Route
              path="*"
              element={
                <>
                  <h1>Page not found</h1>
                  <Link to="/">Return home</Link>
                </>
              }
            />
          </Routes>
        </Suspense>
      </main>
      <footer>
        <div className="container footer">
          <strong>{site.name}</strong>
          <span>{site.owner}</span>
          <span>{site.privacy}</span>
          <Link to="/disclaimer">Disclaimer</Link>
        </div>
      </footer>
    </>
  );
}
