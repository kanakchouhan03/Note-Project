// routes/nodeRoutes.js
const express = require('express')
const mongoose = require('mongoose')
const Note = require('../models/note')
const auth = require('../middleware/auth')
const { validateNote } = require('../utils/validators')

const router = express.Router()

// Every note route needs a logged-in user
router.use('/notes', auth)

// Reject malformed ids up front instead of letting Mongoose throw a CastError
router.param('id', (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) return res.status(404).json({ message: 'Note not found' })
  next()
})

// Create a note (belongs to logged-in user)
router.post('/notes', async (req, res, next) => {
  try {
    const { value, error } = validateNote(req.body)
    if (error) return res.status(400).json({ message: error })
    const note = await Note.create({ ...value, owner: req.user._id })
    res.status(201).json(note)
  } catch (err) {
    next(err)
  }
})

// Get all notes for logged-in user
router.get('/notes', async (req, res, next) => {
  try {
    const notes = await Note.find({ owner: req.user._id }).sort({ createdAt: -1 }).lean()
    res.json(notes)
  } catch (err) {
    next(err)
  }
})

router.put('/notes/:id', async (req, res, next) => {
  try {
    // Only title/content can change – never owner, _id, etc.
    const { value, error } = validateNote(req.body, { partial: true })
    if (error) return res.status(400).json({ message: error })

    const note = await Note.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { $set: value },
      { new: true, runValidators: true }
    )
    if (!note) return res.status(404).json({ message: 'Note not found' })
    res.json(note)
  } catch (err) {
    next(err)
  }
})

router.delete('/notes/:id', async (req, res, next) => {
  try {
    const result = await Note.findOneAndDelete({ _id: req.params.id, owner: req.user._id })
    if (!result) return res.status(404).json({ message: 'Note not found' })
    res.json({ message: 'Note deleted successfully.' })
  } catch (err) {
    next(err)
  }
})

module.exports = router
