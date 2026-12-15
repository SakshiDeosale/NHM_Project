
import express from 'express';
import multer from 'multer';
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

// Scheme configurations
const schemeConfigs = {
    nhm: nhmConfig,
    '15th-finance': fifteenthFinanceConfig,
    '15th-fc': fifteenthFinanceConfig,
    'pm-abhim': pmAbhimConfig,
    pmjvk: pmjvkConfig,
    ayush: ayushConfig,
    adb: adbConfig,
    ndb: ndbConfig
};

const schemeTables = {
    nhm: 'NHM',
    '15th-finance': '15th_Finance',
    '15th-fc': '15th_Finance',
    'pm-abhim': 'PM-ABHIM',
    pmjvk: 'PMJVK',
    ayush: 'AYUSH',
    adb: 'ADB',
    ndb: 'NDB'
};

const allowedCategories = [
    'Physical Site Photo',
    'Work Order',
    'Tender Document',
    'AA Order',
    'BOQ',
    'Other Documents'
];

const allowedMimeTypes = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
];

// Multer configuration
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 10
    },
    fileFilter: (req, file, cb) => {
        if (allowedMimeTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Unsupported file type.'));
        }
    }
});

// Get user's role and assigned scope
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

    if (!user || (user.IsActive !== true && user.IsActive !== 1)) {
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
        return {
            role,
            name,
            designation: user.Designation,
            circle: null,
            district: null
        };
    }

    if ([
        'executive engineer',
        'deputy engineer',
        'junior engineer',
        'mla',
        'mp',
        'contractor'
    ].includes(role)) {
        return {
            role,
            name,
            designation: user.Designation,
            circle: user.Circle ? String(user.Circle).trim() : null,
            district: user.District ? String(user.District).trim() : null
        };
    }

    const error = new Error('This role is not authorized.');
    error.statusCode = 403;
    throw error;
}

