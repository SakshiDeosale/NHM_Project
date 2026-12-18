import React, { useEffect, useState } from "react";
import {
    useParams,
    useSearchParams,
    useNavigate
} from "react-router-dom";
import * as XLSX from "xlsx";
import API_URL, { apiFetch } from "../../utils/api";

const PAGE_SIZE = 20;
const EXPORT_PAGE_SIZE = 100;

const formatValue = (value) => {
    if (value === null || value === undefined || value === "") return "—";

    if (value instanceof Date) {
        return value.toLocaleDateString("en-IN");
    }

    if (typeof value === "object") {
        return JSON.stringify(value);
    }

    return String(value);
};

const formatColumnName = (column) =>
    String(column)
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/_/g, " ");

const formatCurrency = (value) => {
    if (value === null || value === undefined || value === "") return "—";

    const amount = Number(value);
    if (!Number.isFinite(amount)) return formatValue(value);

    return `₹${amount.toLocaleString("en-IN", {
        maximumFractionDigits: 2
    })}`;
};

const getStatusClass = (status) => {
    const value = String(status || "").toLowerCase();

    if (value.includes("complet")) return "status-completed";
    if (value.includes("progress") || value.includes("ongoing")) {
        return "status-progress";
    }
    if (value.includes("cancel")) return "status-cancelled";
    if (value.includes("not started")) return "status-not-started";

    return "status-default";
};

const escapeHtml = (value) =>
    String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

