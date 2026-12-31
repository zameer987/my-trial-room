const API_BASE = (process.env.REACT_APP_API_URL || '/api').replace(/\/+$/, '');

export async function checkBackendHealth() {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) {
    throw new Error('Backend health check failed.');
  }
  return res.json();
}

export async function requestVirtualTryOn({
  modelImage,
  garmentImage,
  category,
  garmentName,
  tuckIn = false,
}) {
  const mappedCategory = category === 'trouser' ? 'bottoms' : 'tops';

  let res;
  try {
    res = await fetch(`${API_BASE}/try-on`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        modelImage,
        garmentImage,
        category: mappedCategory,
        garmentName: garmentName || 'Uploaded Garment',
        tuckIn: Boolean(tuckIn),
      }),
    });
  } catch (err) {
    throw new Error(
      `Cannot reach the backend API (${API_BASE}). Make sure your Spring Boot server is running and CORS is allowed.`
    );
  }

  let data = null;
  try {
    data = await res.json();
  } catch (e) {
    // non-JSON response fallback
  }

  if (!res.ok) {
    const message = data?.error || data?.message || `Try-on request failed (HTTP ${res.status}).`;
    throw new Error(message);
  }

  if (!data?.imageUrl) {
    throw new Error('Backend did not return a generated try-on image.');
  }

  return data;
}
