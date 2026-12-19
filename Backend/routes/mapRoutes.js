
import express from 'express';
import { getPool, sql } from '../config/db.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import {
    getReportScope,
    applyReportScope
} from '../middleware/workAccess.js';

const router = express.Router();

router.use(authenticateToken);

const schemeTables = {
    nhm: 'NHM',
    '15th-finance': '15th_Finance',
    'pm-abhim': 'PM-ABHIM',
    pmjvk: 'PMJVK',
    ayush: 'AYUSH',
    adb: 'ADB',
    ndb: 'NDB'
};

const schemeNames = {
    nhm: 'NHM',
    '15th-finance': '15th Finance',
    'pm-abhim': 'PM-ABHIM',
    pmjvk: 'PMJVK',
    ayush: 'AYUSH',
    adb: 'ADB',
    ndb: 'NDB'
};

const normalizeDistrict = (name) =>
    String(name || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');


// GET: District locations and scheme-wise work counts
router.get('/districts', async (req, res) => {
    try {
        const pool = await getPool();
        const scope = await getReportScope(pool, req.user.userId);

        const masterResult = await pool.request().query(`
            SELECT
                DistrictID,
                DistrictName,
                Latitude,
                Longitude
            FROM dbo.DistrictMaster;
        `);

        const districtData = new Map();

        for (const district of masterResult.recordset) {
            districtData.set(
                normalizeDistrict(district.DistrictName),
                {
                    districtId: district.DistrictID,
                    districtName: district.DistrictName,
                    latitude: Number(district.Latitude),
                    longitude: Number(district.Longitude),
                    totalWorks: 0,
                    completed: 0,
                    inProgress: 0,
                    notStarted: 0,
                    cancelled: 0,
                    schemeCounts: {}
                }
            );
        }

        const unmatchedDistricts = [];

        for (const [scheme, tableName] of Object.entries(schemeTables)) {
            const request = pool.request();
            const conditions = [];

            applyReportScope(scope, request, conditions);

            conditions.push(`
                [District] IS NOT NULL
                AND LTRIM(RTRIM([District])) <> ''
            `);

            const result = await request.query(`
                SELECT
                    LTRIM(RTRIM([District])) AS district,
                    COUNT(*) AS totalWorks,

                    SUM(CASE
                        WHEN UPPER(LTRIM(RTRIM(ISNULL(
                            [ActualStatus], ''
                        )))) LIKE '%COMPLET%'
                        THEN 1 ELSE 0
                    END) AS completed,

                    SUM(CASE
                        WHEN UPPER(LTRIM(RTRIM(ISNULL(
                            [ActualStatus], ''
                        )))) LIKE '%PROGRESS%'
                        OR UPPER(LTRIM(RTRIM(ISNULL(
                            [ActualStatus], ''
                        )))) LIKE '%ONGOING%'
                        THEN 1 ELSE 0
                    END) AS inProgress,

                    SUM(CASE
                        WHEN UPPER(LTRIM(RTRIM(ISNULL(
                            [ActualStatus], ''
                        )))) LIKE '%NOT STARTED%'
                        THEN 1 ELSE 0
                    END) AS notStarted,

                    SUM(CASE
                        WHEN UPPER(LTRIM(RTRIM(ISNULL(
                            [ActualStatus], ''
                        )))) LIKE '%CANCEL%'
                        THEN 1 ELSE 0
                    END) AS cancelled

                FROM [dbo].[${tableName}]
                WHERE ${conditions.join(' AND ')}
                GROUP BY LTRIM(RTRIM([District]));
            `);

            for (const row of result.recordset) {
                const key = normalizeDistrict(row.district);
                const district = districtData.get(key);

                if (!district) {
                    unmatchedDistricts.push({
                        scheme,
                        districtName: row.district,
                        totalWorks: Number(row.totalWorks)
                    });
                    continue;
                }

                const count = Number(row.totalWorks) || 0;

                district.totalWorks += count;
                district.completed += Number(row.completed) || 0;
                district.inProgress += Number(row.inProgress) || 0;
                district.notStarted += Number(row.notStarted) || 0;
                district.cancelled += Number(row.cancelled) || 0;

                district.schemeCounts[scheme] = count;
            }
        }

        const districts = Array.from(districtData.values())
            .filter(district => district.totalWorks > 0);

        res.json({
            success: true,
            data: districts,
            unmatchedDistricts
        });

    } catch (error) {
        console.error('Maharashtra map districts error:', error);

        res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || 'Unable to load map districts.'
        });
    }
});


// GET: All columns for works in a selected district

router.get('/districts/:districtName/works', async (req, res) => {
    try {
        const districtName = String(req.params.districtName || '').trim();
        const schemeFilter = String(req.query.scheme || 'all').trim().toLowerCase();
        const search = String(req.query.search || '').trim();

        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize, 10) || 20));

        if (!districtName) {
            return res.status(400).json({
                success: false,
                message: 'District name is required.'
            });
        }

        const selectedSchemes = schemeFilter === 'all'
            ? Object.keys(schemeTables)
            : [schemeFilter];

        if (selectedSchemes.some(scheme => !schemeTables[scheme])) {
            return res.status(400).json({
                success: false,
                message: 'Invalid scheme selected.'
            });
        }

        const pool = await getPool();
        const scope = await getReportScope(pool, req.user.userId);

        const allWorks = [];

        for (const scheme of selectedSchemes) {
            const tableName = schemeTables[scheme];

            const request = pool.request();
            const conditions = [];

            applyReportScope(scope, request, conditions);

            request.input('districtName', sql.NVarChar(150), districtName);

            conditions.push(`
                LTRIM(RTRIM([District])) = LTRIM(RTRIM(@districtName))
            `);

            if (search) {
                request.input('search', sql.NVarChar(500), `%${search}%`);

                conditions.push(`
                    (
                        CONVERT(NVARCHAR(255), [workId]) LIKE @search
                        OR CONVERT(NVARCHAR(MAX), [NameOfWork]) LIKE @search
                    )
                `);
            }

            const result = await request.query(`
                SELECT *
                FROM [dbo].[${tableName}]
                WHERE ${conditions.join(' AND ')};
            `);

            result.recordset.forEach(work => {
                allWorks.push({
                    Scheme: schemeNames[scheme],
                    ...work
                });
            });
        }

        // Sort records by Work ID, descending.
        allWorks.sort((a, b) =>
            String(b.workId || '').localeCompare(String(a.workId || ''), undefined, {
                numeric: true
            })
        );

        const total = allWorks.length;
        const totalPages = Math.ceil(total / pageSize);
        const startIndex = (page - 1) * pageSize;

        const paginatedWorks = allWorks.slice(
            startIndex,
            startIndex + pageSize
        );

        // Build columns from actual database records.
        const columns = [
            ...new Set(allWorks.flatMap(work => Object.keys(work)))
        ];

        res.json({
            success: true,
            district: districtName,
            scheme: schemeFilter,
            columns,
            data: paginatedWorks,
            pagination: {
                page,
                pageSize,
                total,
                totalPages
            }
        });

    } catch (error) {
        console.error('District works API error:', error);

        res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || 'Unable to fetch district works.'
        });
    }
});


export default router;
