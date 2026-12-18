import { useEffect, useMemo, useRef, useState } from "react";
import API_URL, { apiFetch } from "../../utils/api";

import { useNavigate } from "react-router-dom";
import SuccessModal from "./SuccessModal";


const initial = {

    srNo: "",

    workId: "",

    district: "",

    fmrCode: "",

    nameOfWork: "",

    yearOfApproval: "",

    projectCost: "",

    aaDate: "",

    aaAmount: "",

    eeName: "",

    eeContact: "",

    deName: "",

    deContact: "",

    jeName: "",

    jeContact: "",

    mlaName: "",

    mlaConstituency: "",

    mpName: "",

    mpConstituency: "",

    circle: "",

    civilTsDate: "",

    civilTsAmount: "",

    civilWoDate: "",

    civilWoAmount: "",

    architect: "",

    architectWoDate: "",

    architectContact: "",

    feesPercent: "",

    feesPaid: "",

    contractorName: "",

    contractorContact: "",

    civilTenderPercent: "",

    civilTenderType: "Above",

    civilExpenditure: "",

    electricalContractor: "",

    electricalContact: "",

    electricalTsDate: "",

    electricalTsAmount: "",

    electricalWoDate: "",

    electricalWoAmount: "",

    electricalTenderPercent: "",

    electricalTenderType: "Above",

    electricalExpenditure: "",

    electricalStatus: "Not Started",

    mgpsContractor: "",

    mgpsContact: "",

    mgpsTsDate: "",

    mgpsTsAmount: "",

    mgpsWoDate: "",

    mgpsWoAmount: "",

    mgpsTenderPercent: "",

    mgpsTenderType: "Above",

    mgpsExpenditure: "",

    mgpsStatus: "Not Started",

    furnitureContractor: "",

    furnitureContact: "",

    furnitureTsDate: "",

    furnitureTsAmount: "",

    furnitureWoDate: "",

    furnitureWoAmount: "",

    furnitureTenderPercent: "",

    furnitureTenderType: "Above",

    furnitureExpenditure: "",

    furnitureStatus: "Not Started",

    waterSupplyStatus: "Not Started",

    transformerStatus: "Not Started",

    fireFightingStatus: "Not Started",

    stpEtpStatus: "Not Started",

    liftStatus: "Not Started",

    hvacStatus: "Not Started",

    otherExpenditure: "",

    actualStatus: "Not Started",

    remarks: "",

};

const n = (v) => Number(v || 0);

const money = (v) =>

    n(v).toLocaleString("en-IN", {

        minimumFractionDigits: 2,

        maximumFractionDigits: 2,

    });

// Validation function for Work ID

const validateWorkId = (workId) => {

    const value = String(workId ?? "").trim();

    if (!value) {

        return "Work ID is required.";

    }

    if (!/^\d+$/.test(value)) {

        return "Work ID must contain digits only.";

    }

    if (/^0+$/.test(value)) {

        return "Work ID must be greater than zero.";

    }

    return "";

};

