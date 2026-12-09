require('dotenv').config();
const app = require('./app');
const { DATA_DIR } = require('./data/store');

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SIGAP core-service jalan di port ${PORT} | data: ${DATA_DIR} | health: /api/health | docs: /api/docs`);
});
