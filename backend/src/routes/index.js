const express = require('express');
const router = express.Router();
const programRoute = require('./program.route');

router.use('/programs', programRoute);

module.exports = router;

