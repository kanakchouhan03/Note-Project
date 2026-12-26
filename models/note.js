const mongoose = require("mongoose")
const { LIMITS } = require("../utils/validators")

const noteSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, maxlength: LIMITS.titleMax },
    content: { type: String, default: "", trim: true, maxlength: LIMITS.contentMax },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
}, { timestamps: true }) // adds createdAt + updatedAt automatically

// Notes are always fetched per user, newest first
noteSchema.index({ owner: 1, createdAt: -1 })

module.exports = mongoose.model("Note", noteSchema)
