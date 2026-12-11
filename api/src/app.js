const express = require("express");
const cors = require("cors");

const healthRoutes = require("./routes/healthRoutes");
const diagnoseRoutes = require("./routes/diagnoseRoutes");
const vlmRoutes = require("./routes/vlmRoutes");
const taxonRoutes = require("./routes/taxonRoutes");

const app = express();

app.use(cors());
app.use(express.json({ limit: "12mb" }));

app.use("/api/health", healthRoutes);
app.use("/api/diagnose", diagnoseRoutes);
app.use("/api/vlm", vlmRoutes);
app.use("/api/taxa", taxonRoutes);

// Return structured JSON for malformed JSON payloads instead of HTML error pages.
app.use((err, req, res, next) => {
  if (
    err &&
    (err.type === "entity.parse.failed" ||
      (err instanceof SyntaxError && (err.status === 400 || err.statusCode === 400)))
  ) {
    return res.status(400).json({
      success: false,
      field: "body",
      error: "Invalid JSON payload.",
    });
  }
  if (err && err.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      field: "body",
      error: "Request payload too large.",
    });
  }
  return next(err);
});

module.exports = app;