// Apply the same report access restrictions
function applyReportScope(scope, request, conditions) {
    if (scope.role === 'superintending engineer') return;

    const addNameCondition = (columns) => {
        if (!scope.name) {
            const error = new Error('Logged-in user name is missing.');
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
            const error = new Error('No Circle or name is assigned.');
            error.statusCode = 403;
            throw error;
        }

        conditions.push(`(${access.join(' OR ')})`);
        return;
    }

    if (
        scope.role === 'deputy engineer' ||
        scope.role === 'junior engineer'
    ) {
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
            const error = new Error('No District or name is assigned.');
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

    const error = new Error('Unauthorized access.');
    error.statusCode = 403;
    throw error;
}

// Helper: verify work and retrieve its actual name
async function getAuthorizedWork(pool, scheme, workId, scope) {
    const config = schemeConfigs[scheme];
    const tableName = schemeTables[scheme];

    if (!config || !tableName) {
        const error = new Error('Invalid scheme selected.');
        error.statusCode = 400;
        throw error;
    }

    const fields = config.fieldToColumn;

    if (!fields.workId || !fields.nameOfWork) {
        const error = new Error('Work ID or Work Name mapping is missing.');
        error.statusCode = 500;
        throw error;
    }

    const table = `[dbo].[${tableName}]`;
    const request = pool.request();
    const conditions = [];

    applyReportScope(scope, request, conditions);

    request.input('workId', sql.NVarChar(255), workId);

    conditions.push(
        `CONVERT(NVARCHAR(255), [${fields.workId}]) = @workId`
    );

    const result = await request.query(`
        SELECT TOP (1)
            [${fields.workId}] AS workId,
            [${fields.nameOfWork}] AS workName
        FROM ${table}
        WHERE ${conditions.join(' AND ')};
    `);

    if (!result.recordset.length) {
        const error = new Error(
            'Work not found or you are not authorized to access it.'
        );
        error.statusCode = 404;
        throw error;
    }

    return result.recordset[0];
}

// POST: Upload multiple documents
router.post('/upload', upload.array('files', 10), async (req, res) => {
    let transaction;

    try {
        const scheme = String(req.body.scheme || '').trim().toLowerCase();
        const workId = String(req.body.workId || '').trim();
        const category = String(req.body.category || '').trim();

        if (!scheme || !workId || !category) {
            return res.status(400).json({
                message: 'Scheme, Work ID and Category are required.'
            });
        }

        if (!allowedCategories.includes(category)) {
            return res.status(400).json({
                message: 'Invalid document category.'
            });
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                message: 'Please select at least one file.'
            });
        }

        const pool = await getPool();
        const scope = await getReportScope(pool, req.user.userId);

        // Uploader details come from dbo.Users for the authenticated user.
        const uploader = {
            UserID: req.user.userId,
            UploadedByName: scope.name,
            UploadedByRole: scope.designation
        };

        if (!uploader.UploadedByName || !uploader.UploadedByRole) {
            return res.status(403).json({
                success: false,
                message: 'Logged-in user name or designation is missing.'
            });
        }

        // Verify work against the selected scheme table.
        // Never trust Work Name sent by the frontend.
        const work = await getAuthorizedWork(
            pool,
            scheme,
            workId,
            scope
        );

        transaction = new sql.Transaction(pool);
        await transaction.begin();

        for (const file of req.files) {
            await new sql.Request(transaction)
                .input('Scheme', sql.NVarChar(50), scheme)
                .input('WorkID', sql.NVarChar(100), workId)
                .input('WorkName', sql.NVarChar(500), work.workName)
                .input('Category', sql.NVarChar(100), category)
                .input('FileName', sql.NVarChar(255), file.originalname)
                .input('FileType', sql.NVarChar(150), file.mimetype)
                .input('FileSize', sql.BigInt, file.size)
                .input('FileData', sql.VarBinary(sql.MAX), file.buffer)
                .input('UploadedBy', sql.Int, uploader.UserID)
                .input('UploadedByName', sql.NVarChar(200), uploader.UploadedByName)
                .input('UploadedByRole', sql.NVarChar(100), uploader.UploadedByRole)
                .query(`
                    INSERT INTO dbo.WorkDocuments
                    (
                        Scheme, WorkID, WorkName, Category,
                        FileName, FileType, FileSize,
                        FileData, UploadedBy, UploadedByName, UploadedByRole
                    )
                    VALUES
                    (
                        @Scheme, @WorkID, @WorkName, @Category,
                        @FileName, @FileType, @FileSize,
                        @FileData, @UploadedBy, @UploadedByName, @UploadedByRole
                    );
                `);
        }

        await transaction.commit();
        transaction = null;

        res.status(201).json({
            success: true,
            message: 'Documents uploaded successfully.',
            uploadedCount: req.files.length
        });

    } catch (error) {
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error('Document rollback error:', rollbackError);
            }
        }

        console.error('Document upload error:', error);

        res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || 'Document upload failed.'
        });
    }
});

// GET: List document metadata for a selected work
router.get('/', async (req, res) => {
    try {
        const scheme = String(req.query.scheme || '').trim().toLowerCase();
        const workId = String(req.query.workId || '').trim();

        if (!scheme || !workId) {
            return res.status(400).json({
                message: 'Scheme and Work ID are required.'
            });
        }

        const pool = await getPool();
        const scope = await getReportScope(pool, req.user.userId);

        await getAuthorizedWork(pool, scheme, workId, scope);

        const result = await pool.request()
            .input('Scheme', sql.NVarChar(50), scheme)
            .input('WorkID', sql.NVarChar(100), workId)
            .query(`
                SELECT
                    DocumentID,
                    Scheme,
                    WorkID,
                    WorkName,
                    Category,
                    FileName,
                    FileType,
                    FileSize,
                    UploadedBy,
                    UploadedByName,
                    UploadedByRole,
                    UploadedAt
                FROM dbo.WorkDocuments
                WHERE Scheme = @Scheme
                  AND WorkID = @WorkID
                  AND IsDeleted = 0
                ORDER BY UploadedAt DESC;
            `);

        res.json({
            success: true,
            documents: result.recordset
        });

    } catch (error) {
        console.error('Fetch documents error:', error);

        res.status(error.statusCode || 500).json({
            message: error.message || 'Unable to fetch documents.'
        });
    }
});


