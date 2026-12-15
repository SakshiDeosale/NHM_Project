import express from 'express';
import { getPool, sql } from '../config/db.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(authenticateToken);

// Allowed scheme tables
const schemeTables = {
    nhm: 'NHM',
    '15th-finance': '15th_Finance',
    'pm-abhim': 'PM-ABHIM',
    pmjvk: 'PMJVK',
    ayush: 'AYUSH',
    adb: 'ADB',
    ndb: 'NDB'
};

const schemeLabels = {
    nhm: 'NHM',
    '15th-finance': '15th Finance',
    'pm-abhim': 'PM-ABHIM',
    pmjvk: 'PMJVK',
    ayush: 'AYUSH',
    adb: 'ADB',
    ndb: 'NDB'
};

function getSelectedSchemes(value) {
    const scheme = String(value || 'all').trim().toLowerCase();

    if (scheme === 'all') {
        return Object.keys(schemeTables);
    }

    if (!schemeTables[scheme]) {
        const error = new Error('Invalid scheme selected.');
        error.statusCode = 400;
        throw error;
    }

    return [scheme];
}

// Get logged-in user's role and assigned scope
async function getReportScope(pool, userId) {
    const result = await pool.request()
        .input('UserID', sql.Int, userId)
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
        const error = new Error('User account is inactive or unavailable.');
        error.statusCode = 403;
        throw error;
    }

    const role = String(user.Designation || '').trim().toLowerCase();

    const name = [
        user.FirstName,
        user.MiddleName,
        user.Surname
    ]
        .filter(value => value && String(value).trim())
        .map(value => String(value).trim())
        .join(' ');

    if (role === 'superintending engineer') {
        return { role, name, circle: null, district: null };
    }

    const circleRoles = [
        'executive engineer',
        'deputy engineer',
        'junior engineer'
    ];

    if (circleRoles.includes(role) || ['mla', 'mp', 'contractor'].includes(role)) {
        return {
            role,
            name,
            circle: user.Circle ? String(user.Circle).trim() : null,
            district: user.District ? String(user.District).trim() : null
        };
    }

    const error = new Error('This role is not authorized to view charts.');
    error.statusCode = 403;
    throw error;
}

// Apply role-based access restrictions
function addScopeConditions(scope, request, conditions) {
    if (scope.role === 'superintending engineer') return;

    const addNameCondition = columns => {
        if (!scope.name) {
            const error = new Error("The logged-in user's name is missing.");
            error.statusCode = 403;
            throw error;
        }

        request.input('assignedName', sql.NVarChar(255), scope.name);

        conditions.push(
            `(${columns.map(column =>
                `LTRIM(RTRIM([${column}])) = @assignedName`
            ).join(' OR ')})`
        );
    };

    if (scope.role === 'executive engineer') {
        const access = [];

        if (scope.circle) {
            request.input('assignedCircle', sql.NVarChar(255), scope.circle);
            access.push('[Circle] = @assignedCircle');
        }

        if (scope.name) {
            request.input('assignedName', sql.NVarChar(255), scope.name);
            access.push('LTRIM(RTRIM([EEName])) = @assignedName');
        }

        if (!access.length) {
            const error = new Error('No Circle or name is assigned to this user.');
            error.statusCode = 403;
            throw error;
        }

        conditions.push(`(${access.join(' OR ')})`);
        return;
    }

    if (scope.role === 'deputy engineer' || scope.role === 'junior engineer') {
        const access = [];

        const nameColumn = scope.role === 'deputy engineer'
            ? 'DEName'
            : 'JEName';

        if (scope.district) {
            request.input('assignedDistrict', sql.NVarChar(255), scope.district);
            access.push('[District] = @assignedDistrict');
        }

        if (scope.name) {
            request.input('assignedName', sql.NVarChar(255), scope.name);
            access.push(`LTRIM(RTRIM([${nameColumn}])) = @assignedName`);
        }

        if (!access.length) {
            const error = new Error('No District or name is assigned to this user.');
            error.statusCode = 403;
            throw error;
        }

        conditions.push(`(${access.join(' OR ')})`);
        return;
    }

    if (scope.role === 'mla') {
        addNameCondition(['MLAName']);
        return;
    }

    if (scope.role === 'mp') {
        addNameCondition(['MPName']);
        return;
    }

    if (scope.role === 'contractor') {
        addNameCondition([
            'Contractor',
            'ElectricalContractor',
            'FurnitureContractor'
        ]);
        return;
    }

    const error = new Error('This role is not authorized to view charts.');
    error.statusCode = 403;
    throw error;
}

