
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import API_URL, { apiFetch } from "../../utils/api";

const schemes = [
    { value: "all", label: "All Schemes" },
    { value: "nhm", label: "NHM" },
    { value: "15th-finance", label: "15th Finance" },
    { value: "pm-abhim", label: "PM-ABHIM" },
    { value: "pmjvk", label: "PMJVK" },
    { value: "ayush", label: "AYUSH" },
    { value: "adb", label: "ADB" },
    { value: "ndb", label: "NDB" },
];

const columnLabels = {
    FMRCode: 'Financial Management Report Code (FMR Code)',
    AADate: 'Administrative Approval Date',
    AAAmount: 'Administrative Approval Amount',

    EEContact: 'Executive Engineer Contact Number',
    DEContact: 'Deputy Engineer Contact Number',
    JEContact: 'Junior Engineer Contact Number',

    MLAConstituency: 'MLA Constituency',
    MPConstituency: 'MP Constituency',

    CivilTSDate: 'Civil Technical Sanction Date',
    CivilTSAmount: 'Civil Technical Sanction Amount',
    CivilWODate: 'Civil Work Order Date',
    CivilWOAmount: 'Civil Work Order Amount',

    Architect: 'Architect Name',
    ArchitectWODate: 'Architect Work Order Date',
    ArchitectContact: 'Architect Contact Number',
    FeesPercent: 'Architect Fees Percentage',
    FeesPaid: 'Architect Fees Paid',

    Contractor: 'Civil Contractor Name',
    ContractorContact: 'Civil Contractor Contact Number',
    CivilTenderPercent: 'Civil Tender Percentage',
    CivilTenderType: 'Civil Tender Type',
    CivilExpenditure: 'Civil Work Expenditure',

    ElectricalContractor: 'Electrical Contractor Name',
    ElectricalContact: 'Electrical Contractor Contact Number',
    ElectricalTSDate: 'Electrical Technical Sanction Date',
    ElectricalTSAmount: 'Electrical Technical Sanction Amount',
    ElectricalWODate: 'Electrical Work Order Date',
    ElectricalWOAmount: 'Electrical Work Order Amount',
    ElectricalTenderPercent: 'Electrical Tender Percentage',
    ElectricalTenderType: 'Electrical Tender Type',
    ElectricalExpenditure: 'Electrical Work Expenditure',
    ElectricalStatus: 'Electrical Work Status',

    MGPSContractor: 'MGPS Contractor Name',
    MGPSContact: 'MGPS Contractor Contact Number',
    MGPSTSDate: 'MGPS Technical Sanction Date',
    MGPSTSAmount: 'MGPS Technical Sanction Amount',
    MGPSWODate: 'MGPS Work Order Date',
    MGPSWOAmount: 'MGPS Work Order Amount',
    MGPSTenderPercent: 'MGPS Tender Percentage',
    MGPSTenderType: 'MGPS Tender Type',
    MGPSExpenditure: 'MGPS Expenditure',
    MGPSStatus: 'MGPS Work Status',

    FurnitureContractor: 'Furniture Contractor Name',
    FurnitureContact: 'Furniture Contractor Contact Number',
    FurnitureTSDate: 'Furniture Technical Sanction Date',
    FurnitureTSAmount: 'Furniture Technical Sanction Amount',
    FurnitureWODate: 'Furniture Work Order Date',
    FurnitureWOAmount: 'Furniture Work Order Amount',
    FurnitureTenderPercent: 'Furniture Tender Percentage',
    FurnitureTenderType: 'Furniture Tender Type',
    FurnitureExpenditure: 'Furniture Expenditure',
    FurnitureStatus: 'Furniture Work Status',

    WaterSupplyStatus: 'Water Supply Status',
    TransformerStatus: 'Transformer Status',
    FireFightingStatus: 'Fire Fighting System Status',
    STPETPStatus: 'STP/ETP System Status',
    LiftStatus: 'Lift Status',
    HVACStatus: 'Heating, Ventilation and Air Conditioning (HVAC) Status',

    OtherExpenditure: 'Other Expenditure',
    Remarks: 'Remarks',
    CreatedAt: 'Record Created Date and Time',
    UpdatedAt: 'Record Last Updated Date and Time'
};

