const express = require('express');
const app = express();

app.get('/', (req, res) => {
  res.send('Testing server berhasil');
});

app.listen(3000, () => {
  console.log('Server TEST menahan terminal di port 3000...');
});