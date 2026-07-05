export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiRequest(url, options = {}) {
  let response;

  try {
    response = await fetch(url, {
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      ...options
    });
  } catch {
    throw new ApiError("Unable to connect to the server.", 0);
  }

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      result?.message || "The server could not complete the request.",
      response.status
    );
  }

  if (!result?.success) {
    throw new ApiError("The server returned an invalid response.", response.status);
  }

  return result;
}

export function sendFormRequest(url, form) {
  return apiRequest(url, {
    method: "POST",
    body: JSON.stringify(Object.fromEntries(new FormData(form)))
  });
}

export function sendJsonRequest(url, data) {
  return apiRequest(url, {
    method: "POST",
    body: JSON.stringify(data)
  });
}

export function sendPatchRequest(url, data) {
  return apiRequest(url, {
    method: "PATCH",
    body: JSON.stringify(data)
  });
}

export function sendDeleteRequest(url) {
  return apiRequest(url, {
    method: "DELETE"
  });
}
