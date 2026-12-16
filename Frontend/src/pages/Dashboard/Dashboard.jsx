import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import API_URL, { apiFetch } from "../../utils/api";
import MaharashtraMap from "../Map/MaharashtraMap";
import Charts from "../Charts";

const circles = [
  { id: "konkan", name: "Konkan", role: "EE", color: "circle-konkan", icon: "bi-water" },
  { id: "pune", name: "Pune", role: "EE", color: "circle-pune", icon: "bi-building" },
  { id: "nashik", name: "Nashik", role: "EE", color: "circle-nashik", icon: "bi-geo-alt-fill" },
  { id: "latur", name: "Latur", role: "EE", color: "circle-latur", icon: "bi-tools" },
  { id: "aurangabad", name: "Aurangabad", role: "EE", color: "circle-aurangabad", icon: "bi-bank" },
  { id: "akola", name: "Akola", role: "EE", color: "circle-akola", icon: "bi-hospital" },
  { id: "nagpur", name: "Nagpur", role: "EE", color: "circle-nagpur", icon: "bi-buildings" },
  { id: "nagpur-ele", name: "Nagpur (Ele)", role: "EE", color: "circle-nagpur-ele", icon: "bi-lightning-charge-fill" },
];

export default function Dashboard() {
  const [users, setUsers] = useState([]);
  const [activeProjectTab, setActiveProjectTab] = useState("total");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const schemeChartData = [
    { id: "nhm", name: "NHM", aliases: ["nhm"] },
    { id: "15th-fc", name: "15th Finance", aliases: ["15thfinance", "15th_finance"] },
    { id: "pm-abhim", name: "PM-ABHIM", aliases: ["pmabhim", "pm-abhim"] },
    { id: "pmjvk", name: "PMJVK", aliases: ["pmjvk"] },
    { id: "ayush", name: "AYUSH", aliases: ["ayush"] },
    { id: "adb", name: "ADB", aliases: ["adb"] },
    { id: "ndb", name: "NDB", aliases: ["ndb"] },
  ];

  const getSchemeCount = (scheme) => {
    const record = users.find((item) => {
      const normalizedName = String(item.name || "")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

      return scheme.aliases.includes(normalizedName);
    });

    return Number(record?.TOTAL) || 0;
  };

  const maxSchemeCount = Math.max(
    ...schemeChartData.map((scheme) => getSchemeCount(scheme)),
    1
  );

  useEffect(() => {
    const fetchSchemeStatus = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await apiFetch(
          `${API_URL}/dashboard/scheme-status`,
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to fetch scheme status."
          );
        }

        setUsers(result.data);
      } catch (err) {
        console.error("Failed to fetch scheme status:", err);
        setError(err.message || "Unable to load scheme status.");
      } finally {
        setLoading(false);
      }
    };

    fetchSchemeStatus();
  }, []);

  
  return (
    <>
      {/* <div className="page-heading">
        <div className="page-heading-copy">
          <span className="page-icon">
            <i className="bi bi-speedometer2" aria-hidden="true" />
          </span>
          <div>
            <h1 className="h3 mb-1">Dashboard</h1>
            <p className="text-muted mb-0">
              Monitor all circle wise dashboard.
            </p>
          </div>
        </div>
        <div className="heading-actions"></div>
      </div> */}
      {/* Maharashtra Infrastructure Work Map */}
      <div className="mt-3">
        <MaharashtraMap />
      </div>

      {/* Matric */}

      <section className="circle-grid" aria-label="Engineering circles">
        {circles.map((circle) => (
          <button
            type="button"
            key={circle.id}
            className={`circle-card ${circle.color}`}
            onClick={() => {
              // Add circle-specific navigation or filtering here later.
            }}
            aria-label={`${circle.name} ${circle.role}`}
          >
            <span className="circle-copy">
              <strong>{circle.name}</strong>
              <span>{circle.role}</span>
            </span>

            <span className="circle-arrow" aria-hidden="true">
              →
            </span>

            <span className="circle-decoration" aria-hidden="true">
              <i className={`bi ${circle.icon}`} />
            </span>
          </button>
        ))}
      </section>

      <br/>
      <div className="chart-bars" aria-label="Scheme-wise total work count">
        {schemeChartData.map((scheme) => {
          const count = getSchemeCount(scheme);
          const height = (count / maxSchemeCount) * 100;

          return (
            <div className="chart-column" key={scheme.name}>
              <strong className="chart-count">{count}</strong>

              <span
                className="dynamic-chart-bar"
                style={{ height: `${height}%` }}
                title={`${scheme.name}: ${count} works`}
              />

              <small>{scheme.name}</small>
            </div>
          );
        })}
      </div>
        

      
      {/* Project Dashboard - Added after existing dashboard content */}
      <section className="project-dashboard-sectio mt-4">

        <h2 className="page-heading h3 mb-3">Project Dashboard</h2>

        {/* Navigation Tabs */}
        <div className="project-dashboard-tabs">

          <button
            type="button"
            className={`project-dashboard-tab ${activeProjectTab === "total" ? "active" : ""
              }`}
            onClick={() => setActiveProjectTab("total")}
          >
            <i className="bi bi-bar-chart-line" />
            <span>Total Projects</span>
          </button>

          <button
            type="button"
            className={`project-dashboard-tab ${activeProjectTab === "recent" ? "active" : ""
              }`}
            onClick={() => setActiveProjectTab("recent")}
          >
            <i className="bi bi-table" />
            <span>Recent Schemes Overview</span>
          </button>
        </div>

        {/* Total Projects */}
        {activeProjectTab === "total" && (
          <div className="project-tab-content">
            <section className="source-budget-section">
              <div className="source-budget-heading">
                <h3>Source of Budget</h3>
                <span>(Project Count)</span>
              </div>

              {loading ? (
                <p className="text-center py-4">Loading project counts...</p>
              ) : error ? (
                <p className="text-danger py-3">{error}</p>
              ) : (
                <div className="source-budget-grid">
                  {schemeChartData.map((scheme, index) => {
                    const count = getSchemeCount(scheme);

                    const icons = [
                      "bi-people",
                      "bi-file-earmark-text",
                      "bi-building",
                      "bi-diagram-3",
                      "bi-heart-pulse",
                      "bi-database",
                      "bi-database",
                    ];

                    return (
                      <button
                        type="button"
                        className={`source-budget-card source-budget-card-${index + 1}`}
                        key={scheme.name}
                        onClick={() => navigate(`/scheme-projects/${scheme.id}`)}
                      >
                        <div className="source-budget-card-heading">
                          <strong>Total Project Of {scheme.name}</strong>

                          <span className="source-budget-icon">
                            <i className={`bi ${icons[index]}`} />
                          </span>
                        </div>

                        <div className="source-budget-divider"></div>

                        <div className="source-budget-count">
                          {count}
                        </div>
                        <div className="source-budget-action">
                          <span>View Works</span>
                          <i className="bi bi-arrow-right"></i>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeProjectTab === "recent" && (
          <div className="project-tab-content">
            <section className="panel mt-3">
              <div className="panel-header">
                <div>
                  <h2 className="h5 mb-1 section-title">
                    <i className="bi bi-people me-2" aria-hidden="true" />
                    <span>Recent Schemes Overview</span>
                  </h2>
                  <p className="text-muted mb-0">
                    Latest Schemes activity across the workspace.
                  </p>
                </div>
                {/* <Link className="btn btn-outline-secondary btn-sm" to="/users">
            Manage Users
          </Link> */}
              </div>
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr>
                      <th scope="col">Schemes</th>
                      <th scope="col">Complete</th>
                      <th scope="col">Progress</th>
                      <th scope="col">Not Started</th>
                      <th scope="col">Cancelled</th>
                      <th scope="col">Total</th>
                    </tr>
                  </thead>


                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4">
                          Loading scheme status...
                        </td>
                      </tr>
                    ) : error ? (
                      <tr>
                        <td colSpan={6} className="text-center text-danger py-4">
                          {error}
                        </td>
                      </tr>
                    ) : users.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4">
                          No scheme data available.
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <p className="fw-semibold mb-0">{u.name}</p>
                          </td>
                          <td>
                            <button
                              className="scheme-count-link"
                              onClick={() => navigate(
                                `/scheme-projects/${u.id}?status=COMPLETE`
                              )}
                            >
                              {u.COMPLETE}
                            </button>
                          </td>

                          <td>
                            <button
                              className="scheme-count-link"
                              onClick={() => navigate(
                                `/scheme-projects/${u.id}?status=PROGRESS`
                              )}
                            >
                              {u.PROGRESS}
                            </button>
                          </td>

                          <td>
                            <button
                              className="scheme-count-link"
                              onClick={() => navigate(
                                `/scheme-projects/${u.id}?status=NOT%20STARTED`
                              )}
                            >
                              {u["NOT STARTED"]}
                            </button>
                          </td>

                          <td>
                            <button
                              className="scheme-count-link"
                              onClick={() => navigate(
                                `/scheme-projects/${u.id}?status=CANCELLED`
                              )}
                            >
                              {u.CANCELLED}
                            </button>
                          </td>

                          <td>
                            <button
                              className="scheme-count-link"
                              onClick={() => navigate(`/scheme-projects/${u.id}`)}
                            >
                              {u.TOTAL}
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>

                </table>
              </div>
            </section>
          </div>
        )}
      </section>
      <div className="mt-3">
        <Charts />
      </div>
    </>
  );
}
