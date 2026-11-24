import crypto from 'node:crypto';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return res.status(501).json({
      error: 'Cloudinary server config missing: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET are required',
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const fileDataUrl = String(body?.file || '').trim();

    if (!fileDataUrl || !fileDataUrl.startsWith('data:image/')) {
      return res.status(400).json({ error: 'Valid image data URL is required' });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'ulagat';
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

    const formData = new FormData();
    formData.append('file', fileDataUrl);
    formData.append('api_key', apiKey);
    formData.append('timestamp', String(timestamp));
    formData.append('folder', folder);
    formData.append('signature', signature);

    const cloudRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: formData,
    });

    const cloudData = await cloudRes.json();

    if (!cloudRes.ok || !cloudData?.secure_url) {
      return res.status(502).json({
        error: cloudData?.error?.message || 'Cloudinary upload failed',
      });
    }

    return res.status(200).json({ url: cloudData.secure_url });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || 'Unexpected server error' });
  }
}
