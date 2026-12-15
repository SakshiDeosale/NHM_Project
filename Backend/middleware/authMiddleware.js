
import jwt from "jsonwebtoken";
import { getPool, sql } from "../config/db.js";

export async function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    const token = authHeader?.startsWith("Bearer ")
        ? authHeader.slice(7).trim()
        : null;

    if (!token) {
        return res.status(401).json({
            message: "Authentication required. Please log in.",
        });
    }

    if (!process.env.JWT_SECRET) {
        console.error("JWT_SECRET is not configured.");

        return res.status(500).json({
            message: "Server authentication configuration error.",
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (
            !decoded ||
            typeof decoded !== "object" ||
            !decoded.userId ||
            !decoded.sessionID
        ) {
            return res.status(401).json({
                message: "Invalid authentication token. Please log in again.",
            });
        }

        const userId = Number(decoded.userId);

        if (!Number.isSafeInteger(userId) || userId <= 0) {
            return res.status(401).json({
                message: "Invalid authentication token.",
            });
        }

        const pool = await getPool();

        // Update activity only if the session has not been inactive
        // for more than 30 minutes.
        const result = await pool.request()
            .input("SessionID", sql.UniqueIdentifier, decoded.sessionID)
            .input("UserID", sql.Int, userId)
            .query(`
                UPDATE dbo.UserSessions
                SET LastActivityAt = SYSUTCDATETIME()
                WHERE
                    SessionID = @SessionID
                    AND UserID = @UserID
                    AND Status = 'Active'
                    AND LastActivityAt >= DATEADD(
                        MINUTE, -30, SYSUTCDATETIME()
                    );

                SELECT @@ROWCOUNT AS UpdatedRows;
            `);

        const updatedRows = result.recordset[0]?.UpdatedRows || 0;

        if (updatedRows === 0) {

            // Mark the session expired if it crossed the inactivity limit.
            await pool.request()
                .input("SessionID", sql.UniqueIdentifier, decoded.sessionID)
                .input("UserID", sql.Int, userId)
                .query(`
                    UPDATE dbo.UserSessions
                    SET
                        Status = 'Expired',
                        LogoutTime = COALESCE(
                            LogoutTime,
                            LastActivityAt
                        )
                    WHERE
                        SessionID = @SessionID
                        AND UserID = @UserID
                        AND Status = 'Active'
                        AND LastActivityAt < DATEADD(
                            MINUTE, -30, SYSUTCDATETIME()
                        );
                `);

            return res.status(401).json({
                message: "Your session expired due to 30 minutes of inactivity. Please log in again.",
                sessionExpired: true,
            });
        }

        req.user = {
            userId: decoded.userId,
            username: decoded.username,
            designation: decoded.designation,
            circle: decoded.circle ?? null,
            district: decoded.district ?? null,
            sessionID: decoded.sessionID,
        };

        next();

    } catch (error) {
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                message: "Your login token has expired. Please log in again.",
            });
        }

        console.error("Authentication error:", error.message);

        return res.status(500).json({
            message: "Unable to verify authentication.",
        });
    }
}
