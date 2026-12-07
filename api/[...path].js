module.exports = async function handler(req, res) {
  const { default: app } = await import('../Backend/server/index.js')
  return app(req, res)
}
