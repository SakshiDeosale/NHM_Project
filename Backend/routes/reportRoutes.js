import express from 'express';
import { getPool, sql } from '../config/db.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import nhmConfig from '../scheme-config/nhmConfig.js';
import fifteenthFinanceConfig from '../scheme-config/FifteenthFinanceConfig.js';
import pmAbhimConfig from '../scheme-config/pm-abhimConfig.js';
import pmjvkConfig from '../scheme-config/pmjvkConfig.js';
import ayushConfig from '../scheme-config/ayushConfig.js';
import adbConfig from '../scheme-config/adbConfig.js';
import ndbConfig from '../scheme-config/ndbConfig.js';

const router = express.Router();
router.use(authenticateToken);

// Map each URL scheme identifier to its SQL Server table.
// Replace the five placeholder names with your actual table names.

// Scheme configurations used by Single Page Report.
const singlePageSchemeConfigs = {
    nhm: nhmConfig,
    '15th-finance': fifteenthFinanceConfig,
    '15th-fc': fifteenthFinanceConfig,
    'pm-abhim': pmAbhimConfig,
    pmjvk: pmjvkConfig,
    ayush: ayushConfig,
    adb: adbConfig,
    ndb: ndbConfig
};

// Only fields required by the Marathi progress report.
const singlePageReportFields = [
    'workId',
    'district',
    'fmrCode',
    'nameOfWork',
    'yearOfApproval',
    'projectCost',
    'aaDate',
    'aaAmount',
    'eeName',
    'deName',
    'circle',
    'civilTsDate',
    'civilTsAmount',
    'civilWoDate',
    'civilWoAmount',
    'contractorName',
    'civilTenderPercent',
    'civilTenderType',
    'civilExpenditure',
    'electricalExpenditure',
    'electricalStatus',
    'mgpsExpenditure',
    'mgpsStatus',
    'furnitureExpenditure',
    'furnitureStatus',
    'waterSupplyStatus',
    'transformerStatus',
    'fireFightingStatus',
    'stpEtpStatus',
    'liftStatus',
    'hvacStatus',
    'otherExpenditure',
    'actualStatus',
    'remarks'
];


async function getSinglePageReportColumns(pool, tableName, config) {
    const result = await pool.request()
        .input('tableName', sql.NVarChar(128), config.table)
        .query(`
            SELECT COLUMN_NAME
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = 'dbo'
              AND TABLE_NAME = @tableName;
        `);

    const actualColumns = new Set(
        result.recordset.map(row => row.COLUMN_NAME.toLowerCase())
    );

    return singlePageReportFields.map(field => {
        const column = config.fieldToColumn[field];

        return {
            field,
            column: column && actualColumns.has(column.toLowerCase())
                ? column
                : null
        };
    });
}

const schemeTables = {
    nhm: 'NHM',
    '15th-finance': '15th_Finance',
    'pm-abhim': 'PM-ABHIM',
    pmjvk: 'PMJVK',
    ayush: 'AYUSH',
    adb: 'ADB',
    ndb: 'NDB'
};

// Only allow predefined table names.
function getSchemeTable(scheme) {
    const tableName = schemeTables[scheme];

    if (!tableName || tableName.startsWith('REPLACE_')) {
        const error = new Error(
            `Database table is not configured for scheme: ${scheme || 'missing'}`
        );
        error.statusCode = 400;
        throw error;
    }

    return `[dbo].[${tableName}]`;
}



export const getReportScope = async (pool, userId) => {
    const result = await pool.request()
        .input("UserID", sql.Int, userId)
        .query(`
            SELECT
                UserID,
                FirstName,
                MiddleName,
                Surname,
                Designation,
                Circle,
                District,
                IsActive
            FROM dbo.Users
            WHERE UserID = @UserID;
        `);

    const user = result.recordset[0];

    if (!user || user.IsActive !== true) {
        const error = new Error("User account is inactive or unavailable.");
        error.statusCode = 403;
        throw error;
    }

    const role = String(user.Designation || "")
        .trim()
        .toLowerCase();

    const name = [
        user.FirstName,
        user.MiddleName,
        user.Surname
    ]
        .filter(value => value && String(value).trim())
        .map(value => String(value).trim())
        .join(" ");

    if (role === "superintending engineer") {
        return { role, name, circle: null, district: null };
    }

    const circleRoles = [
        "executive engineer",
        "deputy engineer",
        "junior engineer"
    ];

    if (circleRoles.includes(role)) {
        return {
            role,
            name,
            circle: user.Circle
                ? String(user.Circle).trim()
                : null,
            district: user.District
                ? String(user.District).trim()
                : null
        };
    }

    if (["mla", "mp", "contractor"].includes(role)) {
        return {
            role,
            name,
            circle: user.Circle
                ? String(user.Circle).trim()
                : null,
            district: user.District
                ? String(user.District).trim()
                : null
        };
    }

    const error = new Error("This role is not authorized to view reports.");
    error.statusCode = 403;
    throw error;
};


