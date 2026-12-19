import { sql } from '../config/db.js';

export async function getReportScope(pool, userId) {
    const result = await pool.request()
        .input('UserID', sql.Int, userId)
        .query(`
            SELECT
                UserID,
                FirstName,
                MiddleName,
                Surname,
                Designation,
                IsActive
            FROM dbo.Users
            WHERE UserID = @UserID;
        `);

    const user = result.recordset[0];

    if (!user || user.IsActive !== true) {
        const error = new Error(
            'User account is inactive or unavailable.'
        );
        error.statusCode = 403;
        throw error;
    }

    const role = String(user.Designation || '')
        .trim()
        .toLowerCase();

    const name = [
        user.FirstName,
        user.MiddleName,
        user.Surname
    ]
        .filter(value => value && String(value).trim())
        .map(value => String(value).trim())
        .join(' ');

    const allowedRoles = [
        'superintending engineer',
        'executive engineer',
        'deputy engineer',
        'junior engineer',
        'mla',
        'mp',
        'contractor'
    ];

    if (!allowedRoles.includes(role)) {
        const error = new Error(
            'This role is not authorized to view work data.'
        );
        error.statusCode = 403;
        throw error;
    }

    if (role !== 'superintending engineer' && !name) {
        const error = new Error(
            "The logged-in user's name is missing."
        );
        error.statusCode = 403;
        throw error;
    }

    return { role, name };
}

export function applyReportScope(scope, request, conditions) {

    if (scope.role === 'superintending engineer') {
        return;
    }

    request.input(
        'assignedName',
        sql.NVarChar(255),
        scope.name
    );

    const nameCondition = column => `
        UPPER(
            LTRIM(RTRIM(
                ISNULL(CONVERT(NVARCHAR(255), [${column}]), '')
            ))
        ) = UPPER(@assignedName)
    `;

    switch (scope.role) {

        case 'executive engineer':
            conditions.push(nameCondition('EEName'));
            break;

        case 'deputy engineer':
            conditions.push(nameCondition('DEName'));
            break;

        case 'junior engineer':
            conditions.push(nameCondition('JEName'));
            break;

        case 'contractor':
            conditions.push(`
                (
                    ${nameCondition('Contractor')}
                    OR ${nameCondition('ElectricalContractor')}
                    OR ${nameCondition('FurnitureContractor')}
                )
            `);
            break;

        case 'mla':
            conditions.push(nameCondition('MLAName'));
            break;

        case 'mp':
            conditions.push(nameCondition('MPName'));
            break;

        default:
            const error = new Error(
                'This role is not authorized to view work data.'
            );
            error.statusCode = 403;
            throw error;
    }
}

// Shared work access aliases
export const getWorkAccessScope = getReportScope;
export const applyWorkAccessScope = applyReportScope;