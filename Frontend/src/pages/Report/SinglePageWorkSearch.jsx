
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API_URL, { apiFetch } from "../../utils/api";

const schemes = {
    nhm: 'NHM',
    '15th-finance': '15th Finance',
    '15th-fc': '15th Finance',
    'pm-abhim': 'PM-ABHIM',
    pmjvk: 'PMJVK',
    ayush: 'AYUSH',
    adb: 'ADB',
    ndb: 'NDB'
};


const PAGE_SIZE = 20;

export default function SinglePageWorkSearch() {
    const { scheme } = useParams();
    const navigate = useNavigate();

    // Search states
    const [searchText, setSearchText] = useState('');
    const [selectedWork, setSelectedWork] = useState(null);
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [suggestionLoading, setSuggestionLoading] = useState(false);
    const [suggestionPage, setSuggestionPage] = useState(1);
    const [suggestionTotalPages, setSuggestionTotalPages] = useState(1);

    // Work list states
    const [works, setWorks] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Pagination states
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({
        page: 1,
        pageSize: PAGE_SIZE,
        total: 0,
        totalPages: 0
    });

    const schemeName = schemes[scheme] || scheme;

    // --------------------------------------------------
    // 1. LOAD WORK LIST FROM SELECTED SCHEME TABLE
    // --------------------------------------------------

    const loadWorks = useCallback(async (selectedPage = 1, search = '') => {
        try {
            setLoading(true);
            setError('');

            const url =
                `${API_URL}/reports/single-page/list` +
                `?scheme=${encodeURIComponent(scheme)}` +
                `&page=${selectedPage}` +
                `&pageSize=${PAGE_SIZE}` +
                `&search=${encodeURIComponent(search)}`;

            const response = await apiFetch(url);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || 'Failed to load works.'
                );
            }

            setWorks(result.works || []);

            setPagination(result.pagination || {
                page: selectedPage,
                pageSize: PAGE_SIZE,
                total: 0,
                totalPages: 0
            });

            setPage(selectedPage);

        } catch (err) {
            setError(err.message || 'Unable to load works.');
            setWorks([]);

            setPagination({
                page: 1,
                pageSize: PAGE_SIZE,
                total: 0,
                totalPages: 0
            });
        } finally {
            setLoading(false);
        }
    }, [scheme]);

    // Automatically load first 20 works when scheme opens.
    useEffect(() => {
        setSearchText('');
        setSelectedWork(null);
        setSuggestions([]);
        setShowSuggestions(false);
        setWorks([]);
        setPage(1);

        loadWorks(1, '');

    }, [loadWorks]);

    // --------------------------------------------------
    // 2. AUTOCOMPLETE DROPDOWN (same behavior as Document Management)
    //    Uses the paginated /list API for initial and typed searches.
    // --------------------------------------------------

    useEffect(() => {
        if (selectedWork || !showSuggestions) return;

        const controller = new AbortController();
        const search = searchText.trim();

        const timer = setTimeout(async () => {
            try {
                setSuggestionLoading(true);

                const params = new URLSearchParams({
                    scheme,
                    page: '1',
                    pageSize: String(PAGE_SIZE)
                });

                if (search) params.set('search', search);

                const response = await apiFetch(
                    `${API_URL}/reports/single-page/list?${params}`,
                    { signal: controller.signal }
                );
                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.message || 'Unable to load work suggestions.'
                    );
                }

                if (!controller.signal.aborted) {
                    setSuggestions(result.works || []);
                    setSuggestionPage(1);
                    setSuggestionTotalPages(result.pagination?.totalPages || 1);
                }
            } catch (err) {
                if (err.name !== 'AbortError' && !controller.signal.aborted) {
                    setSuggestions([]);
                    setSuggestionPage(1);
                    setSuggestionTotalPages(1);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setSuggestionLoading(false);
                }
            }
        }, search ? 300 : 0);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [searchText, scheme, showSuggestions, selectedWork]);

    const handleLoadMoreSuggestions = async () => {
        if (suggestionLoading || suggestionPage >= suggestionTotalPages) return;

        const nextPage = suggestionPage + 1;

        try {
            setSuggestionLoading(true);

            const params = new URLSearchParams({
                scheme,
                page: String(nextPage),
                pageSize: String(PAGE_SIZE)
            });

            if (searchText.trim()) params.set('search', searchText.trim());

            const response = await apiFetch(
                `${API_URL}/reports/single-page/list?${params}`
            );
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Unable to load more works.');
            }

            setSuggestions(prev => [...prev, ...(result.works || [])]);
            setSuggestionPage(nextPage);
            setSuggestionTotalPages(result.pagination?.totalPages || 1);
        } catch (err) {
            setError(err.message || 'Unable to load more works.');
        } finally {
            setSuggestionLoading(false);
        }
    };

    // --------------------------------------------------
    // 3. SELECT AUTOCOMPLETE SUGGESTION
    // --------------------------------------------------

    const handleSelectSuggestion = (work) => {
        setSelectedWork(work);
        setSearchText(work.nameOfWork || work.workName || String(work.workId || ''));

        setSuggestions([]);
        setShowSuggestions(false);
        setError('');
    };

    // --------------------------------------------------
    // 4. SEARCH AND FILTER WORK LIST
    // --------------------------------------------------

    const handleSearch = (e) => {
        e.preventDefault();

        setShowSuggestions(false);
        setSuggestions([]);

        if (!selectedWork) {
            setError('Please select a work from the search suggestions.');
            setWorks([]);
            return;
        }

        // Display ONLY the selected work.
        setWorks([selectedWork]);

        setPagination({
            page: 1,
            pageSize: PAGE_SIZE,
            total: 1,
            totalPages: 1
        });

        setPage(1);
        setError('');
    };

    // --------------------------------------------------
    // 5. CLEAR SEARCH AND SHOW ALL WORKS
    // --------------------------------------------------

    const handleClearSearch = async () => {
        setSearchText('');
        setSelectedWork(null);
        setSuggestions([]);
        setShowSuggestions(false);
        setError('');

        await loadWorks(1, '');
    };

    // --------------------------------------------------
    // 6. GENERATE SELECTED WORK REPORT
    // --------------------------------------------------

    const handleSelectWork = (work) => {
        navigate(
            `/single-page-report/${scheme}/${encodeURIComponent(work.workId)}`
        );
    };

    // --------------------------------------------------
    // 7. PAGINATION
    // --------------------------------------------------

    const handlePageChange = (newPage) => {
        if (
            newPage < 1 ||
            newPage > pagination.totalPages ||
            loading
        ) {
            return;
        }

        loadWorks(newPage, searchText.trim());
    };

    return (
        <>
            {/* PAGE HEADING */}

            <div className="page-heading">
                <div className="page-heading-copy">

                    <span className="page-icon">
                        <i
                            className="bi bi-search"
                            aria-hidden="true"
                        />
                    </span>

                    <div>
                        <p className="eyebrow mb-1">
                            Single Page Report / {schemeName}
                        </p>

                        <h1 className="h3 mb-1">
                            Search Work
                        </h1>

                        <p className="text-muted mb-0">
                            Search using Work ID or Work Name.
                        </p>
                    </div>

                </div>
            </div>

            {/* SEARCH PANEL */}

            <section className="panel">

                <div className="panel-header">

                    <h2 className="h5 mb-1 section-title">
                        <i className="bi bi-search me-2" />
                        Search Work
                    </h2>

                    <p className="text-muted mb-0">
                        Selected Scheme: {schemeName}
                    </p>

                </div>

                <form
                    className="single-work-search-form"
                    onSubmit={handleSearch}
                >

                    <div className="single-work-search-wrapper">

                        <div className="single-work-search-input">

                            <i
                                className="bi bi-search"
                                aria-hidden="true"
                            />

                            <input
                                type="text"
                                className="form-control"
                                placeholder="Enter Work ID or Work Name..."
                                value={searchText}
                                autoComplete="off"

                                onFocus={() => {
                                    if (!selectedWork) setShowSuggestions(true);
                                }}

                                onChange={(e) => {
                                    setSearchText(e.target.value);
                                    setSelectedWork(null);
                                    setShowSuggestions(true);
                                    setError('');
                                }}

                                onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                        setShowSuggestions(false);
                                    }
                                }}
                            />

                            {suggestionLoading && (
                                <span className="suggestion-loader">
                                    <span className="spinner-border spinner-border-sm" />
                                </span>
                            )}

                        </div>

                        {/* AUTOCOMPLETE DROPDOWN */}

                        {showSuggestions && !selectedWork && (

                            <div className="work-suggestion-dropdown">

                                {suggestions.length > 0 ? (

                                    suggestions.map((work, index) => (

                                        <button
                                            type="button"
                                            className="work-suggestion-item"
                                            key={`${work.workId}-${index}`}
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() =>
                                                handleSelectSuggestion(work)
                                            }
                                        >

                                            <span className="work-suggestion-icon">
                                                <i className="bi bi-file-earmark-text" />
                                            </span>

                                            <span className="work-suggestion-details">

                                                <strong>
                                                    {work.nameOfWork || 'Unnamed Work'}
                                                </strong>

                                                <small>
                                                    Work ID: {work.workId || '—'}
                                                    {' | '}
                                                    District: {work.district || '—'}
                                                </small>

                                            </span>

                                            <i className="bi bi-arrow-up-left work-suggestion-arrow" />

                                        </button>

                                    ))

                                ) : (

                                    !suggestionLoading && (

                                        <div className="work-suggestion-empty">
                                            {searchText.trim()
                                                ? 'No matching work found.'
                                                : 'No works available for this scheme.'}
                                        </div>

                                    )

                                )}

                                {suggestions.length > 0 &&
                                    suggestionPage < suggestionTotalPages && (
                                        <button
                                            type="button"
                                            className="btn btn-outline-primary btn-sm w-100 rounded-0"
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={handleLoadMoreSuggestions}
                                            disabled={suggestionLoading}
                                        >
                                            {suggestionLoading ? 'Loading...' : 'Load More Works'}
                                        </button>
                                    )}

                                {suggestionLoading && (
                                    <div className="text-center small text-muted py-2">
                                        Loading works...
                                    </div>
                                )}

                            </div>

                        )}

                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={loading}
                    >

                        {loading ? (
                            <>
                                <span className="spinner-border spinner-border-sm me-2" />
                                Searching...
                            </>
                        ) : (
                            <>
                                <i className="bi bi-search me-2" />
                                Search
                            </>
                        )}

                    </button>

                    {searchText.trim() && (
                        <button
                            type="button"
                            className="btn btn-outline-secondary"
                            disabled={loading}
                            onClick={handleClearSearch}
                        >
                            <i className="bi bi-x-circle me-1" />
                            Clear
                        </button>
                    )}

                </form>

                {error && (
                    <div className="alert alert-danger m-3">
                        {error}
                    </div>
                )}

            </section>

            {/* ALL WORKS / SEARCH RESULTS TABLE */}

            <section className="panel mt-4">

                <div className="panel-header">

                    <div>
                        <h2 className="h5 mb-1 section-title">
                            <i className="bi bi-table me-2" />

                            {searchText.trim()
                                ? 'Search Results'
                                : 'All Works'}
                        </h2>

                        <p className="text-muted mb-0">
                            {searchText.trim()
                                ? 'Works matching your search.'
                                : `All available works under ${schemeName}.`}
                        </p>
                    </div>

                    <span className="text-muted">
                        Total: {pagination.total}
                    </span>

                </div>

                <div className="table-responsive p-3">

                    <table className="table table-bordered table-hover align-middle single-work-results-table">

                        <thead>
                            <tr>
                                <th>Sr. No.</th>
                                <th>Work ID</th>
                                <th>Work Name</th>
                                <th>District</th>
                                <th>Circle</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>

                            {loading ? (

                                <tr>
                                    <td colSpan="6" className="text-center py-4">
                                        <span className="spinner-border spinner-border-sm me-2" />
                                        Loading works...
                                    </td>
                                </tr>

                            ) : works.length > 0 ? (

                                works.map((work, index) => (

                                    <tr key={`${work.workId}-${index}`}>

                                        <td>
                                            {(page - 1) * PAGE_SIZE + index + 1}
                                        </td>

                                        <td>
                                            {work.workId || '—'}
                                        </td>

                                        <td>
                                            {work.nameOfWork || '—'}
                                        </td>

                                        <td>
                                            {work.district || '—'}
                                        </td>

                                        <td>
                                            {work.circle || '—'}
                                        </td>

                                        <td>
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-primary"
                                                onClick={() => handleSelectWork(work)}
                                            >
                                                <i className="bi bi-file-earmark-pdf me-1" />
                                                Generate Report
                                            </button>
                                        </td>

                                    </tr>

                                ))

                            ) : (

                                <tr>
                                    <td colSpan="6" className="text-center py-4">
                                        {searchText.trim()
                                            ? 'No matching works found.'
                                            : 'No works available for this scheme.'}
                                    </td>
                                </tr>

                            )}

                        </tbody>

                    </table>

                </div>

                {/* PAGINATION */}

                {pagination.totalPages > 0 && (

                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 p-3">

                        <span className="text-muted">
                            Showing {works.length > 0
                                ? (page - 1) * PAGE_SIZE + 1
                                : 0}
                            {' - '}
                            {(page - 1) * PAGE_SIZE + works.length}
                            {' of '}
                            {pagination.total} works
                        </span>

                        <div className="d-flex align-items-center gap-2">

                            <button
                                type="button"
                                className="btn btn-outline-primary btn-sm"
                                disabled={page <= 1 || loading}
                                onClick={() => handlePageChange(page - 1)}
                            >
                                <i className="bi bi-chevron-left me-1" />
                                Previous
                            </button>

                            <span className="small">
                                Page {page} of {pagination.totalPages}
                            </span>

                            <button
                                type="button"
                                className="btn btn-outline-primary btn-sm"
                                disabled={
                                    page >= pagination.totalPages || loading
                                }
                                onClick={() => handlePageChange(page + 1)}
                            >
                                Next
                                <i className="bi bi-chevron-right ms-1" />
                            </button>

                        </div>

                    </div>

                )}

            </section>

            {/* BACK TO SCHEMES */}

            <div className="mt-3 mb-3">

                <button
                    type="button"
                    className="btn btn-light"
                    onClick={() => navigate('/single-page-report')}
                >
                    <i className="bi bi-arrow-left me-2" />
                    Back to Schemes
                </button>

            </div>

        </>
    );
}
