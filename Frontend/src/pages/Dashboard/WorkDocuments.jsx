
import React, { useEffect, useState } from "react";
import {
    useParams,
    useNavigate,
    useLocation
} from "react-router-dom";

import API_URL, { apiFetch } from "../../utils/api";

export default function WorkDocuments() {
    const { scheme, workId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();

    const [documents, setDocuments] = useState([]);
    const [workName, setWorkName] = useState(
        location.state?.workName || ""
    );
    const [schemeName] = useState(
        location.state?.schemeName || scheme
    );

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [imageUrls, setImageUrls] = useState({});
    const [previewUrl, setPreviewUrl] = useState("");
    const [previewFile, setPreviewFile] = useState(null);

    // Fetch documents for selected work
    useEffect(() => {
        let cancelled = false;
        const createdUrls = [];

        const fetchDocuments = async () => {
            try {
                setLoading(true);
                setError("");

                const params = new URLSearchParams({
                    scheme,
                    workId
                });

                const response = await apiFetch(
                    `${API_URL}/documents?${params.toString()}`,
                    {
                        method: "GET",
                        cache: "no-store"
                    }
                );

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || "Unable to fetch work documents."
                    );
                }

                const files = result.documents || [];

                if (cancelled) return;

                setDocuments(files);

                if (files.length > 0) {
                    setWorkName(
                        files[0].WorkName || location.state?.workName || ""
                    );
                }

                // Load image previews
                const images = files.filter((file) =>
                    file.FileType?.startsWith("image/")
                );

                const imageResults = await Promise.all(
                    images.map(async (file) => {
                        try {
                            const imageResponse = await apiFetch(
                                `${API_URL}/documents/${file.DocumentID}/download`,
                                { method: "GET" }
                            );

                            if (!imageResponse.ok) return null;

                            const blob = await imageResponse.blob();
                            const url = URL.createObjectURL(blob);

                            createdUrls.push(url);

                            return {
                                id: file.DocumentID,
                                url
                            };
                        } catch (err) {
                            console.error(
                                "Image preview error:",
                                file.FileName,
                                err
                            );
                            return null;
                        }
                    })
                );

                if (cancelled) {
                    createdUrls.forEach((url) =>
                        URL.revokeObjectURL(url)
                    );
                    return;
                }

                const urlMap = {};

                imageResults.forEach((item) => {
                    if (item) {
                        urlMap[item.id] = item.url;
                    }
                });

                setImageUrls(urlMap);

            } catch (err) {
                console.error("Work documents error:", err);
                if (!cancelled) {
                    setError(
                        err.message || "Unable to load work documents."
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchDocuments();

        return () => {
            cancelled = true;
            createdUrls.forEach((url) =>
                URL.revokeObjectURL(url)
            );
        };
    }, [scheme, workId]);

    // Revoke image URLs when the page is unmounted
    useEffect(() => {
        return () => {
            Object.values(imageUrls).forEach((url) =>
                URL.revokeObjectURL(url)
            );
        };
    }, [imageUrls]);

    // Open image or PDF preview
    const handlePreview = async (file, existingImageUrl = "") => {
        try {
            setError("");

            if (file.FileType?.startsWith("image/") && existingImageUrl) {
                setPreviewUrl(existingImageUrl);
                setPreviewFile(file);
                return;
            }

            const response = await apiFetch(
                `${API_URL}/documents/${file.DocumentID}/download`,
                { method: "GET" }
            );

            if (!response.ok) {
                throw new Error("Unable to open this file.");
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);

            setPreviewUrl((previousUrl) => {
                if (previousUrl) {
                    URL.revokeObjectURL(previousUrl);
                }
                return url;
            });

            setPreviewFile(file);

        } catch (err) {
            console.error("File preview error:", err);
            setError(err.message || "Unable to preview file.");
        }
    };

    // Download Word and Excel documents
    const handleDownload = async (file) => {
        try {
            setError("");

            const response = await apiFetch(
                `${API_URL}/documents/${file.DocumentID}/download`,
                { method: "GET" }
            );

            if (!response.ok) {
                throw new Error("Unable to download this file.");
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);

            const link = document.createElement("a");
            link.href = url;
            link.download = file.FileName;

            document.body.appendChild(link);
            link.click();
            link.remove();

            URL.revokeObjectURL(url);

        } catch (err) {
            console.error("File download error:", err);
            setError(err.message || "Unable to download file.");
        }
    };

    // Close preview
    const closePreview = () => {
        if (
            previewUrl &&
            !Object.values(imageUrls).includes(previewUrl)
        ) {
            URL.revokeObjectURL(previewUrl);
        }

        setPreviewUrl("");
        setPreviewFile(null);
    };

    // Identify file type
    const getFileType = (file) => {
        const type = file.FileType || "";

        if (type.startsWith("image/")) return "image";
        if (type === "application/pdf") return "pdf";
        if (type.includes("word")) return "word";
        if (
            type.includes("excel") ||
            type.includes("spreadsheet")
        ) return "excel";

        return "other";
    };

    const getFileIcon = (file) => {
        const type = getFileType(file);

        if (type === "image") return "bi-image";
        if (type === "pdf") return "bi-file-pdf";
        if (type === "word") return "bi-file-word";
        if (type === "excel") return "bi-file-excel";

        return "bi-file-earmark";
    };

    const formatFileSize = (bytes) => {
        if (!bytes) return "Unknown size";

        if (bytes < 1024 * 1024) {
            return `${(bytes / 1024).toFixed(1)} KB`;
        }

        return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    };

    const images = documents.filter(
        (file) => getFileType(file) === "image"
    );

    const pdfFiles = documents.filter(
        (file) => getFileType(file) === "pdf"
    );

    const otherFiles = documents.filter(
        (file) =>
            getFileType(file) !== "image" &&
            getFileType(file) !== "pdf"
    );

    return (
        <div className="work-documents-page">

            {/* Header */}
            <div className="work-documents-header">

                <div>
                    <button
                        type="button"
                        className="btn btn-outline-secondary mb-3"
                        onClick={() => navigate(-1)}
                    >
                        <i className="bi bi-arrow-left me-2"></i>
                        Back to Projects
                    </button>

                    <h2>Work Documents</h2>

                    <p className="text-muted mb-1">
                        {workName || "Selected Work"}
                    </p>

                    <div className="work-document-meta">
                        <span>
                            <strong>Scheme:</strong> {schemeName}
                        </span>
                        <span>
                            <strong>Work ID:</strong> {workId}
                        </span>
                    </div>
                </div>

                <div className="work-documents-total">
                    <span>Total Files</span>
                    <h3>{documents.length}</h3>
                </div>

            </div>

            {error && (
                <div className="alert alert-danger">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="text-center py-5">
                    <div className="spinner-border" role="status"></div>
                    <p className="mt-2">Loading work documents...</p>
                </div>

            ) : documents.length === 0 ? (
                <div className="work-documents-empty">
                    <i className="bi bi-folder-x"></i>
                    <h5>No Documents Found</h5>
                    <p>
                        No images or documents have been uploaded
                        for this work yet.
                    </p>
                </div>

            ) : (
                <>
                    {/* Images Gallery */}
                    {images.length > 0 && (
                        <section className="work-document-section">
                            <div className="work-document-section-heading">
                                <div>
                                    <h4>
                                        <i className="bi bi-images me-2"></i>
                                        Images
                                    </h4>
                                    <p>{images.length} image files</p>
                                </div>
                            </div>

                            <div className="work-image-grid">
                                {images.map((file) => (
                                    <div
                                        className="work-image-card"
                                        key={file.DocumentID}
                                    >
                                        <button
                                            type="button"
                                            className="work-image-preview"
                                            onClick={() =>
                                                handlePreview(
                                                    file,
                                                    imageUrls[file.DocumentID]
                                                )
                                            }
                                            disabled={!imageUrls[file.DocumentID]}
                                        >
                                            {imageUrls[file.DocumentID] ? (
                                                <img
                                                    src={imageUrls[file.DocumentID]}
                                                    alt={file.FileName}
                                                />
                                            ) : (
                                                <div className="image-loading">
                                                    <i className="bi bi-image"></i>
                                                </div>
                                            )}
                                        </button>

                                        <div className="work-file-details">
                                            <strong>{file.FileName}</strong>
                                            <small>
                                                {file.Category} · {formatFileSize(file.FileSize)}
                                            </small>

                                            <button
                                                type="button"
                                                className="btn btn-sm btn-outline-primary mt-2"
                                                onClick={() =>
                                                    handlePreview(
                                                        file,
                                                        imageUrls[file.DocumentID]
                                                    )
                                                }
                                                disabled={!imageUrls[file.DocumentID]}
                                            >
                                                <i className="bi bi-eye me-1"></i>
                                                View Image
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {/* PDF Documents */}
                    {pdfFiles.length > 0 && (
                        <section className="work-document-section">
                            <div className="work-document-section-heading">
                                <div>
                                    <h4>
                                        <i className="bi bi-file-pdf me-2"></i>
                                        PDF Documents
                                    </h4>
                                    <p>{pdfFiles.length} PDF files</p>
                                </div>
                            </div>

                            <div className="work-file-grid">
                                {pdfFiles.map((file) => (
                                    <div
                                        className="work-file-card"
                                        key={file.DocumentID}
                                    >
                                        <i className="bi bi-file-pdf file-pdf-icon"></i>

                                        <div className="work-file-details">
                                            <strong>{file.FileName}</strong>
                                            <small>
                                                {file.Category} · {formatFileSize(file.FileSize)}
                                            </small>
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-outline-primary mt-2"
                                                onClick={() => handlePreview(file)}
                                            >
                                                <i className="bi bi-eye me-1"></i>
                                                Preview PDF
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {/* Word, Excel and Other Documents */}
                    {otherFiles.length > 0 && (
                        <section className="work-document-section">
                            <div className="work-document-section-heading">
                                <div>
                                    <h4>
                                        <i className="bi bi-folder2-open me-2"></i>
                                        Other Documents
                                    </h4>
                                    <p>{otherFiles.length} files</p>
                                </div>
                            </div>

                            <div className="work-file-grid">
                                {otherFiles.map((file) => (
                                    <div
                                        className="work-file-card"
                                        key={file.DocumentID}
                                    >
                                        <i className={`bi ${getFileIcon(file)} file-other-icon`}></i>

                                        <div className="work-file-details">
                                            <strong>{file.FileName}</strong>
                                            <small>
                                                {file.Category} · {formatFileSize(file.FileSize)}
                                            </small>

                                            <button
                                                type="button"
                                                className="btn btn-sm btn-outline-primary mt-2"
                                                onClick={() => handleDownload(file)}
                                            >
                                                <i className="bi bi-download me-1"></i>
                                                Download
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}
                </>
            )}

            {/* Full Page Preview Panel */}
            {previewUrl && previewFile && (
                <div className="work-document-preview-panel">

                    <div className="work-document-preview-header">
                        <div>
                            <h5>{previewFile.FileName}</h5>
                            <small>{previewFile.Category}</small>
                        </div>

                        <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={closePreview}
                        >
                            <i className="bi bi-x-lg me-1"></i>
                            Close Preview
                        </button>
                    </div>

                    <div className="work-document-preview-content">
                        {getFileType(previewFile) === "image" ? (
                            <img
                                src={previewUrl}
                                alt={previewFile.FileName}
                            />
                        ) : (
                            <iframe
                                src={previewUrl}
                                title={previewFile.FileName}
                            />
                        )}
                    </div>

                </div>
            )}

        </div>
    );
}
