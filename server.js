// Point d'entrée commun à npm start et aux services déjà configurés avec node server.js.
if (process.env.RENDER) {
  Object.assign(process.env, {
    HOST: '0.0.0.0', OPEN_BROWSER: '0', SECURE_COOKIE: '1',
    TRUST_PROXY: '1', REQUIRE_PASSWORD: '1',
    USER_MB: process.env.USER_MB || '8',
    TOTAL_MB: process.env.TOTAL_MB || '50',
    FILE_MB: process.env.FILE_MB || '3',
  })
  require('./free').start().catch(e => {
    console.error('Démarrage interrompu.', e.message)
    process.exit(1)
  })
} else {
  require('./app-server')
}
