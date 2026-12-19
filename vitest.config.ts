import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

// Vitest-only config. The app build keeps using vite.config.ts; this file
// exists so hook/component tests resolve the "@/..." alias and run against a
// single React instance (without dedupe, react-dom and react resolve to
// separate module instances and every hook test dies on a null dispatcher).
export default defineConfig({
  plugins: [tsconfigPaths()],
  resolve: { dedupe: ["react", "react-dom"] },
  test: { environment: "node" },
});
