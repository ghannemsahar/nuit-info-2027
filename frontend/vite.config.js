import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In dev (npm run dev) the API lives on :8000 and is proxied, so the code uses relative URLs.
const api = "http://127.0.0.1:8000";
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/rooms": api, "/exhibits": api, "/tours": api, "/bookings": api } },
});
