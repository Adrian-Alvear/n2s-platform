import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/*
 * Native flat config. eslint-config-next 16 ships flat configs directly; the
 * old FlatCompat bridge crashed with "Converting circular structure to JSON".
 */
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    /*
     * The 3D scenes mutate three.js objects (camera, uniforms, buffers) inside
     * useFrame and seed geometry with Math.random — that is how
     * react-three-fiber is meant to be used, and it is why the frame loop costs
     * zero React renders (BUILD-PROMPT §5.2). These React Compiler purity rules
     * assume components that never touch mutable external objects; the project
     * does not use the compiler, so they are off for the scene code only.
     */
    files: ["components/film/**", "components/ecosystem/**", "components/site/**", "app/ideas/**/*-canvas.tsx"],
    rules: {
      "react-hooks/immutability": "off",
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/use-memo": "off",
    },
  },
  globalIgnores([
    ".next/**",
    ".open-next/**",
    ".wrangler/**",
    "out/**",
    "build/**",
    "shots/**",
    "next-env.d.ts",
    "cloudflare-env.d.ts",
  ]),
]);