// Apply selected dashboard filters
function addSelectedFilters(req, request, conditions) {
    const filters = [
        ['circle', 'Circle'],
        ['district', 'District'],
        ['approvalYear', 'YearOfApproval']
    ];

    filters.forEach(([queryKey, column]) => {
        const value = String(req.query[queryKey] || '').trim();

        if (value) {
            const parameter = `selected_${queryKey}`;

            request.input(parameter, sql.NVarChar(255), value);

            conditions.push(
                `CONVERT(NVARCHAR(255), [${column}]) = @${parameter}`
            );
        }
    });
}

function emptyCharts() {
    return {
        workStatus: [],
        districtWorks: [],
        circleWorks: [],
        schemeWorks: [],
        approvalYearTrend: [],
        districtCost: [],
        circleCost: [],
        contractorWorks: [],
        monthlyProgress: [],
        districtStatus: []
    };
}

function addGroupedRows(target, rows, labelKey = 'label', valueKey = 'value') {
    rows.forEach(row => {
        const label = String(row[labelKey] ?? 'Unknown').trim() || 'Unknown';

        const existing = target.find(item => item.label === label);

        if (existing) {
            existing.value += Number(row[valueKey]) || 0;
        } else {
            target.push({
                label,
                value: Number(row[valueKey]) || 0
            });
        }
    });
}

function addCostRows(target, rows) {
    rows.forEach(row => {
        const label = String(row.label ?? 'Unknown').trim() || 'Unknown';

        const existing = target.find(item => item.label === label);
        const value = Number(row.value) || 0;

        if (existing) {
            existing.value += value;
        } else {
            target.push({ label, value });
        }
    });
}

