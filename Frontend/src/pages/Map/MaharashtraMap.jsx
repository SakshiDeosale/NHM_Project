import React, { useEffect, useRef, useState } from "react";
import {
    MapContainer,
    GeoJSON,
    CircleMarker,
    Tooltip,
    Popup,
    useMap,
} from "react-leaflet";
import { useNavigate } from "react-router-dom";
import API_URL, { apiFetch } from "../../utils/api";


const normalizeName = (name) =>
    String(name || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

const getFeatureDistrictName = (feature) => {
    const properties = feature?.properties || {};

    const possibleKeys = [
        "district",
        "district_name",
        "District",
        "DISTRICT",
        "dtname",
        "NAME_2",
        "name",
        "NAME",
    ];

    for (const key of possibleKeys) {
        if (properties[key]) return properties[key];
    }

    return "";
};

// Engineering Circle district mapping
const circleDistricts = {
    Konkan: [
        "Mumbai City",
        "Mumbai Suburban",
        "Mumbai",
        "Thane",
        "Palghar",
        "Raigad",
        "Ratnagiri",
        "Sindhudurg"
    ],

    Pune: [
        "Pune",
        "Sangli",
        "Satara",
        "Solapur",
        "Kolhapur"
    ],

    Nashik: [
        "Nashik",
        "Dhule",
        "Nandurbar",
        "Jalgaon",
        "Ahmednagar",
        "Ahilyanagar"
    ],

    Latur: [
        "Latur",
        "Beed",
        "Osmanabad",
        "Dharashiv",
        "Nanded"
    ],

    Aurangabad: [
        "Aurangabad",
        "Chhatrapati Sambhajinagar",
        "Jalna",
        "Parbhani",
        "Hingoli"
    ],

    Akola: [
        "Akola",
        "Amravati",
        "Washim",
        "Yavatmal",
        "Buldhana"
    ],

    Nagpur: [
        "Nagpur",
        "Wardha",
        "Bhandara",
        "Gondia",
        "Chandrapur",
        "Gadchiroli"
    ]
};

const circleColors = {
    Konkan: "#aaa29c",
    Pune: "#91bd7c",
    Nashik: "#e7dc65",
    Latur: "#a09be8",
    Aurangabad: "#ec8fe4",
    Akola: "#e9a0a3",
    Nagpur: "#e4b47f"
};

const getDistrictCircle = (districtName) => {
    const normalized = normalizeName(districtName);

    for (const [circle, names] of Object.entries(circleDistricts)) {
        if (names.some(name => normalizeName(name) === normalized)) {
            return circle;
        }
    }

    return null;
};

function FitMaharashtraBounds({ geoJsonRef }) {
    const map = useMap();

    useEffect(() => {
        const layer = geoJsonRef.current;

        if (layer) {
            const bounds = layer.getBounds();

            if (bounds.isValid()) {
                map.fitBounds(bounds, { padding: [25, 25] });
            }
        }
    }, [map, geoJsonRef]);

    return null;
}

export default function MaharashtraMap() {
    const navigate = useNavigate();
    const geoJsonRef = useRef(null);

    const [districts, setDistricts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [geoJSON, setGeoJSON] = useState(null);
    const [geoJSONError, setGeoJSONError] = useState("");

    useEffect(() => {
        let active = true;

        const fetchDistricts = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await apiFetch(`${API_URL}/map/districts`, {
                    method: "GET",
                    cache: "no-store",
                });

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || "Unable to load Maharashtra map."
                    );
                }

                if (active) {
                    setDistricts(result.data || []);
                }
            } catch (err) {
                console.error("Map API error:", err);

                if (active) {
                    setError(err.message || "Failed to load map data.");
                }
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchDistricts();

        return () => {
            active = false;
        };
    }, []);

    // Load Maharashtra district GeoJSON file
    useEffect(() => {
        const fetchMaharashtraMap = async () => {
            try {
                const response = await fetch(
                    `${import.meta.env.BASE_URL}assets/map/maharashtra-districts.json`
                );

                if (!response.ok) {
                    throw new Error("Unable to load Maharashtra map file.");
                }

                const result = await response.json();

                setGeoJSON(result);
            } catch (err) {
                console.error("GeoJSON loading error:", err);
                setGeoJSONError(err.message);
            }
        };

        fetchMaharashtraMap();
    }, []);

    const formatNumber = (value) =>
        Number(value || 0).toLocaleString("en-IN");

    const getMarkerRadius = (total) => {
        if (total >= 100) return 12;
        if (total >= 50) return 10;
        if (total >= 20) return 8;
        return 6;
    };

    const handleShowMore = (district) => {
        navigate(
            `/maharashtra-map/${encodeURIComponent(district.districtName)}`,
            { state: { district } }
        );
    };

    const districtStyle = (feature) => {
        const districtName = getFeatureDistrictName(feature);
        const circle = getDistrictCircle(districtName);

        return {
            color: "#ffffff",
            weight: 1.5,
            opacity: 1,
            fillColor: circleColors[circle] || "#d1d5db",
            fillOpacity: 0.95
        };
    };

    const handleEachDistrict = (feature, layer) => {
        const districtName = getFeatureDistrictName(feature);

        // Keep district name permanently visible
        if (districtName) {
            const circle = getDistrictCircle(districtName);

            layer.bindTooltip(
                districtName,
                {
                    permanent: true,
                    direction: "center",
                    className: "district-name-label",
                    opacity: 1,
                    interactive: false
                }
            );
        }

        // Highlight district on hover
        layer.on({
            mouseover: (event) => {
                event.target.setStyle({
                    weight: 2.5,
                    color: "#ffffff",
                    fillColor: "#6b91ad",
                    fillOpacity: 1
                });
            },

            mouseout: (event) => {
                if (geoJsonRef.current) {
                    geoJsonRef.current.resetStyle(event.target);
                }
            },
        });
    };

    const totalWorks = districts.reduce(
        (sum, item) => sum + Number(item.totalWorks || 0),
        0
    );

    const totalCompleted = districts.reduce(
        (sum, item) => sum + Number(item.completed || 0),
        0
    );

    const totalInProgress = districts.reduce(
        (sum, item) => sum + Number(item.inProgress || 0),
        0
    );

    return (
        <div className="maharashtra-map-page">
            <div className="page-heading">
                <div className="page-heading-copy">
                    <span className="page-icon">
                        <i className="bi bi-map" aria-hidden="true" />
                    </span>

                    <div>
                        <h1 className="h3 mb-1">
                            Maharashtra Infrastructure Development Wing
                        </h1>
                        <p className="text-muted mb-0">
                            District-wise infrastructure projects and work status.
                        </p>
                    </div>
                </div>
            </div>

            <div className="map-summary-cards">
                <div className="map-summary-card">
                    <span>Districts with Works</span>
                    <strong>{districts.length}</strong>
                </div>

                <div className="map-summary-card">
                    <span>Total Works</span>
                    <strong>{formatNumber(totalWorks)}</strong>
                </div>

                <div className="map-summary-card">
                    <span>Completed Works</span>
                    <strong>{formatNumber(totalCompleted)}</strong>
                </div>

                <div className="map-summary-card">
                    <span>In Progress</span>
                    <strong>{formatNumber(totalInProgress)}</strong>
                </div>
            </div>

            <div className="panel mt-3">
                <div className="panel-header">
                    <div>
                        <h2 className="h5 mb-1 section-title">
                            <i className="bi bi-geo-alt me-2" />
                            Maharashtra District Map
                        </h2>
                        <p className="text-muted mb-0">
                            Hover over a district or project marker. Click a marker to
                            view project details.
                        </p>
                    </div>
                </div>

                {loading || !geoJSON ? (
                    <div className="map-message">
                        Loading Maharashtra map...
                    </div>
                ) : error ? (
                    <div className="map-message text-danger">{error}</div>
                ) : geoJSONError ? (
                    <div className="map-message text-danger">{geoJSONError}</div>
                ) : (
                    <div className="maharashtra-map-container">
                                    <MapContainer
                                        center={[19.5, 76.5]}
                                        zoom={6}
                                        minZoom={5}
                                        maxZoom={10}
                                        scrollWheelZoom={false}
                                        doubleClickZoom={false}
                                        touchZoom={false}
                                        boxZoom={false}
                                        keyboard={false}
                                        zoomControl={true}
                                        className="maharashtra-leaflet-map"
                                    >
                                    {geoJSON && (
                                        <GeoJSON
                                            ref={geoJsonRef}
                                            data={geoJSON}
                                            style={districtStyle}
                                            onEachFeature={handleEachDistrict}
                                        />
                                    )}

                            <FitMaharashtraBounds geoJsonRef={geoJsonRef} />

                            {districts.map((district) => (
                                <CircleMarker
                                    key={district.districtId}
                                    center={[
                                        Number(district.latitude),
                                        Number(district.longitude),
                                    ]}
                                    radius={getMarkerRadius(district.totalWorks)}
                                    pathOptions={{
                                        color: "#ffffff",
                                        weight: 3,
                                        fillColor: "#ef4444",
                                        fillOpacity: 1,
                                    }}
                                >
                                    <Tooltip direction="top" offset={[0, -8]}>
                                        <strong>{district.districtName}</strong>
                                        <br />
                                        Total Works: {formatNumber(district.totalWorks)}
                                    </Tooltip>

                                    <Popup minWidth={230}>
                                        <div className="district-map-popup">
                                            <h5>{district.districtName}</h5>

                                            <div className="popup-total">
                                                <span>Total Works</span>
                                                <strong>
                                                    {formatNumber(district.totalWorks)}
                                                </strong>
                                            </div>

                                            <div className="popup-status-row">
                                                <span>Completed</span>
                                                <strong>{formatNumber(district.completed)}</strong>
                                            </div>

                                            <div className="popup-status-row">
                                                <span>In Progress</span>
                                                <strong>{formatNumber(district.inProgress)}</strong>
                                            </div>

                                            <div className="popup-status-row">
                                                <span>Not Started</span>
                                                <strong>{formatNumber(district.notStarted)}</strong>
                                            </div>

                                            <div className="popup-status-row">
                                                <span>Cancelled</span>
                                                <strong>{formatNumber(district.cancelled)}</strong>
                                            </div>

                                            <button
                                                type="button"
                                                className="btn btn-primary btn-sm w-100 mt-3"
                                                onClick={() => handleShowMore(district)}
                                            >
                                                Show More Works
                                                <i className="bi bi-arrow-right ms-2" />
                                            </button>
                                            <button
                                                type="button"
                                                className="btn btn-outline-primary btn-sm w-100 mt-2"
                                                onClick={() =>
                                                    navigate(
                                                        `/maharashtra-map/${encodeURIComponent(
                                                            district.districtName
                                                        )}/images`
                                                    )
                                                }
                                            >
                                                <i className="bi bi-images me-2" />
                                                Show Images
                                            </button>
                                        </div>
                                    </Popup>
                                </CircleMarker>
                            ))}
                        </MapContainer>
                    </div>
                )}

                <div className="map-circle-legend">
                    <h6>Engineering Circle</h6>

                    <div className="map-circle-legend-items">
                        {Object.entries(circleColors).map(([circle, color]) => (
                            <div className="map-circle-legend-item" key={circle}>
                                <span
                                    className="map-circle-color"
                                    style={{ backgroundColor: color }}
                                />
                                <span>{circle} Circle</span>
                            </div>
                        ))}
                    </div>

                    <div className="map-circle-legend-item">
                        <span className="map-legend-dot" />
                        <span>District with project works</span>
                    </div>
                </div>
            </div>
        </div>
    );
}