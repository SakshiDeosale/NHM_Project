import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API_URL, { apiFetch } from "../../utils/api";

const schemeNames = {
    nhm: 'NHM',
    '15th-finance': '15th Finance',
    '15th-fc': '15th Finance',
    'pm-abhim': 'PM-ABHIM',
    pmjvk: 'PMJVK',
    ayush: 'AYUSH',
    adb: 'ADB',
    ndb: 'NDB'
};

const displayValue = (value) => {
    if (value === null || value === undefined || value === '') {
        return '—';
    }

    return String(value);
};

const formatDate = (value) => {
    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return displayValue(value);

    return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
};

const formatAmount = (value) => {
    if (value === null || value === undefined || value === '') {
        return '—';
    }

    return `₹ ${Number(value).toLocaleString('en-IN')}`;
};

function ReportRow({ label, value }) {
    return (
        <tr>
            <td className="mr-label">{label}</td>
            <td className="mr-value">{displayValue(value)}</td>
        </tr>
    );
}

function ReportSection({ number, title, children }) {
    return (
        <section className="mr-section">
            <h2>
                <span>{number}</span>
                {title}
            </h2>
            {children}
        </section>
    );
}

export default function MarathiWorkReport() {
    const { scheme, workId } = useParams();
    const navigate = useNavigate();

    const [work, setWork] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const controller = new AbortController();

        const loadWorkReport = async () => {
            try {
                setLoading(true);
                setError('');

                const response = await apiFetch(
                    `${API_URL}/reports/single-page/${encodeURIComponent(workId)}?scheme=${encodeURIComponent(scheme)}`,
                    { signal: controller.signal }
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.message || 'Unable to load work report.'
                    );
                }

                if (!controller.signal.aborted) {
                    setWork(result.work);
                }
            } catch (err) {
                if (err.name !== 'AbortError') {
                    setError(err.message || 'Unable to load report.');
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        loadWorkReport();

        return () => controller.abort();
    }, [scheme, workId]);

    if (loading) {
        return <div className="panel p-4 text-center">Loading work report...</div>;
    }

    if (error || !work) {
        return (
            <section className="panel p-4">
                <div className="alert alert-danger">
                    {error || 'Work details not found.'}
                </div>

                <button
                    className="btn btn-light"
                    onClick={() => navigate(`/single-page-report/${scheme}`)}
                >
                    <i className="bi bi-arrow-left me-2" />
                    Back to Search
                </button>
            </section>
        );
    }

    const schemeName = schemeNames[scheme] || scheme;
    const expenditureFields = [
        work.civilExpenditure,
        work.electricalExpenditure,
        work.mgpsExpenditure,
        work.furnitureExpenditure,
        work.otherExpenditure
    ];

    const hasExpenditure = expenditureFields.some(
        value => value !== null && value !== undefined && value !== ''
    );

    const totalExpenditure = hasExpenditure
        ? expenditureFields.reduce(
            (total, value) => total + (Number(value) || 0), 0
        )
        : null;

    return (
        <div className="marathi-report-page">

            <div className="mr-toolbar no-print">
                <button
                    className="btn btn-light"
                    onClick={() => navigate(`/single-page-report/${scheme}`)}
                >
                    <i className="bi bi-arrow-left me-2" />
                    Back to Search
                </button>

                <button
                    className="btn btn-primary"
                    onClick={() => window.print()}
                >
                    <i className="bi bi-printer me-2" />
                    Print / Save as PDF
                </button>
            </div>

            <div className="mr-document">

                {/* PAGE 1 */}

                <div className="mr-page">

                    <header className="mr-header">
                        {/* NHM Logo - Left */}
                        <div className="mr-logo">
                            <img
                                src="/assets/images/NHM.jpg"
                                alt="NHM Logo"
                            />
                        </div>

                        {/* Report Heading - Center */}
                        <div className="mr-header-title">
                            <strong>महाराष्ट्र शासन</strong>
                            <h1>सार्वजनिक आरोग्य विभाग</h1>
                            <p>
                                योजना: {schemeNames[scheme] || scheme}
                                {' | '}
                                मंडळ: {work.circle || '—'}
                            </p>
                        </div>

                        {/* Sarvajanik Arogya Vibhag Logo - Right */}
                        <div className="mr-logo">
                            <img
                                src="/assets/images/Sarvjanik_Arogya_Vibhag.png"
                                alt="Sarvajanik Arogya Vibhag Logo"
                            />
                        </div>
                    </header>

                    <div className="mr-main-title">
                        कामाचा प्रगती अहवाल
                    </div>

                    <table className="mr-table">
                        <tbody>
                            <ReportRow label="कामाचे नाव" value={work.nameOfWork} />
                            <ReportRow label="जिल्हा / तालुका" value={work.district} />
                            <ReportRow label="योजना" value={schemeName} />
                            <ReportRow label="अहवाल दिनांक" value={formatDate(new Date())} />
                        </tbody>
                    </table>

                    <ReportSection number="१" title="प्रशासकीय मान्यता">
                        <table className="mr-table">
                            <tbody>
                                <ReportRow label="आदेश क्रमांक" value={null} />
                                <ReportRow label="दिनांक" value={formatDate(work.aaDate)} />
                                <ReportRow label="मंजूर रक्कम" value={formatAmount(work.aaAmount)} />
                            </tbody>
                        </table>
                    </ReportSection>

                    <ReportSection number="२" title="तांत्रिक मान्यता">
                        <table className="mr-table">
                            <tbody>
                                <ReportRow label="आदेश क्रमांक" value={null} />
                                <ReportRow label="दिनांक" value={formatDate(work.civilTsDate)} />
                                <ReportRow label="मंजूर रक्कम" value={formatAmount(work.civilTsAmount)} />
                            </tbody>
                        </table>
                    </ReportSection>

                    <ReportSection number="३" title="निविदा माहिती">
                        <table className="mr-table">
                            <tbody>
                                <ReportRow label="ई-निविदा क्रमांक" value={null} />
                                <ReportRow
                                    label="निविदा दर"
                                    value={
                                        work.civilTenderPercent == null
                                            ? null
                                            : `${work.civilTenderPercent}% ${work.civilTenderType || ''}`
                                    }
                                />
                                <ReportRow label="स्वीकृत रक्कम" value={formatAmount(work.civilWoAmount)} />
                                <ReportRow label="ठेकेदाराचे नाव" value={work.contractorName} />
                            </tbody>
                        </table>
                    </ReportSection>

                    <ReportSection number="४" title="कार्यारंभ आदेश">
                        <table className="mr-table">
                            <tbody>
                                <ReportRow label="आदेश क्रमांक व दिनांक" value={formatDate(work.civilWoDate)} />
                                <ReportRow label="कामाचा कालावधी" value={null} />
                                <ReportRow label="काम पूर्ण करण्याचा दिनांक" value={null} />
                            </tbody>
                        </table>
                    </ReportSection>

                    <div className="mr-page-number">पान 1</div>
                </div>

                {/* PAGE 2 */}

                <div className="mr-page mr-page-two">

                    <ReportSection number="५" title="कामाची सद्यस्थिती">
                        <table className="mr-table">
                            <tbody>
                                <ReportRow label="भौतिक प्रगती" value={null} />
                                <ReportRow label="सध्याचे काम" value={work.actualStatus} />
                                <ReportRow label="अडचणी" value={work.remarks} />
                            </tbody>
                        </table>
                    </ReportSection>

                    <ReportSection number="६" title="मुदतवाढ माहिती">
                        <table className="mr-table">
                            <thead>
                                <tr>
                                    <th>क्र.</th>
                                    <th>मुदतवाढीचे कारण</th>
                                    <th>मंजूर कालावधी</th>
                                    <th>सुधारित दिनांक</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>१</td>
                                    <td>—</td>
                                    <td>—</td>
                                    <td>—</td>
                                </tr>
                            </tbody>
                        </table>
                    </ReportSection>

                    <ReportSection number="७" title="खर्चाची माहिती">
                        <table className="mr-table mr-expense-table">
                            <thead>
                                <tr>
                                    <th>स्वीकृत रक्कम</th>
                                    <th>आजपर्यंत खर्च</th>
                                    <th>आर्थिक प्रगती</th>
                                    <th>शिल्लक रक्कम</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>{formatAmount(work.civilWoAmount)}</td>
                                    <td>{formatAmount(totalExpenditure)}</td>
                                    <td>—</td>
                                    <td>—</td>
                                </tr>
                            </tbody>
                        </table>

                        <p className="mr-expense-note">
                            खर्चामध्ये Civil, Electrical, MGPS, Furniture आणि Other Expenditure यांचा उपलब्ध डेटा समाविष्ट आहे.
                        </p>
                    </ReportSection>

                    <ReportSection number="८" title="कामाचे छायांकन">
                        <div className="mr-photo-grid">
                            {[
                                'सुरुवातीची स्थिती',
                                'स्लॅब काम',
                                'गिलावा पूर्ण',
                                'सद्यस्थिती'
                            ].map((caption, index) => (
                                <div className="mr-photo-item" key={index}>
                                    <div className="mr-photo-placeholder">
                                        छायाचित्र
                                    </div>
                                    <p>{caption} — दि. —</p>
                                </div>
                            ))}
                        </div>
                    </ReportSection>

                    <div className="mr-signatures">
                        <div>
                            <span />
                            उप अभियंता
                        </div>

                        <div>
                            <span />
                            कार्यकारी अभियंता
                        </div>
                    </div>

                    <div className="mr-page-number">पान 2</div>
                </div>
            </div>
        </div>
    );
}