export const applyReportScope = (scope, request, conditions) => {
    // SE can access all records.
    if (scope.role === "superintending engineer") {
        return;
    }

    const addNameCondition = (columns) => {
        if (!scope.name) {
            const error = new Error(
                "The logged-in user's name is missing."
            );
            error.statusCode = 403;
            throw error;
        }

        const nameParameter = "assignedName";

        request.input(
            nameParameter,
            sql.NVarChar(255),
            scope.name
        );

        conditions.push(
            `(${columns.map(column =>
                `LTRIM(RTRIM([${column}])) = @${nameParameter}`
            ).join(" OR ")})`
        );
    };

    if (scope.role === "executive engineer") {
        const access = [];

        if (scope.circle) {
            access.push("[Circle] = @assignedCircle");
            request.input(
                "assignedCircle",
                sql.NVarChar(255),
                scope.circle
            );
        }

        if (scope.name) {
            request.input(
                "assignedName",
                sql.NVarChar(255),
                scope.name
            );
            access.push("LTRIM(RTRIM([EEName])) = @assignedName");
        }

        if (!access.length) {
            const error = new Error(
                "No Circle or name is assigned to this user."
            );
            error.statusCode = 403;
            throw error;
        }

        conditions.push(`(${access.join(" OR ")})`);
        return;
    }

    if (scope.role === "deputy engineer" ||
        scope.role === "junior engineer") {
        const access = [];
        const nameColumn = scope.role === "deputy engineer"
            ? "DEName"
            : "JEName";

        if (scope.district) {
            access.push("[District] = @assignedDistrict");
            request.input(
                "assignedDistrict",
                sql.NVarChar(255),
                scope.district
            );
        }

        if (scope.name) {
            request.input(
                "assignedName",
                sql.NVarChar(255),
                scope.name
            );
            access.push(
                `LTRIM(RTRIM([${nameColumn}])) = @assignedName`
            );
        }

        if (!access.length) {
            const error = new Error(
                "No District or name is assigned to this user."
            );
            error.statusCode = 403;
            throw error;
        }

        conditions.push(`(${access.join(" OR ")})`);
        return;
    }

    if (scope.role === "mla") {
        addNameCondition(["MLAName"]);
        return;
    }

    if (scope.role === "mp") {
        addNameCondition(["MPName"]);
        return;
    }

    if (scope.role === "contractor") {
        addNameCondition([
            "Contractor",
            "ElectricalContractor",
            "FurnitureContractor"
        ]);
        return;
    }

    const error = new Error("This role is not authorized to view reports.");
    error.statusCode = 403;
    throw error;
};


// Frontend filter keys mapped to SQL columns.
const filterColumns = {
    circle: 'Circle',
    budgetYear: 'YearOfApproval',
    workApprovalYear: 'YearOfApproval',
    district: 'District',
    workName: 'NameOfWork',
    executiveEngineer: 'EEName',
    deputyEngineer: 'DEName',
    juniorEngineer: 'JEName',
    mla: 'MLAName',
    mp: 'MPName',
    civilContractor: 'Contractor',
    electricalContractor: 'ElectricalContractor',
    architect: 'Architect',
    furnitureContractor: 'FurnitureContractor',
    workStatus: 'ActualStatus'
};

// GET: dropdown options for the selected scheme.

