import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { getPool } from './config/db.js';
import dashboardRoutes from "./routes/dashboardRoutes.js";
import circleRoutes from './routes/circleRoutes.js';
import districtRoutes from './routes/districtRoutes.js';
import schemeRoutes from './routes/schemeRoutes.js';
import contractorRoutes from './routes/contractorRoutes.js';
import mlampRoutes from './routes/mlampRoutes.js';
import userRoutes from "./routes/userRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import reportRoutes from './routes/reportRoutes.js';
import formsRoutes from './routes/formsRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import chartRoutes from './routes/chartRoutes.js';
import mapRoutes from './routes/mapRoutes.js';
import activityRoutes from "./routes/activityRoutes.js";

dotenv.config();

const app = express();

app.use(cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
}));

app.use(express.json());
app.use("/api/dashboard", dashboardRoutes);
app.use('/api/circles', circleRoutes);
app.use('/api/districts', districtRoutes);
app.use('/api/schemes', schemeRoutes);
app.use('/api/contractors', contractorRoutes);
app.use('/api/mlamps', mlampRoutes);
app.use("/api/users", userRoutes);
app.use("/api/auth", authRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/forms', formsRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/charts', chartRoutes);
app.use('/api/map', mapRoutes);
app.use("/api/activity", activityRoutes);

app.post("/api/test-route", (req, res) => {
    res.json({
        status: "success",
        message: "Server route is working!"
    });
});

// Basic backend test
app.get('/', (req, res) => {
    res.send('NHM Backend is running!');
});

// Database connection test
app.get('/api/health', async (req, res) => {
    try {
        const pool = await getPool();

        const result = await pool.request().query(
            'SELECT DB_NAME() AS databaseName'
        );

        res.json({
            status: 'success',
            message: 'Backend and database connected successfully!',
            database: result.recordset[0].databaseName,
        });
    } catch (error) {
        console.error('Database connection error:', error.message);

        res.status(500).json({
            status: 'error',
            message: 'Database connection failed. Check the backend terminal.',
        });
    }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`NHM Backend running at http://localhost:${PORT}`);
});