const PAGE_SIZE = 20;

const formatValue = (value) => {
    if (value === null || value === undefined || value === "") {
        return "—";
    }

    if (value instanceof Date) {
        return value.toLocaleDateString("en-IN");
    }

    if (typeof value === "object") {
        return JSON.stringify(value);
    }

    return String(value);
};

const formatCurrency = (value) => {
    if (value === null || value === undefined || value === "") {
        return "—";
    }

    const amount = Number(value);

    if (!Number.isFinite(amount)) {
        return formatValue(value);
    }

    return `₹${amount.toLocaleString("en-IN", {
        maximumFractionDigits: 2,
    })}`;
};

const getStatusClass = (status) => {
    const value = String(status || "").toLowerCase();

    if (value.includes("complet")) return "status-completed";

    if (
        value.includes("progress") ||
        value.includes("ongoing")
    ) {
        return "status-progress";
    }

    if (value.includes("cancel")) return "status-cancelled";
    if (value.includes("not started")) return "status-not-started";

    return "status-default";
};

const formatColumnName = (column) => {
    return columnLabels[column] || String(column)
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/_/g, " ");
};

export default function DistrictWorks() {
    const { districtName } = useParams();
    const navigate = useNavigate();

    const [works, setWorks] = useState([]);
    const [columns, setColumns] = useState([]);

    const [scheme, setScheme] = useState("all");
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);

    const [pagination, setPagination] = useState({
        page: 1,
        pageSize: PAGE_SIZE,
        total: 0,
        totalPages: 0,
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Debounce search
    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(searchInput.trim());
            setPage(1);
        }, 400);

        return () => clearTimeout(timer);
    }, [searchInput]);

    // Fetch district works
    useEffect(() => {
        let active = true;

        const fetchWorks = async () => {
            try {
                setLoading(true);
                setError("");

                const params = new URLSearchParams({
                    scheme,
                    search,
                    page: String(page),
                    pageSize: String(PAGE_SIZE),
                });

                const response = await apiFetch(
                    `${API_URL}/map/districts/${encodeURIComponent(
                        districtName
                    )}/works?${params.toString()}`,
                    {
                        method: "GET",
                        cache: "no-store",
                    }
                );

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || "Unable to fetch district works."
                    );
                }

                if (active) {
                    const records = result.data || [];

                    setWorks(records);

                    // Use backend columns, or derive columns from the first record.
                    const availableColumns =
                        result.columns?.length > 0
                            ? result.columns
                            : records.length > 0
                                ? Object.keys(records[0])
                                : [];

                    setColumns(availableColumns);

                    setPagination(
                        result.pagination || {
                            page: 1,
                            pageSize: PAGE_SIZE,
                            total: 0,
                            totalPages: 0,
                        }
                    );
                }
            } catch (err) {
                console.error("District works error:", err);

                if (active) {
                    setError(err.message || "Unable to load district works.");
                    setWorks([]);
                    setColumns([]);
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        if (districtName) {
            fetchWorks();
        }

        return () => {
            active = false;
        };
    }, [districtName, scheme, search, page]);

    const selectedSchemeLabel =
        schemes.find((item) => item.value === scheme)?.label ||
        "All Schemes";

    const handleSchemeChange = (value) => {
        setScheme(value);
        setPage(1);
    };

    const renderCell = (column, value) => {
        if (
            column.toLowerCase() === "actualstatus" ||
            column.toLowerCase() === "electricalstatus" ||
            column.toLowerCase() === "mgpsstatus" ||
            column.toLowerCase() === "furniturestatus"
        ) {
            return (
                <span
                    className={`district-work-status ${getStatusClass(value)}`}
                >
                    {formatValue(value)}
                </span>
            );
        }

        if (
            column.toLowerCase().includes("cost") ||
            column.toLowerCase().includes("amount") ||
            column.toLowerCase().includes("expenditure") ||
            column.toLowerCase().includes("feespaid")
        ) {
            return formatCurrency(value);
        }

        return formatValue(value);
    };

    return (
        <div className="district-works-page">
            {/* Page Heading */}
            <div className="page-heading">
                <div className="page-heading-copy">
                    <span className="page-icon">
                        <i className="bi bi-geo-alt-fill" aria-hidden="true" />
                    </span>

                    <div>
                        <h1 className="h3 mb-1">
                            {districtName} District Works
                        </h1>

                        <p className="text-muted mb-0">
                            Complete infrastructure project details across all schemes.
                        </p>
                    </div>
                </div>

                <div className="heading-actions">
                    <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => navigate("/maharashtra-map")}
                    >
                        <i className="bi bi-arrow-left me-2" />
                        Back to Map
                    </button>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="district-works-summary">
                <div className="district-works-summary-card">
                    <span>District</span>
                    <strong>{districtName}</strong>
                </div>

                <div className="district-works-summary-card">
                    <span>Total Matching Works</span>
                    <strong>
                        {Number(pagination.total || 0).toLocaleString("en-IN")}
                    </strong>
                </div>

                <div className="district-works-summary-card">
                    <span>Selected Scheme</span>
                    <strong>{selectedSchemeLabel}</strong>
                </div>
            </div>

            {/* Filters and Table */}
            <section className="panel mt-3">
                <div className="panel-header">
                    <div>
                        <h2 className="h5 mb-1 section-title">
                            <i className="bi bi-funnel me-2" />
                            Filter District Works
                        </h2>

                        <p className="text-muted mb-0">
                            Select a scheme or search for a particular project.
                        </p>
                    </div>
                </div>

                <div className="district-works-filters">
                    <div className="district-filter-field">
                        <label htmlFor="districtScheme">Scheme</label>

                        <select
                            id="districtScheme"
                            className="form-select"
                            value={scheme}
                            onChange={(event) =>
                                handleSchemeChange(event.target.value)
                            }
                        >
                            {schemes.map((item) => (
                                <option key={item.value} value={item.value}>
                                    {item.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="district-filter-field district-search-field">
                        <label htmlFor="districtSearch">Search Work</label>

                        <div className="input-group">
                            <span className="input-group-text">
                                <i className="bi bi-search" />
                            </span>

                            <input
                                id="districtSearch"
                                type="search"
                                className="form-control"
                                placeholder="Search Work ID, Project ID or Work Name"
                                value={searchInput}
                                onChange={(event) =>
                                    setSearchInput(event.target.value)
                                }
                            />
                        </div>
                    </div>
                </div>

                {/* Dynamic All-Columns Table */}
                <div className="district-works-table-wrapper">
                    <div className="district-works-table-heading">
                        <div>
                            <h3>Complete Project Details</h3>
                            <span>
                                All available database columns are displayed below.
                            </span>
                        </div>

                        <span>
                            {loading
                                ? "Loading..."
                                : `${pagination.total || 0} records found`}
                        </span>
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
                                            <th key={column}>
                                                {formatColumnName(column)}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>

                                <tbody>
                                    {loading ? (
                                        <tr>
                                            <td
                                                colSpan={columns.length + 1}
                                                className="text-center py-5"
                                            >
                                                Loading district works...
                                            </td>
                                        </tr>
                                    ) : works.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={columns.length + 1 || 1}
                                                className="text-center py-5"
                                            >
                                                No works found for this selection.
                                            </td>
                                        </tr>
                                    ) : (
                                        works.map((work, index) => (
                                            <tr
                                                key={`${work.Scheme}-${work.workId}-${index}`}
                                            >
                                                <td className="district-sr-column">
                                                    {(page - 1) * PAGE_SIZE + index + 1}
                                                </td>

                                                {columns.map((column) => (
                                                    <td key={column}>
                                                        {renderCell(column, work[column])}
                                                    </td>
                                                ))}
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
                            Page {pagination.page || page} of{" "}
                            {pagination.totalPages || 0}
                        </span>

                        <div className="district-pagination-actions">
                            <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm"
                                disabled={loading || page <= 1}
                                onClick={() =>
                                    setPage((current) => current - 1)
                                }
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
                                onClick={() =>
                                    setPage((current) => current + 1)
                                }
                            >
                                Next
                                <i className="bi bi-chevron-right ms-1" />
                            </button>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
