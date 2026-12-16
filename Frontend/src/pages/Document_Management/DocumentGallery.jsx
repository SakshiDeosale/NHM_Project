import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API_URL, { apiFetch } from '../../utils/api';

const SCHEMES = [
    { value: 'nhm', label: 'NHM' },
    { value: '15th-finance', label: '15th Finance' },
    { value: 'pm-abhim', label: 'PM-ABHIM' },
    { value: 'pmjvk', label: 'PMJVK' },
    { value: 'ayush', label: 'AYUSH' },
    { value: 'adb', label: 'ADB' },
    { value: 'ndb', label: 'NDB' }
];

const CATEGORIES = [
    'All',
    'Physical Site Photo',
    'Work Order',
    'Tender Document',
    'AA Order',
    'BOQ',
    'Other Documents'
];

const PAGE_SIZE = 20;

export default function DocumentGallery() {
    const navigate = useNavigate();
    const [scheme, setScheme] = useState('nhm');
    const [searchText, setSearchText] = useState('');
    const [works, setWorks] = useState([]);
    const [selectedWork, setSelectedWork] = useState(null);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    const [loadingWorks, setLoadingWorks] = useState(false);
    const [category, setCategory] = useState('All');
    const [documents, setDocuments] = useState([]);
    const [loadingDocuments, setLoadingDocuments] = useState(false);
    const [previews, setPreviews] = useState({});
    const [previewErrors, setPreviewErrors] = useState({});
    const [error, setError] = useState('');
    const [downloadingId, setDownloadingId] = useState(null);
    const searchTimer = useRef(null);
    const requestId = useRef(0);

    const loadWorks = useCallback(async ({ nextPage = 1, search = '', append = false } = {}) => {
        const currentRequest = ++requestId.current;
        try {
            setLoadingWorks(true);
            setError('');
            const params = new URLSearchParams({
                scheme,
                page: String(nextPage),
                pageSize: String(PAGE_SIZE)
            });
            if (search.trim()) params.set('search', search.trim());

            const response = await apiFetch(`${API_URL}/reports/single-page/list?${params}`);
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Unable to load works.');
            if (currentRequest !== requestId.current) return;

            setWorks(previous => append ? [...previous, ...(data.works || [])] : (data.works || []));
            setPage(data.pagination?.page || nextPage);
            setTotalPages(data.pagination?.totalPages || 0);
        } catch (err) {
            if (currentRequest === requestId.current) setError(err.message);
        } finally {
            if (currentRequest === requestId.current) setLoadingWorks(false);
        }
    }, [scheme]);

    useEffect(() => {
        setWorks([]);
        setSelectedWork(null);
        setSearchText('');
        setDocuments([]);
        setCategory('All');
        setShowSuggestions(false);
        loadWorks({ nextPage: 1 });
    }, [scheme, loadWorks]);

    useEffect(() => {
        if (!showSuggestions || selectedWork) return;
        if (searchTimer.current) clearTimeout(searchTimer.current);
        searchTimer.current = setTimeout(() => {
            loadWorks({ nextPage: 1, search: searchText, append: false });
        }, 300);
        return () => clearTimeout(searchTimer.current);
    }, [searchText, showSuggestions, selectedWork, loadWorks]);

    const loadDocuments = useCallback(async () => {
        if (!selectedWork) {
            setDocuments([]);
            return;
        }
        try {
            setLoadingDocuments(true);
            setError('');

            const params = new URLSearchParams({ scheme });
            const url = selectedWork.isAll
                ? `${API_URL}/documents/all?${params}`
                : (() => {
                    params.set('workId', String(selectedWork.workId));
                    return `${API_URL}/documents?${params}`;
                })();

            const response = await apiFetch(url);
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Unable to load documents.');
            setDocuments(data.documents || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoadingDocuments(false);
        }
    }, [scheme, selectedWork]);

    useEffect(() => {
        loadDocuments();
    }, [loadDocuments]);

    // Fetch authenticated image previews; revoke temporary URLs when they are replaced/unmounted.
    useEffect(() => {
        let cancelled = false;
        const createdUrls = [];
        const imageDocs = documents.filter(doc => String(doc.FileType || '').startsWith('image/'));

        setPreviews({});
        setPreviewErrors({});
        if (!imageDocs.length) return undefined;

        (async () => {
            const nextPreviews = {};
            const nextErrors = {};
            await Promise.all(imageDocs.map(async doc => {
                try {
                    const response = await apiFetch(`${API_URL}/documents/${doc.DocumentID}/download`);
                    if (!response.ok) throw new Error('Preview unavailable');
                    const blob = await response.blob();
                    const objectUrl = URL.createObjectURL(blob);
                    createdUrls.push(objectUrl);
                    nextPreviews[doc.DocumentID] = objectUrl;
                } catch {
                    nextErrors[doc.DocumentID] = true;
                }
            }));
            if (!cancelled) {
                setPreviews(nextPreviews);
                setPreviewErrors(nextErrors);
            }
        })();

        return () => {
            cancelled = true;
            createdUrls.forEach(url => URL.revokeObjectURL(url));
        };
    }, [documents]);

    const handleSchemeChange = value => {
        setScheme(value);
        setSelectedWork(null);
        setSearchText('');
        setDocuments([]);
        setCategory('All');
        setError('');
    };

    const handleWorkSelect = work => {
        setSelectedWork(work);
        setSearchText(work.nameOfWork || work.workName || String(work.workId));
        setShowSuggestions(false);
        setCategory('All');
        setError('');
    };

    const handleAllSelect = () => {
        setSelectedWork({ isAll: true });
        setSearchText('All');
        setShowSuggestions(false);
        setCategory('All');
        setError('');
    };

    const handleDownload = async doc => {
        try {
            setDownloadingId(doc.DocumentID);
            setError('');
            const response = await apiFetch(`${API_URL}/documents/${doc.DocumentID}/download`);
            if (!response.ok) throw new Error('Unable to download document.');
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = window.document.createElement('a');
            link.href = url;
            link.download = doc.FileName || `document-${doc.DocumentID}`;
            window.document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        } catch (err) {
            setError(err.message);
        } finally {
            setDownloadingId(null);
        }
    };

    const filteredDocuments = category === 'All'
        ? documents
        : documents.filter(doc => doc.Category === category);

    const formatDate = value => value
        ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
        : '-';

    const formatSize = value => {
        const bytes = Number(value || 0);
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    const getFileKind = doc => {
        const type = String(doc.FileType || '').toLowerCase();
        if (type === 'application/pdf') return 'PDF';
        if (type.includes('word')) return 'WORD';
        if (type.includes('excel') || type.includes('spreadsheet')) return 'EXCEL';
        return 'FILE';
    };

    return (
        <div className="dm-page dg-page">
            <div className="dm-header dg-header">
                <div>
                    <h2>Uploaded Documents Gallery</h2>
                    <p>Browse photos and documents uploaded against each work.</p>
                </div>
                <button type="button" className="dm-secondary-btn" onClick={() => navigate('/document-management')}>
                    <i className="bi bi-arrow-left" aria-hidden="true"></i> Back to Upload
                </button>
            </div>

            {error && <div className="dm-alert dm-error">{error}</div>}

            <div className="dm-card dg-filter-card">
                <h3>Find Work Documents</h3>
                <div className="dg-filter-grid">
                    <div className="dm-form-group">
                        <label htmlFor="dg-scheme">Scheme</label>
                        <select id="dg-scheme" value={scheme} onChange={e => handleSchemeChange(e.target.value)}>
                            {SCHEMES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                        </select>
                    </div>
                    <div className="dm-form-group dm-search-wrapper dg-work-search">
                        <label htmlFor="dg-work-search">Search and Select Work</label>
                        <div className="dm-search-input-box">
                            <input
                                id="dg-work-search"
                                type="text"
                                value={searchText}
                                placeholder="Search by Work ID or Work Name..."
                                autoComplete="off"
                                onFocus={() => setShowSuggestions(true)}
                                onChange={e => {
                                    setSearchText(e.target.value);
                                    setSelectedWork(null);
                                    setDocuments([]);
                                    setShowSuggestions(true);
                                }}
                            />
                            <button type="button" className="dm-dropdown-toggle" onClick={() => setShowSuggestions(value => !value)} aria-label="Toggle work list">
                                <i className="bi bi-chevron-down" aria-hidden="true"></i>
                            </button>
                        </div>
                        {loadingWorks && <small className="dm-search-status">Loading works...</small>}
                        {showSuggestions && (
                            <div className="dm-suggestions dg-suggestions">
                                {works.map((work, index) => (
                                    <button type="button" className="dm-suggestion" key={`${work.workId}-${index}`} onClick={() => handleWorkSelect(work)}>
                                        <strong>{work.nameOfWork || work.workName || 'Unnamed work'}</strong>
                                        <small>Work ID: {work.workId}{work.district ? ` | District: ${work.district}` : ''}{work.circle ? ` | Circle: ${work.circle}` : ''}</small>
                                    </button>
                                ))}
                                {!loadingWorks && works.length === 0 && <div className="dm-no-results">No matching works found.</div>}
                                {page < totalPages && (
                                    <button
                                        type="button"
                                        className="dg-load-more"
                                        disabled={loadingWorks}
                                        onClick={() => loadWorks({ nextPage: page + 1, search: searchText, append: true })}
                                    >
                                        {loadingWorks ? 'Loading...' : 'Load More Works'}
                                    </button>
                                )}
                                {totalPages > 0 && <small className="dg-page-count">Page {page} of {totalPages}</small>}
                                <button
                                    type="button"
                                    className="dm-suggestion dg-all-suggestion"
                                    onClick={handleAllSelect}
                                >
                                    <strong>All</strong>
                                    <small>View all uploaded images for {scheme.toUpperCase()}</small>
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {selectedWork && (
                    <div className="dm-selected-work dg-selected-work">
                        {selectedWork.isAll ? (
                            <>
                                <h4>All Works Selected</h4>
                                <p><strong>Scheme:</strong> {scheme.toUpperCase()}</p>
                                <p>Showing all uploaded images for this scheme.</p>
                            </>
                        ) : (
                            <>
                                <h4>Selected Work</h4>
                                <p><strong>Work ID:</strong> {selectedWork.workId}</p>
                                <p><strong>Work Name:</strong> {selectedWork.nameOfWork || selectedWork.workName || '-'}</p>
                                <p><strong>District:</strong> {selectedWork.district || '-'}</p>
                                <p><strong>Circle:</strong> {selectedWork.circle || '-'}</p>
                            </>
                        )}
                        <button type="button" className="dm-secondary-btn" onClick={() => { setSelectedWork(null); setSearchText(''); setDocuments([]); setCategory('All'); setShowSuggestions(true); }}>
                            Change Work
                        </button>
                    </div>
                )}
            </div>

            {selectedWork && (
                <div className="dm-card dg-gallery-card">
                    <div className="dg-gallery-heading">
                        <div>
                            <h3>{selectedWork.isAll ? `All Images - ${scheme.toUpperCase()}` : 'Documents for Selected Work'}</h3>
                            <p>{documents.length} document(s) uploaded</p>
                        </div>
                        <div className="dg-category-filter">
                            <label htmlFor="dg-category">Category</label>
                            <select id="dg-category" value={category} onChange={e => setCategory(e.target.value)}>
                                {CATEGORIES.map(item => <option key={item} value={item}>{item}</option>)}
                            </select>
                        </div>
                    </div>

                    {loadingDocuments ? (
                        <div className="dg-empty-state">Loading uploaded documents...</div>
                    ) : filteredDocuments.length === 0 ? (
                        <div className="dg-empty-state">
                            <i className="bi bi-folder2-open" aria-hidden="true"></i>
                            <strong>No documents found</strong>
                            <span>{documents.length ? 'There are no documents in this category.' : selectedWork.isAll ? 'No images have been uploaded for this scheme yet.' : 'No documents have been uploaded for this work yet.'}</span>
                        </div>
                    ) : (
                        <div className="dg-document-grid">
                            {filteredDocuments.map(doc => {
                                const isImage = String(doc.FileType || '').startsWith('image/');
                                return (
                                    <article className="dg-document-card" key={doc.DocumentID}>
                                        <div className={`dg-document-preview ${isImage ? 'dg-image-preview' : 'dg-file-preview'}`}>
                                            {isImage && previews[doc.DocumentID] ? (
                                                <img src={previews[doc.DocumentID]} alt={doc.FileName} />
                                            ) : isImage ? (
                                                <div className="dg-file-placeholder"><i className="bi bi-image" aria-hidden="true"></i><span>{previewErrors[doc.DocumentID] ? 'Preview unavailable' : 'Loading preview...'}</span></div>
                                            ) : (
                                                <div className="dg-file-placeholder">
                                                    <i className={`bi ${getFileKind(doc) === 'PDF' ? 'bi-file-earmark-pdf' : getFileKind(doc) === 'WORD' ? 'bi-file-earmark-word' : getFileKind(doc) === 'EXCEL' ? 'bi-file-earmark-excel' : 'bi-file-earmark'}`} aria-hidden="true"></i>
                                                    <strong>{getFileKind(doc)}</strong>
                                                </div>
                                            )}
                                        </div>
                                        <div className="dg-document-info">
                                            <strong className="dg-file-name" title={doc.FileName}>{doc.FileName}</strong>
                                            <span className="dg-category-tag">{doc.Category}</span>
                                            <div className="dg-meta-row"><span>Uploaded by</span><strong>{doc.UploadedByName || '-'}</strong></div>
                                            <div className="dg-meta-row"><span>Designation</span><strong>{doc.UploadedByRole || '-'}</strong></div>
                                            <div className="dg-meta-row"><span>Uploaded</span><strong>{formatDate(doc.UploadedAt)}</strong></div>
                                            <div className="dg-card-footer">
                                                <small>{formatSize(doc.FileSize)}</small>
                                                <button type="button" className="dm-download-btn" disabled={downloadingId === doc.DocumentID} onClick={() => handleDownload(doc)}>
                                                    <i className="bi bi-download" aria-hidden="true"></i> {downloadingId === doc.DocumentID ? 'Downloading...' : 'Download'}
                                                </button>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
