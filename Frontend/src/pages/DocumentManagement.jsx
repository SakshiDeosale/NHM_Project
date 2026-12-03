
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import API_URL, { apiFetch } from '../utils/api';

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
    'Physical Site Photo',
    'Work Order',
    'Tender Document',
    'AA Order',
    'BOQ',
    'Other Documents'
];

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_FILES = 10;

export default function DocumentManagement() {
    const navigate = useNavigate();
    const [scheme, setScheme] = useState('nhm');
    const [searchText, setSearchText] = useState('');
    const [works, setWorks] = useState([]);
    const [selectedWork, setSelectedWork] = useState(null);
    const [showSuggestions, setShowSuggestions] = useState(false);

    const [selectedFiles, setSelectedFiles] = useState({});
    const [documents, setDocuments] = useState([]);
    const [loadingSearch, setLoadingSearch] = useState(false);
    const [loadingDocuments, setLoadingDocuments] = useState(false);
    const [uploadingCategory, setUploadingCategory] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    // Load works using the existing paginated report list API.
    // Search is performed on the server, and Load More fetches the next page.
    const [workPage, setWorkPage] = useState(1);
    const [totalWorkPages, setTotalWorkPages] = useState(1);
    const PAGE_SIZE = 20;

    useEffect(() => {
        if (selectedWork) return;

        const controller = new AbortController();

        const timer = setTimeout(async () => {
            try {
                setLoadingSearch(true);
                setError('');

                const params = new URLSearchParams({
                    scheme,
                    page: '1',
                    pageSize: String(PAGE_SIZE)
                });

                if (searchText.trim()) {
                    params.set('search', searchText.trim());
                }

                const response = await apiFetch(
                    `${API_URL}/reports/single-page/list?${params}`,
                    { signal: controller.signal }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.message || 'Unable to load works.');
                }

                setWorks(data.works || []);
                setWorkPage(1);
                setTotalWorkPages(data.pagination?.totalPages || 1);
                setShowSuggestions(true);
            } catch (err) {
                if (err.name !== 'AbortError') {
                    setError(err.message);
                    setWorks([]);
                    setTotalWorkPages(1);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoadingSearch(false);
                }
            }
        }, searchText.trim() ? 300 : 0);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [scheme, searchText, selectedWork]);

    const handleLoadMoreWorks = async () => {
        if (loadingSearch || workPage >= totalWorkPages) return;

        const nextPage = workPage + 1;

        try {
            setLoadingSearch(true);
            setError('');

            const params = new URLSearchParams({
                scheme,
                page: String(nextPage),
                pageSize: String(PAGE_SIZE)
            });

            if (searchText.trim()) {
                params.set('search', searchText.trim());
            }

            const response = await apiFetch(
                `${API_URL}/reports/single-page/list?${params}`
            );
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Unable to load more works.');
            }

            setWorks(prev => [...prev, ...(data.works || [])]);
            setWorkPage(nextPage);
            setTotalWorkPages(data.pagination?.totalPages || 1);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoadingSearch(false);
        }
    };

    // Load uploaded documents
    const loadDocuments = async () => {
        if (!selectedWork) {
            setDocuments([]);
            return;
        }

        try {
            setLoadingDocuments(true);

            const params = new URLSearchParams({
                scheme,
                workId: String(selectedWork.workId)
            });

            const response = await apiFetch(
                `${API_URL}/documents?${params}`
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Unable to load documents.');
            }

            setDocuments(data.documents || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoadingDocuments(false);
        }
    };

    useEffect(() => {
        loadDocuments();
    }, [selectedWork, scheme]);

    const handleSchemeChange = (value) => {
        setScheme(value);
        setSelectedWork(null);
        setSearchText('');
        setWorks([]);
        setDocuments([]);
        setSelectedFiles({});
        setMessage('');
        setError('');
    };

    const handleWorkSelect = (work) => {
        setSelectedWork(work);
        setSearchText(work.nameOfWork || work.workName || '');
        setShowSuggestions(false);
        setWorks([]);
        setSelectedFiles({});
        setMessage('');
        setError('');
    };

    const handleFileChange = (category, event) => {
        const files = Array.from(event.target.files || []);

        if (files.length > MAX_FILES) {
            setError(`Select a maximum of ${MAX_FILES} files at a time.`);
            event.target.value = '';
            return;
        }

        const invalidFile = files.find(file => file.size > MAX_FILE_SIZE);

        if (invalidFile) {
            setError(`${invalidFile.name} exceeds the 10 MB limit.`);
            event.target.value = '';
            return;
        }

        setError('');
        setSelectedFiles(prev => ({
            ...prev,
            [category]: files
        }));
    };

    // Upload files category-wise
    const handleUpload = async (category) => {
        const files = selectedFiles[category] || [];

        if (!selectedWork) {
            setError('Please select a work first.');
            return;
        }

        if (!files.length) {
            setError('Please select at least one file.');
            return;
        }

        try {
            setUploadingCategory(category);
            setMessage('');
            setError('');

            const formData = new FormData();

            formData.append('scheme', scheme);
            formData.append('workId', selectedWork.workId);
            formData.append('category', category);

            files.forEach(file => {
                formData.append('files', file);
            });

            const response = await apiFetch(
                `${API_URL}/documents/upload`,
                {
                    method: 'POST',
                    body: formData
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'File upload failed.');
            }

            setMessage(data.message || 'Files uploaded successfully.');

            setSelectedFiles(prev => ({
                ...prev,
                [category]: []
            }));

            const input = document.getElementById(
                `dm-file-${CATEGORIES.indexOf(category)}`
            );

            if (input) input.value = '';

            await loadDocuments();

        } catch (err) {
            setError(err.message);
        } finally {
            setUploadingCategory('');
        }
    };

    // Download document
    const handleDownload = async (document) => {
        try {
            setError('');

            const response = await apiFetch(
                `${API_URL}/documents/${document.DocumentID}/download`
            );

            if (!response.ok) {
                throw new Error('Unable to download document.');
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = window.document.createElement('a');

            link.href = url;
            link.download = document.FileName;
            window.document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(url);
        } catch (err) {
            setError(err.message);
        }
    };

    // Delete document
    const handleDelete = async (documentId) => {
        if (!window.confirm('Are you sure you want to delete this document?')) {
            return;
        }

        try {
            setError('');

            const response = await apiFetch(
                `${API_URL}/documents/${documentId}`,
                { method: 'DELETE' }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Unable to delete document.');
            }

            setMessage('Document deleted successfully.');
            await loadDocuments();
        } catch (err) {
            setError(err.message);
        }
    };

    const formatDate = (date) => {
        if (!date) return '-';

        return new Date(date).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    const formatSize = (bytes) => {
        if (!bytes) return '0 KB';
        return `${(Number(bytes) / 1024).toFixed(2)} KB`;
    };

    return (
        <div className="dm-page">
            <div className="dm-header">
                <h2>Document Management</h2>
                <p>Upload and manage work-related documents.</p>
            </div>

            {message && (
                <div className="dm-alert dm-success">
                    {message}
                </div>
            )}

            {error && (
                <div className="dm-alert dm-error">
                    {error}
                </div>
            )}

            {/* Scheme selection */}
            <div className="dm-card">
                <h3>Select Work</h3>

                <div className="dm-form-group">
                    <label>Scheme</label>
                    <select
                        value={scheme}
                        onChange={(e) => handleSchemeChange(e.target.value)}
                    >
                        {SCHEMES.map(item => (
                            <option key={item.value} value={item.value}>
                                {item.label}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="dm-form-group dm-search-wrapper">
                    <label>Search and Select Work</label>

                    <div className="dm-search-input-box">
                        <input
                            type="text"
                            value={searchText}
                            placeholder="Search by Work Name or Work ID..."
                            onChange={(e) => {
                                setSearchText(e.target.value);
                                setSelectedWork(null);
                                setDocuments([]);
                                setShowSuggestions(true);
                            }}
                            onFocus={() => setShowSuggestions(true)}
                            autoComplete="off"
                        />

                        <button
                            type="button"
                            className="dm-dropdown-toggle"
                            onClick={() => setShowSuggestions(prev => !prev)}
                            aria-label="Toggle work suggestions"
                            aria-expanded={showSuggestions}
                        >
                            <i className="bi bi-chevron-down" aria-hidden="true"></i>
                        </button>
                    </div>

                    {loadingSearch && (
                        <small className="dm-search-status">Searching works...</small>
                    )}

                    {showSuggestions && works.length > 0 && (
                        <div className="dm-suggestions">
                            {works.map((work, index) => (
                                <button
                                    type="button"
                                    key={`${work.workId}-${index}`}
                                    className="dm-suggestion"
                                    onClick={() => handleWorkSelect(work)}
                                >
                                    <strong>
                                        {work.nameOfWork || work.workName || 'Unnamed work'}
                                    </strong>
                                    <small>
                                        Work ID: {work.workId}
                                        {work.district ? ` | District: ${work.district}` : ''}
                                        {work.circle ? ` | Circle: ${work.circle}` : ''}
                                    </small>
                                </button>
                            ))}

                            {workPage < totalWorkPages && (
                                <button
                                    type="button"
                                    className="dm-load-more-btn"
                                    onClick={handleLoadMoreWorks}
                                    disabled={loadingSearch}
                                >
                                    {loadingSearch ? 'Loading...' : 'Load More Works'}
                                </button>
                            )}
                        </div>
                    )}

                    {showSuggestions &&
                        !loadingSearch &&
                        works.length === 0 &&
                        !selectedWork && (
                            <div className="dm-no-results">
                                {searchText.trim()
                                    ? 'No matching works found.'
                                    : 'No works available for this scheme.'}
                            </div>
                        )}
                </div>

                {selectedWork && (
                    <div className="dm-selected-work">
                        <h4>Selected Work</h4>
                        <p>
                            <strong>Work ID:</strong> {selectedWork.workId}
                        </p>
                        <p>
                            <strong>Work Name:</strong>{' '}
                            {selectedWork.nameOfWork || selectedWork.workName}
                        </p>
                        <p>
                            <strong>District:</strong>{' '}
                            {selectedWork.district || '-'}
                        </p>
                        <p>
                            <strong>Circle:</strong>{' '}
                            {selectedWork.circle || '-'}
                        </p>

                        <button
                            type="button"
                            className="dm-secondary-btn"
                            onClick={() => {
                                setSelectedWork(null);
                                setSearchText('');
                                setDocuments([]);
                                setSelectedFiles({});
                            }}
                        >
                            Change Work
                        </button>
                    </div>
                )}
            </div>

            {/* Category-wise file upload */}
            {selectedWork && (
                <div className="dm-card">
                    <h3>Upload Documents</h3>

                    <div className="dm-category-grid">
                        {CATEGORIES.map((category, index) => (
                            <div className="dm-category" key={category}>
                                <label>{category}</label>

                                <input
                                    id={`dm-file-${index}`}
                                    type="file"
                                    multiple
                                    accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.xls,.xlsx"
                                    onChange={(e) =>
                                        handleFileChange(category, e)
                                    }
                                />

                                <small>
                                    {(selectedFiles[category] || []).length} file(s) selected
                                </small>

                                <button
                                    type="button"
                                    className="dm-primary-btn"
                                    disabled={
                                        uploadingCategory !== '' ||
                                        !(selectedFiles[category] || []).length
                                    }
                                    onClick={() => handleUpload(category)}
                                >
                                    {uploadingCategory === category
                                        ? 'Uploading...'
                                        : 'Upload Files'}
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Navigate to the separate document gallery page */}
            <div className="dm-gallery-navigation">
                <button
                    type="button"
                    className="dm-gallery-btn"
                    onClick={() => navigate('/document-gallery')}
                >
                    <i className="bi bi-images" aria-hidden="true"></i>
                    View Uploaded Documents
                    <i className="bi bi-arrow-right" aria-hidden="true"></i>
                </button>
            </div>

            {/* Uploaded documents */}
            {selectedWork && (
                <div className="dm-card">
                    <h3>Uploaded Documents</h3>

                    {loadingDocuments ? (
                        <p>Loading documents...</p>
                    ) : documents.length === 0 ? (
                        <p>No documents uploaded for this work yet.</p>
                    ) : (
                        <div className="dm-table-wrapper">
                            <table className="dm-table">
                                <thead>
                                    <tr>
                                        <th>Sr. No.</th>
                                        <th>File Name</th>
                                        <th>Category</th>
                                        <th>Uploaded By</th>
                                        <th>Designation</th>
                                        <th>File Size</th>
                                        <th>Upload Date</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {documents.map((doc, index) => (
                                        <tr key={doc.DocumentID}>
                                            <td>{index + 1}</td>
                                            <td>{doc.FileName}</td>
                                            <td>{doc.Category}</td>
                                            <td>{doc.UploadedByName || '-'}</td>
                                            <td>{doc.UploadedByRole || '-'}</td>
                                            <td>{formatSize(doc.FileSize)}</td>
                                            <td>{formatDate(doc.UploadedAt)}</td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className="dm-download-btn"
                                                    onClick={() => handleDownload(doc)}
                                                >
                                                    Download
                                                </button>

                                                <button
                                                    type="button"
                                                    className="dm-delete-btn"
                                                    onClick={() => handleDelete(doc.DocumentID)}
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
