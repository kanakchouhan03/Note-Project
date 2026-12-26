require("dotenv").config() // load .env before anything reads process.env

const express = require("express")
const mongoose = require("mongoose")
const cookieParser = require("cookie-parser")
const path = require("path")

const app = express()
app.disable("x-powered-by")

app.use(express.json({ limit: "20kb" }))
app.use(cookieParser()) // required: auth reads the JWT from req.cookies

// Basic security headers (consider the `helmet` package for a fuller set)
app.use((req, res, next) => {
    res.set({
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Referrer-Policy": "same-origin",
    })
    next()
})

app.use(express.static(path.join(__dirname, "public")))

app.use("/api/auth", require("./routes/authRoutes"))
app.use("/api", require("./routes/nodeRoutes"))

// Unknown API routes -> JSON 404 instead of an HTML page
app.use("/api", (req, res) => res.status(404).json({ message: "Not found" }))

// Malformed JSON bodies and any other unhandled errors
app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON" })
    if (err.type === "entity.too.large") return res.status(413).json({ message: "Request too large" })
    console.error(err)
    res.status(500).json({ message: "Server error" })
})

const PORT = process.env.PORT || 5000
const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/notesapp"

mongoose.connect(MONGO_URI)
    .then(() => {
        console.log("MongoDB connected")
        app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`))
    })
    .catch(err => {
        console.error("MongoDB connection failed:", err.message)
        process.exit(1)
    })
