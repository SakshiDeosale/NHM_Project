import express from "express";
import { getPool } from "../config/db.js";
import { authenticateToken } from "../middleware/authMiddleware.js";
import {
    getWorkAccessScope,
    applyWorkAccessScope
} from "../middleware/workAccess.js";

const router = express.Router();
router.use(authenticateToken);

const schemes = [
    { id: "nhm", name: "NHM", table: "NHM" },
    { id: "15th-fc", name: "15th Finance", table: "15th_Finance" },
    { id: "pm-abhim", name: "PM-ABHIM", table: "PM-ABHIM" },
    { id: "pmjvk", name: "PMJVK", table: "PMJVK" },
    { id: "ayush", name: "AYUSH", table: "AYUSH" },
    { id: "adb", name: "ADB", table: "ADB" },
    { id: "ndb", name: "NDB", table: "NDB" },
];

router.get("/scheme-status", async (req, res) => {
    try {
        const pool = await getPool();

        // Get logged-in user's role and name
        const scope = await getWorkAccessScope(pool, req.user.userId);

        const users = await Promise.all(
            schemes.map(async (scheme) => {
                const columnCheck = await pool
                    .request()
                    .input("tableName", scheme.table)
                    .query(`
                        SELECT COUNT(*) AS columnCount
                        FROM INFORMATION_SCHEMA.COLUMNS
                        WHERE TABLE_SCHEMA = 'dbo'
                          AND TABLE_NAME = @tableName
                          AND COLUMN_NAME = 'ActualStatus'
                    `);

                if (columnCheck.recordset[0].columnCount === 0) {
                    throw new Error(
                        `ActualStatus column not found in dbo.${scheme.table}`
                    );
                }

                // Apply role-based access conditions
                const request = pool.request();
                const conditions = [];

                applyWorkAccessScope(scope, request, conditions);

                const whereClause = conditions.length
                    ? `WHERE ${conditions.join(" AND ")}`
                    : "";

                const result = await request.query(`
                    SELECT
                        COALESCE(SUM(CASE
                            WHEN UPPER(LTRIM(RTRIM(ISNULL(ActualStatus, ''))))
                                 IN ('COMPLETE', 'COMPLETED')
                            THEN 1 ELSE 0
                        END), 0) AS COMPLETE,

                        COALESCE(SUM(CASE
                            WHEN UPPER(LTRIM(RTRIM(ISNULL(ActualStatus, ''))))
                                 IN ('PROGRESS', 'IN PROGRESS')
                            THEN 1 ELSE 0
                        END), 0) AS PROGRESS,

                        COALESCE(SUM(CASE
                            WHEN UPPER(LTRIM(RTRIM(ISNULL(ActualStatus, ''))))
                                 = 'NOT STARTED'
                            THEN 1 ELSE 0
                        END), 0) AS [NOT STARTED],

                        COALESCE(SUM(CASE
                            WHEN UPPER(LTRIM(RTRIM(ISNULL(ActualStatus, ''))))
                                 = 'CANCELLED'
                            THEN 1 ELSE 0
                        END), 0) AS CANCELLED,

                        COUNT(*) AS TOTAL

                    FROM [dbo].[${scheme.table}]
                    ${whereClause}
                `);

                return {
                    id: scheme.id,
                    name: scheme.name,
                    ...result.recordset[0]
                };
            })
        );

        res.json({ success: true, data: users });

    } catch (error) {
        console.error("Scheme status error:", error);

        res.status(error.statusCode || 500).json({
            success: false,
            message: "Failed to fetch scheme status.",
            error: error.message
        });
    }
});


// Get scheme-wise and status-wise project records
router.get("/scheme-projects", async (req, res) => {
    try {
        const pool = await getPool();

        // Get logged-in user's role and name
        const scope = await getWorkAccessScope(pool, req.user.userId);

        // Validate selected scheme
        const schemeId = String(req.query.scheme || "").trim().toLowerCase();

        const selectedScheme = schemes.find(
            item => item.id.toLowerCase() === schemeId
        );

        if (!selectedScheme) {
            return res.status(400).json({
                success: false,
                message: "Invalid scheme selected."
            });
        }

        // Read filters and pagination
        const requestedStatus = String(req.query.status || "")
            .trim()
            .toUpperCase();

        const page = Math.max(1, parseInt(req.query.page, 10) || 1);

        const pageSize = Math.min(
            100,
            Math.max(1, parseInt(req.query.pageSize, 10) || 10)
        );

        const offset = (page - 1) * pageSize;
        const search = String(req.query.search || "").trim();

        const statusConditions = {
            COMPLETE: `
                UPPER(LTRIM(RTRIM(ISNULL(ActualStatus, ''))))
                IN ('COMPLETE', 'COMPLETED')
            `,
            PROGRESS: `
                UPPER(LTRIM(RTRIM(ISNULL(ActualStatus, ''))))
                IN ('PROGRESS', 'IN PROGRESS')
            `,
            "NOT STARTED": `
                UPPER(LTRIM(RTRIM(ISNULL(ActualStatus, ''))))
                = 'NOT STARTED'
            `,
            CANCELLED: `
                UPPER(LTRIM(RTRIM(ISNULL(ActualStatus, ''))))
                = 'CANCELLED'
            `
        };

        if (requestedStatus && !statusConditions[requestedStatus]) {
            return res.status(400).json({
                success: false,
                message: "Invalid project status."
            });
        }

        const tableName = `[dbo].[${selectedScheme.table}]`;

        // Build the common filters
        const buildRequest = () => {
            const request = pool.request();
            const conditions = ["workId IS NOT NULL"];

            // Apply role-based access
            applyWorkAccessScope(scope, request, conditions);

            if (requestedStatus) {
                conditions.push(statusConditions[requestedStatus]);
            }

            if (search) {
                conditions.push(`
                    (
                        CAST(workId AS NVARCHAR(100)) LIKE @search
                        OR ISNULL(NameOfWork, '') LIKE @search
                        OR ISNULL(District, '') LIKE @search
                    )
                `);

                request.input("search", `%${search}%`);
            }

            return { request, whereClause: conditions.join(" AND ") };
        };

        // Get total matching records
        const countQuery = buildRequest();

        const countResult = await countQuery.request.query(`
            SELECT COUNT(*) AS totalRecords
            FROM ${tableName}
            WHERE ${countQuery.whereClause}
        `);

        const totalRecords = countResult.recordset[0].totalRecords;

        // Get paginated project records
        const dataQuery = buildRequest();

        dataQuery.request.input("offset", offset);
        dataQuery.request.input("pageSize", pageSize);

        const dataResult = await dataQuery.request.query(`
            SELECT *
            FROM ${tableName}
            WHERE ${dataQuery.whereClause}
            ORDER BY workId
            OFFSET @offset ROWS
            FETCH NEXT @pageSize ROWS ONLY;
        `);

        res.json({
            success: true,
            scheme: {
                id: selectedScheme.id,
                name: selectedScheme.name
            },
            filters: {
                status: requestedStatus || "ALL",
                search
            },
            pagination: {
                currentPage: page,
                pageSize,
                totalRecords,
                totalPages: Math.ceil(totalRecords / pageSize)
            },
            data: dataResult.recordset
        });

    } catch (error) {
        console.error("Scheme projects error:", error);

        res.status(error.statusCode || 500).json({
            success: false,
            message: "Failed to fetch scheme projects.",
            error: error.message
        });
    }
});

export default router;
