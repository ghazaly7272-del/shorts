require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");

const videoRoutes = require("./routes/video");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use("/api", videoRoutes);

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`✅ ZOZ.shorts backend شغال على http://localhost:${PORT}`);
});
