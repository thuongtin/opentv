function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Some reverse proxies serve a successful HTML page for every unknown route.
// Verify the endpoint payload before replacing the saved provider.
async function readProbe(response: Response) {
  try {
    const value: unknown = await response.json();
    if (isRecord(value) && !value.error) return value;
  } catch (error) {
    // JSON parse errors can include parts of the response. Keep transport failures intact.
    if (!(error instanceof SyntaxError)) throw error;
  }
  return undefined;
}

export async function localModelCount(response: Response) {
  const models = await readProbe(response);
  if (!Array.isArray(models?.data)) {
    throw new Error('Expected a model list from /v1/models. Check the server URL and selected engine.');
  }
  return models.data.length;
}

export async function comfySystemStats(response: Response) {
  const stats = await readProbe(response);
  const system = stats?.system;
  const devices = stats?.devices;
  if (!isRecord(system) && !Array.isArray(devices)) {
    throw new Error('Expected ComfyUI system information from /system_stats. Check the server URL and selected engine.');
  }
  const version = isRecord(system) ? system.comfyui_version : undefined;
  const device = Array.isArray(devices) ? devices[0]?.name : undefined;
  return {
    version: typeof version === 'string' ? version : undefined,
    device: typeof device === 'string' ? device : undefined,
  };
}