export default function SchemeProjects() {
    const { scheme } = useParams();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const status = searchParams.get("status") || "";

    const [projects, setProjects] = useState([]);
    const [schemeName, setSchemeName] = useState("");
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState("");
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);

    const [pagination, setPagination] = useState({
        currentPage: 1,
        pageSize: PAGE_SIZE,
        totalRecords: 0,
        totalPages: 0
    });

    // Debounce search input.
    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 400);

        return () => clearTimeout(timer);
    }, [searchInput]);

    // Fetch the current page of scheme projects.
    useEffect(() => {
        let active = true;

        const fetchProjects = async () => {
            try {
                setLoading(true);
                setError("");

                const params = new URLSearchParams({
                    scheme,
                    page: String(page),
                    pageSize: String(PAGE_SIZE),
                    search
                });

                if (status) params.append("status", status);

                const response = await apiFetch(
                    `${API_URL}/dashboard/scheme-projects?${params.toString()}`,
                    {
                        method: "GET",
                        cache: "no-store"
                    }
                );

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || "Failed to fetch projects."
                    );
                }

                if (!active) return;

                setProjects(result.data || []);
                setSchemeName(result.scheme?.name || scheme);
                setPagination(
                    result.pagination || {
                        currentPage: 1,
                        pageSize: PAGE_SIZE,
                        totalRecords: 0,
                        totalPages: 0
                    }
                );
            } catch (err) {
                console.error("Scheme projects error:", err);

                if (active) {
                    setError(err.message || "Unable to load projects.");
                    setProjects([]);
                }
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchProjects();

        return () => {
            active = false;
        };
    }, [scheme, status, page, search]);

    const columns = projects.length > 0 ? Object.keys(projects[0]) : [];

    const handleViewAll = (project) => {
        const workId = project.workId ?? project.WorkID ?? project.WorkId;

        if (workId === null || workId === undefined || workId === "") {
            alert("Work ID is not available for this record.");
            return;
        }

        navigate(
            `/scheme-projects/${scheme}/${encodeURIComponent(workId)}/documents`,
            {
                state: {
                    workName:
                        project.NameOfWork ||
                        project.WorkName ||
                        project.nameOfWork ||
                        "",
                    schemeName
                }
            }
        );
    };

    const getAllSchemeProjects = async () => {
        const fetchPage = async (pageNumber) => {
            const params = new URLSearchParams({
                scheme,
                page: String(pageNumber),
                pageSize: String(EXPORT_PAGE_SIZE),
                search
            });

            if (status) params.append("status", status);

            const response = await apiFetch(
                `${API_URL}/dashboard/scheme-projects?${params.toString()}`,
                {
                    method: "GET",
                    cache: "no-store"
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to fetch scheme projects."
                );
            }

            return result;
        };

        const firstResult = await fetchPage(1);
        const allRecords = [...(firstResult.data || [])];
        const totalPages = Number(
            firstResult.pagination?.totalPages || 1
        );

        for (let currentPage = 2; currentPage <= totalPages; currentPage++) {
            const result = await fetchPage(currentPage);
            allRecords.push(...(result.data || []));
        }

        return allRecords;
    };

    const handleDownloadExcel = async () => {
        try {
            setExporting(true);

            const allRecords = await getAllSchemeProjects();

            if (allRecords.length === 0) {
                alert("No records available to export.");
                return;
            }

            const exportColumns = Object.keys(allRecords[0]);

            const excelData = allRecords.map((project, index) => {
                const row = { "Sr. No.": index + 1 };

                exportColumns.forEach((column) => {
                    row[formatColumnName(column)] = formatValue(
                        project[column]
                    );
                });

                return row;
            });

            const worksheet = XLSX.utils.json_to_sheet(excelData);
            const workbook = XLSX.utils.book_new();

            XLSX.utils.book_append_sheet(
                workbook,
                worksheet,
                "Scheme Projects"
            );

            const safeSchemeName = String(schemeName || scheme || "Scheme")
                .replace(/[^a-z0-9]/gi, "_");

            XLSX.writeFile(
                workbook,
                `${safeSchemeName}_Scheme_Projects.xlsx`
            );
        } catch (err) {
            console.error("Excel export error:", err);
            alert(err.message || "Unable to download Excel file.");
        } finally {
            setExporting(false);
        }
    };


    const handlePrint = async () => {
        try {
            setExporting(true);

            const allRecords = await getAllSchemeProjects();

            if (allRecords.length === 0) {
                alert("No records available to print.");
                return;
            }

            const printColumns = Object.keys(allRecords[0]);

            const tableHeaders = [
                "Sr. No.",
                ...printColumns.map(formatColumnName),
            ];

            const tableRows = allRecords
                .map((project, index) => {
                    const cells = [
                        index + 1,
                        ...printColumns.map((column) =>
                            formatValue(project[column])
                        ),
                    ];

                    return `
                    <tr>
                        ${cells
                            .map(
                                (value) =>
                                    `<td>${String(value)
                                        .replace(/&/g, "&amp;")
                                        .replace(/</g, "&lt;")
                                        .replace(/>/g, "&gt;")
                                        .replace(/"/g, "&quot;")}</td>`
                            )
                            .join("")}
                    </tr>
                `;
                })
                .join("");

            const printWindow = window.open("", "_blank");

            if (!printWindow) {
                alert("Please allow pop-ups to print the records.");
                return;
            }

            printWindow.document.write(`
            <!DOCTYPE html>
            <html>
                <head>
                    <title>${schemeName} Projects</title>
                    <style>
                        body {
                            font-family: Arial, sans-serif;
                            padding: 20px;
                        }
                        h2 {
                            margin-bottom: 5px;
                        }
                        p {
                            margin-bottom: 20px;
                        }
                        table {
                            width: 100%;
                            border-collapse: collapse;
                            font-size: 10px;
                        }
                        th, td {
                            border: 1px solid #999;
                            padding: 6px;
                            text-align: left;
                            vertical-align: top;
                        }
                        th {
                            background: #eee;
                        }
                        tr {
                            page-break-inside: avoid;
                        }
                        @media print {
                            @page {
                                size: landscape;
                                margin: 10mm;
                            }
                        }
                    </style>
                </head>
                <body>
                    <h2>${String(schemeName)
                    .replace(/</g, "&lt;")
                    .replace(/>/g, "&gt;")} Projects</h2>

                    <p>
                        ${status ? `Project Status: ${status} &nbsp; | &nbsp;` : ""}
                        Total Records: ${allRecords.length}
                    </p>

                    <table>
                        <thead>
                            <tr>
                                ${tableHeaders
                    .map(
                        (header) =>
                            `<th>${String(header)
                                .replace(/&/g, "&amp;")
                                .replace(/</g, "&lt;")
                                .replace(/>/g, "&gt;")}</th>`
                    )
                    .join("")}
                            </tr>
                        </thead>
                        <tbody>${tableRows}</tbody>
                    </table>
                </body>
            </html>
        `);

            printWindow.document.close();
            printWindow.focus();
            printWindow.print();

        } catch (err) {
            console.error("Print error:", err);
            alert(err.message || "Unable to print scheme projects.");
        } finally {
            setExporting(false);
        }
    };


    const renderCell = (column, value) => {
        if (/status/i.test(column)) {
            return (
                <span className={`district-work-status ${getStatusClass(value)}`}>
                    {formatValue(value)}
                </span>
            );
        }

        if (/cost|amount|expenditure|feespaid/i.test(column)) {
            return formatCurrency(value);
        }

        if (
            /date|createdat|updatedat/i.test(column) &&
            value &&
            !Number.isNaN(Date.parse(value))
        ) {
            return new Date(value).toLocaleDateString("en-IN");
        }

        return formatValue(value);
    };

    return (
        <div className="district-works-page scheme-projects-page">
            {/* Page heading */}
            <div className="page-heading">
                <div className="page-heading-copy">
                    <span className="page-icon">
                        <i className="bi bi-clipboard-data-fill" aria-hidden="true" />
                    </span>

                    <div>
                        <h1 className="h3 mb-1">
                            {schemeName || "Scheme"} Projects
                        </h1>
                        <p className="text-muted mb-0">
                            {status
                                ? `Project Status: ${status}`
                                : "Complete project details under this scheme."}
                        </p>
                    </div>
                </div>
            </div>

            {/* Summary cards */}
            <div className="district-works-summary">
                <div className="district-works-summary-card">
                    <span>Scheme</span>
                    <strong>{schemeName || scheme}</strong>
                </div>

                <div className="district-works-summary-card">
                    <span>Total Matching Projects</span>
                    <strong>
                        {Number(pagination.totalRecords || 0).toLocaleString("en-IN")}
                    </strong>
                </div>

                <div className="district-works-summary-card">
                    <span>Project Status</span>
                    <strong>{status || "All Statuses"}</strong>
                </div>
            </div>

            {/* Search and table */}
            <section className="panel mt-3">
                <div className="panel-header">
                    <div>
                        <h2 className="h5 mb-1 section-title">
                            <i className="bi bi-funnel me-2" />
                            Filter Scheme Projects
                        </h2>
                        <p className="text-muted mb-0">
                            Search by Work ID, Work Name, District, or other available details.
                        </p>
                    </div>
                </div>

                <div className="district-works-filters">
                    <div className="district-filter-field district-search-field">
                        <label htmlFor="schemeProjectSearch">Search Projects</label>
                        <div className="input-group">
                            <span className="input-group-text">
                                <i className="bi bi-search" />
                            </span>
                            <input
                                id="schemeProjectSearch"
                                type="search"
                                className="form-control"
                                placeholder="Search Work ID, Work Name or District..."
                                value={searchInput}
                                onChange={(event) => setSearchInput(event.target.value)}
                            />
                        </div>
                    </div>
                </div>

                <div className="district-works-table-wrapper">
                    <div className="district-works-table-heading">
                        <div>
                            <h3>Complete Project Details</h3>
                            <span>All available database columns are displayed below.</span>
                        </div>
                    </div>

                    {error ? (
                        <div className="district-works-message text-danger">
                            {error}
                        </div>
                    ) : (
                        <div className="table-responsive district-table-scroll">
                            <table className="table align-middle district-works-table">
                                <thead>
                                    <tr>
                                        <th className="district-sr-column">Sr. No.</th>
                                        {columns.map((column) => (
                                            <th key={column}>{formatColumnName(column)}</th>
                                        ))}
                                        <th>Documents</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {loading ? (
                                        <tr>
                                            <td
                                                colSpan={columns.length + 2}
                                                className="text-center py-5"
                                            >
                                                Loading scheme projects...
                                            </td>
                                        </tr>
                                    ) : projects.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={columns.length + 2}
                                                className="text-center py-5"
                                            >
                                                No projects found for this selection.
                                            </td>
                                        </tr>
                                    ) : (
                                        projects.map((project, index) => (
                                            <tr
                                                key={`${project.workId || project.WorkID || index}-${index}`}
                                            >
                                                <td className="district-sr-column">
                                                    {(page - 1) * PAGE_SIZE + index + 1}
                                                </td>

                                                {columns.map((column) => (
                                                    <td key={column}>
                                                        {renderCell(column, project[column])}
                                                    </td>
                                                ))}

                                                <td>
                                                    <button
                                                        type="button"
                                                        className="btn btn-outline-primary btn-sm"
                                                        onClick={() => handleViewAll(project)}
                                                    >
                                                        <i className="bi bi-folder2-open me-1" />
                                                        View All
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Pagination */}
                    <div className="district-pagination">
                        <span>
                            Page {pagination.currentPage || page} of{" "}
                            {pagination.totalPages || 0}
                        </span>

                        <div className="district-pagination-actions">
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                disabled={loading || page <= 1}
                                onClick={() => setPage((current) => current - 1)}
                            >
                                <i className="bi bi-chevron-left me-1" />
                                Previous
                            </button>

                            <button
                                type="button"
                                className="btn btn-outline-primary btn-sm"
                                disabled={
                                    loading ||
                                    !pagination.totalPages ||
                                    page >= pagination.totalPages
                                }
                                onClick={() => setPage((current) => current + 1)}
                            >
                                Next
                                <i className="bi bi-chevron-right ms-1" />
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* Back, download and print actions */}
            <div className="d-flex align-items-center gap-2 flex-wrap mt-3">
                <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => navigate(-1)}
                >
                    <i className="bi bi-arrow-left me-2" />
                    Back
                </button>

                <button
                    type="button"
                    className="btn btn-success btn-sm"
                    onClick={handleDownloadExcel}
                    disabled={loading || exporting || !pagination.totalRecords}
                >
                    <i className="bi bi-file-earmark-excel me-1" />
                    {exporting ? "Please wait..." : "Download Excel"}
                </button>

                <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handlePrint}
                    disabled={loading || exporting || !pagination.totalRecords}
                >
                    <i className="bi bi-printer me-1" />
                    Print
                </button>
            </div>
        </div>
    );
}
