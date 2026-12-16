import express from "express";
import { getPool } from "../config/db.js";
import { authenticateToken } from "../middleware/authMiddleware.js";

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

        const users = await Promise.all(
            schemes.map(async (scheme) => {
                // Check whether the table contains ActualStatus.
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

                // Table name comes only from the predefined scheme list.
                const result = await pool.request().query(`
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
        `);

                return {
                    id: scheme.id,
                    name: scheme.name,
                    ...result.recordset[0],
                };
            })
        );

        res.json({ success: true, data: users });
    } catch (error) {
        console.error("Scheme status error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch scheme status.",
            error: error.message,
        });
    }
});


// Get scheme-wise and status-wise project records
router.get("/scheme-projects", async (req, res) => {
    try {
        const pool = await getPool();

        // 1. Validate selected scheme
        const schemeId = String(req.query.scheme || "").trim().toLowerCase();

        const selectedScheme = schemes.find(
            (item) => item.id.toLowerCase() === schemeId
        );

        if (!selectedScheme) {
            return res.status(400).json({
                success: false,
                message: "Invalid scheme selected."
            });
        }

        // 2. Read filters and pagination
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

        // 3. Map dashboard status filters to ActualStatus values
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

        if (
            requestedStatus &&
            !statusConditions[requestedStatus]
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid project status."
            });
        }

        // 4. Build filters
        const conditions = ["workId IS NOT NULL"];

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
        }

        const whereClause = conditions.join(" AND ");

        // Table name comes only from the predefined schemes array.
        const tableName = `[dbo].[${selectedScheme.table}]`;

        // 5. Get total matching records
        const countRequest = pool.request();

        if (search) {
            countRequest.input("search", `%${search}%`);
        }

        const countResult = await countRequest.query(`
            SELECT COUNT(*) AS totalRecords
            FROM ${tableName}
            WHERE ${whereClause}
        `);

        const totalRecords = countResult.recordset[0].totalRecords;

        // 6. Get project records
        const dataRequest = pool.request();

        if (search) {
            dataRequest.input("search", `%${search}%`);
        }

        dataRequest.input("offset", offset);
        dataRequest.input("pageSize", pageSize);

        const dataResult = await dataRequest.query(`
    SELECT *
    FROM ${tableName}
    WHERE ${whereClause}
    ORDER BY workId
    OFFSET @offset ROWS
    FETCH NEXT @pageSize ROWS ONLY;
`);

        // 7. Return response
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

        res.status(500).json({
            success: false,
            message: "Failed to fetch scheme projects.",
            error: error.message
        });
    }
});


export default router;