// GET: Dashboard chart data
router.get('/dashboard', async (req, res) => {
    try {
        const selectedSchemes = getSelectedSchemes(req.query.scheme);

        const pool = await getPool();

        const scope = await getReportScope(
            pool,
            req.user.userId
        );

        const charts = emptyCharts();

        const summary = {
            totalWorks: 0,
            completedWorks: 0,
            inProgressWorks: 0,
            totalProjectCost: 0
        };

        const filterSets = {
            circles: new Set(),
            districts: new Set(),
            approvalYears: new Set()
        };

        for (const scheme of selectedSchemes) {
            const tableName = schemeTables[scheme];

            const table = `[dbo].[${tableName}]`;

            const request = pool.request();
            const conditions = [];

            addScopeConditions(scope, request, conditions);
            addSelectedFilters(req, request, conditions);

            const whereClause = conditions.length
                ? `WHERE ${conditions.join(' AND ')}`
                : '';

            // All scheme tables use the same column mapping.
            const result = await request.query(`

                -- Summary cards
                SELECT
                    COUNT_BIG(*) AS totalWorks,

                    SUM(CASE
                        WHEN LOWER(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [ActualStatus])
                        ))) IN ('completed', 'complete', 'पूर्ण')
                        THEN 1 ELSE 0
                    END) AS completedWorks,

                    SUM(CASE
                        WHEN [ActualStatus] IS NOT NULL
                        AND LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [ActualStatus])
                        )) <> ''
                        AND LOWER(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [ActualStatus])
                        ))) NOT IN ('completed', 'complete', 'पूर्ण')
                        THEN 1 ELSE 0
                    END) AS inProgressWorks,

                    SUM(COALESCE(
                        TRY_CONVERT(DECIMAL(18,2),
                            REPLACE(
                                CONVERT(NVARCHAR(100), [ProjectCost]),
                                ',',
                                ''
                            )
                        ),
                        0
                    )) AS totalProjectCost

                FROM ${table}
                ${whereClause};


                -- 1. Work Status
                SELECT
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [ActualStatus])
                        )), ''),
                        'Not specified'
                    ) AS label,

                    COUNT_BIG(*) AS value

                FROM ${table}
                ${whereClause}

                GROUP BY
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [ActualStatus])
                        )), ''),
                        'Not specified'
                    );


                -- 2. District-wise Works
                SELECT
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [District])
                        )), ''),
                        'Not specified'
                    ) AS label,

                    COUNT_BIG(*) AS value

                FROM ${table}
                ${whereClause}

                GROUP BY
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [District])
                        )), ''),
                        'Not specified'
                    );


                -- 3. Circle-wise Works
                SELECT
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [Circle])
                        )), ''),
                        'Not specified'
                    ) AS label,

                    COUNT_BIG(*) AS value

                FROM ${table}
                ${whereClause}

                GROUP BY
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [Circle])
                        )), ''),
                        'Not specified'
                    );


                -- 5. Approval Year Trend
                SELECT
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [YearOfApproval])
                        )), ''),
                        'Not specified'
                    ) AS label,

                    COUNT_BIG(*) AS value

                FROM ${table}
                ${whereClause}

                GROUP BY
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [YearOfApproval])
                        )), ''),
                        'Not specified'
                    );


                -- 6. District-wise Project Cost
                SELECT
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [District])
                        )), ''),
                        'Not specified'
                    ) AS label,

                    SUM(COALESCE(
                        TRY_CONVERT(DECIMAL(18,2),
                            REPLACE(
                                CONVERT(NVARCHAR(100), [ProjectCost]),
                                ',',
                                ''
                            )
                        ),
                        0
                    )) AS value

                FROM ${table}
                ${whereClause}

                GROUP BY
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [District])
                        )), ''),
                        'Not specified'
                    );


                -- 7. Circle-wise Project Cost
                SELECT
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [Circle])
                        )), ''),
                        'Not specified'
                    ) AS label,

                    SUM(COALESCE(
                        TRY_CONVERT(DECIMAL(18,2),
                            REPLACE(
                                CONVERT(NVARCHAR(100), [ProjectCost]),
                                ',',
                                ''
                            )
                        ),
                        0
                    )) AS value

                FROM ${table}
                ${whereClause}

                GROUP BY
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [Circle])
                        )), ''),
                        'Not specified'
                    );


                -- 8. Contractor-wise Works
                SELECT
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [Contractor])
                        )), ''),
                        'Not specified'
                    ) AS label,

                    COUNT_BIG(*) AS value

                FROM ${table}
                ${whereClause}

                GROUP BY
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [Contractor])
                        )), ''),
                        'Not specified'
                    );


                -- 9. Monthly AA Work Trend
                -- Uses Administrative Approval Date (AADate).
                SELECT
                    CONVERT(
                        CHAR(7),
                        TRY_CONVERT(DATE, [AADate]),
                        126
                    ) AS label,

                    COUNT_BIG(*) AS value

                FROM ${table}
                ${whereClause}
                ${conditions.length ? 'AND' : 'WHERE'}
                    TRY_CONVERT(DATE, [AADate]) IS NOT NULL

                GROUP BY
                    CONVERT(
                        CHAR(7),
                        TRY_CONVERT(DATE, [AADate]),
                        126
                    );


                -- 10. Work Status by District
                SELECT
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [District])
                        )), ''),
                        'Not specified'
                    ) AS district,

                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [ActualStatus])
                        )), ''),
                        'Not specified'
                    ) AS status,

                    COUNT_BIG(*) AS value

                FROM ${table}
                ${whereClause}

                GROUP BY
                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [District])
                        )), ''),
                        'Not specified'
                    ),

                    COALESCE(
                        NULLIF(LTRIM(RTRIM(
                            CONVERT(NVARCHAR(255), [ActualStatus])
                        )), ''),
                        'Not specified'
                    );


                -- Filter dropdown options
                SELECT DISTINCT
                    NULLIF(LTRIM(RTRIM(
                        CONVERT(NVARCHAR(255), [Circle])
                    )), '') AS circle,

                    NULLIF(LTRIM(RTRIM(
                        CONVERT(NVARCHAR(255), [District])
                    )), '') AS district,

                    NULLIF(LTRIM(RTRIM(
                        CONVERT(NVARCHAR(255), [YearOfApproval])
                    )), '') AS approvalYear

                FROM ${table}
                ${whereClause};

            `);

            const sets = result.recordsets || [];

            const totals = sets[0]?.[0] || {};

            summary.totalWorks += Number(totals.totalWorks) || 0;
            summary.completedWorks += Number(totals.completedWorks) || 0;
            summary.inProgressWorks += Number(totals.inProgressWorks) || 0;
            summary.totalProjectCost += Number(totals.totalProjectCost) || 0;

            // Combine data from all selected schemes.
            addGroupedRows(charts.workStatus, sets[1] || []);
            addGroupedRows(charts.districtWorks, sets[2] || []);
            addGroupedRows(charts.circleWorks, sets[3] || []);
            addGroupedRows(charts.approvalYearTrend, sets[4] || []);

            addCostRows(charts.districtCost, sets[5] || []);
            addCostRows(charts.circleCost, sets[6] || []);

            addGroupedRows(charts.contractorWorks, sets[7] || []);

            // Monthly AA date trend
            (sets[8] || []).forEach(row => {
                if (!row.label) return;

                const existing = charts.monthlyProgress.find(
                    item => item.label === row.label
                );

                if (existing) {
                    existing.value += Number(row.value) || 0;
                } else {
                    charts.monthlyProgress.push({
                        label: row.label,
                        value: Number(row.value) || 0
                    });
                }
            });

            // District and status combinations
            (sets[9] || []).forEach(row => {
                const district = String(
                    row.district || 'Not specified'
                ).trim();

                const status = String(
                    row.status || 'Not specified'
                ).trim();

                const existing = charts.districtStatus.find(
                    item =>
                        item.label === district &&
                        item.status === status
                );

                if (existing) {
                    existing.value += Number(row.value) || 0;
                } else {
                    charts.districtStatus.push({
                        label: district,
                        status,
                        value: Number(row.value) || 0
                    });
                }
            });

            // Dropdown values
            (sets[10] || []).forEach(row => {
                if (row.circle) {
                    filterSets.circles.add(String(row.circle));
                }

                if (row.district) {
                    filterSets.districts.add(String(row.district));
                }

                if (row.approvalYear) {
                    filterSets.approvalYears.add(String(row.approvalYear));
                }
            });

            // 4. Scheme-wise Works
            charts.schemeWorks.push({
                label: schemeLabels[scheme],
                value: Number(totals.totalWorks) || 0
            });
        }

        // Sort chart data
        const sortByLabel = rows => rows.sort((a, b) =>
            String(a.label).localeCompare(
                String(b.label),
                undefined,
                { numeric: true }
            )
        );

        [
            charts.workStatus,
            charts.districtWorks,
            charts.circleWorks,
            charts.schemeWorks,
            charts.approvalYearTrend,
            charts.districtCost,
            charts.circleCost,
            charts.contractorWorks,
            charts.monthlyProgress
        ].forEach(sortByLabel);

        charts.districtStatus.sort((a, b) =>
            a.label.localeCompare(b.label) ||
            a.status.localeCompare(b.status)
        );

        res.json({
            summary,

            filters: {
                circles: [...filterSets.circles].sort(),
                districts: [...filterSets.districts].sort(),
                approvalYears: [...filterSets.approvalYears].sort()
            },

            charts
        });

    } catch (error) {
        console.error('Charts dashboard error:', error);

        res.status(error.statusCode || 500).json({
            message: error.message || 'Failed to load chart data.'
        });
    }
});

export default router;