// GET: Fetch all images for a district across all schemes
router.get('/district/:districtName/images', async (req, res) => {
    try {
        const districtName = String(req.params.districtName || '').trim();

        if (!districtName) {
            return res.status(400).json({
                success: false,
                message: 'District name is required.'
            });
        }

        const pool = await getPool();
        const scope = await getReportScope(pool, req.user.userId);

        const schemes = [
            { key: 'nhm', label: 'NHM', stored: ['nhm'] },
            { key: '15th-finance', label: '15th Finance', stored: ['15th-finance', '15th-fc'] },
            { key: 'pm-abhim', label: 'PM-ABHIM', stored: ['pm-abhim'] },
            { key: 'pmjvk', label: 'PMJVK', stored: ['pmjvk'] },
            { key: 'ayush', label: 'AYUSH', stored: ['ayush'] },
            { key: 'adb', label: 'ADB', stored: ['adb'] },
            { key: 'ndb', label: 'NDB', stored: ['ndb'] }
        ];

        const allImages = [];

        for (const scheme of schemes) {
            const config = schemeConfigs[scheme.key];
            const tableName = schemeTables[scheme.key];
            const workIdColumn = config?.fieldToColumn?.workId;

            if (!tableName || !workIdColumn) continue;

            const request = pool.request();

            request.input('DistrictName', sql.NVarChar(255), districtName);
            request.input('SchemeLabel', sql.NVarChar(100), scheme.label);

            const conditions = [];
            applyReportScope(scope, request, conditions);

            const scopeCondition = conditions.length
                ? `AND ${conditions.join(' AND ')}`
                : '';

            const schemeParams = scheme.stored.map((value, index) => {
                const param = `scheme${index}`;
                request.input(param, sql.NVarChar(50), value);
                return `@${param}`;
            });

            const result = await request.query(`
                SELECT
                    d.DocumentID,
                    @SchemeLabel AS SchemeLabel,
                    d.Scheme,
                    d.WorkID,
                    d.WorkName,
                    d.Category,
                    d.FileName,
                    d.FileType,
                    d.FileSize,
                    d.UploadedAt,
                    d.UploadedByName,
                    d.UploadedByRole
                FROM dbo.WorkDocuments d
                WHERE d.Scheme IN (${schemeParams.join(', ')})
                  AND d.IsDeleted = 0
                  AND d.FileType LIKE 'image/%'
                  AND EXISTS (
                      SELECT 1
                      FROM [dbo].[${tableName}] w
                      WHERE CONVERT(NVARCHAR(255), w.[${workIdColumn}]) = d.WorkID
                        AND LTRIM(RTRIM(w.[District])) = @DistrictName
                        ${scopeCondition}
                  )
                ORDER BY d.UploadedAt DESC;
            `);

            allImages.push(...result.recordset);
        }

        res.json({
            success: true,
            district: districtName,
            totalImages: allImages.length,
            images: allImages
        });

    } catch (error) {
        console.error('District images fetch error:', error);

        res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || 'Unable to fetch district images.'
        });
    }
});


// GET: Download or preview a document
router.get('/:id/download', async (req, res) => {
    try {
        const documentId = Number(req.params.id);

        if (!Number.isInteger(documentId) || documentId <= 0) {
            return res.status(400).send('Invalid document ID.');
        }

        const pool = await getPool();

        const result = await pool.request()
            .input('DocumentID', sql.Int, documentId)
            .query(`
                SELECT
                    DocumentID,
                    Scheme,
                    WorkID,
                    FileName,
                    FileType,
                    FileData
                FROM dbo.WorkDocuments
                WHERE DocumentID = @DocumentID
                  AND IsDeleted = 0;
            `);

        const document = result.recordset[0];

        if (!document) {
            return res.status(404).send('Document not found.');
        }

        const scope = await getReportScope(pool, req.user.userId);

        await getAuthorizedWork(
            pool,
            document.Scheme,
            document.WorkID,
            scope
        );

        res.setHeader('Content-Type', document.FileType);
        res.setHeader(
            'Content-Disposition',
            `inline; filename*=UTF-8''${encodeURIComponent(document.FileName)}`
        );
        res.setHeader('X-Content-Type-Options', 'nosniff');

        res.send(document.FileData);

    } catch (error) {
        console.error('Document download error:', error);

        res.status(error.statusCode || 500).send(
            error.message || 'Unable to retrieve document.'
        );
    }
});

