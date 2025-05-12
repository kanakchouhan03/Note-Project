const express = require("express")
const router = express.Router()
const Note = require("../models/note.js")

//Create a note
router.post('/notes', async(req, res)=>{
    try{
        const note = new Note(req.body)
        await note.save()
        res.status(201).send(note)
    } catch(err){
        res.status(400).send(err)
    }
})

//Get all notes
router.get('/notes', async(req, res)=>{
    try{
        const notes = await Note.find()
        res.send(notes)
    } catch(err){
        res.status(400).send(err)
    }
})

//Update note
// router.put('/notes/:id', async(req, res) =>{
//     try{
//         const note = await Note.findByIdAndUpdate(req.params.id, req.body, {new : true})
//         res.send(note)
//     } catch(err){
//         res.status(400).send(err)
//     }
// })

router.delete('/notes/:id', async(req, res)=>{
    try{
        await Note.findByIdAndDelete(req.params.id)
        res.send({message : "Note deleted succesfully."})
    } catch(err){
        res.status(500).send(err)
    }
})

module.exports = router