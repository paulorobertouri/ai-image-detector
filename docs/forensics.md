# Forensics Signals & AI Vision Providers

AI Image Detector combines **deterministic pixel forensics**, **binary metadata provenance checks**, and an **optional BYOK multimodal AI Vision second opinion**.

## 1. Local Pixel Forensics

All images are decoded onto an offscreen canvas (downscaled to at most `512px` preserving aspect ratio) and converted to BT.709 luminance (`0.2126 R + 0.7152 G + 0.0722 B`).

| Metric               | Symbol | Normal Range  | Calculation & Forensic Meaning                                                                                                                        |
| -------------------- | ------ | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spectral Slope       | `β`    | `1.6 - 2.6`   | Log-log linear regression on the radially-averaged 2D FFT power spectrum (`r < min(M,N)/4`). Natural photographs follow a `1/f²` power law (`β ≈ 2`). |
| Anisotropy           | `ρ`    | `> 1.15`      | Ratio `λ₁ / λ₂` of the 2x2 Sobel gradient covariance matrix eigenvalues. Directional physical lighting creates anisotropic edge fields.               |
| High-Frequency Ratio | `η`    | `0.01 - 0.25` | Fraction of spectral energy above `Nyquist/4`. Below `0.01` signals heavy compression; above `0.25` indicates diffusion high-frequency noise.         |
| Checkerboard Stat    | `χ`    | `< 0.02`      | Ratio of energy on harmonic 2D grid spikes (`fftW/4`, `fftH/4`) vs background spectrum, detecting transposed-convolution upsampling artifacts.        |
| Error Level Analysis | `ELA`  | `> 0.1`       | Mean and peak RGB pixel difference against a 90%-quality JPEG resave, plus a pixel-by-pixel visual ELA map.                                           |
| Signal-to-Noise      | `SNR`  | `10 - 100`    | Mean luminance divided by median-filter residual noise (safely capped for uniform regions).                                                           |
| Coherence            | `κ`    | `0 - 1`       | Normalized eigenvalue separation `((λ₁ - λ₂) / (λ₁ + λ₂))²`.                                                                                          |

## 2. Binary Metadata & Provenance Checks

`metadataInspector.ts` scans raw image bytes locally before decoding:

- **Container detection:** Magic-byte verification for JPEG, PNG, WebP, and GIF.
- **JPEG EXIF IFD0 parsing:** Reads camera `Make` (`0x010F`), `Model` (`0x0110`), and `Software` (`0x0131`) tags using bounds-checked `DataView` parsing.
- **C2PA Content Credentials:** Detects `c2pa`, `jumb`, `c2pa.actions`, and `contentcredentials` markers.
- **AI Generator Signatures:** Flags known metadata strings from Midjourney, Stable Diffusion / AUTOMATIC1111, ComfyUI, DALL-E, Adobe Firefly, Google Imagen / SynthID, OpenAI / ChatGPT Image, Flux, NovelAI, InvokeAI, Leonardo AI, and IPTC `trainedAlgorithmicMedia`.

## 3. Optional Multimodal AI Vision Providers (Low-Cost Defaults)

When a user expands **AI Vision Second Opinion (Optional)** and clicks **Run AI Second Opinion**, the browser resizes the image to `<= 1024px` JPEG and sends it directly to the chosen provider with structured JSON output enforcement:

| Provider                             | Default Model (Low-Cost) | Suggested Models                                                                                                | Endpoint & Auth                                                                                                |
| ------------------------------------ | ------------------------ | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Google Gemini Vision**             | `gemini-3.5-flash-lite`  | `gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.7-flash`, `gemini-3.8-flash`, `gemini-2.5-flash` | `POST /v1beta/models/{model}:generateContent` (`x-goog-api-key` header + `responseSchema`)                     |
| **OpenAI Vision (GPT)**              | `gpt-6-luna`             | `gpt-6-luna`, `gpt-6.2-sol`, `gpt-6.3-astra`, `gpt-5.4-mini`                                                    | `POST https://api.openai.com/v1/responses` (`Authorization: Bearer` + `json_schema`)                           |
| **Anthropic Claude Vision**          | `claude-haiku-5-5`       | `claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`                                                      | `POST https://api.anthropic.com/v1/messages` (`x-api-key` + `anthropic-dangerous-direct-browser-access: true`) |
| **OpenAI-Compatible / Local Vision** | `qwen3-vl:8b`            | `qwen3-vl:8b`, `llama3.2-vision`, `gpt-6-luna`                                                                  | `POST {baseUrl}/chat/completions` (default `http://localhost:11434/v1`, optional API key)                      |

API keys stay in **memory only** by default (cleared on page reload) unless the user opts into `sessionStorage` or `localStorage`.