router.get('/options', async (req, res) => {
    try {
        const table = getSchemeTable(req.query.scheme);
        const pool = await getPool();
        const scope = await getReportScope(pool, req.user.userId);

        const optionColumns = {
            circles: { column: 'Circle', filters: ['circle'] },
            budgetYears: {
                column: 'YearOfApproval',
                filters: ['budgetYear', 'workApprovalYear']
            },
            workApprovalYears: {
                column: 'YearOfApproval',
                filters: ['budgetYear', 'workApprovalYear']
            },
            districts: { column: 'District', filters: ['district'] },
            workNames: { column: 'NameOfWork', filters: ['workName'] },
            executiveEngineers: {
                column: 'EEName', filters: ['executiveEngineer']
            },
            deputyEngineers: {
                column: 'DEName', filters: ['deputyEngineer']
            },
            juniorEngineers: {
                column: 'JEName', filters: ['juniorEngineer']
            },
            mlas: { column: 'MLAName', filters: ['mla'] },
            mps: { column: 'MPName', filters: ['mp'] },
            civilContractors: {
                column: 'Contractor', filters: ['civilContractor']
            },
            electricalContractors: {
                column: 'ElectricalContractor',
                filters: ['electricalContractor']
            },
            architects: { column: 'Architect', filters: ['architect'] },
            furnitureContractors: {
                column: 'FurnitureContractor',
                filters: ['furnitureContractor']
            },
            workStatuses: { column: 'ActualStatus', filters: ['workStatus'] }
        };

        const options = {};

        for (const [key, config] of Object.entries(optionColumns)) {
            const request = pool.request();
            const conditions = [];

            // Always enforce backend role-based access.
            applyReportScope(scope, request, conditions);

            // Apply the other selected filters, excluding this
            // dropdown's own filter.
            let index = 0;

            for (const [filterKey, column] of Object.entries(filterColumns)) {
                if (config.filters.includes(filterKey)) continue;

                const value = req.query[filterKey];

                if (typeof value === 'string' && value.trim() !== '') {
                    const parameter = `filter${index++}`;

                    conditions.push(`[${column}] = @${parameter}`);
                    request.input(
                        parameter,
                        sql.NVarChar(500),
                        value.trim()
                    );
                }
            }

            conditions.push(`
                [${config.column}] IS NOT NULL
                AND LTRIM(RTRIM(
                    CONVERT(NVARCHAR(500), [${config.column}])
                )) <> ''
            `);

            const result = await request.query(`
                SELECT DISTINCT [${config.column}] AS value
                FROM ${table}
                WHERE ${conditions.join(' AND ')}
                ORDER BY value;
            `);

            options[key] = result.recordset.map(row => row.value);
        }

        res.json(options);
    } catch (error) {
        console.error('Report options error:', error);

        res.status(error.statusCode || 500).json({
            message: error.message || 'Failed to load report filter options.'
        });
    }
});


router.get('/columns', async (req, res) => {
    try {
        const tableName = schemeTables[req.query.scheme];

        if (!tableName) {
            return res.status(400).json({
                message: 'Invalid or missing scheme.'
            });
        }

        const pool = await getPool();

        const result = await pool.request()
            .input('tableName', sql.NVarChar(128), tableName)
            .query(`
                SELECT COLUMN_NAME
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = 'dbo'
                  AND TABLE_NAME = @tableName
                ORDER BY ORDINAL_POSITION;
            `);

        res.json(result.recordset.map(row => row.COLUMN_NAME));
    } catch (error) {
        console.error('Report columns error:', error);

        res.status(500).json({
            message: 'Failed to load report columns.'
        });
    }
});

