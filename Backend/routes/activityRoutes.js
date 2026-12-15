
import express from "express";
import { getPool, sql } from "../config/db.js";
import { authenticateToken } from "../middleware/authMiddleware.js";
import { requireSE } from "../middleware/requireSE.js";

const router = express.Router();

// Record page visits for logged-in users
router.post("/page-visit", authenticateToken, async (req, res) => {
    try {
        const { moduleName, pagePath } = req.body;

        if (!moduleName || !pagePath) {
            return res.status(400).json({
                success: false,
                message: "Module name and page path are required."
            });
        }

        const pool = await getPool();

        await pool.request()
            .input("UserID", sql.Int, req.user.userId)
            .input("SessionID", sql.UniqueIdentifier, req.user.sessionID)
            .input("ModuleName", sql.NVarChar(150), moduleName)
            .input("PagePath", sql.NVarChar(500), pagePath)
            .query(`
        INSERT INTO dbo.UserActivityLogs
          (UserID, SessionID, ModuleName, Action, PagePath)
        VALUES
          (@UserID, @SessionID, @ModuleName, 'Page Viewed', @PagePath)
      `);

        return res.json({
            success: true,
            message: "Page visit recorded successfully."
        });

    } catch (error) {
        console.error("Page visit tracking error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to record page visit."
        });
    }
});


// Get overall activity overview - SE only
router.get("/overview", authenticateToken, requireSE, async (req, res) => {
    try {
        const pool = await getPool();

        const result = await pool.request().query(`
      SELECT
        (SELECT COUNT(*) FROM dbo.UserSessions)
          AS TotalSessions,

        (SELECT COUNT(DISTINCT UserID) FROM dbo.UserSessions)
          AS UniqueUsers,

        (SELECT COUNT(*) FROM dbo.UserSessions
         WHERE Status = 'Active'
           AND LastActivityAt >= DATEADD(MINUTE, -30, SYSUTCDATETIME()))
          AS ActiveSessions,

        (SELECT COUNT(*) FROM dbo.UserActivityLogs)
          AS TotalActivities,

        (SELECT COUNT(*) FROM dbo.UserActivityLogs
         WHERE Action = 'Page Viewed')
          AS TotalPageViews,

        (SELECT COUNT(*) FROM dbo.UserSessions
         WHERE CAST(LoginTime AS DATE) = CAST(SYSUTCDATETIME() AS DATE))
          AS TodayLogins;
    `);

        return res.json({
            success: true,
            data: result.recordset[0]
        });

    } catch (error) {
        console.error("Activity overview error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch activity overview."
        });
    }
});


export default router;
