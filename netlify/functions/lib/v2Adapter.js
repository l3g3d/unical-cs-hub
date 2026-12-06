// Shared adapter wrapping Netlify Event-style handlers into Netlify Functions v2
// Standard Web Request/Response interface (provides strong-consistency NETLIFY_BLOBS_CONTEXT).

export function toNetlifyV2(eventHandler) {
  return async (request, _context) => {
    const reqUrl = new URL(request.url);
    const headers = {};
    request.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });

    const queryStringParameters = {};
    for (const [k, v] of reqUrl.searchParams.entries()) {
      queryStringParameters[k] = v;
    }

    const method = (request.method || 'GET').toUpperCase();
    let body = null;
    if (method !== 'GET' && method !== 'HEAD') {
      body = await request.text();
    }

    const result = await eventHandler({
      httpMethod: method,
      headers,
      queryStringParameters,
      body,
      isBase64Encoded: false,
    });

    const resHeaders = new Headers();
    if (result?.headers) {
      for (const [k, v] of Object.entries(result.headers)) {
        if (v !== undefined && v !== null) {
          resHeaders.set(k, String(v));
        }
      }
    }

    const status = result?.statusCode || 200;
    if (status === 204 || method === 'HEAD') {
      return new Response(null, { status, headers: resHeaders });
    }

    if (result?.isBase64Encoded && typeof result.body === 'string') {
      const binary = Buffer.from(result.body, 'base64');
      return new Response(binary, { status, headers: resHeaders });
    }

    return new Response(result?.body ?? '', { status, headers: resHeaders });
  };
}
