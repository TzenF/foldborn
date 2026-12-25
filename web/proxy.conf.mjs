// Development proxy: /api/* goes to the server, so the browser only ever knows one address.
export default {
  '/api': { target: process.env.API_URL ?? 'http://localhost:3000', changeOrigin: true },
};
