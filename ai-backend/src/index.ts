
import "dotenv/config";

import express from "express";
import cors from "cors";

import "./services/firebase-admin.service.js";
import aiRoutes from "./routes/ai.routes.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "12mb" }));

// Backend health check
app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "FINOVA AI Backend is running!",
  });
});

// AI endpoints
app.use("/api/ai", aiRoutes);

const PORT = process.env.PORT || 5000;

app.listen(Number(PORT), "0.0.0.0", () => {
  console.log(`FINOVA AI Backend running on port ${PORT}`);
});
