import { defineConfig } from "vite";
export default defineConfig({
  base: "/dutch/",
  build: { outDir: "../learning-service/static/dutch", emptyOutDir: true },
});