// DELETE: Soft-delete a document
router.delete('/:id', async (req, res) => {
    try {
        const documentId = Number(req.params.id);

        if (!Number.isInteger(documentId) || documentId <= 0) {
            return res.status(400).json({
                message: 'Invalid document ID.'
            });
        }

        const pool = await getPool();

        const result = await pool.request()
            .input('DocumentID', sql.Int, documentId)
            .query(`
                SELECT Scheme, WorkID
                FROM dbo.WorkDocuments
                WHERE DocumentID = @DocumentID
                  AND IsDeleted = 0;
            `);

        const document = result.recordset[0];

        if (!document) {
            return res.status(404).json({
                message: 'Document not found.'
            });
        }

        const scope = await getReportScope(pool, req.user.userId);

        await getAuthorizedWork(
            pool,
            document.Scheme,
            document.WorkID,
            scope
        );

        await pool.request()
            .input('DocumentID', sql.Int, documentId)
            .query(`
                UPDATE dbo.WorkDocuments
                SET IsDeleted = 1
                WHERE DocumentID = @DocumentID;
            `);

        res.json({
            success: true,
            message: 'Document deleted successfully.'
        });

    } catch (error) {
        console.error('Delete document error:', error);

        res.status(error.statusCode || 500).json({
            message: error.message || 'Unable to delete document.'
        });
    }
});

// GET: Fetch all uploaded images for a selected scheme
router.get('/all', async (req, res) => {
    try {
        const scheme = String(req.query.scheme || '')
            .trim()
            .toLowerCase();

        const config = schemeConfigs[scheme];
        const tableName = schemeTables[scheme];

        if (!scheme || !config || !tableName) {
            return res.status(400).json({
                message: 'Invalid scheme selected.'
            });
        }

        const workIdColumn = config.fieldToColumn.workId;

        if (!workIdColumn) {
            return res.status(400).json({
                message: 'Work ID mapping is missing.'
            });
        }

        const pool = await getPool();

        // Get logged-in user's access scope
        const scope = await getReportScope(
            pool,
            req.user.userId
        );

        const request = pool.request();

        request.input(
            'Scheme',
            sql.NVarChar(50),
            scheme
        );

        const conditions = [];

        // Enforce existing role-based access
        applyReportScope(
            scope,
            request,
            conditions
        );

        const scopeCondition = conditions.length
            ? `AND ${conditions.join(' AND ')}`
            : '';

        const result = await request.query(`
            SELECT
                d.DocumentID,
                d.Scheme,
                d.WorkID,
                d.WorkName,
                d.Category,
                d.FileName,
                d.FileType,
                d.FileSize,
                d.UploadedBy,
                d.UploadedAt,
                d.UploadedByName,
                d.UploadedByRole

            FROM dbo.WorkDocuments d

            WHERE d.Scheme = @Scheme
              AND d.IsDeleted = 0

              AND EXISTS (
                  SELECT 1
                  FROM [dbo].[${tableName}] w

                  WHERE CONVERT(
                      NVARCHAR(255),
                      w.[${workIdColumn}]
                  ) = d.WorkID

                  ${scopeCondition}
              )

            ORDER BY d.UploadedAt DESC;
        `);

        res.json({
            success: true,
            documents: result.recordset
        });

    } catch (error) {
        console.error('Fetch all scheme images error:', error);

        res.status(error.statusCode || 500).json({
            message: error.message || 'Unable to fetch scheme images.'
        });
    }
});

export default router;
