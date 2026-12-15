
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import API_URL, { apiFetch } from "../../utils/api";

export default function ActivityTracker() {
    const location = useLocation();

    useEffect(() => {
        const token =
            localStorage.getItem("token") ||
            sessionStorage.getItem("token");

        if (!token) return;

        const getModuleName = (pathname) => {
            const path = pathname.toLowerCase();

            if (path === "/") return "Dashboard";
            if (path.startsWith("/maharashtra-map")) return "Maharashtra Map";
            if (path.startsWith("/report")) return "Reports";
            if (path.startsWith("/single-page-report")) return "Work Reports";
            if (path.startsWith("/forms")) return "Master Forms";
            if (path.startsWith("/users")) return "Users";
            if (path.startsWith("/settings") || path.startsWith("/setting")) return "Settings";
            if (path.startsWith("/profile")) return "Profile";
            if (path.startsWith("/charts")) return "Charts";
            if (path.startsWith("/document-management")) return "Document Management";
            if (path.startsWith("/document-gallery")) return "Document Gallery";
            if (path.startsWith("/organization-structure")) return "Organization Structure";
            if (path.startsWith("/user-guide")) return "User Guide";
            if (path.startsWith("/help")) return "Help";

            return "Other";
        };

        const trackPageVisit = async () => {
            try {
                await apiFetch(`${API_URL}/activity/page-visit`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        moduleName: getModuleName(location.pathname),
                        pagePath: location.pathname,
                    }),
                });
            } catch (error) {
                console.error("Page activity tracking failed:", error);
            }
        };

        trackPageVisit();

    }, [location.pathname]);

    return null;
}