// GET: filter and paginate records for the selected scheme.
router.get('/filter', async (req, res) => {
    try {
        const table = getSchemeTable(req.query.scheme);
        const pool = await getPool();
        const scope = await getReportScope(pool, req.user.userId);

        const page = Math.max(
            1,
            parseInt(req.query.page, 10) || 1
        );

        const pageSize = Math.min(
            100,
            Math.max(1, parseInt(req.query.pageSize, 10) || 10)
        );

        const offset = (page - 1) * pageSize;
        const conditions = [];
        const request = pool.request();
        let index = 0;
        applyReportScope(scope, request, conditions);

        // Apply selected filters using parameterized values.
        for (const [key, column] of Object.entries(filterColumns)) {
            const rawValue = req.query[key];

            if (
                typeof rawValue === 'string' &&
                rawValue.trim() !== ''
            ) {
                const parameter = `value${index++}`;

                conditions.push(`[${column}] LIKE @${parameter}`);

                request.input(
                    parameter,
                    sql.NVarChar,
                    `%${rawValue.trim()}%`
                );
            }
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(' AND ')}`
            : '';

        // Count matching records.
        const countResult = await request.query(`
            SELECT COUNT(*) AS total
            FROM ${table}
            ${whereClause};
        `);

        const total = countResult.recordset[0].total;

        // Fetch the requested page.
        const dataResult = await request
            .input('offset', sql.Int, offset)
            .input('pageSize', sql.Int, pageSize)
            .query(`
                SELECT *
                FROM ${table}
                ${whereClause}
                ORDER BY ProjectID DESC
                OFFSET @offset ROWS
                FETCH NEXT @pageSize ROWS ONLY;
            `);

        res.json({
            data: dataResult.recordset,
            total,
            page,
            pageSize,
            totalPages: Math.ceil(total / pageSize)
        });
    } catch (error) {
        console.error('Report pagination error:', error);

        res.status(error.statusCode || 500).json({
            message: error.statusCode
                ? error.message
                : 'Failed to retrieve report records.'
        });
    }
});

// GET: Search works for Single Page Report.
// Example: /api/reports/single-page/search?scheme=nhm&search=12345

router.get('/single-page/search', async (req, res) => {
    try {
        const scheme = String(req.query.scheme || '').trim().toLowerCase();
        const search = String(req.query.search || '').trim();

        if (!search) {
            return res.status(400).json({
                message: 'Please enter Work ID or Work Name.'
            });
        }

        const config = singlePageSchemeConfigs[scheme];

        if (!config) {
            return res.status(400).json({
                message: 'Invalid scheme selected.'
            });
        }

        const table = getSchemeTable(scheme);
        const pool = await getPool();
        const scope = await getReportScope(pool, req.user.userId);

        const request = pool.request();
        const conditions = [];

        applyReportScope(scope, request, conditions);

        request.input('search', sql.NVarChar(500), `%${search}%`);

        conditions.push(`
            (
                CONVERT(NVARCHAR(255), [${config.fieldToColumn.workId}])
                    LIKE @search
                OR
                [${config.fieldToColumn.nameOfWork}] LIKE @search
            )
        `);

        const result = await request.query(`
            SELECT TOP (50)
                [${config.fieldToColumn.workId}] AS workId,
                [${config.fieldToColumn.nameOfWork}] AS nameOfWork,
                [${config.fieldToColumn.district}] AS district,
                [${config.fieldToColumn.circle}] AS circle
            FROM ${table}
            WHERE ${conditions.join(' AND ')}
            ORDER BY [${config.fieldToColumn.workId}] DESC;
        `);

        res.json({
            success: true,
            works: result.recordset
        });

    } catch (error) {
        console.error('Single page report search error:', error);

        res.status(error.statusCode || 500).json({
            message: error.message || 'Failed to search works.'
        });
    }
});



// GET: List and search works for Single Page Report.
// Example:
// /api/reports/single-page/list?scheme=nhm&page=1&pageSize=20&search=WORK-1012

router.get('/single-page/list', async (req, res) => {
    try {
        const scheme = String(req.query.scheme || '').trim().toLowerCase();
        const search = String(req.query.search || '').trim();

        const page = Math.max(
            1,
            parseInt(req.query.page, 10) || 1
        );

        const pageSize = Math.min(
            100,
            Math.max(1, parseInt(req.query.pageSize, 10) || 20)
        );

        const config = singlePageSchemeConfigs[scheme];

        if (!config) {
            return res.status(400).json({
                message: 'Invalid scheme selected.'
            });
        }

        const workIdColumn = config.fieldToColumn.workId;
        const workNameColumn = config.fieldToColumn.nameOfWork;
        const districtColumn = config.fieldToColumn.district;
        const circleColumn = config.fieldToColumn.circle;

        if (!workIdColumn || !workNameColumn || !districtColumn || !circleColumn) {
            return res.status(400).json({
                message: 'Required column mapping is missing for this scheme.'
            });
        }

        const table = getSchemeTable(scheme);
        const pool = await getPool();
        const scope = await getReportScope(pool, req.user.userId);

        // -----------------------------
        // COUNT QUERY
        // -----------------------------
        const countRequest = pool.request();
        const countConditions = [];

        // Keep role-based access restrictions.
        applyReportScope(scope, countRequest, countConditions);

        if (search) {
            countRequest.input(
                'search',
                sql.NVarChar(500),
                `%${search}%`
            );

            countConditions.push(`
                (
                    CONVERT(NVARCHAR(255), [${workIdColumn}]) LIKE @search
                    OR CONVERT(NVARCHAR(MAX), [${workNameColumn}]) LIKE @search
                )
            `);
        }

        const countResult = await countRequest.query(`
            SELECT COUNT(*) AS total
            FROM ${table}
            WHERE ${countConditions.length
                ? countConditions.join(' AND ')
                : '1=1'
            };
        `);

        const total = Number(countResult.recordset[0].total);

        // -----------------------------
        // DATA QUERY
        // -----------------------------
        const dataRequest = pool.request();
        const dataConditions = [];

        // Apply the same role-based access restrictions.
        applyReportScope(scope, dataRequest, dataConditions);

        if (search) {
            dataRequest.input(
                'search',
                sql.NVarChar(500),
                `%${search}%`
            );

            dataConditions.push(`
                (
                    CONVERT(NVARCHAR(255), [${workIdColumn}]) LIKE @search
                    OR CONVERT(NVARCHAR(MAX), [${workNameColumn}]) LIKE @search
                )
            `);
        }

        dataRequest.input(
            'offset',
            sql.Int,
            (page - 1) * pageSize
        );

        dataRequest.input('pageSize', sql.Int, pageSize);

        const result = await dataRequest.query(`
            SELECT
                [${workIdColumn}] AS workId,
                [${workNameColumn}] AS nameOfWork,
                [${districtColumn}] AS district,
                [${circleColumn}] AS circle
            FROM ${table}
            WHERE ${dataConditions.length
                ? dataConditions.join(' AND ')
                : '1=1'
            }
            ORDER BY [${workIdColumn}]
            OFFSET @offset ROWS
            FETCH NEXT @pageSize ROWS ONLY;
        `);

        res.json({
            success: true,
            works: result.recordset,
            pagination: {
                page,
                pageSize,
                total,
                totalPages: Math.ceil(total / pageSize)
            }
        });

    } catch (error) {
        console.error('Single page report list error:', error);

        res.status(error.statusCode || 500).json({
            message: error.message || 'Failed to fetch work list.'
        });
    }
});


// GET: Fetch selected work details for Marathi report.
// Example: /api/reports/single-page/12345?scheme=nhm

router.get('/single-page/:workId', async (req, res) => {
    try {
        const scheme = String(req.query.scheme || '').trim().toLowerCase();
        const workId = String(req.params.workId || '').trim();

        if (!workId) {
            return res.status(400).json({
                message: 'Work ID is required.'
            });
        }

        const config = singlePageSchemeConfigs[scheme];

        if (!config) {
            return res.status(400).json({
                message: 'Invalid scheme selected.'
            });
        }

        const table = getSchemeTable(scheme);
        const pool = await getPool();
        const scope = await getReportScope(pool, req.user.userId);

        const availableFields = await getSinglePageReportColumns(
            pool,
            table,
            config
        );

        const selectColumns = availableFields.map(({ field, column }) => {
            if (!column) {
                return `CAST(NULL AS NVARCHAR(MAX)) AS [${field}]`;
            }

            return `[${column}] AS [${field}]`;
        });

        const request = pool.request();
        const conditions = [];

        applyReportScope(scope, request, conditions);

        request.input('workId', sql.NVarChar(255), workId);

        conditions.push(`
            CONVERT(NVARCHAR(255), [${config.fieldToColumn.workId}]) = @workId
        `);

        const result = await request.query(`
            SELECT TOP (1)
                ${selectColumns.join(',\n                ')}
            FROM ${table}
            WHERE ${conditions.join(' AND ')};
        `);

        if (!result.recordset.length) {
            return res.status(404).json({
                message: 'Work not found or you are not authorized to view this work.'
            });
        }

        res.json({
            success: true,
            scheme,
            work: result.recordset[0]
        });

    } catch (error) {
        console.error('Single page report details error:', error);

        res.status(error.statusCode || 500).json({
            message: error.message || 'Failed to fetch work report details.'
        });
    }
});

export default router;
