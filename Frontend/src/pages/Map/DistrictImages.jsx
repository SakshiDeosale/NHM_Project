
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import API_URL, { apiFetch } from "../../utils/api";

const schemeOrder = [
    "NHM",
    "15th Finance",
    "PM-ABHIM",
    "PMJVK",
    "AYUSH",
    "ADB",
    "NDB"
];

export default function DistrictImages() {
    const { districtName } = useParams();
    const navigate = useNavigate();

    const [images, setImages] = useState([]);
    const [imageUrls, setImageUrls] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [selectedImage, setSelectedImage] = useState(null);

    useEffect(() => {
        let active = true;
        const urls = {};

        const loadImages = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await apiFetch(
                    `${API_URL}/documents/district/${encodeURIComponent(districtName)}/images`
                );

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(result.message || "Unable to load images.");
                }

                const imageRecords = result.images || [];

                if (!active) return;

                setImages(imageRecords);

                // Load all actual image files from SQL Server.
                await Promise.all(
                    imageRecords.map(async (image) => {
                        try {
                            const fileResponse = await apiFetch(
                                `${API_URL}/documents/${image.DocumentID}/download`
                            );

                            if (!fileResponse.ok) {
                                throw new Error("Image could not be loaded.");
                            }

                            const blob = await fileResponse.blob();
                            urls[image.DocumentID] = URL.createObjectURL(blob);
                        } catch (err) {
                            console.error(
                                `Image ${image.DocumentID} error:`,
                                err
                            );
                        }
                    })
                );

                if (active) {
                    setImageUrls({ ...urls });
                } else {
                    Object.values(urls).forEach(URL.revokeObjectURL);
                }

            } catch (err) {
                console.error("District gallery error:", err);
                if (active) setError(err.message);
            } finally {
                if (active) setLoading(false);
            }
        };

        loadImages();

        return () => {
            active = false;
            Object.values(urls).forEach(URL.revokeObjectURL);
        };
    }, [districtName]);

    const groupedImages = schemeOrder.map((scheme) => ({
        scheme,
        images: images.filter((image) => image.SchemeLabel === scheme)
    }));

    return (
        <div className="district-images-page">
            <div className="page-heading">
                <div>
                    <h1 className="h3 mb-1">
                        <i className="bi bi-images me-2" />
                        {districtName} - Project Images
                    </h1>
                    <p className="text-muted mb-0">
                        Scheme-wise uploaded project images.
                    </p>
                </div>

                <button
                    className="btn btn-outline-secondary"
                    onClick={() => navigate("/maharashtra-map")}
                >
                    <i className="bi bi-arrow-left me-2" />
                    Back to Map
                </button>
            </div>

            {loading ? (
                <div className="gallery-message">
                    Loading all district images...
                </div>
            ) : error ? (
                <div className="alert alert-danger">{error}</div>
            ) : images.length === 0 ? (
                <div className="gallery-message">
                    <i className="bi bi-image fs-1 d-block mb-2" />
                    No images uploaded for {districtName}.
                </div>
            ) : (
                <>
                    <div className="gallery-total">
                        Total Images: <strong>{images.length}</strong>
                    </div>

                    {groupedImages.map(({ scheme, images: schemeImages }) => (
                        schemeImages.length > 0 && (
                            <section className="scheme-gallery" key={scheme}>
                                <div className="scheme-gallery-heading">
                                    <h2>{scheme}</h2>
                                    <span>{schemeImages.length} images</span>
                                </div>

                                <div className="image-gallery-grid">
                                    {schemeImages.map((image) => (
                                        <div
                                            className="gallery-image-card"
                                            key={image.DocumentID}
                                        >
                                            {imageUrls[image.DocumentID] ? (
                                                <img
                                                    src={imageUrls[image.DocumentID]}
                                                    alt={image.FileName}
                                                    onClick={() =>
                                                        setSelectedImage(image)
                                                    }
                                                />
                                            ) : (
                                                <div className="image-unavailable">
                                                    Image unavailable
                                                </div>
                                            )}

                                            <div className="gallery-image-info">
                                                <strong>{image.WorkName}</strong>
                                                <span>Work ID: {image.WorkID}</span>
                                                <span>{image.Category}</span>
                                                <small>{image.FileName}</small>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )
                    ))}
                </>
            )}

            {selectedImage && imageUrls[selectedImage.DocumentID] && (
                <div
                    className="image-lightbox"
                    onClick={() => setSelectedImage(null)}
                >
                    <button
                        className="lightbox-close"
                        onClick={() => setSelectedImage(null)}
                    >
                        &times;
                    </button>

                    <img
                        src={imageUrls[selectedImage.DocumentID]}
                        alt={selectedImage.FileName}
                        onClick={(event) => event.stopPropagation()}
                    />
                </div>
            )}
        </div>
    );
}
