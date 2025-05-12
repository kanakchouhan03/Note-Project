const express = require("express")
const mongoose = require("mongoose")
const cors = require("cors")
require("dotenv").config()  //used for dynamic mongoose connection
const path = require("path")

const app = express()
app.use(express.json())
app.use(cors())
app.use(express.static(path.join(__dirname, "public")))

mongoose.connect('mongodb://localhost:27017/notesapp', {
    //both handles deprecation warnings
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(()=> console.log("MongoDB Connected"))
.catch(err => console.log(err)) 

const noteRoutes = require("./routes/nodeRoutes")
app.use("/api", noteRoutes)

const PORT = process.env.PORT || 5000;
app.listen(PORT, ()=>{
    console.log(`Server is running at ${PORT}`)
})