export default function NHMForm() {

    // success modal state

    const [showSuccess, setShowSuccess] = useState(false);

    const navigate = useNavigate();

    const [form, setForm] = useState(initial);

    const [message, setMessage] = useState("");
    const [workIds, setWorkIds] = useState([]);
    const [showWorkIdList, setShowWorkIdList] = useState(false);
    const [loadingWorkIds, setLoadingWorkIds] = useState(false);
    const [loadingSelectedWork, setLoadingSelectedWork] = useState(false);
    const printFormRef = useRef(null);
    const workIdDropdownRef = useRef(null);
    const [circles, setCircles] = useState([]);
    const [districtOptions, setDistrictOptions] = useState([]);
    const [engineeringUsers, setEngineeringUsers] = useState([]);
    const [loadingDropdowns, setLoadingDropdowns] = useState(false);

    // MLA data fetched from SQL Server

    const [mlaNames, setMlaNames] = useState([]);

    const [mpNames, setMpNames] = useState([]);

    const selectedScheme = { api: "nhm", title: "National Health Mission" };
    const schemeApiUrl = `${API_URL}/forms`;
    const schemeQuery = `?scheme=${encodeURIComponent(selectedScheme.api)}`;

    const selectedCircle = circles.find(
        (circle) =>
            String(circle.CircleName).trim().toLowerCase() ===
            String(form.circle).trim().toLowerCase()
    );

    const filteredDistricts = districtOptions.filter(
        (district) =>
            String(district.CircleID) === String(selectedCircle?.CircleID)
    );

    const eeUsers = engineeringUsers.filter(
        (user) =>
            String(user.Designation).trim().toLowerCase() === "executive engineer" &&
            String(user.Circle || "").trim().toLowerCase() ===
            String(form.circle).trim().toLowerCase()
    );

    const deUsers = engineeringUsers.filter(
        (user) =>
            String(user.Designation).trim().toLowerCase() === "deputy engineer" &&
            String(user.Circle || "").trim().toLowerCase() ===
            String(form.circle).trim().toLowerCase() &&
            String(user.District || "").trim().toLowerCase() ===
            String(form.district).trim().toLowerCase()
    );

    const jeUsers = engineeringUsers.filter(
        (user) =>
            String(user.Designation).trim().toLowerCase() === "junior engineer" &&
            String(user.Circle || "").trim().toLowerCase() ===
            String(form.circle).trim().toLowerCase() &&
            String(user.District || "").trim().toLowerCase() ===
            String(form.district).trim().toLowerCase()
    );


    useEffect(() => {
        const loadDropdownData = async () => {
            setLoadingDropdowns(true);

            try {
                const [circleRes, districtRes, usersRes] = await Promise.all([
                    apiFetch(`${API_URL}/circles`),
                    apiFetch(`${API_URL}/districts`),
                    apiFetch(`${API_URL}/users`),
                ]);

                if (!circleRes.ok || !districtRes.ok || !usersRes.ok) {
                    throw new Error("Unable to load Circle, District, or Engineer data.");
                }

                const [circleData, districtData, usersData] = await Promise.all([
                    circleRes.json(),
                    districtRes.json(),
                    usersRes.json(),
                ]);

                setCircles(Array.isArray(circleData) ? circleData : []);
                setDistrictOptions(Array.isArray(districtData) ? districtData : []);

                setEngineeringUsers(
                    (Array.isArray(usersData) ? usersData : []).filter((user) => {
                        const designation = String(user.Designation || "").trim().toLowerCase();

                        return [
                            "executive engineer",
                            "deputy engineer",
                            "junior engineer",
                        ].includes(designation) && (
                                user.IsActive === true ||
                                user.IsActive === 1 ||
                                user.IsActive === "1"
                            );
                    })
                );
            } catch (error) {
                console.error("Dropdown data loading error:", error);
                setMessage(error.message || "Unable to load dropdown data.");
            } finally {
                setLoadingDropdowns(false);
            }
        };

        loadDropdownData();
    }, []);


    useEffect(() => {

        apiFetch(`${API_URL}/mlamps`)
            .then((res) => {
                if (!res.ok) throw new Error("Failed to load MLA/MP records");
                return res.json();
            })
            .then((data) => {
                // This project's master table uses Amdar/Khasdar as MemberType.
                // Constituency is not returned by the current /api/mlamps endpoint.
                const activeMembers = Array.isArray(data) ? data : [];
                setMlaNames(activeMembers
                    .filter((member) => ["Amdar", "MLA"].includes(member.MemberType))
                    .map((member) => ({
                        MLA_Name: member.MemberName,
                        MLA_Constituency: member.Constituency || "",
                    })));
                setMpNames(activeMembers
                    .filter((member) => ["Khasdar", "MP"].includes(member.MemberType))
                    .map((member) => ({
                        MP_Name: member.MemberName,
                        MP_Constituency: member.Constituency || "",
                    })));
            })
            .catch((err) => console.error("MLA/MP fetch error:", err));

    }, []);

    const set = (key, value) => {

        setForm((p) => ({ ...p, [key]: value }));

        setMessage("");

    };

    // Auto-generate Sr. No. on component mount

    useEffect(() => {

        const fetchNextSrNo = async () => {

            try {

                const response = await apiFetch(

                    `${schemeApiUrl}/next-sr-no${schemeQuery}`,

                );

                if (!response.ok) {

                    throw new Error("Failed to fetch Sr. No.");

                }

                const data = await response.json();

                set("srNo", String(data.srNo));

            } catch (error) {

                console.error("Sr. No. error:", error);

            }

        };

        fetchNextSrNo();

    }, [schemeApiUrl]);

    // Contractor names fetched from SQL Server

    const [contractors, setContractors] = useState([]);

    useEffect(() => {

        const fetchContractors = async () => {

            try {

                const response = await apiFetch(`${API_URL}/contractors`);

                if (!response.ok) {

                    throw new Error("Failed to fetch contractors");

                }

                const data = await response.json();

                setContractors(data);

            } catch (error) {

                console.error("Contractor fetch error:", error);

            }

        };

        fetchContractors();

    }, []);

    // Calculate project metrics

    const calc = useMemo(() => {

        const totalFees = (n(form.projectCost) * n(form.feesPercent)) / 100;

        const balanceFees = Math.max(0, totalFees - n(form.feesPaid));

        const totalExpenditure =

            n(form.civilExpenditure) +

            n(form.electricalExpenditure) +

            n(form.mgpsExpenditure) +

            n(form.furnitureExpenditure) +

            n(form.otherExpenditure);

        const balanceAmount = Math.max(0, n(form.projectCost) - totalExpenditure);

        const completion = n(form.projectCost)

            ? Math.min(100, (totalExpenditure / n(form.projectCost)) * 100)

            : 0;

        const statuses = [

            form.electricalStatus,

            form.mgpsStatus,

            form.furnitureStatus,

            form.waterSupplyStatus,

            form.transformerStatus,

            form.fireFightingStatus,

            form.stpEtpStatus,

            form.liftStatus,

            form.hvacStatus,

        ];

        return {

            totalFees,

            balanceFees,

            totalExpenditure,

            balanceAmount,

            completion,

            complete: statuses.filter((x) => x === "Completed").length,

            progress: statuses.filter((x) => x === "In Progress").length,

            notStarted: statuses.filter((x) => x === "Not Started").length,

            cancelled: statuses.filter((x) => x === "Cancelled").length,

            total: statuses.length,

        };

    }, [form]);

    // Close the Work ID suggestions when the user clicks anywhere outside.
    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (workIdDropdownRef.current && !workIdDropdownRef.current.contains(event.target)) {
                setShowWorkIdList(false);
            }
        };

        document.addEventListener("mousedown", handleOutsideClick);
        return () => document.removeEventListener("mousedown", handleOutsideClick);
    }, []);

    // Use the same works list API as Document Management so each ID has its work name.
    const fetchWorkIds = async () => {
        try {
            setLoadingWorkIds(true);
            setShowWorkIdList(true);

            const params = new URLSearchParams({
                scheme: selectedScheme.api,
                page: "1",
                pageSize: "100"
            });
            const response = await apiFetch(`${API_URL}/reports/single-page/list?${params}`);
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to load Work IDs.");
            }

            setWorkIds(Array.isArray(result.works) ? result.works : []);
        } catch (error) {
            console.error("Work ID list error:", error);
            setMessage(error.message || "Unable to load Work IDs.");
        } finally {
            setLoadingWorkIds(false);
        }
    };

    // Select an existing Work ID and load its saved information.
    const selectWorkId = async (workId) => {
        try {
            setLoadingSelectedWork(true);
            setShowWorkIdList(false);
            setMessage("");

            const response = await apiFetch(
                `${schemeApiUrl}/${encodeURIComponent(workId)}${schemeQuery}`
            );
            const result = await response.json();

            if (!response.ok || !result.success || !result.work) {
                throw new Error(result.message || "Unable to load selected work.");
            }

            const record = result.work;
            const toDateInput = (value) => {
                if (!value) return "";
                const date = new Date(value);
                if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
                return date.toISOString().slice(0, 10);
            };

            const nextForm = { ...initial, ...record };
            Object.keys(nextForm).forEach((key) => {
                if (key.toLowerCase().endsWith("date") && nextForm[key]) {
                    nextForm[key] = toDateInput(nextForm[key]);
                } else if (nextForm[key] === null || nextForm[key] === undefined) {
                    nextForm[key] = "";
                } else if (typeof initial[key] === "string") {
                    nextForm[key] = String(nextForm[key]);
                }
            });

            setForm(nextForm);
            setMessage(`Work ID ${workId} loaded successfully.`);
        } catch (error) {
            console.error("Selected work loading error:", error);
            setMessage(error.message || "Unable to load selected work.");
        } finally {
            setLoadingSelectedWork(false);
        }
    };

    // Print the current form, or a blank copy of the same form.
    const handlePrint = (blank = false) => {
        const source = printFormRef.current;

        if (!source) {
            setMessage("Form is not ready to print. Please refresh and try again.");
            return;
        }

        // Clone the form and copy the live values from React controls.
        const clonedForm = source.cloneNode(true);

        const sourceInputs = source.querySelectorAll("input");
        const clonedInputs = clonedForm.querySelectorAll("input");

        sourceInputs.forEach((input, index) => {
            const copy = clonedInputs[index];
            if (!copy) return;

            if (input.type === "checkbox" || input.type === "radio") {
                const checked = !blank && input.checked;
                copy.checked = checked;
                if (checked) copy.setAttribute("checked", "");
                else copy.removeAttribute("checked");
            } else {
                const value = blank ? "" : input.value;
                copy.value = value;
                copy.setAttribute("value", value);
            }
        });

        const sourceTextareas = source.querySelectorAll("textarea");
        const clonedTextareas = clonedForm.querySelectorAll("textarea");

        sourceTextareas.forEach((textarea, index) => {
            const copy = clonedTextareas[index];
            if (!copy) return;

            const value = blank ? "" : textarea.value;
            copy.value = value;
            copy.textContent = value;
        });

        const sourceSelects = source.querySelectorAll("select");
        const clonedSelects = clonedForm.querySelectorAll("select");

        sourceSelects.forEach((select, index) => {
            const copy = clonedSelects[index];
            if (!copy) return;

            const selectedValue = blank ? "" : select.value;

            Array.from(copy.options).forEach((option) => {
                const selected = option.value === selectedValue;
                option.selected = selected;

                if (selected) option.setAttribute("selected", "");
                else option.removeAttribute("selected");
            });
        });

        // Remove controls that are not part of the printable form.
        clonedForm
            .querySelectorAll("button, .work-id-list")
            .forEach((element) => element.remove());

        // Remove app-specific inline styles. The print window uses its own
        // stylesheet so dark-mode/application CSS cannot hide the form.
        clonedForm.querySelectorAll("[style]").forEach((element) => {
            element.removeAttribute("style");
        });

        const printWindow = window.open("", "_blank", "width=1200,height=900");

        if (!printWindow) {
            setMessage("Please allow pop-ups to print the form.");
            return;
        }

        printWindow.document.open();
        printWindow.document.write(`<!DOCTYPE html>
            <html>
                <head>
                    <meta charset="UTF-8" />
                    <meta name="viewport" content="width=device-width, initial-scale=1" />
                    <title>${blank ? "Blank Form" : "Project Form"}</title>
                    <style>
                        * {
                            box-sizing: border-box !important;
                            visibility: visible !important;
                            opacity: 1 !important;
                            filter: none !important;
                            transform: none !important;
                            text-shadow: none !important;
                            box-shadow: none !important;
                        }

                        html,
                        body {
                            display: block !important;
                            width: 100% !important;
                            height: auto !important;
                            min-height: 0 !important;
                            margin: 0 !important;
                            padding: 0 !important;
                            overflow: visible !important;
                            background: #ffffff !important;
                            background-color: #ffffff !important;
                            color: #111111 !important;
                            color-scheme: light !important;
                            font-family: Arial, Helvetica, sans-serif !important;
                            font-size: 11px !important;
                        }

                        body {
                            padding: 10px !important;
                        }

                        form,
                        .app,
                        .main,
                        .page {
                            display: block !important;
                            position: static !important;
                            width: 100% !important;
                            max-width: none !important;
                            height: auto !important;
                            min-height: 0 !important;
                            margin: 0 !important;
                            padding: 0 !important;
                            overflow: visible !important;
                            background: #ffffff !important;
                            color: #111111 !important;
                        }

                        .pagebar {
                            display: block !important;
                            margin: 0 0 12px !important;
                            padding: 0 0 8px !important;
                            border-bottom: 2px solid #333333 !important;
                        }

                        h1 {
                            display: block !important;
                            margin: 0 !important;
                            color: #111111 !important;
                            font-size: 20px !important;
                        }

                        .section {
                            display: block !important;
                            position: static !important;
                            width: 100% !important;
                            height: auto !important;
                            margin: 0 0 12px !important;
                            padding: 0 !important;
                            overflow: visible !important;
                            border: 1px solid #888888 !important;
                            border-radius: 3px !important;
                            background: #ffffff !important;
                            color: #111111 !important;
                            break-inside: auto !important;
                            page-break-inside: auto !important;
                        }

                        .section-title {
                            display: block !important;
                            padding: 7px 9px !important;
                            border-bottom: 1px solid #888888 !important;
                            background: #eeeeee !important;
                            color: #111111 !important;
                            font-weight: 700 !important;
                        }

                        .section-body {
                            display: block !important;
                            padding: 9px !important;
                            background: #ffffff !important;
                            color: #111111 !important;
                        }

                        .row {
                            display: grid !important;
                            grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
                            gap: 8px 10px !important;
                            width: 100% !important;
                            margin: 0 0 9px !important;
                        }

                        .row.three {
                            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
                        }

                        .row.six {
                            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
                        }

                        .row.seven {
                            grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
                        }

                        .field {
                            display: block !important;
                            min-width: 0 !important;
                            margin: 0 0 7px !important;
                            color: #111111 !important;
                        }

                        .field label,
                        label {
                            display: block !important;
                            margin: 0 0 3px !important;
                            color: #222222 !important;
                            font-size: 10px !important;
                            font-weight: 700 !important;
                        }

                        input,
                        select,
                        textarea,
                        .readonly {
                            display: block !important;
                            width: 100% !important;
                            min-height: 25px !important;
                            margin: 0 !important;
                            padding: 4px 6px !important;
                            border: 1px solid #999999 !important;
                            border-radius: 2px !important;
                            background: #ffffff !important;
                            background-color: #ffffff !important;
                            color: #111111 !important;
                            -webkit-text-fill-color: #111111 !important;
                            font: 10px Arial, Helvetica, sans-serif !important;
                            appearance: none !important;
                        }

                        textarea {
                            min-height: 38px !important;
                            resize: none !important;
                            white-space: pre-wrap !important;
                        }

                        select {
                            background-image: none !important;
                        }

                        .summary {
                            display: grid !important;
                            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                            gap: 10px !important;
                        }

                        .card {
                            display: block !important;
                            min-width: 0 !important;
                            padding: 8px !important;
                            border: 1px solid #999999 !important;
                            background: #ffffff !important;
                            color: #111111 !important;
                        }

                        .card h3 {
                            margin: 0 0 7px !important;
                            color: #111111 !important;
                            font-size: 12px !important;
                        }

                        .sum {
                            display: flex !important;
                            justify-content: space-between !important;
                            gap: 8px !important;
                            padding: 4px 0 !important;
                            border-bottom: 1px solid #dddddd !important;
                            color: #111111 !important;
                        }

                        .progress,
                        .bottom,
                        button,
                        .work-id-list {
                            display: none !important;
                        }

                        p,
                        small,
                        span,
                        b,
                        em,
                        strong {
                            color: #111111 !important;
                        }

                        @page {
                            size: A4 landscape;
                            margin: 8mm;
                        }

                        @media print {
                            html,
                            body {
                                background: #ffffff !important;
                                color: #111111 !important;
                            }

                            .section,
                            .card,
                            .field {
                                break-inside: avoid !important;
                                page-break-inside: avoid !important;
                            }
                        }
                    </style>
                </head>
                <body>
                    <h1 style="display:none">${blank ? "Blank Form" : "Project Form"}</h1>
                    ${clonedForm.outerHTML}
                </body>
            </html>
        `);

        printWindow.document.close();

        // Print once after the standalone document has loaded.
        let hasPrinted = false;
        const printWhenReady = () => {
            if (hasPrinted || printWindow.closed) return;
            hasPrinted = true;
            printWindow.focus();
            printWindow.print();
        };

        printWindow.onload = () => {
            setTimeout(printWhenReady, 300);
        };

        // Fallback for browsers that do not fire onload as expected.
        setTimeout(printWhenReady, 1500);
    };

    const save = async () => {

        // Validate Work ID before proceeding

        const workIdError = validateWorkId(form.workId);

        if (workIdError) {

            setMessage(workIdError);

            return;

        }

        try {

            setMessage("Saving project...");

            const response = await apiFetch(`${schemeApiUrl}${schemeQuery}`, {

                method: "POST",

                headers: {

                    "Content-Type": "application/json",

                },

                body: JSON.stringify(form),

            });

            const result = await response.json();

            if (!response.ok) {

                throw new Error(result.message || "Failed to save project");

            }

            setShowSuccess(true);

        } catch (error) {

            console.error("Save error:", error);

            setMessage(`Save failed: ${error.message}`);

        }

    };

    const reset = () => {

        setForm(initial);

        setMessage("");

    };

    return (

        <>
            <div className="app nhm-form-theme">
                <main className="main">
                    <div className="page">
                        <div className="pagebar">

                            <div>

                                <h1>{selectedScheme.title}</h1>

                                <small>Master Form</small>

                            </div>

                        </div>

                        {/* {message && <div className="message">{message}</div>} */}

                        {/* error message */}

                        {message && (

                            <div className="message error-message" role="alert">

                                {message}

                            </div>

                        )}

                        <form
                            ref={printFormRef}
                            onSubmit={(e) => {

                                e.preventDefault();

                                save("save");

                            }}

                        >

                            <Section no="1" title="Project Basic Information" color="blue">

                                <div className="row four">

                                    <Field label="Sr. No." required>

                                        <input

                                            type="text"

                                            value={form.srNo || ""}

                                            placeholder="Loading"

                                            readOnly

                                        />

                                    </Field>

                                    <div ref={workIdDropdownRef} style={{ position: "relative", minWidth: 0 }}>
                                        <Field label="Work Id" required>

                                            <input

                                                type="text"

                                                name="workId"

                                                inputMode="numeric"

                                                value={form.workId}
                                                onFocus={fetchWorkIds}
                                                onChange={(e) => {

                                                    const value = e.target.value;

                                                    if (/^\d*$/.test(value)) {

                                                        set("workId", value);

                                                    }

                                                }}

                                                placeholder="Enter Work ID"

                                                required

                                            />
                                            {showWorkIdList && (
                                                <div className="work-id-list" style={{
                                                    position: "absolute", top: "100%", left: 0, right: 0,
                                                    marginTop: "6px", maxHeight: "240px", overflowY: "auto",
                                                    border: "1px solid var(--admin-border, #d1d5db)", borderRadius: "10px",
                                                    background: "var(--admin-surface, #fff)", zIndex: 1000,
                                                    boxShadow: "0 10px 28px rgba(0,0,0,0.14)"
                                                }}>
                                                    {loadingWorkIds ? (
                                                        <div style={{ padding: "10px" }}>Loading Work IDs...</div>
                                                    ) : workIds.length === 0 ? (
                                                        <div style={{ padding: "10px" }}>No existing Work IDs found.</div>
                                                    ) : workIds.map((item, index) => {
                                                        const id = item.workId ?? item.WorkID ?? item.WorkId;
                                                        const workName = item.nameOfWork ?? item.workName ?? item.NameOfWork ?? item.WorkName ?? "Work name not available";
                                                        return (
                                                            <button
                                                                key={`${id}-${index}`}
                                                                type="button"
                                                                disabled={loadingSelectedWork}
                                                                onClick={() => selectWorkId(id)}
                                                                style={{
                                                                    display: "flex", flexDirection: "column", alignItems: "stretch",
                                                                    width: "100%", padding: "11px 14px", border: 0,
                                                                    borderBottom: "1px solid var(--admin-border, #e5e7eb)",
                                                                    background: "var(--admin-surface, #fff)", color: "var(--admin-text, #222)",
                                                                    textAlign: "left", cursor: "pointer", gap: "4px"
                                                                }}
                                                            >
                                                                <span style={{ fontWeight: 700, fontSize: "14px", color: "var(--admin-primary, #2563eb)" }}>
                                                                    Work ID: {id}
                                                                </span>
                                                                <span style={{ fontSize: "13px", lineHeight: 1.4, color: "var(--admin-text, #374151)" }}>
                                                                    {workName}
                                                                </span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                            {loadingSelectedWork && <small>Loading selected work...</small>}
                                        </Field>
                                    </div>


                                    <Field label="Circle" required>
                                        <select
                                            value={form.circle}
                                            onChange={(e) => {
                                                set("circle", e.target.value);
                                                set("district", "");
                                                set("deName", "");
                                                set("jeName", "");
                                            }}
                                            required
                                            disabled={loadingDropdowns}
                                        >
                                            <option value="">
                                                {loadingDropdowns ? "Loading circles..." : "Select Circle"}
                                            </option>

                                            {circles.map((circle) => (
                                                <option key={circle.CircleID} value={circle.CircleName}>
                                                    {circle.CircleName}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>

                                    <Field label="District" required>
                                        <select
                                            value={form.district}
                                            onChange={(e) => {
                                                set("district", e.target.value);
                                                set("deName", "");
                                                set("jeName", "");
                                            }}
                                            required
                                            disabled={!form.circle || loadingDropdowns}
                                        >
                                            <option value="">
                                                {!form.circle
                                                    ? "Select Circle First"
                                                    : "Select District"}
                                            </option>

                                            {filteredDistricts.map((district) => (
                                                <option key={district.DistrictID} value={district.DistrictName}>
                                                    {district.DistrictName}
                                                </option>
                                            ))}
                                        </select>
                                    </Field>


                                    <Field label="Year of Approval" required>

                                        <select

                                            value={form.yearOfApproval}

                                            onChange={(e) => set("yearOfApproval", e.target.value)}

                                        >

                                            <option key="year-placeholder" value="">Select Year</option>

                                            {Array.from({ length: 27 }, (_, i) => {

                                                const startYear = 2000 + i;

                                                const endYear = startYear + 1;

                                                return (

                                                    <option

                                                        key={startYear}

                                                        value={`${startYear}-${endYear}`}

                                                    >

                                                        {startYear} - {endYear}

                                                    </option>

                                                );

                                            })}

                                            ;

                                        </select>

                                    </Field>

                                </div>

                                <div className="row four">

                                    <Field label="Project Cost (Rs. Lakhs)" required>

                                        <input

                                            type="number"

                                            min="0"

                                            value={form.projectCost}

                                            onChange={(e) => set("projectCost", e.target.value)}

                                        />

                                    </Field>

                                    <Field label="FMR Code" required>

                                        <input

                                            value={form.fmrCode}

                                            onChange={(e) => set("fmrCode", e.target.value)}

                                            required

                                        />

                                    </Field>

                                    <Field label="AA Date">

                                        <input

                                            type="date"

                                            value={form.aaDate}

                                            onChange={(e) => set("aaDate", e.target.value)}

                                        />

                                    </Field>

                                    <Field label="AA Amount (Rs. Lakhs)">

                                        <input

                                            type="number"

                                            min="0"

                                            value={form.aaAmount}

                                            onChange={(e) => set("aaAmount", e.target.value)}

                                        />

                                    </Field>

                                </div>

                                <Field label="Name of Work" required>

                                    <textarea

                                        rows="2"

                                        value={form.nameOfWork}

                                        onChange={(e) => set("nameOfWork", e.target.value)}

                                    />

                                </Field>

                                <div className="row six">

                                    {/* Dropdown for EE Name */}

                                    <Field label="EE Name" required>

                                        <select

                                            value={form.eeName}

                                            onChange={(e) => set("eeName", e.target.value)}

                                        >

                                            <option key="ee-placeholder" value="">Select EE Name</option>

                                            {eeUsers.map((user) => {
                                                const name = [
                                                    user.FirstName,
                                                    user.MiddleName,
                                                    user.Surname,
                                                ].filter(Boolean).join(" ");

                                                return (
                                                    <option key={user.UserID} value={name}>
                                                        {name}
                                                    </option>
                                                );
                                            })}

                                        </select>

                                    </Field>

                                    <Field label="Contact No.(EE)">

                                        <input

                                            value={form.eeContact}

                                            onChange={(e) => set("eeContact", e.target.value)}

                                        />

                                    </Field>

                                    <Field label="DE Name" required>

                                        <select

                                            value={form.deName}

                                            onChange={(e) => set("deName", e.target.value)}

                                        >

                                            <option key="de-placeholder" value="">Select DE Name</option>

                                            {deUsers.map((user) => {
                                                const name = [
                                                    user.FirstName,
                                                    user.MiddleName,
                                                    user.Surname,
                                                ].filter(Boolean).join(" ");

                                                return (
                                                    <option key={user.UserID} value={name}>
                                                        {name}
                                                    </option>
                                                );
                                            })}

                                        </select>

                                    </Field>

                                    <Field label="Contact No.(DE)">

                                        <input

                                            value={form.deContact}

                                            onChange={(e) => set("deContact", e.target.value)}

                                        />

                                    </Field>

                                    <Field label="JE Name" required>

                                        <select

                                            value={form.jeName}

                                            onChange={(e) => set("jeName", e.target.value)}

                                        >

                                            <option key="je-placeholder" value="">Select JE Name</option>

                                            {jeUsers.map((user) => {
                                                const name = [
                                                    user.FirstName,
                                                    user.MiddleName,
                                                    user.Surname,
                                                ].filter(Boolean).join(" ");

                                                return (
                                                    <option key={user.UserID} value={name}>
                                                        {name}
                                                    </option>
                                                );
                                            })}

                                        </select>

                                    </Field>

                                    <Field label="Contact No.(JE)">

                                        <input

                                            value={form.jeContact}

                                            onChange={(e) => set("jeContact", e.target.value)}

                                        />

                                    </Field>

                                </div>

                                <div className="row six">

                                    <Field label="MLA Name" required>

                                        <select

                                            value={form.mlaName}

                                            onChange={(e) => {

                                                const selected = mlaNames.find(

                                                    (mla) => mla.MLA_Name === e.target.value,

                                                );

                                                set("mlaName", selected?.MLA_Name || "");

                                                set(

                                                    "mlaConstituency",

                                                    selected?.MLA_Constituency || "",

                                                );

                                            }}

                                            required

                                        >

                                            <option key="mla-placeholder" value="">Select MLA</option>

                                            {/* KEY */}

                                            {mlaNames.map((mla, index) => (

                                                <option

                                                    key={`${mla.MLA_Name}-${mla.MLA_Constituency}-${index}`}

                                                    value={mla.MLA_Name}

                                                >

                                                    {mla.MLA_Name}

                                                </option>

                                            ))}

                                        </select>

                                    </Field>

                                    <Field label="MLA Constituency" disabled>

                                        <input

                                            value={form.mlaConstituency}

                                            placeholder="Auto-filled from MLA selection"

                                            readOnly

                                            required

                                        />

                                    </Field>

                                    <Field label="MP Name" required>

                                        <select

                                            value={form.mpName}

                                            onChange={(e) => {

                                                const selected = mpNames.find(

                                                    (mp) => mp.MP_Name === e.target.value,

                                                );

                                                set("mpName", selected?.MP_Name || "");

                                                set("mpConstituency", selected?.MP_Constituency || "");

                                            }}

                                            required

                                        >

                                            <option key="mp-placeholder" value="">Select MP</option>

                                            {mpNames.map((mp, index) => (

                                                <option

                                                    key={`${mp.MP_Name}-${mp.MP_Constituency}-${index}`}

                                                    value={mp.MP_Name}

                                                >

                                                    {mp.MP_Name}

                                                </option>

                                            ))}

                                        </select>

                                    </Field>

                                    <Field label="MP Constituency" disabled>

                                        <input

                                            value={form.mpConstituency}

                                            placeholder="Auto-filled from MP selection"

                                            readOnly

                                            required

                                        />

                                    </Field>

                                </div>

                            </Section>

                            <Section no="2" title="Civil Work Details" color="green">

                                <div className="row four">

                                    <Field label="Civil TS Date">

                                        <input

                                            type="date"

                                            value={form.civilTsDate}

                                            onChange={(e) => set("civilTsDate", e.target.value)}

                                        />

                                    </Field>

                                    <Field label="Civil TS Amount (Rs. Lakhs)">

                                        <input

                                            type="number"

                                            value={form.civilTsAmount}

                                            onChange={(e) => set("civilTsAmount", e.target.value)}

                                        />

                                    </Field>

                                    <Field label="Civil WO Date">

                                        <input

                                            type="date"

                                            value={form.civilWoDate}

                                            onChange={(e) => set("civilWoDate", e.target.value)}

                                        />

                                    </Field>

                                    <Field label="Civil WO Amount (Rs. Lakhs)">

                                        <input

                                            type="number"

                                            value={form.civilWoAmount}

                                            onChange={(e) => set("civilWoAmount", e.target.value)}

                                        />

                                    </Field>

                                </div>

                                <div className="row four">

                                    <Field label="Name of Architect" required>

                                        <input

                                            value={form.architect}

                                            onChange={(e) => set("architect", e.target.value)}

                                            required

                                        />

                                    </Field>

                                    <Field label="Architect WO Date">

                                        <input

                                            type="date"

                                            value={form.architectWoDate}

                                            onChange={(e) => set("architectWoDate", e.target.value)}

                                        />

                                    </Field>

                                    <Field label="Contact No. (Architect)">

                                        <input

                                            maxLength="10"

                                            value={form.architectContact}

                                            onChange={(e) =>

                                                set(

                                                    "architectContact",

                                                    e.target.value.replace(/\D/g, ""),

                                                )

                                            }

                                        />

                                    </Field>

                                    <Field label="Fees % (Including GST)">

                                        <input

                                            type="number"

                                            step="0.01"

                                            value={form.feesPercent}

                                            onChange={(e) => set("feesPercent", e.target.value)}

                                        />

                                    </Field>

                                </div>

                                <div className="row three auto-box">

                                    <ReadOnly

                                        label="Total Fees Payable (Rs.)"

                                        value={`₹ ${money(calc.totalFees)}`}

                                    />

                                    <Field label="Fees Paid (Rs.)">

                                        <input

                                            type="number"

                                            value={form.feesPaid}

                                            onChange={(e) => set("feesPaid", e.target.value)}

                                        />

                                    </Field>

                                    <ReadOnly

                                        label="Balance Fees (Rs.)"

                                        value={`₹ ${money(calc.balanceFees)}`}

                                    />

                                </div>

                                <div className="row four">

                                    <Field label="Contractor Name" required>

                                        <select

                                            value={form.contractorName || ""}

                                            onChange={(e) => set("contractorName", e.target.value)}

                                            required

                                        >

                                            <option key="contractor-placeholder" value="">Select Contractor</option>

                                            {contractors.map((contractor, index) => (

                                                <option

                                                    key={`${contractor.ContractorName}-${index}`}

                                                    value={contractor.ContractorName}

                                                >

                                                    {contractor.ContractorName}

                                                </option>

                                            ))}

                                        </select>

                                    </Field>

                                    <Field label="Contact No. (Contractor)">

                                        <input

                                            maxLength="10"

                                            value={form.contractorContact}

                                            onChange={(e) =>

                                                set(

                                                    "contractorContact",

                                                    e.target.value.replace(/\D/g, ""),

                                                )

                                            }

                                        />

                                    </Field>

                                    <TenderField

                                        label="Civil % Above/Below Tender"

                                        percent={form.civilTenderPercent}

                                        type={form.civilTenderType}

                                        setPercent={(v) => set("civilTenderPercent", v)}

                                        setType={(v) => set("civilTenderType", v)}

                                    />

                                    <Field label="Civil Expenditure (Rs. Lakhs)">

                                        <input

                                            type="number"

                                            value={form.civilExpenditure}

                                            onChange={(e) => set("civilExpenditure", e.target.value)}

                                        />

                                    </Field>

                                </div>

                            </Section>

                            <WorkSection

                                no="3"

                                title="Electrical Work Details"

                                color="purple"

                                p="electrical"

                                label="Electrical"

                                form={form}

                                set={set}

                            />

                            <WorkSection

                                no="4"

                                title="MGPS Work Details"

                                color="yellow"

                                p="mgps"

                                label="MGPS"

                                form={form}

                                set={set}

                            />

                            <WorkSection

                                no="5"

                                title="Furniture Work Details"

                                color="pink"

                                p="furniture"

                                label="Furniture"

                                form={form}

                                set={set}

                            />

                            <Section no="6" title="Other Work Status" color="cyan">

                                <div className="row seven">

                                    <StatusField

                                        label="Water Supply Status"

                                        value={form.waterSupplyStatus}

                                        onChange={(v) => set("waterSupplyStatus", v)}

                                        required

                                    />

                                    <StatusField

                                        label="Transformer Substation Status"

                                        value={form.transformerStatus}

                                        onChange={(v) => set("transformerStatus", v)}

                                        required

                                    />

                                    <StatusField

                                        label="Fire Fighting Status"

                                        value={form.fireFightingStatus}

                                        onChange={(v) => set("fireFightingStatus", v)}

                                        required

                                    />

                                    <StatusField

                                        label="STP & ETP Status"

                                        value={form.stpEtpStatus}

                                        onChange={(v) => set("stpEtpStatus", v)}

                                        required

                                    />

                                    <StatusField

                                        label="Lift & Elevators"

                                        value={form.liftStatus}

                                        onChange={(v) => set("liftStatus", v)}

                                        required

                                    />

                                    <StatusField

                                        label="HVAC"

                                        value={form.hvacStatus}

                                        onChange={(v) => set("hvacStatus", v)}

                                        required

                                    />

                                    <Field label="Expenditure of Other Work (Rs. Lakhs)" required>

                                        <input

                                            type="number"

                                            min="0"

                                            value={form.otherExpenditure}

                                            onChange={(e) => set("otherExpenditure", e.target.value)}

                                            required

                                        />

                                    </Field>

                                </div>

                            </Section>

                            <Section no="7" title="Project Summary & Status" color="pink">

                                <div className="summary">

                                    <div className="card">

                                        <h3>Expenditure Details (Rs. Lakhs)</h3>

                                        <Summary

                                            label="Civil Expenditure"

                                            value={money(form.civilExpenditure)}

                                        />

                                        <Summary

                                            label="Electrical Expenditure"

                                            value={money(form.electricalExpenditure)}

                                        />

                                        <Summary

                                            label="MGPS Expenditure"

                                            value={money(form.mgpsExpenditure)}

                                        />

                                        <Summary

                                            label="Furniture Expenditure"

                                            value={money(form.furnitureExpenditure)}

                                        />

                                        <Summary

                                            label="Other Work Expenditure"

                                            value={money(form.otherExpenditure)}

                                        />

                                        <Summary

                                            label="Total Expenditure (23+31+39+48+56)"

                                            value={money(calc.totalExpenditure)}

                                            total

                                        />

                                    </div>

                                    <div className="card">

                                        <h3>Work Progress Count</h3>

                                        <Summary label="Complete" value={calc.complete} />

                                        <Summary label="Progress" value={calc.progress} />

                                        <Summary label="Not Started" value={calc.notStarted} />

                                        <Summary label="Cancelled" value={calc.cancelled} />

                                        <Summary label="Total" value={calc.total} total />

                                        <Summary

                                            label="% Completion of Work"

                                            value={`${calc.completion.toFixed(2)}%`}

                                            total

                                        />

                                    </div>

                                    <div className="card">

                                        <h3>Project Financial & Progress</h3>

                                        <Summary

                                            label="Project Cost (Rs. Lakhs)"

                                            value={money(form.projectCost)}

                                        />

                                        <Summary

                                            label="Total Expenditure (Rs. Lakhs)"

                                            value={money(calc.totalExpenditure)}

                                        />

                                        <Summary

                                            label="Balance Amount (Rs. Lakhs)"

                                            value={money(calc.balanceAmount)}

                                        />

                                        <div className="progress-head">

                                            <span>Completion %</span>

                                            <b>{calc.completion.toFixed(1)}%</b>

                                        </div>

                                        <div className="progress">

                                            <span style={{ width: `${calc.completion}%` }} />

                                        </div>

                                        <StatusField

                                            label="Actual Status of Work"

                                            value={form.actualStatus}

                                            onChange={(v) => set("actualStatus", v)}
                                            required

                                        />

                                    </div>

                                    <div className="card remarks">

                                        <h3>Additional Remarks (NABARD)</h3>

                                        <label>

                                            Additional Remarks for completion of Project under NABARD

                                            (Rs. Lakhs)

                                        </label>

                                        <textarea

                                            rows="8"

                                            value={form.remarks}

                                            onChange={(e) => set("remarks", e.target.value)}

                                        />

                                    </div>

                                </div>

                            </Section>

                            <div className="bottom">

                                <button className="save" type="submit">

                                    Save

                                </button>

                                <button className="reset" type="button" onClick={() => handlePrint(false)}>
                                    Print
                                </button>


                                <button className="reset" type="button" onClick={reset}>

                                    ↻ Reset

                                </button>

                                <button className="back" type="button" onClick={() => navigate("/forms")}>

                                    ← Back

                                </button>

                            </div>

                        </form>

                    </div>

                </main>

            </div>

            <SuccessModal

                open={showSuccess}

                onConfirm={() => {

                    setShowSuccess(false);

                    navigate("/forms");

                }}

            />

        </>

    );

}

function WorkSection({ no, title, color, p, label, form, set }) {

    const g = (key) => form[`${p}${key}`];

    const s = (key, value) => set(`${p}${key}`, value);

    return (

        <Section no={no} title={title} color={color}>

            <div className="row three">

                <Field label={`Name of ${label} Contractor`}>

                    <input

                        value={g("Contractor")}

                        onChange={(e) => s("Contractor", e.target.value)}

                    />

                </Field>

                <Field label="Contact No.">

                    <input

                        maxLength="10"

                        value={g("Contact")}

                        onChange={(e) => s("Contact", e.target.value.replace(/\D/g, ""))}

                    />

                </Field>

            </div>

            <div className="row seven">

                <Field label={`${label} TS Date`}>

                    <input

                        type="date"

                        value={g("TsDate")}

                        onChange={(e) => s("TsDate", e.target.value)}

                    />

                </Field>

                <Field label={`${label} TS Amount (Rs. Lakhs)`}>

                    <input

                        type="number"

                        value={g("TsAmount")}

                        onChange={(e) => s("TsAmount", e.target.value)}

                    />

                </Field>

                <Field label={`${label} WO Date`}>

                    <input

                        type="date"

                        value={g("WoDate")}

                        onChange={(e) => s("WoDate", e.target.value)}

                    />

                </Field>

                <Field label={`${label} WO Amount (Rs. Lakhs)`}>

                    <input

                        type="number"

                        value={g("WoAmount")}

                        onChange={(e) => s("WoAmount", e.target.value)}

                    />

                </Field>

                <TenderField

                    label={`${label} % Above/Below`}

                    percent={g("TenderPercent")}

                    type={g("TenderType")}

                    setPercent={(v) => s("TenderPercent", v)}

                    setType={(v) => s("TenderType", v)}

                />

                <Field label="Expenditure (Rs. Lakhs)">

                    <input

                        type="number"

                        value={g("Expenditure")}

                        onChange={(e) => s("Expenditure", e.target.value)}

                    />

                </Field>

                <StatusField

                    label="Work Status"

                    value={g("Status")}

                    onChange={(v) => s("Status", v)}

                />

            </div>

        </Section>

    );

}

function Section({ no, title, color, children }) {

    return (

        <section className={`section ${color}`}>

            <div className="section-title">

                <b>{no}.</b> {title}

            </div>

            <div className="section-body">{children}</div>

        </section>

    );

}

function Field({ label, required, children }) {

    return (

        <div className="field">

            <label>

                {label}

                {required && <em> *</em>}

            </label>

            {children}

        </div>

    );

}

function StatusField({ label, value, onChange, required = false }) {

    return (

        <Field label={label} required={required}>

            <select

                value={value}

                onChange={(e) => onChange(e.target.value)}

                required={required}

            >

                <option key="status-placeholder" value="">Select Status</option>

                <option key="status-completed" value="Completed">Completed</option>

                <option key="status-progress" value="In Progress">In Progress</option>

                <option key="status-not-started" value="Not Started">Not Started</option>

            </select>

        </Field>

    );

}

function TenderField({ label, percent, type, setPercent, setType }) {

    return (

        <Field label={label}>

            <div className="tender">

                <input

                    type="number"

                    step="0.01"

                    value={percent}

                    onChange={(e) => setPercent(e.target.value)}

                />

                <select value={type} onChange={(e) => setType(e.target.value)}>

                    <option key="tender-above">Above</option>

                    <option key="tender-below">Below</option>

                </select>

            </div>

        </Field>

    );

}

function ReadOnly({ label, value }) {

    return (

        <Field label={label}>

            <div className="readonly">{value}</div>

        </Field>

    );

}

function Summary({ label, value, total }) {

    return (

        <div className={total ? "sum total" : "sum"}>

            <span>{label}</span>

            <b>{value}</b>

        </div>

    );

}


