import React from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Navigate,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import "./styles.css";

import { copy, type Language } from "./i18n";
import { farmers, orders } from "./demo";
type Role = "ops" | "field_agent";

function App() {
  const [language, setLanguage] = React.useState<Language>("en");
  const [role, setRole] = React.useState<Role>("ops");
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState("all");
  const t = copy[language];
  const index = language === "en" ? 0 : 1;
  const location = useLocation();
  const navigate = useNavigate();
  React.useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ur" ? "rtl" : "ltr";
    document.title = `${t.brand} · ${t.ops}`;
  }, [language, t]);
  React.useEffect(() => {
    document.querySelector<HTMLElement>("h1")?.focus();
  }, [location.pathname]);
  const guard = (required: Role, content: React.ReactNode) =>
    role === required ? (
      content
    ) : (
      <section className="panel">
        <h1 tabIndex={-1}>{t.access}</h1>
        <NavLink to={role === "ops" ? "/farmers" : "/field/collection"}>
          {role === "ops" ? t.farmers : t.field} →
        </NavLink>
      </section>
    );
  const notice = (
    <aside className="notice">
      <strong>{t.unavailable}</strong>
      <p>{t.note}</p>
    </aside>
  );
  return (
    <div className="workspace">
      <aside className="sidebar">
        <a className="brand" href="/">
          ❋ {t.brand}
        </a>
        <small>{t.sub}</small>
        <nav aria-label={t.sub}>
          {(role === "ops"
            ? [
                ["/farmers", t.farmers, "01"],
                ["/orders", t.orders, "02"],
                ["/delivery", t.delivery, "03"],
              ]
            : [["/field/collection", t.field, "01"]]
          ).map(([to, label, n]) => (
            <NavLink key={to} to={to}>
              <span>{n}</span>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="sun">☀</span>
          <p>{t.fresh}</p>
          <small>{t.pilot}</small>
        </div>
      </aside>
      <div className="body">
        <header>
          <span className="workspace-label">
            {role === "ops" ? t.ops : t.agent}
          </span>
          <div className="controls">
            <label className="sr-only" htmlFor="role">
              {t.switch}
            </label>
            <select
              id="role"
              value={role}
              onChange={(e) => {
                const next = e.target.value as Role;
                setRole(next);
                navigate(next === "ops" ? "/farmers" : "/field/collection");
              }}
            >
              <option value="ops">{t.ops}</option>
              <option value="field_agent">{t.agent}</option>
            </select>
            <button
              onClick={() => setLanguage(language === "en" ? "ur" : "en")}
              lang={language === "en" ? "ur" : "en"}
            >
              {language === "en" ? "اردو" : "English"}
            </button>
          </div>
        </header>
        <div className="demo" role="status">
          {t.demo}
        </div>
        <main>
          <Routes>
            <Route
              path="/"
              element={
                <Navigate
                  replace
                  to={role === "ops" ? "/farmers" : "/field/collection"}
                />
              }
            />
            <Route
              path="/farmers"
              element={guard(
                "ops",
                <>
                  <div className="eyebrow">{t.pilot} / 01</div>
                  <h1 tabIndex={-1}>{t.welcome}</h1>
                  <p className="lead">{t.intro}</p>
                  <div className="stats">
                    <article>
                      <b>03</b>
                      <span>{t.count}</span>
                    </article>
                    <article>
                      <b>03</b>
                      <span>{t.active}</span>
                    </article>
                    <article>
                      <b>02</b>
                      <span>{t.checks}</span>
                    </article>
                  </div>
                  <section className="panel">
                    <div className="panel-title">
                      <h2>{t.farmers}</h2>
                      <div className="filters">
                        <label className="sr-only" htmlFor="search">
                          {t.search}
                        </label>
                        <input
                          id="search"
                          placeholder={t.search}
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                        />
                        <label className="sr-only" htmlFor="filter">
                          {t.status}
                        </label>
                        <select
                          id="filter"
                          value={filter}
                          onChange={(e) => setFilter(e.target.value)}
                        >
                          <option value="all">{t.all}</option>
                          <option value="pending">{t.pending}</option>
                          <option value="verified">{t.verified}</option>
                        </select>
                      </div>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>{t.name}</th>
                            <th>{t.village}</th>
                            <th>{t.crops}</th>
                            <th>{t.status}</th>
                            <th>
                              <span className="sr-only">{t.view}</span>
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {farmers
                            .filter(
                              (f) =>
                                `${f.name.join(" ")} ${f.village.join(" ")}`
                                  .toLowerCase()
                                  .includes(query.toLowerCase()) &&
                                (filter === "all" ||
                                  f.verified === (filter === "verified")),
                            )
                            .map((f) => (
                              <tr key={f.id}>
                                <td>
                                  <strong>{f.name[index]}</strong>
                                </td>
                                <td>{f.village[index]}</td>
                                <td>{f.crops[index]}</td>
                                <td>
                                  <span
                                    className={`badge ${f.verified ? "green" : ""}`}
                                  >
                                    {f.verified ? t.verified : t.pending}
                                  </span>
                                </td>
                                <td>
                                  <NavLink
                                    aria-label={`${t.view}: ${f.name[index]}`}
                                    to={`/farmers/${f.id}`}
                                  >
                                    ↗
                                  </NavLink>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                      {!farmers.some(
                        (f) =>
                          `${f.name.join(" ")} ${f.village.join(" ")}`
                            .toLowerCase()
                            .includes(query.toLowerCase()) &&
                          (filter === "all" ||
                            f.verified === (filter === "verified")),
                      ) && <p className="empty">{t.empty}</p>}
                    </div>
                  </section>
                </>,
              )}
            />
            <Route
              path="/farmers/:id"
              element={guard(
                "ops",
                <FarmerProfile index={index} t={t} notice={notice} />,
              )}
            />
            <Route
              path="/orders"
              element={guard(
                "ops",
                <>
                  <div className="eyebrow">{t.pilot} / 02</div>
                  <h1 tabIndex={-1}>{t.orderTitle}</h1>
                  <p className="lead">{t.orderIntro}</p>
                  <div className="order-grid">
                    {orders.map((o) => (
                      <article className="panel order" key={o.id}>
                        <small>{o.id}</small>
                        <span className="badge green">{t[o.status]}</span>
                        <h2>{o.crop[index]}</h2>
                        <p>{farmers[o.farmer].name[index]}</p>
                        <strong>
                          {new Intl.NumberFormat(
                            language === "ur" ? "ur-PK" : "en-PK",
                            { style: "unit", unit: "kilogram" },
                          ).format(o.qty / 1000)}
                        </strong>
                      </article>
                    ))}
                  </div>
                  {notice}
                </>,
              )}
            />
            <Route
              path="/delivery"
              element={guard(
                "ops",
                <>
                  <h1 tabIndex={-1}>{t.booking}</h1>
                  <p className="lead">{t.orderIntro}</p>
                  {notice}
                  <form
                    className="panel form"
                    onSubmit={(e) => e.preventDefault()}
                  >
                    <label>
                      {t.order}
                      <select defaultValue="">
                        <option value="" disabled>
                          {t.choose}
                        </option>
                        {orders.map((o) => (
                          <option key={o.id}>{o.id}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t.provider}
                      <select>
                        <option>{t.manual}</option>
                      </select>
                    </label>
                    <label>
                      {t.reference}
                      <input autoComplete="off" />
                    </label>
                    <label>
                      {t.tracking}
                      <input type="url" dir="ltr" />
                    </label>
                    <label>
                      {t.pickup}
                      <input type="datetime-local" />
                    </label>
                    <button disabled>{t.book}</button>
                  </form>
                </>,
              )}
            />
            <Route
              path="/field/collection"
              element={guard(
                "field_agent",
                <>
                  <div className="eyebrow">{t.field}</div>
                  <h1 tabIndex={-1}>{t.collection}</h1>
                  <p className="lead">{t.collectionIntro}</p>
                  {notice}
                  <form
                    className="panel form"
                    onSubmit={(e) => e.preventDefault()}
                  >
                    <label>
                      {t.order}
                      <select defaultValue="">
                        <option value="" disabled>
                          {t.choose}
                        </option>
                        {orders.map((o) => (
                          <option key={o.id}>{o.id}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t.weight}
                      <input
                        type="number"
                        min="0.001"
                        step="0.001"
                        inputMode="decimal"
                      />
                    </label>
                    <label>
                      {t.grade}
                      <select>
                        <option>{t.standard}</option>
                        <option>{t.premium}</option>
                        <option>{t.mixed}</option>
                      </select>
                    </label>
                    <label>
                      {t.photo}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                      />
                    </label>
                    <button disabled>{t.save}</button>
                  </form>
                </>,
              )}
            />
            <Route path="*" element={<Navigate replace to="/" />} />
          </Routes>
        </main>
        <footer>
          ❋ {t.brand} <span>{t.pilot}</span>
        </footer>
      </div>
    </div>
  );
}
function FarmerProfile({
  index,
  t,
  notice,
}: {
  index: number;
  t: typeof copy.en;
  notice: React.ReactNode;
}) {
  const id = useLocation().pathname.split("/").pop();
  const f = farmers.find((f) => f.id === id);
  return (
    <>
      <NavLink to="/farmers">← {t.back}</NavLink>
      <h1 tabIndex={-1}>{f ? f.name[index] : t.empty}</h1>
      {f && (
        <section className="panel">
          <h2>{t.profile}</h2>
          <p>
            {t.village}: {f.village[index]}
          </p>
          <p>
            {t.crops}: {f.crops[index]}
          </p>
          <span className="badge">{f.verified ? t.verified : t.pending}</span>
          <p>{t.privacy}</p>
          {!f.verified && <button disabled>{t.verify}</button>}
        </section>
      )}
      {notice}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
