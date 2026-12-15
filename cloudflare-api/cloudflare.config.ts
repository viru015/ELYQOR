import { bindings, defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	accountId: "f4fe653bc4729c4b369be123ee9848fd",
	worker: {
		name: "elyqor-api",
		compatibilityDate: "2026-12-08",
		compatibilityFlags: ["nodejs_compat"],
		observability: {
			enabled: true,
			traces: { enabled: true },
		},
		entrypoint,
		exports: {
			VoiceBridgeDO: exports.durableObject({ storage: "sqlite" }),
		},
		env: {
			APP_ENV: bindings.text("production"),
			AI_PROVIDER: bindings.text("nvidia"),
			NVIDIA_BASE_URL: bindings.text("https://integrate.api.nvidia.com/v1"),
			NVIDIA_MODEL: bindings.text("nvidia/nemotron-3.5-super-vl-120b-a12b"),
			NVIDIA_REASONING_EFFORT: bindings.text("low"),
			NVIDIA_MAX_TOKENS: bindings.text("4096"),
			VOICE_PROVIDER: bindings.text("gemini-live"),
			GEMINI_LIVE_MODEL: bindings.text("gemini-2.5-flash-native-audio-preview-12-2025"),
			GEMINI_LIVE_VOICE: bindings.text("Aoede"),
			CORS_ALLOWED_ORIGINS: bindings.text(
				"https://elyqor-frontend.onrender.com,https://elyqor-frontend.ashirvadsingh015.workers.dev,https://frontend.ashirvadsingh015.workers.dev,https://elyqor.pages.dev",
			),
			GOOGLE_ALLOWED_REDIRECT_URIS: bindings.text(
				"http://localhost:5173/login,http://localhost/login,http://localhost:5173/register,http://localhost/register,https://elyqor-frontend.onrender.com/login,https://elyqor-frontend.onrender.com/register,https://elyqor-frontend.ashirvadsingh015.workers.dev/login,https://elyqor-frontend.ashirvadsingh015.workers.dev/register,https://frontend.ashirvadsingh015.workers.dev/login,https://frontend.ashirvadsingh015.workers.dev/register,https://elyqor.pages.dev/login,https://elyqor.pages.dev/register",
			),
			JWT_SECRET: bindings.secret(),
			GOOGLE_CLIENT_ID: bindings.secret(),
			GOOGLE_CLIENT_SECRET: bindings.secret(),
			NVIDIA_API_KEY: bindings.secret(),
			GEMINI_API_KEY: bindings.secret(),
			AI_INTERNAL_KEY: bindings.secret(),
			HYPERDRIVE: bindings.hyperdrive({
				id: "0d1a0e3f189048cbb3d6b6065e4ddf44",
				dev: {
					connectionString: "postgresql://mockmate:mockmate@localhost:5432/mockmate",
				},
			}),
		},
	},
});
