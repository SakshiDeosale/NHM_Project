
import React, { useEffect, useState } from "react";
import {
    useParams,
    useSearchParams,
    useNavigate
} from "react-router-dom";

import API_URL, { apiFetch } from "../../utils/api";

export default function SchemeProjects() {
    const { scheme } = useParams();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const status = searchParams.get("status") || "";

    const [projects, setProjects] = useState([]);
    const [schemeName, setSchemeName] = useState("");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);

    const [pagination, setPagination] = useState({
        currentPage: 1,
        pageSize: 10,
        totalRecords: 0,
        totalPages: 0
    });

    // Fetch scheme projects
    useEffect(() => {
        const fetchProjects = async () => {
            try {
                setLoading(true);
                setError("");

                const params = new URLSearchParams({
                    scheme,
                    page: String(page),
                    pageSize: "10",
                    search
                });

                if (status) {
                    params.append("status", status);
                }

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

                setProjects(result.data || []);
                setSchemeName(result.scheme?.name || scheme);

                setPagination(
                    result.pagination || {
                        currentPage: 1,
                        pageSize: 10,
                        totalRecords: 0,
                        totalPages: 0
                    }
                );

            } catch (err) {
                console.error("Scheme projects error:", err);
                setError(err.message || "Unable to load projects.");
                setProjects([]);
            } finally {
                setLoading(false);
            }
        };

        fetchProjects();
    }, [scheme, status, page, search]);

    // Get database column names in the order returned by SQL Server
    const columns = projects.length > 0
        ? Object.keys(projects[0])
        : [];

    // Format cell values
    const formatCellValue = (value, column) => {
        if (
            value === null ||
            value === undefined ||
            value === ""
        ) {
            return "-";
        }

        // Format date columns
        if (
            /date|createdat|updatedat/i.test(column) &&
            !isNaN(Date.parse(value))
        ) {
            return new Date(value).toLocaleDateString("en-IN");
        }

        return String(value);
    };

    // Search handler
    const handleSearch = (value) => {
        setSearch(value);
        setPage(1);
    };

    // Previous page
    const handlePrevious = () => {
        if (page > 1) {
            setPage((prev) => prev - 1);
        }
    };

    // Next page
    const handleNext = () => {
        if (page < pagination.totalPages) {
            setPage((prev) => prev + 1);
        }
    };

    return (
        <div className="scheme-projects-page">

            {/* Page Header */}
            <div className="scheme-projects-header">

                <div>
                    <button
                        type="button"
                        className="btn btn-outline-secondary mb-3"
                        onClick={() => navigate(-1)}
                    >
                        <i className="bi bi-arrow-left me-2"></i>
                        Back
                    </button>

                    <h2 className="mb-2">
                        {schemeName || "Scheme"} Projects
                    </h2>

                    <p className="text-muted mb-0">
                        {status
                            ? `Project Status: ${status}`
                            : "All projects under this scheme"}
                    </p>
                </div>

                <div className="scheme-projects-total">
                    <span>Total Projects</span>
                    <h3>
                        {pagination.totalRecords}
                    </h3>
                </div>

            </div>

            {/* Search Section */}
            <div className="scheme-projects-toolbar">

                <div className="scheme-projects-search">
                    <i className="bi bi-search"></i>

                    <input
                        type="text"
                        className="form-control"
                        placeholder="Search Work ID, Work Name or District..."
                        value={search}
                        onChange={(e) => handleSearch(e.target.value)}
                    />
                </div>

            </div>

            {/* Projects Table */}
            <div className="scheme-projects-table-container">

                {loading ? (
                    <div className="text-center py-5">
                        <div
                            className="spinner-border"
                            role="status"
                        ></div>

                        <p className="mt-2 mb-0">
                            Loading projects...
                        </p>
                    </div>

                ) : error ? (

                    <div className="alert alert-danger m-3">
                        {error}
                    </div>

                ) : projects.length === 0 ? (

                    <div className="text-center py-5">
                        <i className="bi bi-folder-x fs-1 text-muted"></i>

                        <p className="mt-2 mb-0">
                            No projects found.
                        </p>
                    </div>

                ) : (

                    <div className="table-responsive">

                        <table className="table table-bordered table-hover align-middle mb-0 scheme-projects-table">

                            {/* Dynamic Table Header */}
                            <thead>
                                <tr>
                                    {columns.map((column) => (
                                        <th key={column}>
                                            {column}
                                        </th>
                                    ))}
                                </tr>
                            </thead>

                            {/* Dynamic Table Body */}
                            <tbody>
                                {projects.map((project, index) => (

                                    <tr key={`${project.workId}-${index}`}>

                                        {columns.map((column) => (

                                            <td key={column}>
                                                {formatCellValue(
                                                    project[column],
                                                    column
                                                )}
                                            </td>

                                        ))}

                                    </tr>

                                ))}
                            </tbody>

                        </table>

                    </div>

                )}

            </div>

            {/* Pagination */}
            {!loading && !error && pagination.totalRecords > 0 && (

                <div className="scheme-projects-pagination">

                    <div className="pagination-info">
                        Showing{" "}
                        {(page - 1) * pagination.pageSize + 1}
                        {" "}to{" "}
                        {Math.min(
                            page * pagination.pageSize,
                            pagination.totalRecords
                        )}
                        {" "}of{" "}
                        {pagination.totalRecords} records
                    </div>

                    <div className="pagination-buttons">

                        <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={handlePrevious}
                            disabled={page <= 1}
                        >
                            <i className="bi bi-chevron-left me-1"></i>
                            Previous
                        </button>

                        <span className="pagination-current">
                            Page {page} of {pagination.totalPages}
                        </span>

                        <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={handleNext}
                            disabled={page >= pagination.totalPages}
                        >
                            Next
                            <i className="bi bi-chevron-right ms-1"></i>
                        </button>

                    </div>

                </div>

            )}

        </div>
    );
}
