# Forensics Signals & AI Vision Providers

AI Image Detector combines **deterministic pixel forensics**, **binary metadata provenance checks**, and an **optional BYOK multimodal AI Vision second opinion**.

## 1. Local Pixel Forensics

All images are decoded onto an offscreen canvas (downscaled to at most `512px` preserving aspect ratio) and converted to BT.709 luminance (`0.2126 R + 0.7152 G + 0.0722 B`).

| Metric               | Symbol | Normal Range  | Calculation & Forensic Meaning                                                                                                                                                                |
| -------------------- | ------ | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spectral Slope       | `β`    | `1.6 - 3.1`   | Log-log linear regression on the radially-averaged 2D FFT power spectrum (`r < min(M,N)/4`). Natural photographs follow a `1/f^β` power law (`β ≈ 1.6-3.1`, including shallow-DOF portraits). |
| Anisotropy           | `ρ`    | `> 1.15`      | Ratio `λ₁ / λ₂` of the 2x2 Sobel gradient covariance matrix eigenvalues. Directional physical lighting creates anisotropic edge fields.                                                       |
| High-Frequency Ratio | `η`    | `0.01 - 0.25` | Fraction of spectral energy above `Nyquist/4`. Below `0.01` signals heavy compression; above `0.25` indicates diffusion high-frequency noise.                                                 |
| Checkerboard Stat    | `χ`    | `< 0.02`      | Ratio of energy on harmonic 2D grid spikes (`fftW/4`, `fftH/4`) vs background spectrum, detecting transposed-convolution upsampling artifacts.                                                |
| Error Level Analysis | `ELA`  | `> 0.1`       | Mean and peak RGB pixel difference against a 90%-quality JPEG resave, plus a pixel-by-pixel visual ELA map.                                                                                   |
| Signal-to-Noise      | `SNR`  | `10 - 100`    | Mean luminance divided by median-filter residual noise (safely capped for uniform regions).                                                                                                   |
| Coherence            | `κ`    | `0 - 1`       | Normalized eigenvalue separation `((λ₁ - λ₂) / (λ₁ + λ₂))²`.                                                                                                                                  |

## 1b. Photo vs Drawing Classification

`computeIllustrationAnalysis` separates non-photographic artwork (sketches, ink etchings, cartoons, vector graphics, and digital illustrations) from genuine photographs using four complementary local features:

- **Flat-region coverage:** Fraction of interior pixels with tiny 4-neighbor RGB gradients (`<= 4` or `<= 1`), elevated in cel shading, cartoons, and vector fills.
- **5-bit RGB palette & 6-bit luminance concentration:** Counts unique quantized colors and measures concentration in top luminance bands, separating both vector art and monochrome/sepia ink sketches from black-and-white photographs.
- **Bimodal edge profile:** Compares flat regions and crisp ink/vector strokes (`|∇| > 0.24`) against natural optical mid-texture gradients.
- **Smooth-region noise floor:** Measures residual noise in low-gradient areas; digital/vector drawings exhibit near-zero sensor noise.

## 1c. Localized Edit & Tampering Detection

`computeTamperingAnalysis` runs four complementary detectors to pinpoint where localized edits occurred across different manipulation styles:

- **Edge-Normalized ELA & Chroma Residual (Splicing, Recoloring, Sharpening):** Partitions the analyzed image into a block grid, subtracts the global linear edge-to-ELA trend (`expectedEla(edge)`) so sharp natural edges do not trigger false positives, and scores robust median/MAD z-scores for compression and chroma anomalies.
- **Copy-Move Clone-Stamp Detector:** Extracts 50%-overlapping 2D structure-tensor-filtered patch descriptors (`lambda2 / lambda1 >= 0.10` to reject 1D lines like horizons or fences), clusters matching shift vectors `(dx, dy)`, and performs direct sub-stride pixel correlation verification (`r > 0.935`) to detect duplicated objects even with zero ELA difference.
- **Enclosed Blur / Airbrushing Detector:** Compares each block's noise floor against its four surrounding directional neighborhoods (top, bottom, left, right across radius 3-5 blocks) so open sky/bokeh is ignored while enclosed Gaussian-blurred or airbrushed patches are pinpointed.
- **Axis-Aligned Mosaic / Pixelation Detector:** Inspects per-block row and column luminance step transitions to detect rectangular mosaic redaction tiles inside textured photographs.

