import { defineConfig } from "cf/config";

export default defineConfig({
  accountId: "f4fe653bc4729c4b369be123ee9848fd",
  worker: {
    name: "elyqor-frontend",
    compatibilityDate: "2026-12-08",
    assets: {
      directory: "./dist",
      notFoundHandling: "single-page-application",
    },
  },
});
