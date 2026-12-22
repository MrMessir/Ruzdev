interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  API_ORIGIN?: string;
}

function jsonError(status: number, message: string): Response {
  return Response.json({ error: { message } }, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function isJsonContentType(contentType: string | null): boolean {
  const mediaType = contentType?.split(";", 1)[0].trim().toLowerCase();
  return mediaType === "application/json" || Boolean(mediaType?.endsWith("+json"));
}

async function proxyApi(request: Request, env: Env): Promise<Response> {
  if (!env.API_ORIGIN) {
    return jsonError(503, "API не настроен: не задан API_ORIGIN.");
  }

  const requestUrl = new URL(request.url);
  let upstreamUrl: URL;
  try {
    upstreamUrl = new URL(env.API_ORIGIN);
  } catch {
    return jsonError(503, "API не настроен: API_ORIGIN должен быть корректным HTTPS-адресом.");
  }

  if (upstreamUrl.protocol !== "https:" || upstreamUrl.username || upstreamUrl.password) {
    return jsonError(503, "API не настроен: API_ORIGIN должен быть корректным HTTPS-адресом.");
  }

  upstreamUrl.pathname = `${upstreamUrl.pathname.replace(/\/+$/, "")}${requestUrl.pathname}`;
  upstreamUrl.search = requestUrl.search;
  upstreamUrl.hash = "";

  try {
    const upstreamRequest = new Request(upstreamUrl, request);
    const upstreamResponse = await fetch(upstreamRequest, { redirect: "manual" });

    if (!isJsonContentType(upstreamResponse.headers.get("content-type"))) {
      console.error("API upstream returned a non-JSON response", {
        path: requestUrl.pathname,
        status: upstreamResponse.status,
      });
      return jsonError(502, "API вернул ответ неожиданного формата.");
    }

    if (request.method !== "HEAD") {
      try {
        await upstreamResponse.clone().json();
      } catch (error) {
        console.error("API upstream returned invalid JSON", {
          path: requestUrl.pathname,
          error: error instanceof Error ? error.message : String(error),
        });
        return jsonError(502, "API вернул некорректный JSON.");
      }
    }

    return upstreamResponse;
  } catch (error) {
    console.error("API proxy request failed", {
      path: requestUrl.pathname,
      error: error instanceof Error ? error.message : String(error),
    });
    return jsonError(502, "Сервер API временно недоступен.");
  }
}

const worker = {
  fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api" || pathname.startsWith("/api/")) {
      return proxyApi(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};

export default worker;