Detected 8-connected anomalous regions are rendered as numbered bounding boxes directly over the uploaded photo with an adjustable heatmap opacity slider.

## 1d. Modern Diffusion Rendering Pixel Cues

Modern diffusion-transformer (DiT) and flow-matching generators (such as `Tongyi-MAI/Z-Image-Turbo`) often avoid legacy GAN checkerboard artifacts and may strip C2PA/EXIF metadata. `computeSyntheticRenderingCues` supplements spectral and gradient PCA checks by measuring 90th-percentile saturation, highlight/shadow dynamic-range clipping, and Laplacian residual kurtosis (spiky edge residuals paired with smooth mid-regions).

## 2. Binary Metadata & Provenance Checks

`metadataInspector.ts` scans raw image bytes locally before decoding:

- **Container detection:** Magic-byte verification for JPEG, PNG, WebP, and GIF.
- **JPEG EXIF IFD0 parsing:** Reads camera `Make` (`0x010F`), `Model` (`0x0110`), and `Software` (`0x0131`) tags using bounds-checked `DataView` parsing.
- **C2PA Content Credentials:** Detects `c2pa`, `jumb`, `c2pa.actions`, and `contentcredentials` markers.
- **AI Generator Signatures:** Flags known metadata strings from Midjourney, Stable Diffusion / AUTOMATIC1111, ComfyUI, DALL-E, Adobe Firefly, Google Imagen / SynthID, OpenAI / ChatGPT Image, Flux, NovelAI, InvokeAI, Leonardo AI, and IPTC `trainedAlgorithmicMedia`.
- **Photo Editing & Illustration Software:** Detects photo editors (Adobe Photoshop, Lightroom, GIMP, Affinity Photo, Snapseed, Photopea, Canva, Pixelmator, PicsArt, Facetune), XMP edit history (`xmpMM:History`, `stEvt:action`), and illustration tools (Procreate, Clip Studio Paint, Krita, Illustrator, Inkscape, ibisPaint, MediBang, Aseprite, Figma).

## 3. Optional Multimodal AI Vision Providers (Low-Cost Defaults)

When a user expands **AI Vision Second Opinion (Optional)** and clicks **Run AI Second Opinion**, the browser resizes the image to `<= 1024px` JPEG and sends it directly to the chosen provider with structured JSON output enforcement:

| Provider                             | Default Model (Low-Cost) | Suggested Models                                                                                            | Endpoint & Auth                                                                                                |
| ------------------------------------ | ------------------------ | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **Google Gemini Vision**             | `gemini-3.5-flash-lite`  | `gemini-3.5-flash-lite`, `gemini-flash-lite-latest`, `gemini-3.8-flash`, `gemini-4-neon`, `gemini-4-carbon` | `POST /v1beta/models/{model}:generateContent` (`x-goog-api-key` header + `responseSchema`)                     |
| **OpenAI Vision (GPT)**              | `gpt-6-luna`             | `gpt-6-luna`, `gpt-6.1-terra`, `gpt-6.2-sol`, `gpt-6.3-astra`                                               | `POST https://api.openai.com/v1/responses` (`Authorization: Bearer` + `json_schema`)                           |
| **Anthropic Claude Vision**          | `claude-haiku-5-5`       | `claude-haiku-5-5`, `claude-sonnet-5-6`, `claude-opus-5-6`                                                  | `POST https://api.anthropic.com/v1/messages` (`x-api-key` + `anthropic-dangerous-direct-browser-access: true`) |
| **OpenAI-Compatible / Local Vision** | `qwen3-vl:8b`            | `qwen3-vl:8b`, `llama3.2-vision`, `gpt-6-luna`                                                              | `POST {baseUrl}/chat/completions` (default `http://localhost:11434/v1`, optional API key)                      |

API keys stay in **memory only** by default (cleared on page reload) unless the user opts into `sessionStorage` or `localStorage`.
