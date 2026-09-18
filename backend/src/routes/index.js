const express = require('express');
const router = express.Router();
const programRoute = require('../modules/program/program.route');
const proposalRoute = require('../modules/proposal/proposal.route');

router.use('/programs', programRoute);
router.use('/proposals', proposalRoute);

module.exports = router;

