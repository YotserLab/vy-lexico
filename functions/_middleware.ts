// sw.js é o único arquivo que precisa sair sem cache: a zona yotserlab.com
// impõe Browser Cache TTL de 4h sobre respostas edge-cacheáveis, o que atrasa
// a detecção de novas versões do app. no-store tira o arquivo do edge cache
// e faz o navegador sempre requisitar o service worker atual.
export const onRequest = async ({
  request,
  next,
}: {
  request: Request;
  next: () => Promise<Response> | Response;
}): Promise<Response> => {
  const response = await next();
  if (new URL(request.url).pathname !== '/sw.js') return response;
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  return new Response(response.body, { status: response.status, headers });
};
