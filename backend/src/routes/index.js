const express = require('express');
const router = express.Router();
const programRoute = require('../modules/program/program.route');
const proposalRoute = require('../modules/proposal/proposal.route');
const knowledgeRoute = require('../modules/knowledge/knowledge.route');

router.use('/programs', programRoute);
router.use('/proposals', proposalRoute);
router.use('/knowledge', knowledgeRoute);

module.exports = router;

