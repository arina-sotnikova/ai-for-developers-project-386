import { defineConfig } from "@hey-api/openapi-ts";

export default defineConfig({
  input: "generated/openapi/@typespec/openapi3/openapi.yaml",
  output: {
    path: "backend/src/generated",
    module: { extension: ".js" },
    tsConfigPath: "backend/tsconfig.json",
  },
  plugins: ["fastify"],
});
