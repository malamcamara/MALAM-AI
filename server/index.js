async function generateWithCloudflareFlux(prompt, aspectRatio) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();

  if (!accountId || !apiToken) {
    return null;
  }

  const { width, height } = getDimensionsFromRatio(aspectRatio);
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${CF_FLUX_MODEL}`;
  const finalPrompt = `${prompt}, resolução ${width}x${height}`;

  const cfResponse = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt: finalPrompt,
    }),
  });

  if (!cfResponse.ok) {
    const errText = await cfResponse.text();
    throw new Error(`Cloudflare Flux falhou (${cfResponse.status}): ${errText}`);
  }

  const contentType = cfResponse.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    const jsonData = await cfResponse.json();
    const base64Image =
      jsonData?.result?.image || jsonData?.image || jsonData?.result?.base64;

    if (!base64Image) {
      throw new Error('A Cloudflare não devolveu dados de imagem.');
    }

    if (String(base64Image).startsWith('data:image/')) {
      return String(base64Image);
    }

    return `data:image/png;base64,${base64Image}`;
  }

  const arrayBuffer = await cfResponse.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  if (!base64) {
    throw new Error('A imagem binária devolvida pela Cloudflare está vazia.');
  }

  const mimeType = contentType.startsWith('image/') ? contentType : 'image/png';
  return `data:${mimeType};base64,${base64}`;
}