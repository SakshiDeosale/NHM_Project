
import React from 'react';
import { NavLink } from 'react-router-dom';

export default function SinglePageReport() {

    const schemes = [
        { name: 'NHM', value: 'nhm', icon: 'bi-heart-pulse' },
        { name: '15th Finance', value: '15th-finance', icon: 'bi-bank' },
        { name: 'PM-ABHIM', value: 'pm-abhim', icon: 'bi-hospital' },
        { name: 'PMJVK', value: 'pmjvk', icon: 'bi-building' },
        { name: 'AYUSH', value: 'ayush', icon: 'bi-flower1' },
        { name: 'ADB', value: 'adb', icon: 'bi-globe2' },
        { name: 'NDB', value: 'ndb', icon: 'bi-database' }
    ];

    return (
        <>
            <div className="page-heading">
                <div className="page-heading-copy">
                    <span className="page-icon">
                        <i
                            className="bi bi-file-earmark-bar-graph"
                            aria-hidden="true"
                        />
                    </span>

                    <div>
                        <h1 className="h3 mb-1">
                            Single Page Report
                        </h1>

                        <p className="text-muted mb-0">
                            Select a scheme to search and generate its work progress report.
                        </p>
                    </div>
                </div>
            </div>

            <section className="panel">
                <div className="panel-header">
                    <h2 className="h5 mb-1 section-title">
                        <i
                            className="bi bi-folder2-open"
                            aria-hidden="true"
                        />
                        <span>Select Scheme</span>
                    </h2>

                    <p className="text-muted mb-0">
                        Choose one of the available schemes.
                    </p>
                </div>

                <div className="scheme-grid">
                    {schemes.map((scheme) => (
                        <NavLink
                            key={scheme.value}
                            to={`/single-page-report/${scheme.value}`}
                            className="scheme-card"
                        >
                            <span className="scheme-icon">
                                <i
                                    className={`bi ${scheme.icon}`}
                                    aria-hidden="true"
                                />
                            </span>

                            <span className="scheme-name">
                                {scheme.name}
                            </span>

                            <span className="scheme-arrow">
                                <i
                                    className="bi bi-arrow-right"
                                    aria-hidden="true"
                                />
                            </span>
                        </NavLink>
                    ))}
                </div>
            </section>
        </>
    );
}
