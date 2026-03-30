import { NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type GenerateImageRequest = {
	prompt?: string
	styles?: string[]
}

type GeminiGenerateResponse = {
	candidates?: Array<{
		content?: {
			parts?: Array<{
				text?: string
				inlineData?: {
					data?: string
					mimeType?: string
				}
			}>
		}
	}>
	error?: {
		message?: string
	}
}

type GeminiListModelsResponse = {
	models?: Array<{
		name?: string
		supportedGenerationMethods?: string[]
	}>
}

function normalizeModelName(value: string | null | undefined) {
	if (!value) return null
	const trimmed = value.trim()
	if (!trimmed) return null
	return trimmed.replace(/^models\//i, "")
}

async function listGeminiGenerateContentModels(apiKey: string) {
	const response = await fetch(
		`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
		{
			method: "GET",
			cache: "no-store",
		}
	)

	if (!response.ok) {
		return [] as string[]
	}

	const payload = (await response.json()) as GeminiListModelsResponse
	const models = payload.models ?? []

	return models
		.filter((model) => model.supportedGenerationMethods?.includes("generateContent"))
		.map((model) => normalizeModelName(model.name))
		.filter((name): name is string => Boolean(name))
}

function pickPreferredImageModel(models: string[]) {
	if (!models.length) return null

	const preferredMatchers = [
		/image-generation/i,
		/imagen/i,
		/^gemini-2\.5-flash-image/i,
		/^gemini-2\.0-flash-preview-image-generation/i,
		/flash/i,
	]

	for (const matcher of preferredMatchers) {
		const match = models.find((model) => matcher.test(model))
		if (match) return match
	}

	return models[0] ?? null
}

function buildImagePrompt(prompt: string, styles: string[]) {
	return [
		"Generate one high-quality product label artwork image.",
		"The output must be suitable for cannabis packaging mockups and printable design previews.",
		prompt ? `Prompt: ${prompt}` : null,
		styles.length ? `Style directions: ${styles.join(", ")}` : null,
		"Avoid text-heavy compositions unless requested. Favor bold, clean branding visuals.",
		"Output image only.",
	]
		.filter(Boolean)
		.join("\n")
}

function extractImagePart(payload: GeminiGenerateResponse) {
	const parts = payload.candidates?.flatMap((candidate) => candidate.content?.parts ?? []) ?? []

	return parts.find((part) => {
		const mimeType = part.inlineData?.mimeType ?? ""
		const data = part.inlineData?.data ?? ""
		return Boolean(data) && mimeType.startsWith("image/")
	})
}

export async function POST(request: Request) {
	const apiKey = process.env.GEMINI_API_KEY?.trim()
	const configuredModel = normalizeModelName(process.env.GEMINI_MODEL)

	if (!apiKey) {
		return NextResponse.json(
			{
				error: "AI is not configured yet. Add GEMINI_API_KEY to your environment.",
			},
			{ status: 503 }
		)
	}

	try {
		const body = (await request.json()) as GenerateImageRequest
		const prompt = body.prompt?.trim() ?? ""
		const styles = Array.isArray(body.styles)
			? body.styles.filter((style): style is string => typeof style === "string")
			: []

		if (!prompt && styles.length === 0) {
			return NextResponse.json({ error: "Please provide a prompt or choose at least one style." }, { status: 400 })
		}

		const userPrompt = buildImagePrompt(prompt, styles)
		const supportedModels = await listGeminiGenerateContentModels(apiKey)

		const modelCandidates = [
			configuredModel,
			pickPreferredImageModel(supportedModels),
			...supportedModels,
			"gemini-2.0-flash-preview-image-generation",
			"gemini-2.5-flash",
			"gemini-2.0-flash",
			"gemini-1.5-flash-latest",
		].filter((value, index, list): value is string => Boolean(value) && list.indexOf(value) === index)

		if (!modelCandidates.length) {
			return NextResponse.json(
				{
					error: "No Gemini models supporting generateContent are currently available for this API key.",
				},
				{ status: 503 }
			)
		}

		let lastErrorMessage: string | null = null

		for (const candidate of modelCandidates) {
			const response = await fetch(
				`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidate)}:generateContent?key=${encodeURIComponent(apiKey)}`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						contents: [
							{
								role: "user",
								parts: [{ text: userPrompt }],
							},
						],
						generationConfig: {
							temperature: 0.9,
							responseModalities: ["IMAGE", "TEXT"],
						},
					}),
					cache: "no-store",
				}
			)

			const payload = (await response.json()) as GeminiGenerateResponse

			if (!response.ok) {
				const message = payload.error?.message || `Gemini request failed for model ${candidate}.`
				lastErrorMessage = message

				if (/not found|not supported|unsupported|unknown model/i.test(message)) {
					continue
				}

				return NextResponse.json({ error: message }, { status: response.status })
			}

			const imagePart = extractImagePart(payload)
			if (!imagePart?.inlineData?.data) {
				const textFallback =
					payload.candidates?.[0]?.content?.parts
						?.map((part) => part.text ?? "")
						.join("\n")
						.trim() ?? ""

				lastErrorMessage = textFallback || `Model ${candidate} did not return an image.`
				continue
			}

			const mimeType = imagePart.inlineData.mimeType || "image/png"
			const imageDataUrl = `data:${mimeType};base64,${imagePart.inlineData.data}`

			return NextResponse.json({
				result: {
					imageDataUrl,
					mimeType,
					model: candidate,
				},
			})
		}

		return NextResponse.json(
			{
				error: lastErrorMessage || "Gemini did not return an image. Try a more visual prompt.",
			},
			{ status: 502 }
		)
	} catch (error) {
		return NextResponse.json(
			{
				error: error instanceof Error ? error.message : "Unable to generate AI image.",
			},
			{ status: 500 }
		)
	}
}
